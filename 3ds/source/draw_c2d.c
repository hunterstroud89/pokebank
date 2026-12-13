/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Text is the Rounded M+ 1c atlas at 1:1 pixels, not the system font, so it
 * still draws in an emulator that has no shared-font dump. Sprites are RGBA8.
 */
#include "draw.h"
#include "font.h"

#include <citro2d.h>
#include <math.h>
#include <string.h>

typedef struct GpuSpr {
    const uint8_t *key;
    C3D_Tex tex;
    Tex3DS_SubTexture sub;
    int live;
} GpuSpr;

static GpuSpr gpu[30];
static C3D_Tex font_tex;
static C3D_Tex circle_tex;
static Tex3DS_SubTexture circle_sub;
static int font_ready;
static int circle_ready;
static int gpu_ready;
typedef struct IconGpu {
    const uint8_t *key;
    C3D_Tex tex;
    Tex3DS_SubTexture sub;
    int live;
    int sw, sh;
} IconGpu;
static IconGpu icons[8];
static C3D_RenderTarget *top_tgt;
static C3D_RenderTarget *bot_tgt;
static C3D_RenderTarget *cur_tgt;
static int cur;

static u32 morton(int x, int y, int tex_w) {
    return (u32)((((y >> 3) * (tex_w >> 3) + (x >> 3)) << 6) +
                 ((x & 1) | ((y & 1) << 1) | ((x & 2) << 1) | ((y & 2) << 2) | ((x & 4) << 2) | ((y & 4) << 3)));
}

static void write_texel(u32 *dst, int tex_w, int x, int y, u32 pixel) {
    dst[morton(x, y, tex_w)] = pixel;
}

static int build_font(void) {
    int aw = 0, ah = 0;
    const unsigned char *src = font_atlas(&aw, &ah);
    u32 *dst;
    if (!src || aw <= 0 || ah <= 0 || aw > 256 || ah > 512) return 0;
    if ((aw & (aw - 1)) != 0 || (ah & (ah - 1)) != 0) return 0;
    if (!C3D_TexInit(&font_tex, (u16)aw, (u16)ah, GPU_RGBA8)) return 0;
    dst = (u32 *)font_tex.data;
    memset(dst, 0, (size_t)aw * (size_t)ah * 4);
    for (int y = 0; y < ah; y++) {
        for (int x = 0; x < aw; x++) {
            unsigned a = src[y * aw + x];
            if (!a) continue;
            write_texel(dst, aw, x, y, (u32)a | 0xFFFFFF00u);
        }
    }
    C3D_TexSetFilter(&font_tex, GPU_NEAREST, GPU_NEAREST);
    C3D_TexFlush(&font_tex);
    font_ready = 1;
    return 1;
}

static int build_circle(void) {
    enum { N = 64 };
    u32 *dst;
    float c = (N - 1) * 0.5f;
    if (!C3D_TexInit(&circle_tex, N, N, GPU_RGBA8)) return 0;
    dst = (u32 *)circle_tex.data;
    memset(dst, 0, N * N * 4);
    for (int y = 0; y < N; y++) {
        for (int x = 0; x < N; x++) {
            float dx = x - c;
            float dy = y - c;
            float r = sqrtf(dx * dx + dy * dy);
            float edge = c - r;
            int a = 0;
            if (edge >= 1.0f) a = 255;
            else if (edge > 0.0f) a = (int)(255.0f * edge);
            if (a) write_texel(dst, N, x, y, (u32)a | 0xFFFFFF00u);
        }
    }
    C3D_TexSetFilter(&circle_tex, GPU_LINEAR, GPU_LINEAR);
    C3D_TexFlush(&circle_tex);
    circle_sub.width = N;
    circle_sub.height = N;
    circle_sub.left = 0.0f;
    circle_sub.right = 1.0f;
    circle_sub.top = 1.0f;
    circle_sub.bottom = 0.0f;
    circle_ready = 1;
    return 1;
}

int draw_init(void) {
    if (!C3D_Init(C3D_DEFAULT_CMDBUF_SIZE)) return 0;
    if (!C2D_Init(C2D_DEFAULT_MAX_OBJECTS)) {
        C3D_Fini();
        return 0;
    }
    C2D_Prepare();
    gpu_ready = 1;
    top_tgt = C2D_CreateScreenTarget(GFX_TOP, GFX_LEFT);
    bot_tgt = C2D_CreateScreenTarget(GFX_BOTTOM, GFX_LEFT);
    if (!top_tgt || !bot_tgt || !build_font() || !build_circle()) {
        draw_exit();
        return 0;
    }
    return 1;
}

void draw_forget_sprites(void) {
    for (int i = 0; i < 30; i++) {
        if (!gpu[i].live) continue;
        C3D_TexDelete(&gpu[i].tex);
        gpu[i].live = 0;
        gpu[i].key = NULL;
    }
}

