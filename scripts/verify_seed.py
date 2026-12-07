#!/usr/bin/env python3
"""Check that a candidate seed matches the pinned updater public key.

Usage:  RHYTHMOS_SIGN_SEED=<base64> python3 scripts/verify_seed.py
   or:  python3 scripts/verify_seed.py --seed-file ~/rhythmos-seed.b64
Prints MATCH / MISMATCH; never prints the seed itself.
"""
import argparse
import base64
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ed25519  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--seed-file", default=None)
a = ap.parse_args()
b64 = os.environ.get("RHYTHMOS_SIGN_SEED", "")
if a.seed_file:
    b64 = pathlib.Path(a.seed_file).read_text(encoding="utf-8").strip()
if not b64:
    sys.exit("no seed given (env RHYTHMOS_SIGN_SEED or --seed-file)")
pub_path = pathlib.Path(__file__).resolve().parents[1] / "src-tauri" / "keys" / "updater.pub"
pinned = pub_path.read_text(encoding="utf-8").strip()
try:
    raw = base64.b64decode(b64)
except Exception as e:
    sys.exit("seed not valid base64: %s" % e)
if len(raw) != 32:
    sys.exit("decoded %d bytes — not a 32-byte ed25519 seed. Note: ~/ks.b64 is the "
             "ANDROID keystore (a different secret); the updater seed is a separate "
             "44-character base64 string." % len(raw))
try:
    derived = base64.b64encode(ed25519.publickey(raw)).decode()
except Exception as e:
    sys.exit("seed invalid: %s" % e)
if derived == pinned:
    print("MATCH: this seed signs for the pinned updater.pub — store it as RHYTHMOS_SIGN_SEED in the PRIVATE repo.")
else:
    print("MISMATCH: this seed belongs to a different keypair.")
    print("pinned :", pinned)
    print("derived:", derived)
    sys.exit(2)
