/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_SPRITE_H
#define POKEBANK_SPRITE_H

#include <stdint.h>

#define SPRITE_PX 32

typedef struct Sprite {
    int ready;
    int w;
    int h;
    uint8_t *rgba;
} Sprite;

void sprite_clear(Sprite *s);
int sprite_from_png(Sprite *s, const uint8_t *data, int len);
int sprite_clone(Sprite *dst, const Sprite *src);

#endif
