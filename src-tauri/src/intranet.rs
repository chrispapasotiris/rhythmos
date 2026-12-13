//! Intranet bridge v2 client — contract `content://app.intranet.mobile.bridge`.
//!
//! Read-only borrowed URIs: no file copies, no disk caching of content, no
//! metadata writes into our store, no network. Only the user's source choice
//! (type + id) is persisted, in the webview prefs. Playback happens in-app via
//! the borrowed `streamUri` / `artUri`; `report` updates seen/lastPlayed ONLY
//! inside the Intranet app.
//!
//! Android-only: the bridge is a signature-level ContentProvider of
//! `app.intranet.mobile`. On every other platform detection returns false and
//! the UI section stays hidden (no dead UI).

const AUTHORITY: &str = "app.intranet.mobile.bridge";

#[cfg(target_os = "android")]
mod android {
    use jni::objects::{JObject, JString, JValue};
    use jni::JNIEnv;
    use std::time::Duration;

    const AUTHORITY: &str = "app.intranet.mobile.bridge";

    fn clear_exc(env: &mut JNIEnv) -> Result<(), String> {
        if env.exception_check().unwrap_or(false) {
            let _ = env.exception_describe();
            let _ = env.exception_clear();
            return Err(
                "SecurityException: απαιτείται ίδια υπογραφή APK και στις δύο εφαρμογές.".into(),
            );
        }
        Ok(())
    }

    fn with_ctx<T, F>(app: &tauri::AppHandle, f: F) -> Result<T, String>
    where
        T: Send + 'static,
        F: FnOnce(&mut JNIEnv, &JObject) -> Result<T, String> + Send + 'static,
    {
        let (tx, rx) = std::sync::mpsc::channel();
        app.run_on_android_context(move |ctx| {
            let r = f(&mut ctx.env, &ctx.activity);
            let _ = tx.send(r);
        });
        rx.recv_timeout(Duration::from_secs(6))
            .map_err(|_| "Το Intranet δεν απάντησε (timeout).".to_string())?
    }

    pub fn detect(app: &tauri::AppHandle) -> Result<bool, String> {
        with_ctx(app, |env, act| {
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
            clear_exc(env)?;
            let auth = env.new_string(AUTHORITY).map_err(|e| e.to_string())?;
            let info = env
                .call_method(
                    &pm,
                    "resolveContentProvider",
                    "(Ljava/lang/String;I)Landroid/content/pm/ProviderInfo;",
                    &[JValue::Object(&auth), JValue::Int(0)],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            clear_exc(env)?;
            Ok(!info.is_null())
        })
    }

    pub fn call(app: &tauri::AppHandle, method: &str, args: &str) -> Result<String, String> {
        let method = method.to_string();
        let args = args.to_string();
        with_ctx(app, move |env, act| {
            let resolver = env
                .call_method(
                    act,
                    "getContentResolver",
                    "()Landroid/content/ContentResolver;",
                    &[],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            clear_exc(env)?;
            let uri_str = env
                .new_string(format!("content://{AUTHORITY}"))
                .map_err(|e| e.to_string())?;
            let uri = env
                .call_static_method(
                    "android/net/Uri",
                    "parse",
                    "(Ljava/lang/String;)Landroid/net/Uri;",
                    &[JValue::Object(&uri_str)],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            clear_exc(env)?;
            let bundle = env
                .new_object("android/os/Bundle", "()V", &[])
                .map_err(|e| e.to_string())?;
            let key = env.new_string("json").map_err(|e| e.to_string())?;
            let val = env.new_string(&args).map_err(|e| e.to_string())?;
            env.call_method(
                &bundle,
                "putString",
                "(Ljava/lang/String;Ljava/lang/String;)V",
                &[JValue::Object(&key), JValue::Object(&val)],
            )
            .map_err(|e| e.to_string())?;
            clear_exc(env)?;
            let m = env.new_string(&method).map_err(|e| e.to_string())?;
            let out = env
                .call_method(
                    &resolver,
                    "call",
                    "(Landroid/net/Uri;Ljava/lang/String;Ljava/lang/String;Landroid/os/Bundle;)Landroid/os/Bundle;",
                    &[
                        JValue::Object(&uri),
                        JValue::Object(&m),
                        JValue::Object(&JObject::null()),
                        JValue::Object(&bundle),
                    ],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            clear_exc(env)?;
            if out.is_null() {
                return Err("Κενό αποτέλεσμα από το Intranet (άδειο φίλτρο).".into());
            }
            let js = env
                .call_method(
                    &out,
                    "getString",
                    "(Ljava/lang/String;)Ljava/lang/String;",
                    &[JValue::Object(&key)],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            clear_exc(env)?;
            if js.is_null() {
                return Ok("null".into());
            }
            let s: String = env
                .get_string(&JString::from(js))
                .map_err(|e| e.to_string())?
                .into();
            Ok(s)
        })
    }
}

/// Provider present? False everywhere except Android with the Intranet app.
#[tauri::command]
pub fn intranet_detect(app: tauri::AppHandle) -> bool {
    #[cfg(target_os = "android")]
    {
        android::detect(&app).unwrap_or(false)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, AUTHORITY);
        false
    }
}

/// Raw bridge `call(method, argsJson)` -> response JSON string.
/// Methods: handshake, categories, artists, videos, audio, item, report, endSession.
#[tauri::command]
pub fn intranet_call(
    app: tauri::AppHandle,
    method: String,
    args: String,
) -> Result<String, String> {
    #[cfg(target_os = "android")]
    {
        android::call(&app, &method, &args)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, method, args, AUTHORITY);
        Err("Το Intranet bridge υπάρχει μόνο σε Android.".into())
    }
}
