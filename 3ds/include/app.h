/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_APP_H
#define POKEBANK_APP_H

enum {
    BTN_A = 1 << 0,
    BTN_B = 1 << 1,
    BTN_X = 1 << 2,
    BTN_Y = 1 << 3,
    BTN_L = 1 << 4,
    BTN_R = 1 << 5,
    BTN_START = 1 << 6,
    BTN_UP = 1 << 7,
    BTN_DOWN = 1 << 8,
    BTN_LEFT = 1 << 9,
    BTN_RIGHT = 1 << 10,
    BTN_SELECT = 1 << 11
};

enum {
    SCR_SETUP = 0,
    SCR_VIEW = 1,
    SCR_ERROR = 2,
    SCR_SETTINGS = 3,
    SCR_TRANSFER = 4,
    SCR_MENU = 5,
    SCR_DEX = 6
};

typedef struct Input {
    int down;
    int held;
    int touch;
    int tx;
    int ty;
} Input;

typedef struct AppProbe {
    int screen;
    int job;
    int boxes;
    int pkm;
    int box_index;
    int cursor;
    int reachable;
    int slot_species;
    int slot_shiny;
    int slot_level;
    int slot_nature;
    int slot_iv0;
    int slot_iv1;
    int slot_version;
    int slot_nicknamed;
    int sprite_ready;
    int sprite_r;
    int sprite_g;
    int sprite_b;
    int sprite_opaque;
    int sprite_corner_a;
    int has_mewtwo;
    int settings_row;
    int holding;
    int page;
    int favorite;
    int menu_row;
    int fav_view;
    int fav_page;
    char box0[40];
    char box1[40];
    char host[96];
    char shown[40];
    char slot_type[16];
    char ot[24];
    char message[160];
} AppProbe;

void app_boot(void);
void app_shutdown(void);
void app_set_launch_path(const char *path);
int app_update_busy(void);
/* Polls the update check. On the 3DS this can download an update. */
int app_service(void);
int app_quit_requested(void);
void app_handle_input(const Input *in);
int app_take_keyboard(char *prefill, int prefill_len);
void app_submit_host(const char *raw);
void app_cancel_keyboard(void);
int app_job(void);
void app_run_job(void);
void app_draw(void);
void app_probe(AppProbe *out);

#endif
