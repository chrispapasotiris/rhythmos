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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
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

pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_notification::init());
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
