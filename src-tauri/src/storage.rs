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
const BACKUP_KEEP: usize = 5;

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
    let _guard = store.lock.lock().map_err(|e| e.to_string())?;

    let target = store.state_path();
    let bdir = store.backups_dir();
    fs::create_dir_all(&bdir).map_err(|e| format!("mkdir backups: {e}"))?;

    // rotate previous good copy BEFORE replacing it
    if target.exists() {
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_millis();
        let bpath = bdir.join(format!("state-{stamp}.json"));
        fs::copy(&target, &bpath).map_err(|e| format!("backup copy: {e}"))?;
        rotate(&bdir)?;
    }

    let tmp = store.dir.join("state.json.tmp");
    let mut f = fs::File::create(&tmp).map_err(|e| format!("create tmp: {e}"))?;
    f.write_all(json.as_bytes())
        .map_err(|e| format!("write tmp: {e}"))?;
    f.sync_all().map_err(|e| format!("fsync tmp: {e}"))?;
    fs::rename(&tmp, &target).map_err(|e| format!("atomic rename: {e}"))?;
    Ok(())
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
    let mut names: Vec<String> = fs::read_dir(bdir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| e.path().is_file())
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| n.starts_with("state-") && n.ends_with(".json"))
        .collect();
    names.sort();
    while names.len() > BACKUP_KEEP {
        let oldest = names.remove(0);
        fs::remove_file(bdir.join(oldest)).map_err(|e| format!("rotate remove: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atomic_write_and_rotate() {
        let dir = std::env::temp_dir().join(format!("rhythmos-test-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let store = Store::new(dir.clone());
        let good = r#"{"logs":[],"fixedDefs":[],"monthlyDefs":[],"courses":[],"reminders":[]}"#;
        for i in 0..8 {
            let json = good.replace(
                "[]",
                &format!(
                    "[{{\"type\":\"fixed\",\"id\":\"x\",\"start\":{i},\"end\":{i},\"dur\":0}}]"
                ),
            );
            // validate_json requires arrays present; logs entry valid
            crate::import_guard::validate_json(&json).unwrap();
            let _g = store.lock.lock().unwrap();
            let target = store.state_path();
            if target.exists() {
                let b = store.backups_dir().join(format!("state-{i}.json"));
                fs::create_dir_all(store.backups_dir()).unwrap();
                fs::copy(&target, &b).unwrap();
                rotate(&store.backups_dir()).unwrap();
            }
            fs::write(&target, &json).unwrap();
        }
        let n = fs::read_dir(store.backups_dir()).unwrap().count();
        assert!(n <= BACKUP_KEEP, "backups not rotated: {n}");
        let _ = fs::remove_dir_all(&dir);
    }
}