void draw_exit(void) {
    if (!gpu_ready && !font_ready) return;
    draw_forget_sprites();
    for (int i = 0; i < 8; i++) {
        if (!icons[i].live) continue;
        C3D_TexDelete(&icons[i].tex);
        icons[i].live = 0;
        icons[i].key = NULL;
    }
    if (font_ready) {
        C3D_TexDelete(&font_tex);
        font_ready = 0;
    }
    if (circle_ready) {
        C3D_TexDelete(&circle_tex);
        circle_ready = 0;
    }
    if (gpu_ready) {
        C2D_Fini();
        C3D_Fini();
        gpu_ready = 0;
    }
    top_tgt = NULL;
    bot_tgt = NULL;
    cur_tgt = NULL;
}

void draw_start(void) { C3D_FrameBegin(C3D_FRAME_SYNCDRAW); }
void draw_present(void) { C3D_FrameEnd(0); }

void draw_screen(int screen) {
    cur = screen ? 1 : 0;
    cur_tgt = cur ? bot_tgt : top_tgt;
}

static void scene(void) {
    if (!cur_tgt) return;
    C2D_SceneBegin(cur_tgt);
}

void draw_clear(uint32_t color) {
    if (!cur_tgt) return;
    C2D_TargetClear(cur_tgt, color);
    scene();
}

void draw_vgradient(uint32_t top, uint32_t bottom) {
    int w = cur ? DRAW_BOT_W : DRAW_TOP_W;
    if (!cur_tgt) return;
    C2D_TargetClear(cur_tgt, top);
    scene();
    /* Same corner-color rectangle 3dsDL uses for its button bodies. */
    C2D_DrawRectangle(0, 0, 0, (float)w, (float)DRAW_TOP_H, top, top, bottom, bottom);
}

void draw_fill(int x, int y, int w, int h, uint32_t color) {
    if (w <= 0 || h <= 0) return;
    C2D_DrawRectSolid((float)x, (float)y, 0.0f, (float)w, (float)h, color);
}

void draw_round(int x, int y, int w, int h, int radius, uint32_t color) {
    float r;
    if (w <= 0 || h <= 0) return;
    if (radius < 1) {
        draw_fill(x, y, w, h, color);
        return;
    }
    r = (float)radius;
    if (r > (float)w / 2) r = (float)w / 2;
    if (r > (float)h / 2) r = (float)h / 2;
    /* Body plus four discs, the same shape 3dsDL builds from its atlas. */
    C2D_DrawRectSolid((float)x + r, (float)y, 0, (float)w - 2 * r, (float)h, color);
    C2D_DrawRectSolid((float)x, (float)y + r, 0, (float)w, (float)h - 2 * r, color);
    draw_circle(x + (int)r, y + (int)r, (int)r, color);
    draw_circle(x + w - (int)r, y + (int)r, (int)r, color);
    draw_circle(x + (int)r, y + h - (int)r, (int)r, color);
    draw_circle(x + w - (int)r, y + h - (int)r, (int)r, color);
}

void draw_circle(int cx, int cy, int radius, uint32_t color) {
    C2D_Image img;
    C2D_ImageTint tint;
    float d;
    if (radius <= 0 || !circle_ready) return;
    C2D_PlainImageTint(&tint, color, 1.0f);
    img.tex = &circle_tex;
    img.subtex = &circle_sub;
    d = (float)radius * 2.0f;
    C2D_DrawImageAt(img, (float)cx - (float)radius, (float)cy - (float)radius, 0.0f, &tint,
                    d / 64.0f, d / 64.0f);
}

void draw_sprite(int x, int y, int w, int h, const Sprite *sp) {
    GpuSpr *slot = NULL;
    C2D_Image img;
    if (!sp || !sp->ready || !sp->rgba || sp->w <= 0 || sp->h <= 0 || w <= 0 || h <= 0) return;
    for (int i = 0; i < 30; i++) {
        if (gpu[i].live && gpu[i].key == sp->rgba) {
            slot = &gpu[i];
            break;
        }
    }
    if (!slot) {
        int idx = -1;
        u32 *dst;
        for (int i = 0; i < 30; i++) {
            if (!gpu[i].live) {
                idx = i;
                break;
            }
        }
        if (idx < 0) {
            C3D_TexDelete(&gpu[0].tex);
            gpu[0].live = 0;
            idx = 0;
        }
        {
            int side = 32;
            int longest = sp->w > sp->h ? sp->w : sp->h;
            if (longest > 32) side = 64;
            if (longest > 64) side = 128;
            if (sp->w > side || sp->h > side) return;
            if (!C3D_TexInit(&gpu[idx].tex, (u16)side, (u16)side, GPU_RGBA8)) return;
            dst = (u32 *)gpu[idx].tex.data;
            memset(dst, 0, (size_t)side * (size_t)side * 4);
            for (int yy = 0; yy < sp->h; yy++) {
                for (int xx = 0; xx < sp->w; xx++) {
                    const uint8_t *s = sp->rgba + (yy * sp->w + xx) * 4;
                    /* GPU_RGBA8 memory order is A, B, G, R. C2D_Color32 is the other way around. */
                    u32 pixel = (u32)s[3] | ((u32)s[2] << 8) | ((u32)s[1] << 16) | ((u32)s[0] << 24);
                    write_texel(dst, side, xx, yy, pixel);
                }
            }
            C3D_TexSetFilter(&gpu[idx].tex, GPU_LINEAR, GPU_LINEAR);
            C3D_TexFlush(&gpu[idx].tex);
            gpu[idx].sub.width = (u16)sp->w;
            gpu[idx].sub.height = (u16)sp->h;
            gpu[idx].sub.left = 0.0f;
            gpu[idx].sub.right = (float)sp->w / (float)side;
            gpu[idx].sub.top = 1.0f;
            gpu[idx].sub.bottom = 1.0f - (float)sp->h / (float)side;
        }
        gpu[idx].key = sp->rgba;
        gpu[idx].live = 1;
        slot = &gpu[idx];
    }
    img.tex = &slot->tex;
    img.subtex = &slot->sub;
    C2D_DrawImageAt(img, (float)x, (float)y, 0.0f, NULL, (float)w / (float)slot->sub.width, (float)h / (float)slot->sub.height);
}

