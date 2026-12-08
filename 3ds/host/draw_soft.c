/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "draw_soft.h"
#include "font.h"

#include <stdio.h>
#include <string.h>

static uint8_t top_px[DRAW_TOP_W * DRAW_TOP_H * 4];
static uint8_t bot_px[DRAW_BOT_W * DRAW_BOT_H * 4];
static int cur;

static uint8_t *fb(int *w, int *h) {
    if (cur == 0) {
        if (w) *w = DRAW_TOP_W;
        if (h) *h = DRAW_TOP_H;
        return top_px;
    }
    if (w) *w = DRAW_BOT_W;
    if (h) *h = DRAW_BOT_H;
    return bot_px;
}

int draw_init(void) {
    memset(top_px, 0, sizeof top_px);
    memset(bot_px, 0, sizeof bot_px);
    cur = 0;
    return 1;
}

void draw_exit(void) {}
void draw_start(void) {}
void draw_present(void) {}
void draw_forget_sprites(void) {}

void draw_screen(int screen) { cur = screen ? 1 : 0; }

void draw_clear(uint32_t color) {
    int w, h;
    uint8_t *p = fb(&w, &h);
    uint8_t r = (uint8_t)(color & 255);
    uint8_t g = (uint8_t)((color >> 8) & 255);
    uint8_t b = (uint8_t)((color >> 16) & 255);
    for (int i = 0; i < w * h; i++) {
        p[i * 4] = r;
        p[i * 4 + 1] = g;
        p[i * 4 + 2] = b;
        p[i * 4 + 3] = 255;
    }
}

static void blend(uint8_t *px, uint32_t color) {
    unsigned sr = color & 255;
    unsigned sg = (color >> 8) & 255;
    unsigned sb = (color >> 16) & 255;
    unsigned sa = (color >> 24) & 255;
    unsigned dr, dg, db;
    if (sa == 0) return;
    if (sa >= 255) {
        px[0] = (uint8_t)sr;
        px[1] = (uint8_t)sg;
        px[2] = (uint8_t)sb;
        px[3] = 255;
        return;
    }
    dr = px[0];
    dg = px[1];
    db = px[2];
    px[0] = (uint8_t)((sr * sa + dr * (255 - sa)) / 255);
    px[1] = (uint8_t)((sg * sa + dg * (255 - sa)) / 255);
    px[2] = (uint8_t)((sb * sa + db * (255 - sa)) / 255);
    px[3] = 255;
}

void draw_fill(int x, int y, int w, int h, uint32_t color) {
    int sw, sh;
    uint8_t *base = fb(&sw, &sh);
    if (w <= 0 || h <= 0) return;
    for (int yy = y; yy < y + h; yy++) {
        if (yy < 0 || yy >= sh) continue;
        for (int xx = x; xx < x + w; xx++) {
            if (xx < 0 || xx >= sw) continue;
            blend(base + (yy * sw + xx) * 4, color);
        }
    }
}

void draw_sprite(int x, int y, int w, int h, const Sprite *sp) {
    int sw, sh;
    uint8_t *base;
    if (!sp || !sp->ready || !sp->rgba || sp->w <= 0 || sp->h <= 0 || w <= 0 || h <= 0) return;
    base = fb(&sw, &sh);
    for (int yy = 0; yy < h; yy++) {
        int sy = yy * sp->h / h;
        int dy = y + yy;
        if (dy < 0 || dy >= sh) continue;
        for (int xx = 0; xx < w; xx++) {
            int sx = xx * sp->w / w;
            int dx = x + xx;
            const uint8_t *s;
            uint32_t c;
            if (dx < 0 || dx >= sw) continue;
            s = sp->rgba + (sy * sp->w + sx) * 4;
            c = (uint32_t)s[0] | ((uint32_t)s[1] << 8) | ((uint32_t)s[2] << 16) | ((uint32_t)s[3] << 24);
            blend(base + (dy * sw + dx) * 4, c);
        }
    }
}

void draw_text(int x, int y, int scale, uint32_t color, const char *text) {
    const char *p = text ? text : "";
    int sw, sh;
    int x0 = x;
    fb(&sw, &sh);
    if (scale < 1) scale = 1;
    while (x0 < sw) {
        const unsigned char *g = NULL;
        if (!font_next(&p, &g, NULL) || !g) break;
        for (int row = 0; row < 8; row++) {
            unsigned bits = g[row];
            for (int col = 0; col < 8; col++) {
                if ((bits >> col) & 1) draw_fill(x0 + col * scale, y + row * scale, scale, scale, color);
            }
        }
        x0 += 8 * scale;
    }
}

const uint8_t *draw_pixels(int screen, int *w, int *h) {
    if (screen == 0) {
        if (w) *w = DRAW_TOP_W;
        if (h) *h = DRAW_TOP_H;
        return top_px;
    }
    if (w) *w = DRAW_BOT_W;
    if (h) *h = DRAW_BOT_H;
    return bot_px;
}

static int write_one(const char *path, const uint8_t *px, int w, int h) {
    FILE *f = fopen(path, "wb");
    if (!f) return 0;
    fprintf(f, "P6\n%d %d\n255\n", w, h);
    for (int i = 0; i < w * h; i++) {
        unsigned char rgb[3] = {px[i * 4], px[i * 4 + 1], px[i * 4 + 2]};
        if (fwrite(rgb, 1, 3, f) != 3) {
            fclose(f);
            return 0;
        }
    }
    return fclose(f) == 0;
}

void draw_write_ppm(const char *top_path, const char *bot_path) {
    write_one(top_path, top_px, DRAW_TOP_W, DRAW_TOP_H);
    write_one(bot_path, bot_px, DRAW_BOT_W, DRAW_BOT_H);
}
