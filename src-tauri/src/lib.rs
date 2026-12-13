//! Ρυθμός — native core.
//!
//! Architecture boundaries (see docs/ARCHITECTURE.md):
//! - `storage`: durable, atomic local state + rotating backups. The webview's
//!   localStorage stays the synchronous UI cache; this module is the source of
//!   truth on disk and the recovery path.
//! - `updater`: the ONLY network surface. Fail-closed signature + checksum
//!   verification, host allowlist, size caps, timeouts, anti-downgrade, rollback.
//! - `import_guard`: schema/size validation for any untrusted JSON entering
//!   the app (backup import, state restore).
//! - `tools`: registry of tool slots (scanner today; signed plugins later).
//!
//! Nothing here assumes accounts, servers or web auth. When those arrive,
//! they layer ON TOP of these boundaries, not inside them.

mod import_guard;
mod intranet;
mod storage;
mod sync;
mod tools;
mod updater;
mod wellness;

use tauri::Manager;

// ─── Command: package_version — installed versionName (update handoff poll) ───
#[tauri::command]
fn package_version() -> Result<String, String> {
    #[cfg(target_os = "android")]
    {
        crate::intranet::android::with_env(|env, act| {
            use jni::objects::JString;
            let pkg = env
                .call_method(act, "getPackageName", "()Ljava/lang/String;", &[])
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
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
            let info = env
                .call_method(
                    &pm,
                    "getPackageInfo",
                    "(Ljava/lang/String;I)Landroid/content/pm/PackageInfo;",
                    &[
                        jni::objects::JValue::Object(&pkg),
                        jni::objects::JValue::Int(0),
                    ],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            crate::intranet::android::exc(env)?;
            let vn = env
                .get_field(&info, "versionName", "Ljava/lang/String;")
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            let s: String = env
                .get_string(&JString::from(vn))
                .map_err(|e| e.to_string())?
                .into();
            Ok(s)
        })
    }
    #[cfg(not(target_os = "android"))]
    {
        Ok(env!("CARGO_PKG_VERSION").to_string())
    }
}

// ─── Command: wiki_fetch — native relay για τον reader Βικιπαίδειας ───
// Το WebView fetch μπορεί να μπλοκαριστεί (CSP/CORS/δίκτυο συσκευής)· το relay
// μιλάει μόνο με *.wikipedia.org / upload.wikimedia.org, https, με όριο χρόνου/μεγέθους.
#[tauri::command]
fn wiki_fetch(url: String) -> Result<String, String> {
    // Χωρίς crate `url`: καθαρή εξαγωγή host από το https URL (scheme/host/port/userinfo).
    let rest = url.strip_prefix("https://").ok_or("https μόνο")?;
    let host_port = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host = host_port
        .rsplit('@')
        .next()
        .unwrap_or("")
        .split(':')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    if host.is_empty() || !(host.ends_with(".wikipedia.org") || host == "upload.wikimedia.org") {
        return Err("μη επιτρεπτός host".into());
    }
    let cli = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;
    let r = cli
        .get(url.as_str())
        .header(
            "User-Agent",
            "Rhythmos/3.0 (study timer; in-app wiki reader)",
        )
        .send()
        .map_err(|e| e.to_string())?;
    if !r.status().is_success() {
        return Err(format!("HTTP {}", r.status()));
    }
    let t = r.text().map_err(|e| e.to_string())?;
    if t.len() > 4_000_000 {
        return Err("υπερβολικό μέγεθος απόκρισης".into());
    }
    Ok(t)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        // rhmedia://stream/<id> | rhmedia://art/<id> — δανεικά URIs του Intranet
        // μέσα από το δικό μας protocol (range reads μέσω FileDescriptor).
        // Ποτέ content:// στο WebView: τα OEM WebView το στέλνουν στον system
        // resolver/intent fallback και η εφαρμογή πετιέται έξω.
        .register_asynchronous_uri_scheme_protocol("rhmedia", |_app, request, responder| {
            let uri = request.uri().to_string();
            let path = uri.split("://").nth(1).unwrap_or("").to_string();
            let mut parts = path.split('/').filter(|s| !s.is_empty());
            let kind = parts.next().unwrap_or("").to_string();
            let id = parts.next().unwrap_or("").to_string();
            let range = request
                .headers()
                .get("range")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_string();
            std::thread::spawn(move || {
                let (kind_ok, mime) = match kind.as_str() {
                    "stream" => (true, "video/mp4"),
                    "art" => (true, "image/jpeg"),
                    _ => (false, "text/plain"),
                };
                if !kind_ok || id.is_empty() || id.contains("..") {
                    let _ = responder.respond(
                        tauri::http::Response::builder()
                            .status(404)
                            .body(b"not found".to_vec())
                            .unwrap(),
                    );
                    return;
                }
                let mut offset: u64 = 0;
                let mut len: usize = 2 * 1024 * 1024;
                let mut partial = false;
                let mut end: u64 = 0;
                if let Some(r) = range.strip_prefix("bytes=") {
                    let mut it = r.split('-');
                    if let Some(s) = it.next() {
                        offset = s.parse().unwrap_or(0);
                    }
                    if let Some(e) = it.next() {
                        if !e.is_empty() {
                            end = e.parse().unwrap_or(0);
                            len = (end.saturating_sub(offset) + 1).min(2 * 1024 * 1024) as usize;
                            partial = true;
                        }
                    }
                }
                match intranet::media_range(&id, &kind, offset, len) {
                    Ok((bytes, total)) => {
                        let n = bytes.len() as u64;
                        let mut b = tauri::http::Response::builder()
                            .status(if partial { 206 } else { 200 })
                            .header("Content-Type", mime)
                            .header("Accept-Ranges", "bytes")
                            .header("Cache-Control", "no-store")
                            .header("Content-Length", n.to_string());
                        if partial {
                            b = b.header(
                                "Content-Range",
                                format!(
                                    "bytes {}-{}/{}",
                                    offset,
                                    offset + n.saturating_sub(1),
                                    total
                                ),
                            );
                        }
                        let _ = responder.respond(b.body(bytes).unwrap());
                    }
                    Err(e) => {
                        let _ = responder.respond(
                            tauri::http::Response::builder()
                                .status(502)
                                .body(e.into_bytes())
                                .unwrap(),
                        );
                    }
                }
            });
        });
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.set_focus();
        }
    }));
    builder
        .setup(|app| {
            let dir = app
                .path()
                .app_data_dir()
                .expect("app data dir must be resolvable");
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            app.manage(storage::Store::new(dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::load_state,
            storage::save_state,
            storage::list_backups,
            import_guard::validate_backup,
            intranet::intranet_detect,
            intranet::intranet_call,
            wiki_fetch,
            package_version,
            sync::sync_host_start,
            sync::sync_host_stop,
            sync::sync_host_take,
            updater::set_internet_consent,
            updater::get_internet_consent,
            updater::cancel_update,
            updater::rollback_info,
            updater::rollback_update,
            sync::sync_client_push,
            sync::sync_resolve_code,
            updater::check_update,
            updater::install_update,
            tools::list_tools,
            wellness::wellness_host_start,
            wellness::wellness_host_stop,
            wellness::wellness_host_info,
            wellness::wellness_publish,
            wellness::wellness_drain_cmds,
            wellness::wellness_remote_discover,
            wellness::wellness_remote_poll,
            wellness::wellness_remote_cmd,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Ρυθμός");
}
