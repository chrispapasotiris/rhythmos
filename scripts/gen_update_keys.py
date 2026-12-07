#!/usr/bin/env python3
"""One-time updater keypair generation (run LOCALLY, never in CI).

Writes the base64 ed25519 PUBLIC key to src-tauri/keys/updater.pub (committed,
pinned into the binary) and prints the base64 SEED exactly once. Store the seed
ONLY as the private repo's Actions secret RHYTHMOS_SIGN_SEED, plus an offline
backup. The seed must never be committed, logged by CI, or shipped.
Refuses to overwrite an existing real public key (anti key-swap).
"""
import argparse
import base64
import pathlib
import secrets
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ed25519  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--seed-out", default=None,
                help="write the seed base64 to this file (chmod 600) instead of stdout")
ap.add_argument("--force-rotate", action="store_true",
                help="ONLY safe while no release has ever been published (no installed base verifies the old key)")
a = ap.parse_args()

pub_path = pathlib.Path(__file__).resolve().parents[1] / "src-tauri" / "keys" / "updater.pub"
old = pub_path.read_text(encoding="utf-8").strip() if pub_path.exists() else ""
if old and not old.startswith("REPLACE_WITH"):
    if not a.force_rotate:
        sys.exit("ABORT: updater.pub already holds a real key. First try to recover the "
                 "matching seed (scripts/verify_seed.py). Rotate with --force-rotate ONLY "
                 "while no release has ever been published; once installers exist, rotation "
                 "is a deliberate migration (old installers verify against the old key).")
    print("WARNING: rotating updater key. Safe only because no release has been published yet.")

seed = secrets.token_bytes(32)
pub = ed25519.publickey(seed)
pub_path.parent.mkdir(parents=True, exist_ok=True)
pub_path.write_text(base64.b64encode(pub).decode() + "\n", encoding="utf-8")

# self-check: a signature made with the seed must verify under the pinned pub
msg = b"rhythmos-update-v1\n0.0.0\nhttps://example.invalid/a\n" + b"0" * 64
sig = ed25519.signature(msg, seed, pub)
ed25519.checkvalid(sig, msg, pub)

print("public key pinned to:", pub_path)
seed_b64 = base64.b64encode(seed).decode()
if a.seed_out:
    sp = pathlib.Path(a.seed_out).expanduser()
    sp.write_text(seed_b64 + "\n", encoding="utf-8")
    sp.chmod(0o600)
    print("seed written to:", sp, "(chmod 600, 44 chars + newline).")
    print("Copy the single line from that file; after storing the secret run: shred -u", sp)
else:
    print()
    print("=== RHYTHMOS_SIGN_SEED (base64) — copy NOW into the PRIVATE repo secret ===")
    print(seed_b64)
    print("=== keep an offline backup; never commit this value ===")
    print("(the === lines are banners, NOT part of the value; the value is the single")
    print(" 44-character line between them, ending in one '=')")
