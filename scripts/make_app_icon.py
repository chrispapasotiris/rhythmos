#!/usr/bin/env python3
"""Rhythmos app icon — petrol-blue clock, Google/Proton-inspired geometry.

Pure-python rasteriser (no PIL): SDF shapes, 2x supersampling, box downsample.
Emits every icon the Tauri bundle, the webview and Android adaptive icons need.
Run:  python3 scripts/make_app_icon.py
"""
import math
import pathlib
import struct
import zlib

ROOT = pathlib.Path(__file__).resolve().parents[1]

# --- palette: petrol family + warm white + amber accent -------------------
DEEP = (10, 85, 96)        # #0A5560
BRIGHT = (27, 147, 160)    # #1B93A0
GLOW = (64, 190, 201)      # #40BEC9
PAPER = (247, 243, 234)    # #F7F3EA
AMBER = (245, 184, 65)     # #F5B841


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def sd_round_rect(x, y, cx, cy, hw, hh, r):
    dx = abs(x - cx) - (hw - r)
    dy = abs(y - cy) - (hh - r)
    ax, ay = max(dx, 0.0), max(dy, 0.0)
    return math.hypot(ax, ay) + min(max(dx, dy), 0.0) - r


def sd_circle(x, y, cx, cy, r):
    return math.hypot(x - cx, y - cy) - r


def sd_capsule(x, y, ax, ay, bx, by, r):
    px, py = x - ax, y - ay
    bx_, by_ = bx - ax, by - ay
    h = max(0.0, min(1.0, (px * bx_ + py * by_) / (bx_ * bx_ + by_ * by_)))
    return math.hypot(px - bx_ * h, py - by_ * h) - r


def render(size, mode):
    """mode: 'legacy' full-bleed squircle | 'maskable' safe-zone | 'fg' transparent glyph | 'bg' gradient only"""
    S = size * 2
    px = bytearray(S * S * 4)
    c = S / 2.0
    glyph_scale = 0.78 if mode == 'maskable' else (0.62 if mode == 'fg' else 1.0)
    ring_r = 0.293 * S * glyph_scale
    ring_w = 0.082 * S * glyph_scale
    hand_w = 0.082 * S * glyph_scale
    hour_len = 0.166 * S * glyph_scale
    min_len = 0.234 * S * glyph_scale
    dot_r = 0.055 * S * glyph_scale
    ha = math.radians(-60)   # 10 o'clock
    ma = math.radians(60)    # 2 o'clock
    hx, hy = c + math.sin(ha) * hour_len, c - math.cos(ha) * hour_len
    mx, my = c + math.sin(ma) * min_len, c - math.cos(ma) * min_len
    corner = 0.22 * S
    for y in range(S):
        fy = y + 0.5
        for x in range(S):
            fx = x + 0.5
            a = 255
            if mode in ('legacy', 'maskable', 'bg'):
                d = sd_round_rect(fx, fy, c, c, S / 2, S / 2, corner if mode != 'bg' else 0)
                if d > 1.0:
                    continue
                a = 255 if d < -1.0 else int(255 * (0.5 - d / 2.0))
                t = (fx + fy) / (2.0 * S)
                col = lerp(DEEP, BRIGHT, t)
                g = max(0.0, 1.0 - math.hypot(fx - S * 0.28, fy - S * 0.24) / (S * 0.75))
                col = lerp(col, GLOW, 0.35 * g * g)
            else:
                col = (0, 0, 0)
                a = 0
            if mode != 'bg':
                # ring
                dr = abs(math.hypot(fx - c, fy - c) - ring_r) - ring_w / 2
                if dr < 1.0:
                    cov = 1.0 if dr < -1.0 else (0.5 - dr / 2.0)
                    col = lerp(col, PAPER, cov)
                    a = max(a, int(255 * cov))
                # hour hand (warm white)
                dh = sd_capsule(fx, fy, c, c, hx, hy, hand_w / 2)
                if dh < 1.0:
                    cov = 1.0 if dh < -1.0 else (0.5 - dh / 2.0)
                    col = lerp(col, PAPER, cov)
                    a = max(a, int(255 * cov))
                # minute hand (amber)
                dm = sd_capsule(fx, fy, c, c, mx, my, hand_w / 2)
                if dm < 1.0:
                    cov = 1.0 if dm < -1.0 else (0.5 - dm / 2.0)
                    col = lerp(col, AMBER, cov)
                    a = max(a, int(255 * cov))
                # centre dot
                dd = sd_circle(fx, fy, c, c, dot_r)
                if dd < 1.0:
                    cov = 1.0 if dd < -1.0 else (0.5 - dd / 2.0)
                    col = lerp(col, PAPER, cov)
                    a = max(a, int(255 * cov))
            i = (y * S + x) * 4
            px[i] = int(col[0]); px[i + 1] = int(col[1]); px[i + 2] = int(col[2]); px[i + 3] = a
    # box downsample 2x -> size
    out = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            r = g = b = al = 0
            for dy in (0, 1):
                for dx in (0, 1):
                    i = ((y * 2 + dy) * S + (x * 2 + dx)) * 4
                    w = px[i + 3]
                    r += px[i] * w; g += px[i + 1] * w; b += px[i + 2] * w; al += w
            o = (y * size + x) * 4
            if al:
                out[o] = r // al; out[o + 1] = g // al; out[o + 2] = b // al
            out[o + 3] = al // 4
    return bytes(out)


