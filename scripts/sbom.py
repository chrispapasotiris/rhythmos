#!/usr/bin/env python3
"""Merged CycloneDX 1.5 SBOM for a release (offline, deterministic).

Sources: src-tauri/Cargo.lock (Rust deps) + ui/vendor/LICENSES.md (vendored JS).
One merged SBOM per release — no partial SBOMs are published.
"""
import json
import pathlib
import re
import sys
import uuid
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent


def cargo_components():
    lock = ROOT / "src-tauri" / "Cargo.lock"
    comps = []
    if not lock.exists():
        return comps
    for m in re.finditer(r'\[\[package\]\]\nname = "([^"]+)"\nversion = "([^"]+)"', lock.read_text(encoding="utf-8")):
        name, ver = m.groups()
        comps.append({
            "type": "library", "name": name, "version": ver,
            "purl": f"pkg:cargo/{name}@{ver}",
        })
    return comps


def vendor_components():
    lic = ROOT / "ui" / "vendor" / "LICENSES.md"
    comps = []
    if not lic.exists():
        return comps
    for line in lic.read_text(encoding="utf-8").splitlines():
        m = re.match(r"\|\s*([\w.\-]+\.js)\s*\|\s*([\d.]+)\s*\|\s*([\w.\-]+)\s*\|", line)
        if m:
            fname, ver, license_id = m.groups()
            comps.append({
                "type": "library", "name": fname, "version": ver,
                "licenses": [{"license": {"id": license_id}}],
                "purl": f"pkg:generic/{fname}@{ver}",
            })
    return comps


def main():
    out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist" / "SBOM.cdx.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    comps = cargo_components() + vendor_components()
    sbom = {
        "bomFormat": "CycloneDX", "specVersion": "1.5",
        "serialNumber": "urn:uuid:" + str(uuid.uuid5(uuid.NAMESPACE_URL, "rhythmos:" + ",".join(c["purl"] for c in comps))),
        "version": 1,
        "metadata": {
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "component": {"type": "application", "name": "rhythmos", "version": "3.0.0"},
        },
        "components": comps,
    }
    out.write_text(json.dumps(sbom, indent=2), encoding="utf-8")
    print(f"SBOM: {out} ({len(comps)} components)")


if __name__ == "__main__":
    main()
