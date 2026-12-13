#!/usr/bin/env python3
"""Rasterize Rounded M+ 1c Medium and Bold into source/font_data.c.

The bitmap atlas stays under the SIL Open Font License. Pass the two
TTFs from https://github.com/coz-m/MPLUS_FONTS (not committed; they are large).
"""
import sys
from PIL import Image, ImageDraw, ImageFont

ATLAS = 256
MAX_H = 512
SIZES = (12, 16)  # body, title


def shelf_pack(boxes, width):
    x = y = row = 0
    placed = []
    for w, h in boxes:
        if w > width:
            raise SystemExit(f"glyph {w}px wider than the atlas")
        if x + w > width:
            y += row
            x = 0
            row = 0
        placed.append((x, y))
        x += w
        row = max(row, h)
    return placed, y + row


def raster(font, ch):
    ascent, descent = font.getmetrics()
    canvas = Image.new("L", (ascent + descent + 8, ascent + descent), 0)
    ImageDraw.Draw(canvas).text((0, 0), ch, font=font, fill=255)
    box = canvas.getbbox()
    if box is None:
        return None
    return canvas.crop(box), box[0], box[1]


def load_face(path, size):
    font = ImageFont.truetype(path, size)
    ascent, descent = font.getmetrics()
    glyphs = []
    trim = ascent
    for cp in list(range(32, 127)) + [0xE9]:
        ch = chr(cp)
        if ch == " ":
            glyphs.append((cp, None, 0, 0, int(round(font.getlength(ch)))))
            continue
        img, left, top = raster(font, ch)
        trim = min(trim, top)
        glyphs.append((cp, img, left, top, int(round(font.getlength(ch)))))
    return (size, ascent, descent, trim, glyphs)

