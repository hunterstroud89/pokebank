/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_DRAW_H
#define POKEBANK_DRAW_H

#include <stdint.h>
#include "sprite.h"

#define DRAW_TOP_W 400
#define DRAW_TOP_H 240
#define DRAW_BOT_W 320
#define DRAW_BOT_H 240

#define PK_RGBA(r, g, b, a) \
    ((uint32_t)(r) | ((uint32_t)(g) << 8) | ((uint32_t)(b) << 16) | ((uint32_t)(a) << 24))

int draw_init(void);
void draw_exit(void);
void draw_start(void);
void draw_screen(int screen);
void draw_clear(uint32_t color);
void draw_vgradient(uint32_t top, uint32_t bottom);
void draw_fill(int x, int y, int w, int h, uint32_t color);
void draw_round(int x, int y, int w, int h, int radius, uint32_t color);
void draw_circle(int cx, int cy, int radius, uint32_t color);
void draw_sprite(int x, int y, int w, int h, const Sprite *sp);
void draw_rgba(int x, int y, int w, int h, const uint8_t *rgba, int src_w, int src_h);
void draw_text(int x, int y, int scale, uint32_t color, const char *text);
void draw_present(void);
void draw_forget_sprites(void);

#endif
