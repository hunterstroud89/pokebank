/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_ICON_H
#define POKEBANK_ICON_H

#include <stdint.h>

/* Original drawings. Not taken from a sprite sheet. */
void icon_gear(uint8_t *rgba, int size);
void icon_star(uint8_t *rgba, int size, int filled);
void icon_folder(uint8_t *rgba, int size);
void icon_info(uint8_t *rgba, int size);

#endif
