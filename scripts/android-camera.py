#!/usr/bin/env python3
"""Post-`tauri android init`: grant the WebView a real camera path.

1) AndroidManifest.xml: add android.permission.CAMERA (fail closed if the
   manifest layout is unrecognised - a scanner without permission is broken).
2) MainActivity.kt: request the runtime permission once at startup using plain
   framework APIs (no androidx dependency). The camera itself still opens ONLY
   after the user's explicit consent press inside the app; this prompt merely
   makes the OS grant possible. Graceful notice if the template changes.
"""
import pathlib
import re
import sys

root = pathlib.Path("src-tauri/gen/android/app/src/main")
man = root / "AndroidManifest.xml"
if not man.is_file():
    sys.exit("android-camera: AndroidManifest.xml missing (run tauri android init first)")
t = man.read_text(encoding="utf-8")
if "android.permission.CAMERA" not in t:
    m = re.search(r"<manifest[^>]*>", t)
    if not m:
        sys.exit("android-camera: unrecognised manifest layout (fail closed)")
    t = t[: m.end()] + '\n    <uses-permission android:name="android.permission.CAMERA" />' + t[m.end():]
    man.write_text(t, encoding="utf-8")
    print("android-camera: CAMERA permission added to manifest")

kt = next(root.glob("java/**/MainActivity.kt"), None) or next(root.glob("kotlin/**/MainActivity.kt"), None)
if kt is None:
    print("::notice::android-camera: MainActivity.kt not found - runtime prompt skipped")
    sys.exit(0)
k = kt.read_text(encoding="utf-8")
if "permission.CAMERA" not in k:
    anchor = "super.onCreate(savedInstanceState)"
    if anchor in k:
        inject = (
            anchor
            + "\n    if (checkSelfPermission(android.Manifest.permission.CAMERA) != android.content.pm.PackageManager.PERMISSION_GRANTED) {"
            + "\n      requestPermissions(arrayOf(android.Manifest.permission.CAMERA), 4201)"
            + "\n    }"
        )
        k = k.replace(anchor, inject, 1)
        kt.write_text(k, encoding="utf-8")
        print("android-camera: runtime CAMERA request added to MainActivity")
    else:
        print("::notice::android-camera: onCreate anchor missing - runtime prompt skipped")
