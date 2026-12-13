/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * PNG decoding uses stb_image, which is public domain.
 * The stored bitmap is the tight non-transparent artwork, kept at enough
 * resolution for an 88px summary sprite (capped at 128 on the long side).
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

static void tight_box(const unsigned char *px, int w, int h, int *x0, int *y0, int *x1, int *y1) {
    int x, y;
    *x0 = w;
    *y0 = h;
    *x1 = -1;
    *y1 = -1;
    for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
            if (px[(y * w + x) * 4 + 3] <= 8) continue;
            if (x < *x0) *x0 = x;
            if (y < *y0) *y0 = y;
            if (x > *x1) *x1 = x;
            if (y > *y1) *y1 = y;
        }
    }
}

/* Area-average the crop into dw x dh. dw/dh already preserve aspect and are <= SPRITE_PX. */
static uint8_t *resample(const unsigned char *px, int img_w, int x0, int y0, int sw, int sh, int dw, int dh) {
    uint8_t *dst = (uint8_t *)malloc((size_t)dw * (size_t)dh * 4);
    int y, x;
    if (!dst) return NULL;
    memset(dst, 0, (size_t)dw * (size_t)dh * 4);
    for (y = 0; y < dh; y++) {
        int sy0 = y * sh;
        int sy1 = sy0 + sh;
        int iy0 = sy0 / dh;
        int iy1 = (sy1 + dh - 1) / dh;
        if (iy1 > sh) iy1 = sh;
        for (x = 0; x < dw; x++) {
            int sx0 = x * sw;
            int sx1 = sx0 + sw;
            int ix0 = sx0 / dw;
            int ix1 = (sx1 + dw - 1) / dw;
            int acc[4] = {0, 0, 0, 0};
            int cover = 0;
            int iy, ix;
            uint8_t *out;
            if (ix1 > sw) ix1 = sw;
            for (iy = iy0; iy < iy1; iy++) {
                int top = iy * dh;
                int bot = top + dh;
                int y_lo = sy0 > top ? sy0 : top;
                int y_hi = sy1 < bot ? sy1 : bot;
                int wy = y_hi - y_lo;
                if (wy <= 0) continue;
                for (ix = ix0; ix < ix1; ix++) {
                    int left = ix * dw;
                    int right = left + dw;
                    int x_lo = sx0 > left ? sx0 : left;
                    int x_hi = sx1 < right ? sx1 : right;
                    int wx = x_hi - x_lo;
                    const unsigned char *s;
                    int k, wgt;
                    if (wx <= 0) continue;
                    s = px + (((y0 + iy) * img_w + (x0 + ix)) * 4);
                    wgt = wx * wy;
                    for (k = 0; k < 4; k++) acc[k] += s[k] * wgt;
                    cover += wgt;
                }
            }
            if (cover <= 0) continue;
            out = dst + (y * dw + x) * 4;
            out[0] = (uint8_t)(acc[0] / cover);
            out[1] = (uint8_t)(acc[1] / cover);
            out[2] = (uint8_t)(acc[2] / cover);
            out[3] = (uint8_t)(acc[3] / cover);
        }
    }
    return dst;
}

int sprite_from_png(Sprite *s, const uint8_t *data, int len) {
    int w = 0, h = 0, comp = 0;
    int x0, y0, x1, y1, sw, sh, dw, dh;
    unsigned char *px;
    uint8_t *dst;
    sprite_clear(s);
    if (!data || len <= 0) return 0;
    px = stbi_load_from_memory(data, len, &w, &h, &comp, 4);
    if (!px || w <= 0 || h <= 0) {
        if (px) stbi_image_free(px);
        return 0;
    }
    tight_box(px, w, h, &x0, &y0, &x1, &y1);
    if (x1 < x0 || y1 < y0) {
        x0 = 0;
        y0 = 0;
        x1 = w - 1;
        y1 = h - 1;
    }
    sw = x1 - x0 + 1;
    sh = y1 - y0 + 1;
    if (sw >= sh && sw > SPRITE_PX) {
        dw = SPRITE_PX;
        dh = sh * SPRITE_PX / sw;
        if (dh < 1) dh = 1;
    } else if (sh > SPRITE_PX) {
        dh = SPRITE_PX;
        dw = sw * SPRITE_PX / sh;
        if (dw < 1) dw = 1;
    } else {
        dw = sw;
        dh = sh;
    }
    dst = resample(px, w, x0, y0, sw, sh, dw, dh);
    stbi_image_free(px);
    if (!dst) return 0;
    s->rgba = dst;
    s->w = dw;
    s->h = dh;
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
