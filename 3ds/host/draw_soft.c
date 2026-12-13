/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "draw_soft.h"
#include "font.h"

#include <math.h>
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

static void blend(uint8_t *px, uint32_t color);

static void put_px(uint8_t *base, int sw, int sh, int x, int y, uint32_t color) {
    if (x < 0 || y < 0 || x >= sw || y >= sh) return;
    blend(base + (y * sw + x) * 4, color);
}

static void paint_gradient(uint32_t top, uint32_t bottom) {
    int w, h;
    uint8_t *base = fb(&w, &h);
    int tr = (int)(top & 255), tg = (int)((top >> 8) & 255), tb = (int)((top >> 16) & 255);
    int br = (int)(bottom & 255), bg = (int)((bottom >> 8) & 255), bb = (int)((bottom >> 16) & 255);
    for (int y = 0; y < h; y++) {
        int r = tr + (br - tr) * y / (h > 1 ? h - 1 : 1);
        int g = tg + (bg - tg) * y / (h > 1 ? h - 1 : 1);
        int b = tb + (bb - tb) * y / (h > 1 ? h - 1 : 1);
        uint32_t c = PK_RGBA(r, g, b, 255);
        for (int x = 0; x < w; x++) put_px(base, w, h, x, y, c);
    }
}

void draw_clear(uint32_t color) { paint_gradient(color, color); }

void draw_vgradient(uint32_t top, uint32_t bottom) { paint_gradient(top, bottom); }

static int in_round(int lx, int ly, int w, int h, int r) {
    int cx, cy, dx, dy;
    if (lx < 0 || ly < 0 || lx >= w || ly >= h) return 0;
    if (r <= 0) return 1;
    if (lx >= r && lx < w - r) return 1;
    if (ly >= r && ly < h - r) return 1;
    cx = lx < r ? r : (w - 1 - r);
    cy = ly < r ? r : (h - 1 - r);
    dx = lx - cx;
    dy = ly - cy;
    return dx * dx + dy * dy <= r * r;
}

void draw_round(int x, int y, int w, int h, int radius, uint32_t color) {
    int sw, sh;
    uint8_t *base = fb(&sw, &sh);
    if (w <= 0 || h <= 0) return;
    if (radius > w / 2) radius = w / 2;
    if (radius > h / 2) radius = h / 2;
    for (int yy = 0; yy < h; yy++) {
        for (int xx = 0; xx < w; xx++) {
            if (in_round(xx, yy, w, h, radius)) put_px(base, sw, sh, x + xx, y + yy, color);
        }
    }
}

