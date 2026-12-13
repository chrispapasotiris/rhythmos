//! The ONLY network surface of Ρυθμός.
//!
//! Rules (fail-closed, no exceptions):
//! 1. Explicit user consent happens in the UI before any command here runs.
//! 2. The manifest signature (ed25519) is verified BEFORE anything is trusted.
//! 3. The artifact SHA-256 is verified BEFORE any install handoff.
//! 4. Hosts/redirects are allowlisted; timeouts and size caps everywhere.
//! 5. Anti-downgrade: remote semver must be strictly greater than running.
//! 6. Missing/mismatching hash or signature => ABORT. Never bypass.
//! 7. Every error names the real step and URL (no generic catch-all lies).
//!
//! The same keypair signs distribution artifacts (scripts/sign_release.py),
//! so distribution and update are one problem solved once.

use base64::Engine;
use ed25519_dalek::{Signature, VerifyingKey};
use semver::Version;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};

/// Public half of the update signing key. The PRIVATE half never lives in any
/// repo: it stays in CI secrets of the private dev repo (or offline).
/// Generate once with: python3 scripts/ed25519.py keygen
const PUB_KEY_B64: &str = include_str!("../keys/updater.pub");

/// Release channel: GitHub Releases of the PUBLIC repo (no API key needed).
/// Set OWNER to your real account before the first release; until then every
/// update check fails closed with a clear message. One manifest per platform.
#[cfg(target_os = "linux")]
const MANIFEST_URL: &str =
    "https://github.com/chrispapasotiris/rhythmos/releases/latest/download/latest-linux.json";
#[cfg(target_os = "windows")]
const MANIFEST_URL: &str =
    "https://github.com/chrispapasotiris/rhythmos/releases/latest/download/latest-windows.json";
#[cfg(target_os = "android")]
const MANIFEST_URL: &str =
    "https://github.com/chrispapasotiris/rhythmos/releases/latest/download/latest-android.json";
#[cfg(not(any(target_os = "linux", target_os = "windows", target_os = "android")))]
const MANIFEST_URL: &str =
    "https://github.com/chrispapasotiris/rhythmos/releases/latest/download/latest.json";

const ALLOWED_HOSTS: [&str; 4] = [
    "github.com",
    "api.github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
];
const MAX_MANIFEST_BYTES: u64 = 64 * 1024;
const MAX_ARTIFACT_BYTES: u64 = 256 * 1024 * 1024;
const MAX_REDIRECTS: usize = 4;

static CANCEL: AtomicBool = AtomicBool::new(false);

fn consent_path(app: &tauri::AppHandle) -> Result<PathBuf, UpdateError> {
    app.path()
        .app_data_dir()
        .map_err(|e| UpdateError::Other(e.to_string()))
        .map(|d| d.join("internet-consent"))
}
fn consent_fresh(body: &str, now_ms: i64) -> bool {
    // format "1:<epoch-ms>"; legacy bare "1" has no expiry -> treated as stale
    let mut it = body.trim().splitn(2, ':');
    if it.next() != Some("1") {
        return false;
    }
    match it.next().and_then(|s| s.parse::<i64>().ok()) {
        Some(ts) => now_ms >= ts && now_ms - ts <= 600_000, // 10 min hard TTL
        None => false,
    }
}
fn consent_now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}
fn consent_allowed(app: &tauri::AppHandle) -> bool {
    consent_path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .map(|s| consent_fresh(&s, consent_now_ms()))
        .unwrap_or(false) // default OFF, fail-closed
}
#[tauri::command]
pub fn set_internet_consent(app: tauri::AppHandle, allowed: bool) -> Result<(), String> {
    let p = consent_path(&app).map_err(String::from)?;
    if let Some(dir) = p.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    std::fs::write(
        p,
        if allowed {
            format!("1:{}", consent_now_ms())
        } else {
            "0".to_string()
        },
    )
    .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn get_internet_consent(app: tauri::AppHandle) -> Result<bool, String> {
    Ok(consent_allowed(&app))
}
#[tauri::command]
pub fn cancel_update() {
    CANCEL.store(true, Ordering::Relaxed);
}
#[tauri::command]
pub fn rollback_info(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let p = d.join("update-staging").join("previous").join("VERSION");
    Ok(std::fs::read_to_string(p)
        .ok()
        .map(|s| s.trim().to_string()))
}
#[tauri::command]
pub fn rollback_update(app: tauri::AppHandle) -> Result<InstallResult, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let prev = d.join("update-staging").join("previous");
    std::fs::read_to_string(prev.join("VERSION"))
        .map_err(|_| "Δεν υπάρχει αποθηκευμένη προηγούμενη έκδοση.".to_string())?;
    let fname = std::fs::read_dir(&prev)
        .map_err(|e| e.to_string())?
        .flatten()
        .map(|e| e.file_name().to_string_lossy().to_string())
        .find(|n| n != "VERSION" && !n.starts_with("state-backup"))
        .ok_or_else(|| "Δεν υπάρχει αποθηκευμένο προηγούμενο installer.".to_string())?;
    let res = handoff(&prev.join(fname)).map_err(String::from)?;
    let bk = prev.join("state-backup.json");
    if bk.exists() {
        if let Ok(bytes) = std::fs::read(&bk) {
            let want =
                std::fs::read_to_string(prev.join("state-backup.sha256")).unwrap_or_default();
            if hex::encode(Sha256::digest(&bytes)) == want.trim() {
                let store = app.state::<crate::storage::Store>();
                if let Ok(txt) = String::from_utf8(bytes.clone()) {
                    let _ = crate::storage::write_state_locked(&store, &txt);
                }
            }
        }
    }
    Ok(res)
}