def main():
    if len(sys.argv) != 4:
        raise SystemExit("usage: bake_font.py medium.ttf bold.ttf source/font_data.c")
    medium, bold, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
    faces = []
    for path in (medium, bold):
        for size in SIZES:
            faces.append(load_face(path, size))

    boxes = []
    for _, _, _, _, glyphs in faces:
        for _, img, _, _, _ in glyphs:
            if img is not None:
                boxes.append(img.size)
    placed, used = shelf_pack(boxes, ATLAS)
    atlas_h = 1
    while atlas_h < used:
        atlas_h *= 2
    if atlas_h > MAX_H:
        raise SystemExit(f"atlas needs {used}px of height")
    atlas = Image.new("L", (ATLAS, atlas_h), 0)
    slot = 0
    records = []
    for size, ascent, descent, trim, glyphs in faces:
        table = [None] * 128
        for cp, img, left, top, advance in glyphs:
            idx = 127 if cp == 0xE9 else cp
            if img is None:
                table[idx] = (0, 0, 0, 0, advance, 0, 0)
                continue
            x, y = placed[slot]
            slot += 1
            atlas.paste(img, (x, y))
            table[idx] = (x, y, img.size[0], img.size[1], advance, left, top - trim)
        records.append((size, ascent, descent, trim, table))

    pixels = list(atlas.getdata())
    lines = []
    lines.append("/* Rasterized from Rounded M+ 1c Medium and Bold (The M+ FONTS Project).")
    lines.append(" * SIL Open Font License 1.1. See third_party/MPLUSRounded1c-OFL.txt.")
    lines.append(" * This bitmap data stays under that license. The functions below are GPL-3.0-or-later.")
    lines.append(" * Copyright (C) 2026 the PokéBank contributors, for the loader.")
    lines.append(" */")
    lines.append('#include "font.h"')
    lines.append("")
    lines.append("#include <stddef.h>")
    lines.append("")
    lines.append(f"const int font_atlas_w = {ATLAS};")
    lines.append(f"const int font_atlas_h = {atlas_h};")
    lines.append("const unsigned char font_atlas_px[] = {")
    for i in range(0, len(pixels), 16):
        chunk = ", ".join(str(p) for p in pixels[i:i + 16])
        lines.append(f"    {chunk},")
    lines.append("};")
    lines.append("")
    lines.append("const FontGlyph font_glyphs[4][128] = {")
    for _, _, _, _, table in records:
        lines.append("    {")
        for i, g in enumerate(table):
            if g is None:
                lines.append("        {0, 0, 0, 0, 0, 0, 0},")
            else:
                lines.append("        {%d, %d, %d, %d, %d, %d, %d}," % g)
        lines.append("    },")
    lines.append("};")
    lines.append("const int font_line_h[4] = {%s};" % ", ".join(
        str(rec[1] + rec[2] - rec[3]) for rec in records))
    lines.append("")
    lines.append("const FontGlyph *font_glyph(int index, int scale) {")
    lines.append("    int face = scale >= 4 ? 3 : scale == 3 ? 2 : scale == 2 ? 1 : 0;")
    lines.append("    if (index < 0 || index > 127) index = '?';")
    lines.append("    return &font_glyphs[face][index];")
    lines.append("}")
    lines.append("")
    lines.append("const unsigned char *font_atlas(int *w, int *h) {")
    lines.append("    if (w) *w = font_atlas_w;")
    lines.append("    if (h) *h = font_atlas_h;")
    lines.append("    return font_atlas_px;")
    lines.append("}")
    lines.append("")
    lines.append("int font_line_px(int scale) {")
    lines.append("    int face = scale >= 4 ? 3 : scale == 3 ? 2 : scale == 2 ? 1 : 0;")
    lines.append("    return font_line_h[face];")
    lines.append("}")
    lines.append("")
    lines.append("int font_next(const char **text, int *index) {")
    lines.append("    const unsigned char *p;")
    lines.append("    unsigned cp;")
    lines.append("    int idx;")
    lines.append("    if (!text || !*text) return 0;")
    lines.append("    p = (const unsigned char *)*text;")
    lines.append("    if (!*p) return 0;")
    lines.append("    if (p[0] < 0x80) { cp = p[0]; *text += 1; }")
    lines.append("    else if (p[0] == 0xC3 && (p[1] == 0xA9 || p[1] == 0x89)) { cp = 0xE9; *text += 2; }")
    lines.append("    else if ((p[0] & 0xE0) == 0xC0 && p[1]) { *text += 2; cp = '?'; }")
    lines.append("    else if ((p[0] & 0xF0) == 0xE0 && p[1] && p[2]) { *text += 3; cp = '?'; }")
    lines.append("    else if ((p[0] & 0xF8) == 0xF0 && p[1] && p[2] && p[3]) { *text += 4; cp = '?'; }")
    lines.append("    else { *text += 1; cp = '?'; }")
    lines.append("    if (cp == 0xE9) idx = 127;")
    lines.append("    else if (cp >= 32 && cp < 127) idx = (int)cp;")
    lines.append("    else if (cp == '\\n' || cp == '\\r' || cp == '\\t') idx = ' ';")
    lines.append("    else idx = '?';")
    lines.append("    if (index) *index = idx;")
    lines.append("    return 1;")
    lines.append("}")
    lines.append("")
    lines.append("int font_width_px(const char *text, int scale) {")
    lines.append("    const char *p = text ? text : \"\";")
    lines.append("    int n = 0;")
    lines.append("    int index = 0;")
    lines.append("    if (scale < 1) scale = 1;")
    lines.append("    while (font_next(&p, &index)) n += font_glyph(index, scale)->advance;")
    lines.append("    return n;")
    lines.append("}")
    lines.append("")
    text = "\n".join(lines)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"wrote {out_path} atlas {ATLAS}x{atlas_h} bytes {len(pixels)}")
    for i, (size, ascent, descent, trim, _) in enumerate(records):
        print(f"face {i} size {size} line {ascent + descent - trim}")


if __name__ == "__main__":
    main()
