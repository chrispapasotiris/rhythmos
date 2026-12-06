#!/usr/bin/env python3
"""Ρυθμός — icon generator (pure stdlib).
Writes ui/icon.svg, ui/icon-maskable.svg, ui/icon-192.png, ui/icon-512.png
and src-tauri/icons/{icon.png,32x32.png,128x128.png,128x128@2x.png,256x256.png,icon.ico}.
Design: indigo→violet gradient tile, open rhythm ring (60° gap), clock hand, orbit dot.
Run: python3 scripts/make_icons.py   (from repo root)
"""
import math, pathlib, struct, zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
C1 = (99, 102, 241)   # #6366f1
C2 = (139, 92, 246)   # #8b5cf6
WHITE = (255, 255, 255)

SVG = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#8b5cf6"/>
</linearGradient></defs>
<rect width="512" height="512" rx="112" fill="url(#g)"/>
<g fill="none" stroke="#ffffff" stroke-width="26" stroke-linecap="round">
<circle cx="256" cy="256" r="104" stroke-dasharray="544.5 108.95" transform="rotate(-15 256 256)"/>
<path d="M256 196v62l44 26"/>
</g>
<circle cx="329.5" cy="182.5" r="16" fill="#ffffff"/>
</svg>
'''
SVG_MASKABLE = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#8b5cf6"/>
</linearGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g transform="translate(256 256) scale(0.8) translate(-256 -256)">
<g fill="none" stroke="#ffffff" stroke-width="26" stroke-linecap="round">
<circle cx="256" cy="256" r="104" stroke-dasharray="544.5 108.95" transform="rotate(-15 256 256)"/>
<path d="M256 196v62l44 26"/>
</g>
<circle cx="329.5" cy="182.5" r="16" fill="#ffffff"/>
</g>
</svg>
'''


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def sample(x, y, s, maskable):
    """x,y in 512-space; s = scale factor already applied by caller."""
    # tile mask
    if not maskable:
        r = 112.0
        cx = min(max(x, r), 512 - r)
        cy = min(max(y, r), 512 - r)
        if math.hypot(x - cx, y - cy) > r:
            return None
    t = (x + y) / 1024.0
    col = tuple(round(C1[i] + (C2[i] - C1[i]) * t) for i in range(3))
    if maskable:
        x = (x - 256) / 0.8 + 256
        y = (y - 256) / 0.8 + 256
    d = math.hypot(x - 256, y - 256)
    ang = math.degrees(math.atan2(y - 256, x - 256)) % 360
    in_gap = 285.0 < ang < 345.0
    if 91.0 <= d <= 117.0 and not in_gap:
        return WHITE
    if seg_dist(x, y, 256, 196, 256, 258) <= 13.0:
        return WHITE
    if seg_dist(x, y, 256, 258, 300, 284) <= 13.0:
        return WHITE
    if math.hypot(x - 329.5, y - 182.5) <= 16.0:
        return WHITE
    return col


def render(size, maskable=False):
    ss = 2  # supersample
    rows = []
    k = 512.0 / size
    for py in range(size):
        row = bytearray()
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    c = sample((px + (sx + .5) / ss) * k, (py + (sy + .5) / ss) * k, k, maskable)
                    if c is None:
                        acc[3] += 0
                    else:
                        acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += 1
            n = ss * ss
            if acc[3] == 0:
                row += bytes((0, 0, 0, 0))
            else:
                row += bytes((round(acc[0] / acc[3]), round(acc[1] / acc[3]), round(acc[2] / acc[3]), round(255 * acc[3] / n)))
        rows.append(bytes(row))
    return rows


def png(path, size, maskable=False):
    rows = render(size, maskable)
    raw = b''.join(b'\x00' + r for r in rows)

    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr)
                     + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
    print('wrote', path, size)


def ico(path, pngs):
    # ICO container with PNG payloads (Vista+)
    entries = []
    blob = b''
    offset = 6 + 16 * len(pngs)
    for size, data in pngs:
        entries.append(struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(data), offset))
        blob += data
        offset += len(data)
    path.write_bytes(struct.pack('<HHH', 0, 1, len(pngs)) + b''.join(entries) + blob)
    print('wrote', path)


def main():
    ui = ROOT / 'ui'
    ic = ROOT / 'src-tauri' / 'icons'
    ic.mkdir(parents=True, exist_ok=True)
    (ui / 'icon.svg').write_text(SVG, encoding='utf-8')
    (ui / 'icon-maskable.svg').write_text(SVG_MASKABLE, encoding='utf-8')
    png(ui / 'icon-192.png', 192)
    png(ui / 'icon-512.png', 512)
    png(ic / 'icon.png', 1024)
    png(ic / '32x32.png', 32)
    png(ic / '128x128.png', 128)
    png(ic / '128x128@2x.png', 256)
    png(ic / '256x256.png', 256)
    png(ic / 'icon-maskable.png', 512, maskable=True)
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        p32 = pathlib.Path(td) / '32.png'; png(p32, 32)
        p256 = pathlib.Path(td) / '256.png'; png(p256, 256)
        ico(ic / 'icon.ico', [(32, p32.read_bytes()), (256, p256.read_bytes())])


if __name__ == '__main__':
    main()