async fn cross_check_digest(
    cli: &reqwest::Client,
    fname: &str,
    sha: &str,
) -> Result<(), UpdateError> {
    let url = "https://api.github.com/repos/chrispapasotiris/rhythmos/releases/latest";
    host_allowed(url)?;
    let resp = cli
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| UpdateError::Step {
            step: "api".into(),
            url: url.into(),
            detail: e.to_string(),
        })?;
    let st = resp.status();
    if st.as_u16() == 403 || st.as_u16() == 429 {
        return Err(UpdateError::Step {
            step: "api-rate-limit".into(),
            url: url.into(),
            detail: "GitHub API rate limit — δοκίμασε αργότερα".into(),
        });
    }
    if !st.is_success() {
        return Err(UpdateError::Step {
            step: "api".into(),
            url: url.into(),
            detail: format!("HTTP {st}"),
        });
    }
    let v: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| UpdateError::Other(e.to_string()))?;
    let assets = v["assets"]
        .as_array()
        .ok_or_else(|| UpdateError::Other("no assets".into()))?;
    let a = assets
        .iter()
        .find(|a| a["name"].as_str() == Some(fname))
        .ok_or_else(|| UpdateError::Step {
            step: "asset-missing".into(),
            url: url.into(),
            detail: fname.into(),
        })?;
    if a["state"].as_str() != Some("uploaded") {
        return Err(UpdateError::Step {
            step: "asset-state".into(),
            url: url.into(),
            detail: "not uploaded".into(),
        });
    }
    let dig = a["digest"].as_str().unwrap_or("");
    if dig != format!("sha256:{}", sha.to_lowercase()) {
        return Err(UpdateError::BadChecksum {
            expected: sha.to_string(),
            got: dig.to_string(),
        });
    }
    Ok(())
}

#[derive(Debug, thiserror::Error)]
pub enum UpdateError {
    #[error("update channel not configured: set MANIFEST_URL to your public repo")]
    NotConfigured,
    #[error("no published release yet (manifest 404)")]
    NoChannel,
    #[error("public key invalid or placeholder: {0}")]
    BadKey(String),
    #[error("step={step} url={url}: {detail}")]
    Step {
        step: String,
        url: String,
        detail: String,
    },
    #[error("signature verification FAILED for manifest (aborting, no bypass)")]
    BadSignature,
    #[error("checksum MISMATCH: expected {expected}, got {got} (aborting, no bypass)")]
    BadChecksum { expected: String, got: String },
    #[error("downgrade blocked: remote {remote} <= running {running}")]
    Downgrade { remote: String, running: String },
    #[error("host not allowlisted: {0}")]
    BadHost(String),
    #[error("{0}")]
    Other(String),
}

impl From<UpdateError> for String {
    fn from(e: UpdateError) -> String {
        e.to_string()
    }
}

#[derive(Deserialize, Clone)]
pub struct Manifest {
    pub version: String,
    #[serde(default)]
    pub notes: String,
    pub url: String,
    pub sha256: String,
    /// base64 ed25519 signature over signed_payload(&manifest)
    pub signature: String,
}

