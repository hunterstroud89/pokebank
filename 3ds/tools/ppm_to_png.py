#!/usr/bin/env python3
"""Convert the preview's binary PPM frames to PNG. No third-party packages."""
import struct
import sys
import zlib
from pathlib import Path


def read_ppm(path):
    data = Path(path).read_bytes()
    if not data.startswith(b"P6"):
        raise SystemExit(f"{path} is not a binary PPM")
    parts = []
    i = 0
    header = []
    while len(parts) < 4:
        if data[i] == ord("#"):
            while data[i] != ord("\n"):
                i += 1
        if data[i] in b" \t\r\n":
            if header:
                parts.append(bytes(header))
                header = []
            i += 1
            continue
        header.append(data[i])
        i += 1
    magic, w, h, maxv = parts
    if magic != b"P6" or maxv != b"255":
        raise SystemExit(f"{path} is not an 8-bit RGB PPM")
    w, h = int(w), int(h)
    rgb = data[i:i + w * h * 3]
    if len(rgb) != w * h * 3:
        raise SystemExit(f"{path} is truncated")
    rgba = bytearray(w * h * 4)
    for n in range(w * h):
        rgba[n * 4:n * 4 + 3] = rgb[n * 3:n * 3 + 3]
        rgba[n * 4 + 3] = 255
    return w, h, bytes(rgba)


def write_png(path, w, h, rgba):
    def chunk(tag, payload):
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + rgba[y * w * 4:(y + 1) * w * 4] for y in range(h))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    Path(path).write_bytes(png)


def main():
    if len(sys.argv) != 2:
        raise SystemExit("usage: ppm_to_png.py directory")
    folder = Path(sys.argv[1])
    count = 0
    for ppm in sorted(folder.glob("*.ppm")):
        w, h, rgba = read_ppm(ppm)
        write_png(ppm.with_suffix(".png"), w, h, rgba)
        count += 1
    if count == 0:
        raise SystemExit(f"no PPM files in {folder}")
    print(f"converted {count} PPM file(s)")


if __name__ == "__main__":
    main()
