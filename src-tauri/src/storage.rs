//! Durable local state: atomic writes + rotating backups.
//!
//! Threat model: local files are untrusted input when READ (corruption,
//! hostile backup). Writes are atomic (tmp + fsync + rename) so a crash can
//! never leave a half-written state. Backups rotate with a fixed cap.

use serde::Serialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub const MAX_STATE_BYTES: usize = 10 * 1024 * 1024; // 10 MB, same cap as UI import
const BACKUP_MIN_GAP_SECS: u64 = 3600; // at most one backup per hour
const BACKUP_HOURLY_WINDOW_SECS: u64 = 24 * 3600;
const BACKUP_DAILY_DAYS: u64 = 7;
const BACKUP_CAP: usize = 64;

pub struct Store {
    dir: PathBuf,
    lock: Mutex<()>,
}

#[derive(Serialize)]
pub struct BackupInfo {
    pub name: String,
    pub bytes: u64,
}

impl Store {
    pub fn new(dir: PathBuf) -> Self {
        Self {
            dir,
            lock: Mutex::new(()),
        }
    }
    pub fn state_path(&self) -> PathBuf {
        self.dir.join("state.json")
    }
    fn backups_dir(&self) -> PathBuf {
        self.dir.join("backups")
    }
}

/// Read the durable state. Empty string = no durable copy yet (UI keeps its
/// localStorage). Never panics on corrupt files: surfaces the real error.
#[tauri::command]
pub fn load_state(store: tauri::State<'_, Store>) -> Result<String, String> {
    let p = store.state_path();
    if !p.exists() {
        return Ok(String::new());
    }
    let txt = fs::read_to_string(&p).map_err(|e| format!("read {}: {e}", p.display()))?;
    if txt.len() > MAX_STATE_BYTES {
        return Err(format!("state file exceeds {} bytes", MAX_STATE_BYTES));
    }
    crate::import_guard::validate_json(&txt)?;
    Ok(txt)
}

/// Atomic, validated write. Rotates the previous good copy into backups/.
#[tauri::command]
pub fn save_state(store: tauri::State<'_, Store>, json: String) -> Result<(), String> {
    if json.len() > MAX_STATE_BYTES {
        return Err(format!("state exceeds {} bytes", MAX_STATE_BYTES));
    }
    crate::import_guard::validate_json(&json)?;
    write_state_locked(&store, &json)
}

/// Real atomic write path (lock + throttled backup + tmp + fsync + rename).
/// Extracted so tests exercise the SAME code the command runs.
pub fn write_state_locked(store: &Store, json: &str) -> Result<(), String> {
    let _guard = store.lock.lock().map_err(|e| e.to_string())?;
    let target = store.state_path();
    let bdir = store.backups_dir();
    fs::create_dir_all(&bdir).map_err(|e| format!("mkdir backups: {e}"))?;
    // throttle: a mistake five clicks ago must still be recoverable
    let fresh = newest_backup_age_secs(&bdir)
        .map(|a| a < BACKUP_MIN_GAP_SECS)
        .unwrap_or(false);
    if target.exists() && !fresh {
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_millis();
        let bpath = bdir.join(format!("state-{stamp}.json"));
        fs::copy(&target, &bpath).map_err(|e| format!("backup copy: {e}"))?;
    }
    rotate(&bdir)?;
    let tmp = store.dir.join("state.json.tmp");
    let mut f = fs::File::create(&tmp).map_err(|e| format!("create tmp: {e}"))?;
    f.write_all(json.as_bytes())
        .map_err(|e| format!("write tmp: {e}"))?;
    f.sync_all().map_err(|e| format!("fsync tmp: {e}"))?;
    fs::rename(&tmp, &target).map_err(|e| format!("atomic rename: {e}"))?;
    Ok(())
}

fn newest_backup_age_secs(bdir: &Path) -> Option<u64> {
    let mut newest: Option<std::time::SystemTime> = None;
    for e in fs::read_dir(bdir).ok()?.flatten() {
        if let Ok(m) = e.metadata() {
            if m.is_file() {
                if let Ok(t) = m.modified() {
                    newest = Some(match newest {
                        Some(n) if n > t => n,
                        _ => t,
                    });
                }
            }
        }
    }
    newest.map(|t| {
        std::time::SystemTime::now()
            .duration_since(t)
            .map(|d| d.as_secs())
            .unwrap_or(0)
    })
}

