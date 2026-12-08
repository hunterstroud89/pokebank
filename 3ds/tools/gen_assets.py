#!/usr/bin/env python3
"""Draw an original icon, banner, and silent banner audio. No Nintendo artwork."""
import re
import struct
import wave
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / "third_party" / "font8x8_basic.h"
OUT = ROOT / "assets"
EACUTE = [0x38, 0x00, 0x1E, 0x33, 0x3F, 0x03, 0x1E, 0x00]


def load_font():
    glyphs = []
    for block in re.findall(r"\{([^{}]+)\}", FONT.read_text(encoding="utf-8")):
        nums = [int(n, 16) for n in re.findall(r"0x([0-9A-Fa-f]+)", block)]
        if len(nums) == 8:
            glyphs.append(nums)
    if len(glyphs) < 128:
        raise SystemExit(f"expected 128 font glyphs, found {len(glyphs)}")
    return glyphs[:128]


def png(path, w, h, rgba):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + rgba[y * w * 4:(y + 1) * w * 4] for y in range(h))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def put(buf, w, x, y, color):
    if 0 <= x < w and 0 <= y < len(buf) // (w * 4):
        i = (y * w + x) * 4
        buf[i:i + 4] = bytes(color)


def fill(buf, w, x, y, rw, rh, color):
    for yy in range(y, y + rh):
        for xx in range(x, x + rw):
            put(buf, w, xx, yy, color)


def circle(buf, w, cx, cy, radius, color):
    r2 = radius * radius
    for y in range(int(cy - radius), int(cy + radius) + 1):
        for x in range(int(cx - radius), int(cx + radius) + 1):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r2:
                put(buf, w, x, y, color)


def text(buf, w, glyphs, s, x, y, scale, color):
    for ch in s:
        glyph = EACUTE if ch == "é" else glyphs[ord(ch)]
        for row in range(8):
            bits = glyph[row]
            for col in range(8):
                if (bits >> col) & 1:
                    fill(buf, w, x + col * scale, y + row * scale, scale, scale, color)
        x += 8 * scale


def icon(glyphs):
    w = h = 48
    buf = bytearray(w * h * 4)
    teal = (14, 122, 116, 255)
    cream = (236, 248, 246, 255)
    band = (12, 92, 90, 255)
    fill(buf, w, 0, 0, w, h, teal)
    fill(buf, w, 7, 10, 22, 28, cream)
    for col in range(2):
        for row in range(3):
            fill(buf, w, 10 + col * 10, 13 + row * 9, 7, 6, teal)
    circle(buf, w, 31, 24, 13, (255, 255, 255, 255))
    fill(buf, w, 18, 22, 26, 4, band)
    circle(buf, w, 31, 24, 3, cream)
    png(OUT / "icon.png", w, h, bytes(buf))


def banner(glyphs):
    w, h = 256, 128
    buf = bytearray(w * h * 4)
    for y in range(h):
        t = y / (h - 1)
        color = (int(8 + t * 10), int(70 + t * 60), int(78 + t * 40), 255)
        fill(buf, w, 0, y, w, 1, color)
    fill(buf, w, 18, 28, 78, 72, (232, 248, 246, 255))
    for col in range(3):
        for row in range(3):
            fill(buf, w, 26 + col * 24, 36 + row * 20, 16, 14, (14, 122, 116, 255))
    circle(buf, w, 118, 64, 28, (255, 255, 255, 255))
    fill(buf, w, 90, 60, 56, 8, (12, 92, 90, 255))
    circle(buf, w, 118, 64, 6, (236, 248, 246, 255))
    text(buf, w, glyphs, "PokéBank", 150, 42, 2, (255, 255, 255, 255))
    text(buf, w, glyphs, "LAN boxes", 150, 68, 1, (214, 236, 234, 255))
    png(OUT / "banner.png", w, h, bytes(buf))


def wav():
    path = OUT / "banner.wav"
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(22050)
        handle.writeframes(b"\x00\x00" * 11025)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    glyphs = load_font()
    icon(glyphs)
    banner(glyphs)
    wav()
    print(f"wrote assets in {OUT}")


if __name__ == "__main__":
    main()