def png(size, rgba):
    raw = b''.join(b'\x00' + rgba[y * size * 4:(y + 1) * size * 4] for y in range(size))
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9))
            + chunk(b'IEND', b''))


def ico(entries):
    hdr = struct.pack('<HHH', 0, 1, len(entries))
    off = 6 + 16 * len(entries)
    recs, body = b'', b''
    for size, data in entries:
        w = 0 if size >= 256 else size
        recs += struct.pack('<BBBBHHII', w, w, 0, 0, 1, 32, len(data), off)
        body += data
        off += len(data)
    return hdr + recs + body


def main():
    ic = ROOT / 'src-tauri' / 'icons'
    ic.mkdir(parents=True, exist_ok=True)
    cache = {}
    def get(size, mode):
        k = (size, mode)
        if k not in cache:
            cache[k] = render(size, mode)
        return cache[k]
    def put(path, size, mode):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(png(size, get(size, mode)))
        print('wrote', path.relative_to(ROOT))
    put(ic / 'icon.png', 512, 'legacy')
    put(ic / '256x256.png', 256, 'legacy')
    put(ic / '128x128.png', 128, 'legacy')
    put(ic / '128x128@2x.png', 256, 'legacy')
    put(ic / '32x32.png', 32, 'legacy')
    put(ic / 'icon-maskable.png', 512, 'maskable')
    (ic / 'icon.ico').write_bytes(ico([(s, png(s, get(s, 'legacy'))) for s in (16, 32, 48, 64, 128, 256)]))
    print('wrote src-tauri/icons/icon.ico')
    put(ROOT / 'ui' / 'icon-192.png', 192, 'legacy')
    put(ROOT / 'ui' / 'icon-512.png', 512, 'legacy')
    # Android adaptive + legacy mipmaps
    andr = ic / 'android'
    densities = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    for name, k in densities.items():
        put(andr / f'mipmap-{name}' / 'ic_launcher.png', int(48 * k), 'legacy')
        put(andr / f'mipmap-{name}' / 'ic_launcher_round.png', int(48 * k), 'maskable')
        put(andr / f'mipmap-{name}' / 'ic_launcher_foreground.png', int(108 * k), 'fg')
        put(andr / f'mipmap-{name}' / 'ic_launcher_background.png', int(108 * k), 'bg')
    anydpi = andr / 'mipmap-anydpi-v26'
    anydpi.mkdir(parents=True, exist_ok=True)
    xml = ('<?xml version="1.0" encoding="utf-8"?>\n'
           '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
           '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
           '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
           '</adaptive-icon>\n')
    (anydpi / 'ic_launcher.xml').write_text(xml, encoding='utf-8')
    (anydpi / 'ic_launcher_round.xml').write_text(xml, encoding='utf-8')
    print('wrote android adaptive xml')
    # webview vector marks
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
           '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
           '<stop offset="0" stop-color="#0A5560"/><stop offset="1" stop-color="#1B93A0"/>'
           '</linearGradient></defs>'
           '<rect width="512" height="512" rx="112" fill="url(#g)"/>'
           '<circle cx="256" cy="256" r="150" fill="none" stroke="#F7F3EA" stroke-width="42"/>'
           '<path d="M256 256 L168 205" stroke="#F7F3EA" stroke-width="42" stroke-linecap="round"/>'
           '<path d="M256 256 L360 196" stroke="#F5B841" stroke-width="42" stroke-linecap="round"/>'
           '<circle cx="256" cy="256" r="28" fill="#F7F3EA"/></svg>')
    (ROOT / 'ui' / 'icon.svg').write_text(svg, encoding='utf-8')
    (ROOT / 'ui' / 'icon-maskable.svg').write_text(
        svg.replace('viewBox="0 0 512 512"', 'viewBox="-64 -64 640 640"'), encoding='utf-8')
    print('wrote ui svg marks')
    print('ICON DONE')


if __name__ == '__main__':
    main()