#[tauri::command]
pub fn list_backups(store: tauri::State<'_, Store>) -> Result<Vec<BackupInfo>, String> {
    let bdir = store.backups_dir();
    if !bdir.exists() {
        return Ok(vec![]);
    }
    let mut out = vec![];
    for entry in fs::read_dir(&bdir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let meta = entry.metadata().map_err(|e| e.to_string())?;
        if meta.is_file() {
            out.push(BackupInfo {
                name: entry.file_name().to_string_lossy().into_owned(),
                bytes: meta.len(),
            });
        }
    }
    out.sort_by(|a, b| b.name.cmp(&a.name));
    Ok(out)
}

fn rotate(bdir: &Path) -> Result<(), String> {
    // retention: everything younger than 24 h, then one per day for 7 days.
    let now = std::time::SystemTime::now();
    let mut entries: Vec<(String, std::time::SystemTime)> = fs::read_dir(bdir)
        .map_err(|e| e.to_string())?
        .flatten()
        .filter(|e| e.path().is_file())
        .filter_map(|e| {
            let n = e.file_name().to_string_lossy().into_owned();
            if !(n.starts_with("state-") && n.ends_with(".json")) {
                return None;
            }
            let m = e.metadata().ok()?.modified().ok()?;
            Some((n, m))
        })
        .collect();
    entries.sort_by(|a, b| a.0.cmp(&b.0));
    let mut kept_days: Vec<u64> = vec![];
    let mut remove: Vec<String> = vec![];
    for (n, m) in entries.iter().rev() {
        let age = now.duration_since(*m).map(|d| d.as_secs()).unwrap_or(0);
        if age < BACKUP_HOURLY_WINDOW_SECS {
            continue;
        }
        let day = age / 86_400;
        if day > BACKUP_DAILY_DAYS {
            remove.push(n.clone());
        } else if kept_days.contains(&day) {
            remove.push(n.clone());
        } else {
            kept_days.push(day);
        }
    }
    if entries.len() > BACKUP_CAP {
        let excess = entries.len() - BACKUP_CAP;
        for (n, _) in entries.iter().rev().take(excess) {
            // oldest first, never the newest
            if !remove.contains(n) {
                remove.push(n.clone());
            }
        }
    }
    for n in remove {
        fs::remove_file(bdir.join(n)).map_err(|e| format!("rotate remove: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn real_write_path_throttles_backups() {
        let dir = std::env::temp_dir().join(format!("rhythmos-write-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let store = Store::new(dir.clone());
        let good = r#"{"logs":[],"fixedDefs":[],"monthlyDefs":[],"courses":[],"reminders":[]}"#;
        for i in 0..20 {
            let json = good.replace(
                "[]",
                &format!(
                    "[{{\"type\":\"fixed\",\"id\":\"x\",\"start\":{i},\"end\":{i},\"dur\":0}}]"
                ),
            );
            write_state_locked(&store, &json).unwrap();
        }
        let n = fs::read_dir(store.backups_dir()).unwrap().count();
        assert!(
            n <= 2,
            "20 rapid saves must not burn the recovery points: {n}"
        );
        assert!(store.state_path().exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn retention_keeps_daily_points() {
        let dir = std::env::temp_dir().join(format!("rhythmos-ret-{}", std::process::id()));
        let bdir = dir.join("backups");
        fs::create_dir_all(&bdir).unwrap();
        let now = std::time::SystemTime::now();
        for h in 0..(24 + 7 * 24) {
            let p = bdir.join(format!("state-{h:05}.json"));
            fs::write(&p, b"{}").unwrap();
            let t = now - std::time::Duration::from_secs(h * 3600);
            let f = fs::File::options().write(true).open(&p).unwrap();
            f.set_modified(t).unwrap();
        }
        rotate(&bdir).unwrap();
        let names: Vec<u64> = fs::read_dir(&bdir)
            .unwrap()
            .flatten()
            .filter_map(|e| {
                let n = e.file_name().to_string_lossy().into_owned();
                n.trim_start_matches("state-")
                    .trim_end_matches(".json")
                    .parse::<u64>()
                    .ok()
            })
            .collect();
        let hourly = names.iter().filter(|h| **h < 24).count();
        let daily = names.iter().filter(|h| **h >= 24).count();
        assert_eq!(hourly, 24, "all hourly points must survive: {names:?}");
        assert!((1..=7).contains(&daily), "daily points wrong: {names:?}");
        assert!(names.len() <= BACKUP_CAP, "cap broken: {}", names.len());
        let _ = fs::remove_dir_all(&dir);
    }
}
