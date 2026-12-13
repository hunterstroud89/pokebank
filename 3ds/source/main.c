/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "app.h"
#include "draw.h"
#include "sound.h"

#include <3ds.h>
#include <malloc.h>
#include <stdio.h>
#include <string.h>

static u32 *soc_buf;
static int soc_ok;
static int http_ok;

static void map_keys(u32 keys, int *out) {
    if (keys & KEY_A) *out |= BTN_A;
    if (keys & KEY_B) *out |= BTN_B;
    if (keys & KEY_X) *out |= BTN_X;
    if (keys & KEY_Y) *out |= BTN_Y;
    if (keys & KEY_L) *out |= BTN_L;
    if (keys & KEY_R) *out |= BTN_R;
    if (keys & KEY_START) *out |= BTN_START;
    if (keys & KEY_SELECT) *out |= BTN_SELECT;
    if (keys & KEY_DUP) *out |= BTN_UP;
    if (keys & KEY_DDOWN) *out |= BTN_DOWN;
    if (keys & KEY_DLEFT) *out |= BTN_LEFT;
    if (keys & KEY_DRIGHT) *out |= BTN_RIGHT;
}

static void fill_input(Input *in) {
    u32 down = hidKeysDown();
    u32 held = hidKeysHeld();
    touchPosition touch;
    memset(in, 0, sizeof *in);
    map_keys(down, &in->down);
    map_keys(held, &in->held);
    if (down & KEY_TOUCH) {
        hidTouchRead(&touch);
        in->touch = 1;
        in->tx = touch.px;
        in->ty = touch.py;
    }
}

static int keyboard(const char *prefill, char *out, int outlen) {
    static SwkbdState swkbd;
    static char buf[128];
    SwkbdButton button;
    swkbdInit(&swkbd, SWKBD_TYPE_WESTERN, 2, 80);
    swkbdSetHintText(&swkbd, "host:port");
    swkbdSetButton(&swkbd, SWKBD_BUTTON_LEFT, "Cancel", false);
    swkbdSetButton(&swkbd, SWKBD_BUTTON_RIGHT, "OK", true);
    swkbdSetValidation(&swkbd, SWKBD_NOTEMPTY_NOTBLANK, 0, 0);
    swkbdSetFeatures(&swkbd, SWKBD_DARKEN_TOP_SCREEN | SWKBD_DEFAULT_QWERTY | SWKBD_ALLOW_HOME);
    if (prefill && prefill[0]) swkbdSetInitialText(&swkbd, prefill);
    memset(buf, 0, sizeof buf);
    button = swkbdInputText(&swkbd, buf, sizeof buf);
    if (button != SWKBD_BUTTON_RIGHT) return 0;
    snprintf(out, (size_t)outlen, "%s", buf);
    return 1;
}

static void wait_error(const char *msg) {
    while (aptMainLoop()) {
        hidScanInput();
        if (hidKeysDown() & KEY_START) break;
        draw_start();
        draw_screen(0);
        draw_clear(PK_RGBA(8, 36, 42, 255));
        draw_text(16, 48, 2, PK_RGBA(255, 255, 255, 255), "PokeBank");
        draw_text(16, 88, 1, PK_RGBA(255, 196, 160, 255), msg);
        draw_text(16, 200, 1, PK_RGBA(214, 236, 234, 255), "START quits");
        draw_screen(1);
        draw_clear(PK_RGBA(14, 122, 116, 255));
        draw_present();
    }
}

static void shutdown_all(void) {
    app_shutdown();
    sound_exit();
    draw_exit();
    if (http_ok) httpcExit();
    if (soc_ok) socExit();
    free(soc_buf);
    soc_buf = NULL;
    gfxExit();
}

int main(int argc, char **argv) {
    gfxInitDefault();
    if (!draw_init()) {
        gfxExit();
        return 1;
    }
    soc_buf = (u32 *)memalign(0x1000, 0x100000);
    if (!soc_buf) {
        wait_error("Not enough memory for the network.");
        shutdown_all();
        return 1;
    }
    if (R_FAILED(socInit(soc_buf, 0x100000))) {
        wait_error("Could not start the network.");
        shutdown_all();
        return 1;
    }
    soc_ok = 1;
    /* POST and PUT need a shared buffer. GET can pass 0. Size is page-aligned. */
    if (R_FAILED(httpcInit(0x10000))) {
        wait_error("Could not start HTTP.");
        shutdown_all();
        return 1;
    }
    http_ok = 1;
    sound_init();
    app_boot();
    app_set_launch_path(argc > 0 ? argv[0] : NULL);
    while (aptMainLoop()) {
        Input in;
        char prefill[96];
        hidScanInput();
        fill_input(&in);
        app_handle_input(&in);
        if (app_quit_requested()) break;
        if (app_take_keyboard(prefill, (int)sizeof prefill)) {
            char typed[96];
            draw_start();
            app_draw();
            draw_present();
            if (keyboard(prefill, typed, (int)sizeof typed)) app_submit_host(typed);
            else app_cancel_keyboard();
            continue;
        }
        if (app_job() && !app_update_busy()) {
            draw_start();
            app_draw();
            draw_present();
            app_run_job();
        }
        app_service();
        draw_start();
        app_draw();
        draw_present();
    }
    shutdown_all();
    return 0;
}
