/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Glyph bitmaps are OFL; see source/font_data.c.
 */
#ifndef POKEBANK_FONT_H
#define POKEBANK_FONT_H

typedef struct FontGlyph {
    unsigned short x, y, w, h;
    short advance;
    short left;
    short top;
} FontGlyph;

/* Scale 1 is 12px Medium. Scale 2 is 16px Medium.
 * Scale 3 is 12px Bold. Scale 4 is 16px Bold. None of them is a stretch. */
int font_next(const char **text, int *index);
const FontGlyph *font_glyph(int index, int scale);
const unsigned char *font_atlas(int *w, int *h);
int font_line_px(int scale);
int font_width_px(const char *text, int scale);

#endif
