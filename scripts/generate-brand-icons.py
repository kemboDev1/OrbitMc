"""Regenerate OrbitMc PNG/PWA icons from the current compact brand mark."""
import math
import struct
import zlib
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "icons"


def lerp(a, b, t):
    return round(a + (b - a) * t)


def mix(a, b, t):
    return tuple(lerp(x, y, t) for x, y in zip(a, b))


def inside_polygon(x, y, points):
    inside = False
    j = len(points) - 1
    for i, (xi, yi) in enumerate(points):
        xj, yj = points[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi:
            inside = not inside
        j = i
    return inside


def png_chunk(kind, data):
    payload = kind + data
    return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xffffffff)


def render(size, maskable=False):
    scale = 2
    width = height = size * scale
    pixels = bytearray(width * height * 4)
    stops = [(255, 121, 86), (255, 184, 107), (146, 124, 255)]
    star = [(42, 23), (44, 30), (51, 32), (44, 34), (42, 41), (40, 34), (33, 32), (40, 30)]

    for py in range(height):
        y = (py + 0.5) / scale * 64 / size
        for px in range(width):
            x = (px + 0.5) / scale * 64 / size
            dx, dy = x - 32, y - 32
            corner = min(x, y, 64 - x, 64 - y)
            rounded = True if maskable else (x - min(x, 20) - max(0, x - 44), y - min(y, 20) - max(0, y - 44)) is not None
            if not maskable:
                rx = max(0, abs(dx) - 12)
                ry = max(0, abs(dy) - 12)
                rounded = (rx * rx + ry * ry) <= 8 * 8 and corner >= 0
            if not rounded:
                continue

            t = max(0, min(1, (x * 0.42 + y * 0.58) / 64))
            rgb = mix(stops[0], stops[1], min(1, t * 2)) if t < 0.5 else mix(stops[1], stops[2], (t - 0.5) * 2)
            base = (25, 27, 44)
            if not maskable:
                # Slightly lifted center, with a quiet edge for depth.
                glow = max(0, 1 - math.hypot(dx + 5, dy + 10) / 74) * 0.15
                base = mix(base, (56, 50, 83), glow)

            # A clean, open orbital O with a controlled break near the star.
            radius = math.hypot(dx, dy)
            angle = math.degrees(math.atan2(dy, dx))
            normalized_angle = (angle + 47) % 360
            ring = abs(radius - 21.5) <= 3.5 and normalized_angle <= 290
            if ring:
                blend = max(0, min(1, (normalized_angle / 290) * 0.75 + t * 0.25))
                ring_color = mix(stops[0], stops[1], min(1, blend * 2)) if blend < 0.5 else mix(stops[1], stops[2], (blend - 0.5) * 2)
                rgb = mix(base, ring_color, 1)
            elif not maskable:
                rgb = base

            if inside_polygon(x, y, star):
                rgb = (255, 249, 240)
            dot = math.hypot(x - 50, y - 17) <= 4
            if dot:
                rgb = (104, 216, 223)

            # Fine keyline around the rounded app tile.
            if not maskable and 1 < corner < 1.25:
                rgb = mix(rgb, (255, 255, 255), 0.12)

            offset = (py * width + px) * 4
            pixels[offset:offset + 4] = bytes((*rgb, 255))

    scanlines = b"".join(b"\x00" + pixels[row * width * 4:(row + 1) * width * 4] for row in range(height))
    return b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)) + png_chunk(b"IDAT", zlib.compress(scanlines, 9)) + png_chunk(b"IEND", b"")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    png192 = render(192)
    png512 = render(512)
    (OUT / "icon-192.png").write_bytes(png192)
    (OUT / "apple-touch-icon.png").write_bytes(png192)
    (OUT / "icon-512.png").write_bytes(png512)
    maskable = render(512, maskable=True)
    (OUT / "icon-maskable-512.png").write_bytes(maskable)
    ico = struct.pack("<HHH", 0, 1, 1) + struct.pack("<BBBBHHII", 0, 0, 0, 0, 1, 32, len(png512), 22) + png512
    (ROOT / "public" / "orbitmc.ico").write_bytes(ico)


if __name__ == "__main__":
    main()
