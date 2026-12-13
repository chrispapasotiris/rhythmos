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
pub(crate) mod android {
    use jni::objects::{JObject, JString, JValue};
    use jni::JNIEnv;

    const AUTHORITY: &str = "app.intranet.mobile.bridge";

    /// Clear any pending Java exception; SecurityException gets the contract message.
    pub(crate) fn exc(env: &mut JNIEnv) -> Result<(), String> {
        if env.exception_check().unwrap_or(false) {
            let sec = env
                .exception_occurred()
                .ok()
                .map(|e| {
                    env.is_instance_of(&e, "java/lang/SecurityException")
                        .unwrap_or(false)
                })
                .unwrap_or(false);
            let _ = env.exception_clear();
            return Err(if sec {
                "SecurityException: απαιτείται ίδια υπογραφή APK και στις δύο εφαρμογές.".into()
            } else {
                "Σφάλμα Java κατά την κλήση του Intranet bridge.".into()
            });
        }
        Ok(())
    }

    /// Attach this thread to the JVM tao already initialised (ndk-context) and
    /// hand the Activity jobject to the closure as a plain android.content.Context.
    pub(crate) fn with_env<T, F>(f: F) -> Result<T, String>
    where
        F: FnOnce(&mut JNIEnv, &JObject) -> Result<T, String>,
    {
        let ctx = ndk_context::android_context();
        if ctx.vm().is_null() || ctx.context().is_null() {
            return Err("Το Android context δεν είναι διαθέσιμο — το Intranet μένει κρυφό.".into());
        }
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }.map_err(|e| e.to_string())?;
        let mut env = vm
            .attach_current_thread_permanently()
            .map_err(|e| e.to_string())?;
        let act = unsafe { JObject::from_raw(ctx.context().cast()) };
        let r = f(&mut env, &act);
        let _ = exc(&mut env);
        r
    }

    pub fn detect() -> Result<bool, String> {
        with_env(|env, act| {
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
            exc(env)?;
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
            exc(env)?;
            Ok(!info.is_null())
        })
    }

    /// Range-read a borrowed stream/art URI through its FileDescriptor.
    /// Bytes transit memory only — nothing is copied to disk (bridge contract).
    pub fn read_media(
        id: &str,
        kind: &str,
        offset: u64,
        len: usize,
    ) -> Result<(Vec<u8>, u64), String> {
        with_env(|env, act| {
            let uri_s = env
                .new_string(format!("content://{AUTHORITY}/{kind}/{id}"))
                .map_err(|e| e.to_string())?;
            let uri = env
                .call_static_method(
                    "android/net/Uri",
                    "parse",
                    "(Ljava/lang/String;)Landroid/net/Uri;",
                    &[JValue::Object(&uri_s)],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            exc(env)?;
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
            exc(env)?;
            let mode = env.new_string("r").map_err(|e| e.to_string())?;
            let pfd = env
                .call_method(
                    &resolver,
                    "openFileDescriptor",
                    "(Landroid/net/Uri;Ljava/lang/String;)Landroid/os/ParcelFileDescriptor;",
                    &[JValue::Object(&uri), JValue::Object(&mode)],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            exc(env)?;
            if pfd.is_null() {
                return Err("Το Intranet δεν έδωσε descriptor για το ρεύμα.".into());
            }
            let total = env
                .call_method(&pfd, "getStatSize", "()J", &[])
                .map_err(|e| e.to_string())?
                .j()
                .map_err(|e| e.to_string())? as u64;
            exc(env)?;
            let fd = env
                .call_method(&pfd, "getFileDescriptor", "()Ljava/io/FileDescriptor;", &[])
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            exc(env)?;
            let fis = env
                .new_object(
                    "java/io/FileInputStream",
                    "(Ljava/io/FileDescriptor;)V",
                    &[JValue::Object(&fd)],
                )
                .map_err(|e| e.to_string())?;
            exc(env)?;
            let mut left = offset;
            while left > 0 {
                let step = left.min(1 << 20) as i64;
                let skipped = env
                    .call_method(&fis, "skip", "(J)J", &[JValue::Long(step)])
                    .map_err(|e| e.to_string())?
                    .j()
                    .map_err(|e| e.to_string())?;
                exc(env)?;
                if skipped <= 0 {
                    break;
                }
                left -= skipped as u64;
            }
            let want = len.min(2 * 1024 * 1024) as i32;
            let buf = env.new_byte_array(want).map_err(|e| e.to_string())?;
            let got = env
                .call_method(&fis, "read", "([B)I", &[JValue::Object(&buf)])
                .map_err(|e| e.to_string())?
                .i()
                .map_err(|e| e.to_string())?;
            exc(env)?;
            let _ = env.call_method(&fis, "close", "()V", &[]);
            let _ = env.call_method(&pfd, "close", "()V", &[]);
            let _ = exc(env);
            if got <= 0 {
                return Ok((Vec::new(), total));
            }
            let mut tmp = vec![0i8; got as usize];
            env.get_byte_array_region(&buf, 0, &mut tmp)
                .map_err(|e| e.to_string())?;
            exc(env)?;
            let v: Vec<u8> = tmp.iter().map(|&b| b as u8).collect();
            Ok((v, total))
        })
    }

    pub fn call(method: &str, args: &str) -> Result<String, String> {
        with_env(|env, act| {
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
            exc(env)?;
            let bundle = env
                .new_object("android/os/Bundle", "()V", &[])
                .map_err(|e| e.to_string())?;
            let key = env.new_string("json").map_err(|e| e.to_string())?;
            let val = env.new_string(args).map_err(|e| e.to_string())?;
            env.call_method(
                &bundle,
                "putString",
                "(Ljava/lang/String;Ljava/lang/String;)V",
                &[JValue::Object(&key), JValue::Object(&val)],
            )
            .map_err(|e| e.to_string())?;
            exc(env)?;
            let auth = env.new_string(AUTHORITY).map_err(|e| e.to_string())?;
            let m = env.new_string(method).map_err(|e| e.to_string())?;
            let out = env
                .call_method(
                    &resolver,
                    "call",
                    "(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Landroid/os/Bundle;)Landroid/os/Bundle;",
                    &[
                        JValue::Object(&auth),
                        JValue::Object(&m),
                        JValue::Object(&JObject::null()),
                        JValue::Object(&bundle),
                    ],
                )
                .map_err(|e| e.to_string())?
                .l()
                .map_err(|e| e.to_string())?;
            exc(env)?;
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
            exc(env)?;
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

/// Range read for the rhmedia:// protocol (Android only).
pub fn media_range(
    id: &str,
    kind: &str,
    offset: u64,
    len: usize,
) -> Result<(Vec<u8>, u64), String> {
    #[cfg(target_os = "android")]
    {
        android::read_media(id, kind, offset, len)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (id, kind, offset, len);
        Err("Τα δανεικά ρεύματα υπάρχουν μόνο στο Android με το Intranet.".into())
    }
}

/// Provider present? False everywhere except Android with the Intranet app.
#[tauri::command]
pub fn intranet_detect() -> bool {
    #[cfg(target_os = "android")]
    {
        let _ = AUTHORITY;
        android::detect().unwrap_or(false)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = AUTHORITY;
        false
    }
}

/// Raw bridge `call(method, argsJson)` -> response JSON string.
/// Methods: handshake, categories, artists, videos, audio, item, report, endSession.
#[tauri::command]
pub fn intranet_call(method: String, args: String) -> Result<String, String> {
    #[cfg(target_os = "android")]
    {
        let _ = AUTHORITY;
        android::call(&method, &args)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (method, args, AUTHORITY);
        Err("Το Intranet bridge υπάρχει μόνο σε Android.".into())
    }
}