void draw_rgba(int x, int y, int w, int h, const uint8_t *rgba, int src_w, int src_h) {
    IconGpu *slot = NULL;
    C2D_Image img;
    int tw, th;
    if (!rgba || src_w <= 0 || src_h <= 0 || w <= 0 || h <= 0) return;
    for (int i = 0; i < 8; i++) {
        if (icons[i].live && icons[i].key == rgba) {
            slot = &icons[i];
            break;
        }
    }
    if (!slot) {
        int idx = -1;
        u32 *dst;
        for (int i = 0; i < 8; i++) {
            if (!icons[i].live) {
                idx = i;
                break;
            }
        }
        if (idx < 0) return;
        tw = src_w <= 32 && src_h <= 32 ? 32 : 64;
        th = tw;
        if (src_w > tw || src_h > th) return;
        if (!C3D_TexInit(&icons[idx].tex, (u16)tw, (u16)th, GPU_RGBA8)) return;
        dst = (u32 *)icons[idx].tex.data;
        memset(dst, 0, (size_t)tw * (size_t)th * 4);
        for (int yy = 0; yy < src_h; yy++) {
            for (int xx = 0; xx < src_w; xx++) {
                const uint8_t *s = rgba + (yy * src_w + xx) * 4;
                u32 pixel = (u32)s[3] | ((u32)s[2] << 8) | ((u32)s[1] << 16) | ((u32)s[0] << 24);
                write_texel(dst, tw, xx, yy, pixel);
            }
        }
        C3D_TexSetFilter(&icons[idx].tex, GPU_NEAREST, GPU_NEAREST);
        C3D_TexFlush(&icons[idx].tex);
        icons[idx].sub.width = (u16)src_w;
        icons[idx].sub.height = (u16)src_h;
        icons[idx].sub.left = 0.0f;
        icons[idx].sub.right = (float)src_w / (float)tw;
        icons[idx].sub.top = 1.0f;
        icons[idx].sub.bottom = 1.0f - (float)src_h / (float)th;
        icons[idx].key = rgba;
        icons[idx].sw = src_w;
        icons[idx].sh = src_h;
        icons[idx].live = 1;
        slot = &icons[idx];
    }
    img.tex = &slot->tex;
    img.subtex = &slot->sub;
    C2D_DrawImageAt(img, (float)x, (float)y, 0.0f, NULL,
                    (float)w / (float)slot->sw, (float)h / (float)slot->sh);
}

void draw_text(int x, int y, int scale, uint32_t color, const char *text) {
    const char *p = text ? text : "";
    C2D_ImageTint tint;
    Tex3DS_SubTexture sub;
    int sw = cur == 0 ? DRAW_TOP_W : DRAW_BOT_W;
    int aw = 0, ah = 0;
    int x0 = x;
    if (!font_ready || scale < 1) return;
    font_atlas(&aw, &ah);
    C2D_PlainImageTint(&tint, color, 1.0f);
    while (x0 < sw) {
        int index = 0;
        const FontGlyph *g;
        C2D_Image img;
        if (!font_next(&p, &index)) break;
        g = font_glyph(index, scale);
        if (g->w > 0 && g->h > 0) {
            sub.width = g->w;
            sub.height = g->h;
            sub.left = (float)g->x / (float)aw;
            sub.right = (float)(g->x + g->w) / (float)aw;
            sub.top = 1.0f - (float)g->y / (float)ah;
            sub.bottom = 1.0f - (float)(g->y + g->h) / (float)ah;
            img.tex = &font_tex;
            img.subtex = &sub;
            C2D_DrawImageAt(img, (float)(x0 + g->left), (float)(y + g->top), 0.0f, &tint, 1.0f, 1.0f);
        }
        x0 += g->advance;
    }
}