#[derive(Serialize)]
pub struct UpdateInfo {
    pub available: bool,
    pub version: String,
    pub notes: String,
    pub size: Option<u64>,
}

#[derive(Serialize)]
pub struct InstallResult {
    pub message: String,
    pub staged_path: String,
}

/// Canonical bytes that the release signer signs. Changing this format is a
/// breaking change: bump the prefix and keep old verifiers able to reject.
pub fn signed_payload(m: &Manifest) -> Vec<u8> {
    format!("rhythmos-update-v1\n{}\n{}\n{}", m.version, m.url, m.sha256).into_bytes()
}

pub fn verifying_key() -> Result<VerifyingKey, UpdateError> {
    let raw = base64::engine::general_purpose::STANDARD
        .decode(PUB_KEY_B64.trim())
        .map_err(|e| UpdateError::BadKey(e.to_string()))?;
    let arr: [u8; 32] = raw
        .try_into()
        .map_err(|_| UpdateError::BadKey("expected 32 bytes".into()))?;
    VerifyingKey::from_bytes(&arr).map_err(|e| UpdateError::BadKey(e.to_string()))
}

pub fn verify_manifest(m: &Manifest) -> Result<(), UpdateError> {
    let key = verifying_key()?;
    let sig_bytes = base64::engine::general_purpose::STANDARD
        .decode(m.signature.trim())
        .map_err(|_| UpdateError::BadSignature)?;
    let sig = Signature::from_slice(&sig_bytes).map_err(|_| UpdateError::BadSignature)?;
    key.verify_strict(&signed_payload(m), &sig)
        .map_err(|_| UpdateError::BadSignature)
}

fn host_allowed(url: &str) -> Result<(), UpdateError> {
    let parsed = reqwest::Url::parse(url).map_err(|e| UpdateError::Other(e.to_string()))?;
    if parsed.scheme() != "https" {
        return Err(UpdateError::BadHost(format!("scheme {}", parsed.scheme())));
    }
    let host = parsed.host_str().unwrap_or("");
    if ALLOWED_HOSTS.contains(&host) {
        Ok(())
    } else {
        Err(UpdateError::BadHost(host.to_string()))
    }
}

