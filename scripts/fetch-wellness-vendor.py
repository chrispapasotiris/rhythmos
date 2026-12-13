#!/usr/bin/env python3
"""ORTHO vision pack — build-time vendoring (desktop builds only).

Downloads pinned MediaPipe Tasks Vision runtime + models into
ui/wellness/vendor/ and writes a local SHA256.txt. The app NEVER fetches
these at runtime: no CDN fallback, no network from the wellness module.
Android builds skip this pack (phone camera is not used for posture).
"""
import hashlib
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent / "ui" / "wellness" / "vendor"
B = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14"
M = "https://storage.googleapis.com/mediapipe-models"
FILES = [
    (B + "/vision_bundle.mjs", "vision_bundle.mjs"),
    (B + "/wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.js"),
    (B + "/wasm/vision_wasm_internal.wasm", "wasm/vision_wasm_internal.wasm"),
    (B + "/wasm/vision_wasm_nosimd_internal.js", "wasm/vision_wasm_nosimd_internal.js"),
    (B + "/wasm/vision_wasm_nosimd_internal.wasm", "wasm/vision_wasm_nosimd_internal.wasm"),
    (M + "/face_landmarker/face_landmarker/float16/1/face_landmarker.task", "models/face_landmarker.task"),
    (M + "/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task", "models/pose_landmarker_lite.task"),
]


def main() -> int:
    ROOT.mkdir(parents=True, exist_ok=True)
    lines = []
    for url, rel in FILES:
        dst = ROOT / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if not dst.exists() or dst.stat().st_size == 0:
            print("fetch", rel)
            with urllib.request.urlopen(url, timeout=120) as r:
                dst.write_bytes(r.read())
        digest = hashlib.sha256(dst.read_bytes()).hexdigest()
        lines.append(f"{digest}  {rel}")
        print(f"  ok {rel} {dst.stat().st_size} B")
    (ROOT / "SHA256.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("vendor pack ready:", ROOT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
