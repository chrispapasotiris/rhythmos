#!/usr/bin/env bash
# Ρυθμός — promote a stable dev tag to the PUBLIC repo.
#
#   scripts/promote.sh <dev-tag> <path-to-public-repo-working-copy>
#
# Guarantees:
# - never deletes or replaces the public repo's .git
# - never copies dev history, agent notes, or build junk
# - runs tests + full-history secret scan on BOTH repos before touching public
# - stops and asks about audio licensing before any public push
#
# After this script: push the public repo, then CI builds/signs/publishes the
# release (see .github/workflows/release.yml).
set -euo pipefail

TAG="${1:?usage: promote.sh <dev-tag> <public-repo-path>}"
PUB="${2:?usage: promote.sh <dev-tag> <public-repo-path>}"
DEV="$(cd "$(dirname "$0")/.." && pwd)"

cd "$DEV"
git rev-parse -q --verify "refs/tags/$TAG" >/dev/null || { echo "ABORT: tag $TAG not found in dev"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "ABORT: dev working tree not clean"; exit 1; }
[ -d "$PUB/.git" ] || { echo "ABORT: $PUB is not a git working copy (clone the public repo first)"; exit 1; }

echo "== tests (dev) =="
node tests/ui/run.mjs
python3 scripts/ed25519.py test
if command -v cargo >/dev/null 2>&1; then
  (cd src-tauri && cargo test --quiet)
else
  echo "NOTE: cargo not present here — Rust tests must pass in CI before release."
fi

echo "== secret scan: FULL history, both repos =="
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks detect --source "$DEV" --redact -v || { echo "ABORT: secrets in dev history — ROTATE, do not just hide"; exit 1; }
  gitleaks detect --source "$PUB" --redact -v || { echo "ABORT: secrets in public history — ROTATE"; exit 1; }
else
  echo "ABORT: gitleaks not installed. Install it; scanning is not optional."; exit 1
fi

echo "== audio licensing gate =="
for f in forest.mp3 satie.mp3 ambient.mp3; do
  if [ -f "$DEV/ui/audio/$f" ]; then
    grep -q "^$f" "$DEV/ui/audio/README.md" || {
      echo "ABORT: $f present but no provenance line in ui/audio/README.md"; exit 1; }
  fi
done
read -r -p "Have you confirmed redistribution rights for every audio file going public? [yes/N] " ok
[ "$ok" = "yes" ] || { echo "ABORT: licensing not confirmed"; exit 1; }

echo "== clean snapshot of $TAG (no history, no junk) =="
SNAP="$(mktemp -d)"
git archive "$TAG" | tar -x -C "$SNAP"
rm -rf "$SNAP/src-tauri/target" "$SNAP/node_modules" 2>/dev/null || true

echo "== copy into public working copy (preserving .git) =="
# cp -a over existing files; never remove $PUB/.git
cp -a "$SNAP/." "$PUB/"
rm -rf "$SNAP"

cd "$PUB"
git add -A
git commit -m "stable: $TAG" || { echo "nothing to commit"; }
git tag -a "$TAG" -m "stable $TAG" 2>/dev/null || echo "tag $TAG already exists in public"
echo
echo "DONE locally. Next:"
echo "  git push origin main --tags        # public repo"
echo "  CI builds + signs + publishes the release (release.yml)"
echo "Remember: clones are irreversible. If anything leaked, ROTATE keys."
