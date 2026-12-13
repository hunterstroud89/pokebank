/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Text is a font8x8 atlas, not the system font, so it still draws in an
 * emulator that has no shared-font dump. Sprites are uploaded as RGBA8.
 */
#include "draw.h"
#include "font.h"

#include <citro2d.h>
#include <string.h>

typedef struct GpuSpr {
    const uint8_t *key;
    C3D_Tex tex;
    Tex3DS_SubTexture sub;
    int live;
} GpuSpr;

static GpuSpr gpu[30];
static C3D_Tex font_tex;
static Tex3DS_SubTexture font_sub[128];
static int font_ready;
static int gpu_ready;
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
    u32 *dst;
    if (!C3D_TexInit(&font_tex, 128, 128, GPU_RGBA8)) return 0;
    dst = (u32 *)font_tex.data;
    memset(dst, 0, 128 * 128 * 4);
    for (int idx = 0; idx < 128; idx++) {
        const unsigned char *g = font_bytes(idx);
        int col = idx % 16;
        int row = idx / 16;
        for (int y = 0; y < 8; y++) {
            unsigned bits = g[y];
            for (int x = 0; x < 8; x++) {
                if ((bits >> x) & 1) {
                    write_texel(dst, 128, col * 8 + x, row * 8 + y, 0xFFFFFFFFu);
                }
            }
        }
        font_sub[idx].width = 8;
        font_sub[idx].height = 8;
        font_sub[idx].left = (float)(col * 8) / 128.0f;
        font_sub[idx].right = (float)((col + 1) * 8) / 128.0f;
        font_sub[idx].top = 1.0f - (float)(row * 8) / 128.0f;
        font_sub[idx].bottom = 1.0f - (float)((row + 1) * 8) / 128.0f;
    }
    C3D_TexSetFilter(&font_tex, GPU_NEAREST, GPU_NEAREST);
    C3D_TexFlush(&font_tex);
    font_ready = 1;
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
    if (!top_tgt || !bot_tgt || !build_font()) {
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
    if (font_ready) {
        C3D_TexDelete(&font_tex);
        font_ready = 0;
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
    C2D_DrawCircleSolid((float)x + r, (float)y + r, 0, r, color);
    C2D_DrawCircleSolid((float)x + (float)w - r, (float)y + r, 0, r, color);
    C2D_DrawCircleSolid((float)x + r, (float)y + (float)h - r, 0, r, color);
    C2D_DrawCircleSolid((float)x + (float)w - r, (float)y + (float)h - r, 0, r, color);
}

void draw_circle(int cx, int cy, int radius, uint32_t color) {
    if (radius <= 0) return;
    C2D_DrawCircleSolid((float)cx, (float)cy, 0, (float)radius, color);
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
        if (!C3D_TexInit(&gpu[idx].tex, 32, 32, GPU_RGBA8)) return;
        dst = (u32 *)gpu[idx].tex.data;
        memset(dst, 0, 32 * 32 * 4);
        for (int yy = 0; yy < sp->h && yy < 32; yy++) {
            for (int xx = 0; xx < sp->w && xx < 32; xx++) {
                const uint8_t *s = sp->rgba + (yy * sp->w + xx) * 4;
                /* GPU_RGBA8 memory order is A, B, G, R. C2D_Color32 is the other way around. */
                u32 pixel = (u32)s[3] | ((u32)s[2] << 8) | ((u32)s[1] << 16) | ((u32)s[0] << 24);
                write_texel(dst, 32, xx, yy, pixel);
            }
        }
        C3D_TexSetFilter(&gpu[idx].tex, GPU_LINEAR, GPU_LINEAR);
        C3D_TexFlush(&gpu[idx].tex);
        gpu[idx].sub.width = (u16)sp->w;
        gpu[idx].sub.height = (u16)sp->h;
        gpu[idx].sub.left = 0.0f;
        gpu[idx].sub.right = (float)sp->w / 32.0f;
        gpu[idx].sub.top = 1.0f;
        gpu[idx].sub.bottom = 1.0f - (float)sp->h / 32.0f;
        gpu[idx].key = sp->rgba;
        gpu[idx].live = 1;
        slot = &gpu[idx];
    }
    img.tex = &slot->tex;
    img.subtex = &slot->sub;
    C2D_DrawImageAt(img, (float)x, (float)y, 0.0f, NULL, (float)w / (float)slot->sub.width, (float)h / (float)slot->sub.height);
}

void draw_text(int x, int y, int scale, uint32_t color, const char *text) {
    const char *p = text ? text : "";
    C2D_ImageTint tint;
    int sw = cur == 0 ? DRAW_TOP_W : DRAW_BOT_W;
    int x0 = x;
    if (!font_ready || scale < 1) return;
    C2D_PlainImageTint(&tint, color, 1.0f);
    while (x0 < sw) {
        int index = 0;
        C2D_Image img;
        if (!font_next(&p, NULL, &index)) break;
        img.tex = &font_tex;
        img.subtex = &font_sub[index];
        C2D_DrawImageAt(img, (float)x0, (float)y, 0.0f, &tint, (float)scale, (float)scale);
        x0 += 8 * scale;
    }
}
