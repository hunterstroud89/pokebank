/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Small UI marks drawn into RGBA buffers so the console and the host
 * preview show the same pixels. The settings mark is a toothed gear.
 */
#include "icon.h"

#include <math.h>
#include <string.h>

static void put(uint8_t *rgba, int size, int x, int y, int r, int g, int b, int a) {
    uint8_t *p;
    if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
    p = rgba + (y * size + x) * 4;
    if (p[3] == 0 || a >= 255) {
        p[0] = (uint8_t)r;
        p[1] = (uint8_t)g;
        p[2] = (uint8_t)b;
        p[3] = (uint8_t)a;
        return;
    }
    p[0] = (uint8_t)((r * a + p[0] * (255 - a)) / 255);
    p[1] = (uint8_t)((g * a + p[1] * (255 - a)) / 255);
    p[2] = (uint8_t)((b * a + p[2] * (255 - a)) / 255);
    p[3] = 255;
}

static int inside(const float *xs, const float *ys, int n, float x, float y) {
    int c = 0;
    for (int i = 0, j = n - 1; i < n; j = i++) {
        if (((ys[i] > y) != (ys[j] > y)) &&
            (x < (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i] + 0.0001f) + xs[i]))
            c = !c;
    }
    return c;
}

void icon_gear(uint8_t *rgba, int size) {
    float c = (size - 1) * 0.5f + 0.5f;
    float period = 0.78539816f;
    memset(rgba, 0, (size_t)size * (size_t)size * 4);
    for (int y = 0; y < size; y++) {
        for (int x = 0; x < size; x++) {
            float dx = (x + 0.5f) - c;
            float dy = (y + 0.5f) - c;
            float r = sqrtf(dx * dx + dy * dy);
            float ang = atan2f(dy, dx) + 3.14159265f;
            float mod = fmodf(ang, period);
            int tooth = fabsf(mod - period * 0.5f) < period * 0.22f && r > c * 0.50f && r < c * 0.92f;
            int ring = r < c * 0.66f && r > c * 0.40f;
            int hole = r < c * 0.30f;
            int disc = r < c * 0.98f;
            if (!disc || hole) continue;
            if (ring || tooth) put(rgba, size, x, y, 255, 255, 255, 255);
            else put(rgba, size, x, y, 0x1C, 0xC0, 0xB1, 255);
        }
    }
}

void icon_star(uint8_t *rgba, int size, int filled) {
    float xs[10], ys[10], ixs[10], iys[10];
    float c = (size - 1) * 0.5f;
    float ro = c * 0.92f;
    float ri = c * 0.40f;
    float iro = c * 0.62f;
    float iri = c * 0.26f;
    memset(rgba, 0, (size_t)size * (size_t)size * 4);
    for (int i = 0; i < 10; i++) {
        float ang = -1.5707963f + i * 0.6283185f;
        float r = (i % 2 == 0) ? ro : ri;
        float ir = (i % 2 == 0) ? iro : iri;
        xs[i] = c + cosf(ang) * r;
        ys[i] = c + sinf(ang) * r;
        ixs[i] = c + cosf(ang) * ir;
        iys[i] = c + sinf(ang) * ir;
    }
    for (int y = 0; y < size; y++) {
        for (int x = 0; x < size; x++) {
            int on = inside(xs, ys, 10, x + 0.5f, y + 0.5f);
            int hole = filled ? 0 : inside(ixs, iys, 10, x + 0.5f, y + 0.5f);
            if (on && !hole) put(rgba, size, x, y, filled ? 224 : 0x0F, filled ? 160 : 0x9A, filled ? 32 : 0x8D, 255);
        }
    }
}

void icon_folder(uint8_t *rgba, int size) {
    float c = (size - 1) * 0.5f;
    memset(rgba, 0, (size_t)size * (size_t)size * 4);
    for (int y = 0; y < size; y++) {
        for (int x = 0; x < size; x++) {
            int body = x > size / 8 && x < size - size / 8 && y > size / 3 && y < size - size / 8;
            int tab = x > size / 8 && x < size / 2 && y > size / 5 && y <= size / 3;
            if (body || tab) put(rgba, size, x, y, 0x1C, 0xC0, 0xB1, 255);
            (void)c;
        }
    }
}

void icon_info(uint8_t *rgba, int size) {
    float c = (size - 1) * 0.5f;
    memset(rgba, 0, (size_t)size * (size_t)size * 4);
    for (int y = 0; y < size; y++) {
        for (int x = 0; x < size; x++) {
            float dx = x - c;
            float dy = y - c;
            float r = sqrtf(dx * dx + dy * dy);
            int ring = r <= c * 0.92f && r >= c * 0.70f;
            int dot = r <= c * 0.16f && y < c;
            int stem = fabsf(dx) <= c * 0.14f && y > c * 0.15f && y < c * 1.55f && y > c;
            if (ring || dot || stem) put(rgba, size, x, y, 0x1C, 0xC0, 0xB1, 255);
        }
    }
}
