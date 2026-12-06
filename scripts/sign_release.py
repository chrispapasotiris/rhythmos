#!/usr/bin/env python3
"""Sign release artifacts + build per-platform update manifests.

Usage:
  RHYTHMOS_SIGN_SEED=<base64 seed> python3 scripts/sign_release.py \
      --version 3.1.0 --url-base https://github.com/YOU/rhythmos/releases/download/v3.1.0 \
      --notes "…" --out dist/ dist/rhythmos_3.1.0_amd64.deb dist/Rhythmos_3.1.0_x64-setup.exe …

Produces, in --out:
  latest-linux.json / latest-windows.json / latest-android.json  (signed)
  SHA256SUMS covering every artifact AND every manifest

The signature covers exactly: "rhythmos-update-v1\\n{version}\\n{url}\\n{sha256}"
(the same bytes the Rust updater verifies). Fail-closed: missing key => abort.
"""
import argparse
import base64
import hashlib
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ed25519

PLATFORM = {".deb": "linux", ".exe": "windows", ".apk": "android", ".msi": "windows"}


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", required=True)
    ap.add_argument("--url-base", required=True)
    ap.add_argument("--notes", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--key-file", default=None)
    ap.add_argument("artifacts", nargs="+")
    a = ap.parse_args()

    seed_b64 = os.environ.get("RHYTHMOS_SIGN_SEED")
    if a.key_file:
        seed_b64 = pathlib.Path(a.key_file).read_text().strip()
    if not seed_b64:
        sys.exit("ABORT: no signing key (RHYTHMOS_SIGN_SEED or --key-file). Never ship unsigned.")
    seed = base64.b64decode(seed_b64)
    pub = ed25519.publickey(seed)

    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    sums = []
    seen = set()
    for art in a.artifacts:
        p = pathlib.Path(art)
        plat = PLATFORM.get(p.suffix.lower())
        if not plat:
            sys.exit(f"ABORT: unknown artifact type: {p.name}")
        if plat in seen:
            sys.exit(f"ABORT: two artifacts for platform {plat}")
        seen.add(plat)
        digest = sha256_file(p)
        url = a.url_base.rstrip("/") + "/" + p.name
        payload = f"rhythmos-update-v1\n{a.version}\n{url}\n{digest}".encode()
        sig = ed25519.signature(payload, seed, pub)
        manifest = {
            "version": a.version,
            "notes": a.notes,
            "url": url,
            "sha256": digest,
            "signature": base64.b64encode(sig).decode(),
        }
        # self-check before writing: verify with the public half
        assert ed25519.checkvalid(sig, payload, pub), "self-verify failed"
        mp = out / f"latest-{plat}.json"
        import json
        mp.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        sums.append((p.name, digest))
        sums.append((mp.name, sha256_file(mp)))
        print(f"signed {plat}: {p.name} -> {mp.name}")
    (out / "SHA256SUMS").write_text(
        "".join(f"{d}  {n}\n" for n, d in sums), encoding="utf-8"
    )
    print("wrote", out / "SHA256SUMS")


if __name__ == "__main__":
    main()