/* Diameter is 2*radius, matching the 3DS circle mask (64px, center 31.5). */
void draw_circle(int cx, int cy, int radius, uint32_t color) {
    int sw, sh, d, x0, y0;
    unsigned sr, sg, sb, sa;
    uint8_t *base;
    if (radius <= 0) return;
    base = fb(&sw, &sh);
    d = radius * 2;
    x0 = cx - radius;
    y0 = cy - radius;
    sr = color & 255;
    sg = (color >> 8) & 255;
    sb = (color >> 16) & 255;
    sa = (color >> 24) & 255;
    for (int y = 0; y < d; y++) {
        int py = y0 + y;
        if (py < 0 || py >= sh) continue;
        for (int x = 0; x < d; x++) {
            float u = ((x + 0.5f) / (float)d) * 64.0f;
            float v = ((y + 0.5f) / (float)d) * 64.0f;
            float dx = u - 31.5f;
            float dy = v - 31.5f;
            float edge = 31.5f - sqrtf(dx * dx + dy * dy);
            int a;
            int px = x0 + x;
            uint32_t c;
            if (px < 0 || px >= sw) continue;
            if (edge >= 1.0f) a = 255;
            else if (edge > 0.0f) a = (int)(255.0f * edge);
            else continue;
            a = a * (int)sa / 255;
            if (a <= 0) continue;
            c = (uint32_t)sr | ((uint32_t)sg << 8) | ((uint32_t)sb << 16) | ((uint32_t)a << 24);
            blend(base + (py * sw + px) * 4, c);
        }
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
        int dy = y + yy;
        int sy0, sy1, iy0, iy1;
        if (dy < 0 || dy >= sh) continue;
        sy0 = yy * sp->h;
        sy1 = sy0 + sp->h;
        iy0 = sy0 / h;
        iy1 = (sy1 + h - 1) / h;
        if (iy1 > sp->h) iy1 = sp->h;
        for (int xx = 0; xx < w; xx++) {
            int dx = x + xx;
            int sx0, sx1, ix0, ix1;
            int acc[4] = {0, 0, 0, 0};
            int cover = 0;
            uint32_t c;
            if (dx < 0 || dx >= sw) continue;
            sx0 = xx * sp->w;
            sx1 = sx0 + sp->w;
            ix0 = sx0 / w;
            ix1 = (sx1 + w - 1) / w;
            if (ix1 > sp->w) ix1 = sp->w;
            for (int iy = iy0; iy < iy1; iy++) {
                int top = iy * h;
                int bot = top + h;
                int y_lo = sy0 > top ? sy0 : top;
                int y_hi = sy1 < bot ? sy1 : bot;
                int wy = y_hi - y_lo;
                if (wy <= 0) continue;
                for (int ix = ix0; ix < ix1; ix++) {
                    int left = ix * w;
                    int right = left + w;
                    int x_lo = sx0 > left ? sx0 : left;
                    int x_hi = sx1 < right ? sx1 : right;
                    int wx = x_hi - x_lo;
                    const uint8_t *s;
                    int k, wgt;
                    if (wx <= 0) continue;
                    s = sp->rgba + (iy * sp->w + ix) * 4;
                    wgt = wx * wy;
                    for (k = 0; k < 4; k++) acc[k] += s[k] * wgt;
                    cover += wgt;
                }
            }
            if (cover <= 0 || acc[3] <= 0) continue;
            c = (uint32_t)(acc[0] / cover) | ((uint32_t)(acc[1] / cover) << 8) |
                ((uint32_t)(acc[2] / cover) << 16) | ((uint32_t)(acc[3] / cover) << 24);
            blend(base + (dy * sw + dx) * 4, c);
        }
    }
}

void draw_rgba(int x, int y, int w, int h, const uint8_t *rgba, int src_w, int src_h) {
    int sw, sh;
    uint8_t *base;
    if (!rgba || src_w <= 0 || src_h <= 0 || w <= 0 || h <= 0) return;
    base = fb(&sw, &sh);
    for (int yy = 0; yy < h; yy++) {
        int sy = yy * src_h / h;
        int dy = y + yy;
        if (dy < 0 || dy >= sh) continue;
        for (int xx = 0; xx < w; xx++) {
            int sx = xx * src_w / w;
            int dx = x + xx;
            const uint8_t *s;
            uint32_t c;
            if (dx < 0 || dx >= sw) continue;
            s = rgba + (sy * src_w + sx) * 4;
            c = (uint32_t)s[0] | ((uint32_t)s[1] << 8) | ((uint32_t)s[2] << 16) | ((uint32_t)s[3] << 24);
            blend(base + (dy * sw + dx) * 4, c);
        }
    }
}

void draw_text(int x, int y, int scale, uint32_t color, const char *text) {
    const char *p = text ? text : "";
    int aw = 0, ah = 0;
    const unsigned char *atlas = font_atlas(&aw, &ah);
    int sw, sh;
    int x0 = x;
    unsigned sr = color & 255;
    unsigned sg = (color >> 8) & 255;
    unsigned sb = (color >> 16) & 255;
    unsigned sa = (color >> 24) & 255;
    fb(&sw, &sh);
    if (!atlas || scale < 1) return;
    while (x0 < sw) {
        int index = 0;
        const FontGlyph *g;
        if (!font_next(&p, &index)) break;
        g = font_glyph(index, scale);
        for (int row = 0; row < g->h; row++) {
            int dy = y + g->top + row;
            if (dy < 0 || dy >= sh) continue;
            for (int col = 0; col < g->w; col++) {
                int dx = x0 + g->left + col;
                unsigned cov;
                uint32_t c;
                if (dx < 0 || dx >= sw) continue;
                cov = atlas[(g->y + row) * aw + g->x + col];
                if (!cov) continue;
                c = sr | (sg << 8) | (sb << 16) | ((cov * sa / 255) << 24);
                blend(fb(&sw, &sh) + (dy * sw + dx) * 4, c);
            }
        }
        x0 += g->advance;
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
