#!/usr/bin/env python3
"""Pin GitHub Actions uses: tags -> commit SHAs (supply-chain rule).

Run once after cloning, and after adding any new action:
  python3 scripts/pin-actions.py
Rewrites .github/workflows/*.yml replacing `uses: owner/repo@tag` with
`uses: owner/repo@<sha> # tag`. Requires network access to api.github.com.
"""
import json
import pathlib
import re
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = {}


def sha_for(repo, ref):
    key = (repo, ref)
    if key in CACHE:
        return CACHE[key]
    url = f"https://api.github.com/repos/{repo}/commits/{ref}"
    req = urllib.request.Request(url, headers={"User-Agent": "rhythmos-pin", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        sha = json.load(r)["sha"]
    CACHE[key] = sha
    return sha


def main():
    changed = 0
    for wf in sorted((ROOT / ".github" / "workflows").glob("*.yml")):
        text = wf.read_text(encoding="utf-8")

        def sub(m):
            nonlocal changed
            repo, ref = m.group(1), m.group(2)
            if re.fullmatch(r"[0-9a-f]{40}", ref):
                return m.group(0)
            sha = sha_for(repo, ref)
            changed += 1
            return f"uses: {repo}@{sha} # {ref}"

        new = re.sub(r"uses:\s*([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)@([^\s#]+)", sub, text)
        if new != text:
            wf.write_text(new, encoding="utf-8")
            print("pinned", wf.name)
    print(f"{changed} action(s) pinned to commit SHA")


if __name__ == "__main__":
    main()