fn client() -> Result<reqwest::Client, UpdateError> {
    let redirects = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= MAX_REDIRECTS {
            return attempt.error("too many redirects");
        }
        match host_allowed(attempt.url().as_str()) {
            Ok(()) => attempt.follow(),
            Err(e) => attempt.error(e.to_string()),
        }
    });
    reqwest::Client::builder()
        .redirect(redirects)
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(120))
        .user_agent(concat!("Rhythmos/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| UpdateError::Other(e.to_string()))
}

async fn fetch_manifest() -> Result<Manifest, UpdateError> {
    if MANIFEST_URL.contains("OWNER") {
        return Err(UpdateError::NotConfigured);
    }
    host_allowed(MANIFEST_URL)?;
    let cli = client()?;
    let resp = cli
        .get(MANIFEST_URL)
        .send()
        .await
        .map_err(|e| UpdateError::Step {
            step: "fetch-manifest".into(),
            url: MANIFEST_URL.into(),
            detail: e.to_string(),
        })?;
    if resp.status().as_u16() == 404 {
        return Err(UpdateError::NoChannel);
    }
    if !resp.status().is_success() {
        return Err(UpdateError::Step {
            step: "fetch-manifest".into(),
            url: MANIFEST_URL.into(),
            detail: format!("HTTP {}", resp.status()),
        });
    }
    let mut resp = resp;
    let mut bytes: Vec<u8> = Vec::new();
    while let Some(chunk) = resp.chunk().await.map_err(|e| UpdateError::Step {
        step: "read-manifest".into(),
        url: MANIFEST_URL.into(),
        detail: e.to_string(),
    })? {
        if bytes.len() as u64 + chunk.len() as u64 > MAX_MANIFEST_BYTES {
            return Err(UpdateError::Step {
                step: "read-manifest".into(),
                url: MANIFEST_URL.into(),
                detail: "manifest exceeds size cap".into(),
            });
        }
        bytes.extend_from_slice(&chunk);
    }
    if bytes.len() as u64 > MAX_MANIFEST_BYTES {
        return Err(UpdateError::Step {
            step: "read-manifest".into(),
            url: MANIFEST_URL.into(),
            detail: "manifest exceeds size cap".into(),
        });
    }
    let m: Manifest = serde_json::from_slice(&bytes).map_err(|e| UpdateError::Step {
        step: "parse-manifest".into(),
        url: MANIFEST_URL.into(),
        detail: e.to_string(),
    })?;
    verify_manifest(&m)?; // signature BEFORE trusting any field
    Ok(m)
}

fn running_version() -> Version {
    Version::parse(env!("CARGO_PKG_VERSION")).expect("CARGO_PKG_VERSION is semver")
}

fn anti_downgrade(remote: &str) -> Result<Version, UpdateError> {
    let r = Version::parse(remote)
        .map_err(|e| UpdateError::Other(format!("remote version not semver: {e}")))?;
    let cur = running_version();
    if r <= cur {
        return Err(UpdateError::Downgrade {
            remote: r.to_string(),
            running: cur.to_string(),
        });
    }
    Ok(r)
}

#[tauri::command]
pub async fn check_update(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    if !consent_allowed(&app) {
        return Err(
            "Δεν επιτρέπεται η χρήση internet για ενημερώσεις. Άναψε το toggle στις ενημερώσεις."
                .into(),
        );
    }
    let m = match fetch_manifest().await {
        Ok(m) => m,
        Err(UpdateError::NoChannel) => {
            return Ok(UpdateInfo {
                available: false,
                version: env!("CARGO_PKG_VERSION").into(),
                notes: "Δεν υπάρχει ακόμα δημοσιευμένο release.".into(),
                size: None,
            });
        }
        Err(e) => return Err(e.into()),
    };
    let newer = match anti_downgrade(&m.version) {
        Ok(v) => v,
        Err(UpdateError::Downgrade { .. }) => {
            return Ok(UpdateInfo {
                available: false,
                version: m.version,
                notes: m.notes,
                size: None,
            });
        }
        Err(e) => return Err(e.into()),
    };
    let size = head_size(&m.url).await.ok().flatten();
    Ok(UpdateInfo {
        available: true,
        version: newer.to_string(),
        notes: m.notes,
        size,
    })
}

async fn head_size(url: &str) -> Result<Option<u64>, UpdateError> {
    host_allowed(url)?;
    let cli = client()?;
    let r = cli
        .head(url)
        .send()
        .await
        .map_err(|e| UpdateError::Other(e.to_string()))?;
    Ok(r.content_length())
}

#[tauri::command]
pub async fn install_update(app: tauri::AppHandle) -> Result<InstallResult, String> {
    install_update_inner(&app).await.map_err(String::from)
}

async fn install_update_inner(app: &tauri::AppHandle) -> Result<InstallResult, UpdateError> {
    if !consent_allowed(app) {
        return Err(UpdateError::Other(
            "Δεν επιτρέπεται η χρήση internet για ενημερώσεις.".into(),
        ));
    }
    CANCEL.store(false, Ordering::Relaxed);
    let m = fetch_manifest().await?;
    let remote = anti_downgrade(&m.version)?;
    host_allowed(&m.url)?;

    let data = app
        .path()
        .app_data_dir()
        .map_err(|e| UpdateError::Other(e.to_string()))?;
    let staging = data.join("update-staging").join(remote.to_string());
    std::fs::create_dir_all(&staging).map_err(|e| UpdateError::Other(e.to_string()))?;
    let fname = m.url.rsplit('/').next().unwrap_or("update.bin");
    let dest: PathBuf = staging.join(fname);

    // stream with hard size cap
    let cli = client()?;
    let mut resp = cli
        .get(&m.url)
        .send()
        .await
        .map_err(|e| UpdateError::Step {
            step: "fetch-artifact".into(),
            url: m.url.clone(),
            detail: e.to_string(),
        })?;
    if !resp.status().is_success() {
        return Err(UpdateError::Step {
            step: "fetch-artifact".into(),
            url: m.url.clone(),
            detail: format!("HTTP {}", resp.status()),
        });
    }
    cross_check_digest(&cli, fname, &m.sha256).await?;
    let total_expected = resp.content_length();
    let part = dest.with_extension("part");
    let mut file = std::fs::File::create(&part).map_err(|e| UpdateError::Other(e.to_string()))?;
    let mut hasher = Sha256::new();
    let mut total: u64 = 0;
    let start = Instant::now();
    let mut last_emit = Instant::now();
    while let Some(chunk) = resp.chunk().await.map_err(|e| UpdateError::Step {
        step: "read-artifact".into(),
        url: m.url.clone(),
        detail: e.to_string(),
    })? {
        if CANCEL.load(Ordering::Relaxed) {
            let _ = std::fs::remove_file(&part);
            return Err(UpdateError::Step {
                step: "cancelled".into(),
                url: m.url.clone(),
                detail: "Ακυρώθηκε από τον χρήστη".into(),
            });
        }
        total += chunk.len() as u64;
        if total > MAX_ARTIFACT_BYTES {
            let _ = std::fs::remove_file(&part);
            return Err(UpdateError::Step {
                step: "read-artifact".into(),
                url: m.url.clone(),
                detail: "artifact exceeds size cap".into(),
            });
        }
        hasher.update(&chunk);
        file.write_all(&chunk)
            .map_err(|e| UpdateError::Other(e.to_string()))?;
        if last_emit.elapsed() > Duration::from_millis(250) {
            let secs = start.elapsed().as_secs_f64().max(0.001);
            let speed = total as f64 / secs;
            let eta = total_expected.map(|t| {
                if speed > 0.0 {
                    (t.saturating_sub(total)) as f64 / speed
                } else {
                    0.0
                }
            });
            let _ = app.emit("update-progress", serde_json::json!({"received": total, "total": total_expected, "speed": speed, "eta": eta}));
            last_emit = Instant::now();
        }
    }
    file.sync_all()
        .map_err(|e| UpdateError::Other(e.to_string()))?;
    drop(file);
    std::fs::rename(&part, &dest).map_err(|e| UpdateError::Other(e.to_string()))?;
    let got = hex::encode(hasher.finalize());
    if got != m.sha256.to_lowercase() {
        let _ = std::fs::remove_file(&dest);
        return Err(UpdateError::BadChecksum {
            expected: m.sha256.clone(),
            got,
        });
    }

    // Verified. Keep the previous verified artifact for rollback, then hand off.
    let prev = data.join("update-staging").join("previous");
    let _ = std::fs::create_dir_all(&prev);
    if let Ok(entries) = std::fs::read_dir(&prev) {
        for e in entries.flatten() {
            let _ = std::fs::remove_file(e.path());
        }
    }
    let _ = std::fs::copy(&dest, prev.join(fname));
    let _ = std::fs::write(prev.join("VERSION"), remote.to_string());

    // brief §7: hashed data backup before install, restorable on rollback.
    let store = app.state::<crate::storage::Store>();
    if let Ok(bytes) = std::fs::read(store.state_path()) {
        let _ = std::fs::write(prev.join("state-backup.json"), &bytes);
        let _ = std::fs::write(
            prev.join("state-backup.sha256"),
            hex::encode(Sha256::digest(&bytes)),
        );
    }

    handoff(&dest)
}

/// Platform install handoff. The artifact is ALREADY verified at this point.
/// Failures surface the real reason; nothing is silently skipped.
fn handoff(dest: &std::path::Path) -> Result<InstallResult, UpdateError> {
    let p = dest.display().to_string();
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new(dest)
            .arg("/S")
            .spawn()
            .map_err(|e| UpdateError::Step {
                step: "spawn-installer".into(),
                url: p.clone(),
                detail: e.to_string(),
            })?;
        return Ok(InstallResult {
            message:
                "Η εγκατάσταση ξεκίνησε. Η εφαρμογή θα κλείσει και θα ανοίξει ξανά ενημερωμένη."
                    .into(),
            staged_path: p,
        });
    }
    #[cfg(target_os = "linux")]
    {
        let status = std::process::Command::new("pkexec")
            .arg("dpkg")
            .arg("-i")
            .arg(dest)
            .status();
        match status {
            Ok(s) if s.success() => Ok(InstallResult {
                message: "Η ενημέρωση εγκαταστάθηκε. Κάνε επανεκκίνηση της εφαρμογής.".into(),
                staged_path: p,
            }),
            Ok(s) => Err(UpdateError::Step {
                step: "dpkg".into(),
                url: p.clone(),
                detail: format!("exit {s} — χειροκίνητα: sudo dpkg -i {p}"),
            }),
            Err(e) => Err(UpdateError::Step {
                step: "pkexec".into(),
                url: p.clone(),
                detail: format!(
                    "{e} — το επαληθευμένο πακέτο μένει staged· χειροκίνητα: sudo dpkg -i {p}"
                ),
            }),
        }
    }
    #[cfg(target_os = "android")]
    {
        // Verified APK -> system package installer via FileProvider + ACTION_VIEW.
        // If "install unknown apps" is not granted for our package we open the
        // exact settings screen instead of failing silently (fail closed, user acts).
        let staged = p.clone();
        let handoff = crate::intranet::android::with_env(|env, act| {
            use jni::objects::{JString, JValue};
            let pkg = env
                .call_method(act, "getPackageName", "()Ljava/lang/String;", &[])
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            let pkg_str: String = env
                .get_string(&JString::from(pkg))
                .map_err(|e| e.to_string())?
                .into();
            let sdk = env
                .get_static_field("android/os/Build$VERSION", "SDK_INT", "I")
                .map_err(|e| e.to_string())?
                .i()
                .map_err(|e| e.to_string())?;
            if sdk >= 26 {
                let pm = env
                    .call_method(
                        act,
                        "getPackageManager",
                        "()Landroid/content/pm/PackageManager;",
                        &[],
                    )
                    .map_err(|e| e.to_string())?
                    .l()
                    .map_err(|e| e.to_string())?;
                let can = env
                    .call_method(&pm, "canRequestPackageInstalls", "()Z", &[])
                    .map_err(|e| e.to_string())?
                    .z()
                    .map_err(|e| e.to_string())?;
                crate::intranet::android::exc(env)?;
                if !can {
                    let pu = env
                        .new_string(format!("package:{pkg_str}"))
                        .map_err(|e| e.to_string())?;
                    let uri = env
                        .call_static_method(
                            "android/net/Uri",
                            "parse",
                            "(Ljava/lang/String;)Landroid/net/Uri;",
                            &[JValue::Object(&pu)],
                        )
                        .map_err(|e| e.to_string())?
                        .l()
                        .map_err(|e| e.to_string())?;
                    let act_name = env
                        .new_string("android.settings.MANAGE_UNKNOWN_APP_SOURCES")
                        .map_err(|e| e.to_string())?;
                    let intent = env
                        .new_object(
                            "android/content/Intent",
                            "(Ljava/lang/String;Landroid/net/Uri;)V",
                            &[JValue::Object(&act_name), JValue::Object(&uri)],
                        )
                        .map_err(|e| e.to_string())?;
                    env.call_method(
                        &intent,
                        "addFlags",
                        "(I)Landroid/content/Intent;",
                        &[JValue::Int(0x1000_0000)],
                    )
                    .map_err(|e| e.to_string())?;
                    env.call_method(
                        act,
                        "startActivity",
                        "(Landroid/content/Intent;)V",
                        &[JValue::Object(&intent)],
                    )
                    .map_err(|e| e.to_string())?;
                    crate::intranet::android::exc(env)?;
                    return Ok(
                        "Άνοιξαν οι ρυθμίσεις «Εγκατάσταση άγνωστων εφαρμογών» — επίτρεψε τον Ρυθμό και ξαναπάτα «Εγκατάσταση»."
                            .to_string(),
                    );
                }
            }
            let path = env.new_string(&staged).map_err(|e| e.to_string())?;
            let file = env
                .new_object(
                    "java/io/File",
                    "(Ljava/lang/String;)V",
                    &[JValue::Object(&path)],
                )
                .map_err(|e| e.to_string())?;
            let auth = env
                .new_string(format!("{pkg_str}.fileprovider"))
                .map_err(|e| e.to_string())?;
            let uri = env
                .call_static_method(
                    "androidx/core/content/FileProvider",
                    "getUriForFile",
                    "(Landroid/content/Context;Ljava/lang/String;Ljava/io/File;)Landroid/net/Uri;",
                    &[
                        JValue::Object(act),
                        JValue::Object(&auth),
                        JValue::Object(&file),
                    ],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            crate::intranet::android::exc(env)?;
            let view = env
                .new_string("android.intent.action.VIEW")
                .map_err(|e| e.to_string())?;
            let intent = env
                .new_object(
                    "android/content/Intent",
                    "(Ljava/lang/String;)V",
                    &[JValue::Object(&view)],
                )
                .map_err(|e| e.to_string())?;
            let mime = env
                .new_string("application/vnd.android.package-archive")
                .map_err(|e| e.to_string())?;
            env.call_method(
                &intent,
                "setDataAndType",
                "(Landroid/net/Uri;Ljava/lang/String;)Landroid/content/Intent;",
                &[JValue::Object(&uri), JValue::Object(&mime)],
            )
            .map_err(|e| e.to_string())?;
            // FLAG_ACTIVITY_NEW_TASK | FLAG_GRANT_READ_URI_PERMISSION
            env.call_method(
                &intent,
                "addFlags",
                "(I)Landroid/content/Intent;",
                &[JValue::Int(0x1000_0000 | 0x1)],
            )
            .map_err(|e| e.to_string())?;
            env.call_method(
                act,
                "startActivity",
                "(Landroid/content/Intent;)V",
                &[JValue::Object(&intent)],
            )
            .map_err(|e| e.to_string())?;
            crate::intranet::android::exc(env)?;
            Ok(
                "Άνοιξε ο installer του συστήματος — επιβεβαίωσε την εγκατάσταση του Ρυθμού."
                    .to_string(),
            )
        });
        return handoff
            .map(|message| InstallResult {
                message,
                staged_path: p.clone(),
            })
            .map_err(|detail| UpdateError::Step {
                step: "android-handoff".into(),
                url: p,
                detail,
            });
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "android")))]
    {
        let _ = dest;
        Err(UpdateError::Other(
            "unsupported platform for install handoff".into(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    fn test_manifest(key: &SigningKey) -> Manifest {
        let mut m = Manifest {
            version: "99.0.0".into(),
            notes: "test".into(),
            url: "https://github.com/chrispapasotiris/rhythmos/releases/download/v99/rhythmos.deb"
                .into(),
            sha256: "0".repeat(64),
            signature: String::new(),
        };
        let sig = key.sign(&signed_payload(&m));
        m.signature = base64::engine::general_purpose::STANDARD.encode(sig.to_bytes());
        m
    }

    #[test]
    fn payload_is_stable() {
        let m = Manifest {
            version: "1.2.3".into(),
            notes: String::new(),
            url: "u".into(),
            sha256: "s".into(),
            signature: String::new(),
        };
        assert_eq!(signed_payload(&m), b"rhythmos-update-v1\n1.2.3\nu\ns");
    }

    #[test]
    fn tampered_manifest_rejected() {
        let key = SigningKey::generate(&mut rand::rngs::OsRng);
        let mut m = test_manifest(&key);
        // signature made over original payload; tamper a field afterwards
        m.sha256 = "f".repeat(64);
        let vk = key.verifying_key();
        let sig_bytes = base64::engine::general_purpose::STANDARD
            .decode(&m.signature)
            .unwrap();
        let sig = Signature::from_slice(&sig_bytes).unwrap();
        assert!(vk.verify_strict(&signed_payload(&m), &sig).is_err());
    }

    #[test]
    fn downgrade_blocked() {
        assert!(matches!(
            anti_downgrade("0.0.1"),
            Err(UpdateError::Downgrade { .. })
        ));
        assert!(matches!(
            anti_downgrade(env!("CARGO_PKG_VERSION")),
            Err(UpdateError::Downgrade { .. })
        ));
        assert!(anti_downgrade("99.0.0").is_ok());
    }

    #[test]
    fn hosts_allowlisted() {
        assert!(
            host_allowed("https://github.com/a/b/releases/latest/download/latest.json").is_ok()
        );
        assert!(host_allowed("https://objects.githubusercontent.com/x").is_ok());
        assert!(host_allowed("https://api.github.com/x").is_ok());
        assert!(host_allowed("https://release-assets.githubusercontent.com/x").is_ok());
        assert!(host_allowed("https://evil.example/x").is_err());
        assert!(host_allowed("http://github.com/x").is_err()); // no plain http
    }
}

#[cfg(test)]
mod consent_tests {
    use super::*;
    #[test]
    fn consent_expires_and_legacy_is_stale() {
        assert!(consent_fresh("1:1000", 600_000 + 1000));
        assert!(!consent_fresh("1:1000", 600_001 + 1000));
        assert!(!consent_fresh("1", 1000));
        assert!(!consent_fresh("0", 1000));
        assert!(!consent_fresh("1:99999999999999", 1000));
    }
}
