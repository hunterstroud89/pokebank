/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Bitmap glyphs are the public-domain font8x8 set. The least significant
 * bit of each row is the leftmost pixel.
 */
#include "font.h"

#include <stddef.h>

#include "font8x8_basic.h"

static const unsigned char EMPTY[8] = {0, 0, 0, 0, 0, 0, 0, 0};
/* U+00E9, same bit order as font8x8. */
static const unsigned char EACUTE[8] = {0x38, 0x00, 0x1E, 0x33, 0x3F, 0x03, 0x1E, 0x00};

const unsigned char *font_bytes(int index) {
    if (index == 127) return EACUTE;
    if (index >= 0 && index < 128) return (const unsigned char *)font8x8_basic[index];
    return EMPTY;
}

int font_next(const char **text, const unsigned char **glyph, int *index) {
    const unsigned char *p;
    unsigned cp;
    int idx;
    if (!text || !*text) return 0;
    p = (const unsigned char *)*text;
    if (!*p) return 0;
    if (p[0] < 0x80) {
        cp = p[0];
        *text += 1;
    } else if (p[0] == 0xC3 && p[1] == 0xA9) {
        cp = 0xE9;
        *text += 2;
    } else if (p[0] == 0xC3 && p[1] == 0x89) {
        cp = 0xE9;
        *text += 2;
    } else if ((p[0] & 0xE0) == 0xC0 && p[1]) {
        *text += 2;
        cp = '?';
    } else if ((p[0] & 0xF0) == 0xE0 && p[1] && p[2]) {
        *text += 3;
        cp = '?';
    } else if ((p[0] & 0xF8) == 0xF0 && p[1] && p[2] && p[3]) {
        *text += 4;
        cp = '?';
    } else {
        *text += 1;
        cp = '?';
    }
    if (cp == 0xE9) idx = 127;
    else if (cp >= 32 && cp < 127) idx = (int)cp;
    else if (cp == '\n' || cp == '\r' || cp == '\t') idx = ' ';
    else idx = '?';
    if (glyph) *glyph = font_bytes(idx);
    if (index) *index = idx;
    return 1;
}

int font_width_px(const char *text, int scale) {
    const char *p = text ? text : "";
    int n = 0;
    if (scale < 1) scale = 1;
    while (font_next(&p, NULL, NULL)) n++;
    return n * 8 * scale;
}
