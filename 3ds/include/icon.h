/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_ICON_H
#define POKEBANK_ICON_H

#include <stdint.h>

/* kind: 0 gear, 1 folder, 2 info, 3 filled star, 4 star outline. */
void icon_mark(uint8_t *rgba, int size, int kind, int r, int g, int b);
void icon_mark_wh(uint8_t *rgba, int dw, int dh, int kind, int r, int g, int b);
void icon_gear(uint8_t *rgba, int size);
void icon_star(uint8_t *rgba, int size, int filled);
void icon_folder(uint8_t *rgba, int size);
void icon_info(uint8_t *rgba, int size);

#endif
