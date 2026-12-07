#!/usr/bin/env python3
"""Post-publish consistency check: every SHA256SUMS line must match a real
release asset, and no partial SBOMs / intermediates may be published.

Usage: GITHUB_REPOSITORY=owner/repo TAG=v3.0.0 python3 scripts/post_publish_check.py dist/SHA256SUMS
Requires GH_TOKEN (gh api via urllib against api.github.com).
"""
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request


def main():
    sums = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "dist/SHA256SUMS")
    repo = os.environ["GITHUB_REPOSITORY"]
    tag = os.environ["TAG"]
    token = os.environ.get("GH_TOKEN", "")
    headers = {
        "User-Agent": "rhythmos-postpublish",
        "Accept": "application/vnd.github+json",
        **({"Authorization": f"Bearer {token}"} if token else {}),
    }
    url = f"https://api.github.com/repos/{repo}/releases/tags/{tag}"
    rel = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
                rel = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code != 404 or attempt == 3:
                raise
            time.sleep(5)
    if rel is None:
        # fallback: scan the release list (tag endpoint can lag / tag object absent)
        list_url = f"https://api.github.com/repos/{repo}/releases?per_page=100"
        with urllib.request.urlopen(urllib.request.Request(list_url, headers=headers), timeout=30) as r:
            for cand in json.load(r):
                if cand.get("tag_name") == tag:
                    rel = cand
                    break
    if rel is None:
        sys.exit(f"post-publish: release {tag} not found in {repo}")
    assets = {a["name"] for a in rel.get("assets", [])}
    problems = []
    for line in sums.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        m = re.match(r"^([a-fA-F0-9]{64})\s+\*?(.+)$", line)
        if not m:
            problems.append(f"bad sums line: {line}")
            continue
        name = m.group(2).strip()
        if name not in assets:
            problems.append(f"sums references missing asset: {name}")
    for bad in assets:
        if re.search(r"(partial|\.part|sbom-.*\.json|\.log)$", bad) or bad.startswith("sbom-"):
            problems.append(f"intermediate published: {bad}")
    sboms = [a for a in assets if a.endswith(".cdx.json")]
    if len(sboms) != 1:
        problems.append(f"expected exactly 1 merged SBOM, found {len(sboms)}")
    if problems:
        print("POST-PUBLISH CHECK FAILED:")
        for p in problems:
            print(" -", p)
        sys.exit(1)
    print(f"post-publish OK: {len(assets)} assets, sums consistent, 1 merged SBOM")


if __name__ == "__main__":
    main()
