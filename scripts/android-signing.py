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
# Inject INSIDE the main build script: type-safe Kotlin DSL accessors exist
# only there. An applied .gradle.kts script has no `android` accessor, which
# made Gradle fail with "Unresolved reference: android". AGP pre-creates the
# release buildType. We must NOT emit a second `buildTypes {` block: the Tauri
# CLI scans the FIRST such block for getByName("debug") and aborts if absent.
# configureEach touches the existing release type without a new block.
inject = (
    '    signingConfigs {\n'
    '        create("releaseKeystore") {\n'
    '            storeFile = file("release.keystore")\n'
    '            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")\n'
    '            keyAlias = System.getenv("ANDROID_KEY_ALIAS")\n'
    '            keyPassword = System.getenv("ANDROID_KEY_PASSWORD")\n'
    '        }\n'
    '    }\n'
    '    buildTypes.configureEach {\n'
    '        if (name == "release") {\n'
    '            signingConfig = signingConfigs.getByName("releaseKeystore")\n'
    '        }\n'
    '    }\n'
)
# The Tauri CLI aborts unless a getByName("debug") entry exists in the
# template's buildTypes block; guarantee it without touching anything else.
if 'getByName("debug")' not in t:
    m2 = re.search(r"buildTypes\s*\{", t)
    if m2:
        t = t[: m2.end()] + '\n        getByName("debug") { }\n' + t[m2.end():]
if "releaseKeystore" not in t:
    m = re.search(r"^android\s*\{", t, re.M)
    if not m:
        sys.exit("android-signing: no android block in build.gradle.kts (fail closed)")
    t = t[: m.end()] + "\n" + inject + t[m.end():]
    g.write_text(t, encoding="utf-8")
print("android-signing: release signing injected into main build script")
