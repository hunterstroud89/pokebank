/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_FONT_H
#define POKEBANK_FONT_H

/* Returns 1 and advances *text by one glyph. index is the atlas slot. */
int font_next(const char **text, const unsigned char **glyph, int *index);
int font_width_px(const char *text, int scale);
const unsigned char *font_bytes(int index);

#endif
