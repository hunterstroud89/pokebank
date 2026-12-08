/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_DRAW_SOFT_H
#define POKEBANK_DRAW_SOFT_H

#include "draw.h"

const uint8_t *draw_pixels(int screen, int *w, int *h);
void draw_write_ppm(const char *top_path, const char *bot_path);

#endif
