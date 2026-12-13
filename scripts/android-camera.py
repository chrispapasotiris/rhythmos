#!/usr/bin/env python3
"""Post-init Android patches (idempotent, run after `tauri android init`):
1) Manifest: CAMERA + REQUEST_INSTALL_PACKAGES permissions. The runtime CAMERA
   prompt is NEVER requested at startup — only when a tool actually opens the
   camera (webview getUserMedia -> OS prompt at that moment).
2) FileProvider so the verified update APK can be handed to the system installer.
3) res/xml/rh_file_paths.xml backing the provider.
4) App label under the launcher icon = «Ρυθμός».
5) androidx.core dependency (FileProvider) in app build.gradle.kts.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GEN = ROOT / "src-tauri" / "gen" / "android"
man = GEN / "app" / "src" / "main" / "AndroidManifest.xml"
if not man.exists():
    print("::error::android-post: AndroidManifest.xml missing")
    sys.exit(1)
t = man.read_text(encoding="utf-8")
for perm in ("android.permission.CAMERA", "android.permission.REQUEST_INSTALL_PACKAGES"):
    if perm not in t:
        m = re.search(r"<manifest[^>]*>", t)
        t = t[: m.end()] + '\n    <uses-permission android:name="' + perm + '" />' + t[m.end():]
        print("android-post: " + perm + " added")
if "androidx.core.content.FileProvider" not in t:
    m = re.search(r"<application[^>]*>", t)
    prov = (
        '\n        <provider'
        '\n            android:name="androidx.core.content.FileProvider"'
        '\n            android:authorities="${applicationId}.fileprovider"'
        '\n            android:exported="false"'
        '\n            android:grantUriPermissions="true">'
        '\n            <meta-data'
        '\n                android:name="android.support.FILE_PROVIDER_PATHS"'
        '\n                android:resource="@xml/rh_file_paths" />'
        '\n        </provider>'
    )
    t = t[: m.end()] + prov + t[m.end():]
    print("android-post: FileProvider added")
man.write_text(t, encoding="utf-8")
t = man.read_text(encoding="utf-8")
t2 = re.sub(r'android:label="(?!@)[^"]*"', 'android:label="@string/app_name"', t)
if t2 != t:
    man.write_text(t2, encoding="utf-8")
    print("android-post: literal android:label -> @string/app_name")

# Προσανατολισμός: ΑΚΟΛΟΥΘΕΙ τη ρύθμιση του κινητού (κλείδωμα portrait ή auto-rotate).
# unspecified = αποφασίζει το σύστημα· καμία επιβολή από την εφαρμογή.
t = man.read_text(encoding="utf-8")
if "android:screenOrientation=" in t:
    t2 = re.sub(r'android:screenOrientation="[^"]*"', 'android:screenOrientation="unspecified"', t)
else:
    t2 = re.sub(r'(<activity\b[^>]*?)(/?>)', r'\1 android:screenOrientation="unspecified"\2', t, count=1)
if t2 != t:
    t = t2
    print("android-post: screenOrientation=unspecified (follows system rotation setting)")
NEED = "orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden|keyboard|uiMode|locale"
m = re.search(r"<activity\b[^>]*>", t)
if m:
    tag = m.group(0)
    cm = re.search(r'android:configChanges="([^"]*)"', tag)
    if cm:
        have = set(cm.group(1).split("|"))
        missing = [x for x in NEED.split("|") if x not in have]
        if missing:
            tag2 = tag.replace(cm.group(0), 'android:configChanges="' + cm.group(1) + "|" + "|".join(missing) + '"')
            t = t.replace(tag, tag2, 1)
            print("android-post: configChanges += " + "|".join(missing))
    else:
        tag2 = tag[:-1] + ' android:configChanges="' + NEED + '">'
        t = t.replace(tag, tag2, 1)
        print("android-post: configChanges added (no activity recreate on rotate)")
man.write_text(t, encoding="utf-8")

xml = GEN / "app" / "src" / "main" / "res" / "xml"
xml.mkdir(parents=True, exist_ok=True)
(xml / "rh_file_paths.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<paths>\n    <root-path name="rh_root" path="." />\n</paths>\n',
    encoding="utf-8",
)

strings = GEN / "app" / "src" / "main" / "res" / "values" / "strings.xml"
if strings.exists():
    s = strings.read_text(encoding="utf-8")
    s2 = re.sub(r'(<string name="app_name">)[^<]*(</string>)', r'\1Ρυθμός\2', s)
    if 'name="app_name"' not in s2:
        s2 = s2.replace('</resources>', '    <string name="app_name">Ρυθμός</string>\n</resources>')
    if s2 != s:
        strings.write_text(s2, encoding="utf-8")
        print("android-post: app label = Ρυθμός")
else:
    strings.parent.mkdir(parents=True, exist_ok=True)
    strings.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">Ρυθμός</string>\n</resources>\n',
        encoding="utf-8",
    )
    print("android-post: strings.xml created with label Ρυθμός")

gradle = GEN / "app" / "build.gradle.kts"
if gradle.exists():
    g = gradle.read_text(encoding="utf-8")
    if "androidx.core:core" not in g:
        m = re.search(r"dependencies\s*\{", g)
        if m:
            g = g[: m.end()] + '\n    implementation("androidx.core:core:1.13.1")' + g[m.end():]
            gradle.write_text(g, encoding="utf-8")
            print("android-post: androidx.core dependency added")
print("android-post: done (no startup camera request)")
