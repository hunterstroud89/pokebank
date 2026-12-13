/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * PNG decoding uses stb_image, which is public domain.
 */
#include "sprite.h"

#include <stdlib.h>
#include <string.h>

#define STBI_ONLY_PNG
#define STBI_NO_STDIO
#define STBI_NO_LINEAR
#define STBI_NO_HDR
#define STBI_NO_SIMD
#define STBI_MAX_DIMENSIONS 512
#define STBI_ASSERT(x)
#define STB_IMAGE_IMPLEMENTATION
#include "stb_image.h"

void sprite_clear(Sprite *s) {
    if (!s) return;
    free(s->rgba);
    s->rgba = NULL;
    s->ready = 0;
    s->w = 0;
    s->h = 0;
}

int sprite_from_png(Sprite *s, const uint8_t *data, int len) {
    int w = 0, h = 0, comp = 0;
    unsigned char *px;
    uint8_t *dst;
    sprite_clear(s);
    if (!data || len <= 0) return 0;
    px = stbi_load_from_memory(data, len, &w, &h, &comp, 4);
    if (!px || w <= 0 || h <= 0) {
        if (px) stbi_image_free(px);
        return 0;
    }
    dst = (uint8_t *)malloc(SPRITE_PX * SPRITE_PX * 4);
    if (!dst) {
        stbi_image_free(px);
        return 0;
    }
    for (int y = 0; y < SPRITE_PX; y++) {
        int sy = y * h / SPRITE_PX;
        for (int x = 0; x < SPRITE_PX; x++) {
            int sx = x * w / SPRITE_PX;
            memcpy(dst + (y * SPRITE_PX + x) * 4, px + (sy * w + sx) * 4, 4);
        }
    }
    stbi_image_free(px);
    s->rgba = dst;
    s->w = SPRITE_PX;
    s->h = SPRITE_PX;
    s->ready = 1;
    return 1;
}

int sprite_clone(Sprite *dst, const Sprite *src) {
    int n;
    if (!dst) return 0;
    sprite_clear(dst);
    if (!src || !src->ready || !src->rgba || src->w <= 0 || src->h <= 0) return 0;
    n = src->w * src->h * 4;
    dst->rgba = (uint8_t *)malloc((size_t)n);
    if (!dst->rgba) return 0;
    memcpy(dst->rgba, src->rgba, (size_t)n);
    dst->w = src->w;
    dst->h = src->h;
    dst->ready = 1;
    return 1;
}
