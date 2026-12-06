#!/usr/bin/env python3
"""Inject release signing into the CI-generated gen/android project.

The keystore arrives ONLY as a CI secret (base64). It is written into the
CI-generated tree (never committed) and referenced from build.gradle.kts via
environment variables, so no password ever lands in the repo or in logs.
Fail-closed: missing env => non-zero exit, no debug-signed release.
"""
import base64
import os
import pathlib
import re
import sys

root = pathlib.Path("src-tauri/gen/android")
app = root / "app"
ks = os.environ.get("ANDROID_KEYSTORE_BASE64", "")
pw = os.environ.get("ANDROID_KEYSTORE_PASSWORD", "")
alias = os.environ.get("ANDROID_KEY_ALIAS", "")
kpw = os.environ.get("ANDROID_KEY_PASSWORD", "")
if not ks or not pw or not alias or not kpw:
    sys.exit("android-signing: missing keystore env (fail closed)")
if not app.is_dir():
    sys.exit("android-signing: gen/android/app missing (run tauri android init first)")

(app / "release.keystore").write_bytes(base64.b64decode(ks))
g = app / "build.gradle.kts"
t = g.read_text(encoding="utf-8")
# Layout-independent: an applied script configures signing on whatever
# buildTypes layout the Tauri template generates.
(app / "signing.gradle.kts").write_text(
    'android {\n'
    '    signingConfigs {\n'
    '        create("releaseKeystore") {\n'
    '            storeFile = file("release.keystore")\n'
    '            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")\n'
    '            keyAlias = System.getenv("ANDROID_KEY_ALIAS")\n'
    '            keyPassword = System.getenv("ANDROID_KEY_PASSWORD")\n'
    '        }\n'
    '    }\n'
    '    buildTypes {\n'
    '        getByName("release") {\n'
    '            signingConfig = signingConfigs.getByName("releaseKeystore")\n'
    '        }\n'
    '    }\n'
    '}\n',
    encoding="utf-8",
)
if 'apply(from = "signing.gradle.kts")' not in t:
    t = t.rstrip() + '\n\napply(from = "signing.gradle.kts")\n'
    g.write_text(t, encoding="utf-8")
print("android-signing: release signing injected via apply(from)")
