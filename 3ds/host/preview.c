/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Drives the same UI the 3DS draws, against the mock server, and writes PPM frames.
 */
#include "app.h"
#include "draw_soft.h"
#include "font.h"
#include "model.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int fails;

static void expect(int cond, const char *msg) {
    if (cond) return;
    fprintf(stderr, "FAIL %s\n", msg);
    fails++;
}

static int parser_ok(void) {
    Model *m = calloc(1, sizeof *m);
    char err[96];
    const char *banks =
        "[{\"id\":\"7\",\"name\":\"Caf\\u00e9\",\"isDefault\":true,\"isExternal\":false,\"order\":2,"
        "\"extra\":{\"a\":[1,{\"b\":true}]}},{\"id\":\"ext\",\"name\":\"Mirror\",\"isExternal\":true,\"order\":1}]";
    const char *boxes =
        "[{\"id\":\"10\",\"type\":0,\"name\":\"Favorites\",\"order\":1,\"bankId\":\"7\",\"slotCount\":30},"
        "{\"id\":\"11\",\"type\":0,\"name\":\"Breeding\",\"order\":0,\"bankId\":\"7\",\"slotCount\":30},"
        "{\"id\":99,\"type\":-1000,\"name\":\"Items\",\"order\":3,\"bankId\":\"7\"},"
        "{\"id\":\"90\",\"type\":0,\"name\":\"Mirror\",\"order\":2,\"bankId\":\"ext\"},"
        "{\"id\":\"5\",\"type\":0,\"name\":\"Other\",\"order\":4,\"bankId\":null}]";
    const char *pkm =
        "[{\"boxId\":11,\"boxSlot\":0,\"species\":1,\"nickname\":\"Bud\",\"isNicknamed\":false,"
        "\"types\":[0,12,4],\"eVs\":[1,2,3,4,5,6],\"iVs\":[9,8,7,6,5,4],\"ribbons\":{\"a\":true},\"moves\":[1,2]},"
        "{\"boxId\":\"5\",\"boxSlot\":3,\"species\":25},"
        "{\"boxId\":99,\"boxSlot\":0,\"species\":150}]";
    int ok = 1;
    if (!m) return 0;
    if (!model_parse_banks(m, banks, (int)strlen(banks), err, (int)sizeof err)) {
        fprintf(stderr, "parser banks: %s\n", err);
        ok = 0;
    } else if (strcmp(m->banks[0].name, "Caf\xC3\xA9") != 0 || m->bank_count != 2 || !m->banks[1].is_external) {
        fprintf(stderr, "parser bank name [%s]\n", m->banks[0].name);
        ok = 0;
    }
    if (ok && !model_parse_boxes(m, boxes, (int)strlen(boxes), err, (int)sizeof err)) {
        fprintf(stderr, "parser boxes: %s\n", err);
        ok = 0;
    } else if (ok && (m->box_count != 3 || strcmp(m->boxes[0].name, "Breeding") != 0 ||
                      strcmp(m->boxes[1].name, "Favorites") != 0 || strcmp(m->boxes[2].name, "Other") != 0)) {
        fprintf(stderr, "parser box filter count=%d first=%s\n", m->box_count, m->boxes[0].name);
        ok = 0;
    }
    if (ok && !model_parse_pkm(m, pkm, (int)strlen(pkm), err, (int)sizeof err)) {
        fprintf(stderr, "parser pkm: %s\n", err);
        ok = 0;
    } else if (ok && (m->pkm_count != 2 || m->pkm[0].ivs[0] != 9 || m->pkm[0].ivs[1] != 8 ||
                      m->pkm[0].nicknamed || strcmp(m->pkm[0].nickname, "Bud") != 0 ||
                      m->pkm[0].type_count != 2 || m->pkm[0].types[0] != 11 || m->pkm[0].types[1] != 3)) {
        fprintf(stderr, "parser pkm count=%d iv0=%d types=%d/%d\n", m->pkm_count, m->pkm[0].ivs[0],
                m->pkm[0].type_count, m->pkm[0].types[0]);
        ok = 0;
    }
    if (ok && model_parse_banks(m, "[] trailing", 11, err, (int)sizeof err)) {
        fprintf(stderr, "parser accepted trailing data\n");
        ok = 0;
    }
    free(m);
    return ok;
}

static int near_count(int screen, int r0, int g0, int b0, int tol) {
    int w = 0, h = 0, n = 0;
    const uint8_t *p = draw_pixels(screen, &w, &h);
    for (int i = 0; i < w * h; i++) {
        int r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2];
        if (abs(r - r0) <= tol && abs(g - g0) <= tol && abs(b - b0) <= tol) n++;
    }
    return n;
}

static void shot(const char *dir, const char *name) {
    char top[512], bot[512];
    snprintf(top, sizeof top, "%s/%s-top.ppm", dir, name);
    snprintf(bot, sizeof bot, "%s/%s-bot.ppm", dir, name);
    draw_start();
    app_draw();
    draw_present();
    draw_write_ppm(top, bot);
    printf("wrote %s\n", name);
}

static void tap(int buttons) {
    Input in;
    memset(&in, 0, sizeof in);
    in.down = buttons;
    app_handle_input(&in);
}

static void touch_at(int x, int y) {
    Input in;
    memset(&in, 0, sizeof in);
    in.touch = 1;
    in.tx = x;
    in.ty = y;
    app_handle_input(&in);
}

static const char *arg_value(int argc, char **argv, const char *key) {
    for (int i = 1; i < argc - 1; i++) {
        if (!strcmp(argv[i], key)) return argv[i + 1];
    }
    return NULL;
}

int main(int argc, char **argv) {
    const char *host = arg_value(argc, argv, "--host");
    const char *out = arg_value(argc, argv, "--out");
    const char *cfg = getenv("POKEBANK_CONFIG");
    AppProbe p;
    char prefill[96];
    if (!host || !out) {
        fprintf(stderr, "usage: preview --host host:port --out dir\n");
        return 2;
    }
    if (!cfg || !cfg[0]) cfg = "/tmp/pokebank-3ds-preview.ini";
    remove(cfg);
    expect(font_width_px("Pok\xC3\xA9" "Bank", 2) == 73 && font_line_px(2) == 20, "title face is 16px, not a stretched 8px");
    expect(parser_ok(), "JSON parser");
    if (!draw_init()) {
        fprintf(stderr, "draw_init failed\n");
        return 1;
    }
    app_boot();
    app_probe(&p);
    expect(p.screen == SCR_SETUP && p.job == 0, "first run opens setup");
    expect(app_take_keyboard(prefill, (int)sizeof prefill) == 1, "keyboard is offered");
    shot(out, "01-setup");
    expect(near_count(1, 220, 244, 248, 36) > 8000, "setup bottom is the mint backdrop");
    app_cancel_keyboard();
    app_probe(&p);
    expect(p.screen == SCR_SETUP && strstr(p.message, "Press A") != NULL, "cancel asks for A");
    shot(out, "02-setup-retry");
    tap(BTN_A);
    expect(app_take_keyboard(prefill, (int)sizeof prefill) == 1, "A opens the keyboard again");
    app_submit_host("https://host");
    app_probe(&p);
    expect(p.screen == SCR_SETUP && strstr(p.message, "HTTPS") != NULL, "https is rejected");
    app_submit_host("127.0.0.1:1");
    expect(app_job() != 0, "bad host still starts a load");
    app_run_job();
    app_probe(&p);
    expect(p.screen == SCR_ERROR && p.reachable == 0 && p.message[0], "unreachable server shows an error");
    shot(out, "03-error");
    app_submit_host(host);
    expect(app_job() != 0, "good host starts a load");
    app_run_job();
    app_probe(&p);
    expect(p.reachable == 1, "server is reachable");
    expect(p.boxes == 2 && p.pkm == 35, "home boxes and pokemon count");
    expect(strcmp(p.box0, "Breeding") == 0 && strcmp(p.box1, "Favorites") == 0, "boxes sorted by order");
    expect(p.box_index == 0 && p.cursor == 0 && p.slot_species == 1, "first slot is Bulbasaur");
    expect(!p.slot_shiny && p.slot_level == 5 && p.slot_nature == 0 && p.slot_version == 24, "Bulbasaur details");
    expect(p.slot_iv0 == 15 && !p.slot_nicknamed && strcmp(p.shown, "Bulbasaur") == 0, "nickname flag and species name");
    expect(strcmp(p.slot_type, "Grass") == 0, "Bulbasaur type is Grass");
    expect(strcmp(p.ot, "Ken") == 0 && !p.has_mewtwo, "OT and excluded mirror pokemon");
    expect(p.sprite_ready && p.sprite_corner_a == 0 && p.sprite_opaque > 50, "Bulbasaur sprite decoded with alpha");
    expect(p.sprite_g > p.sprite_r && p.sprite_g > p.sprite_b, "Bulbasaur sprite is green");
    shot(out, "04-boxes");
    expect(near_count(0, 0x1C, 0xC0, 0xB1, 12) > 40, "cursor ring is on the top screen");
    expect(near_count(0, 255, 255, 255, 0) > 40, "top screen has the white slots");
    tap(BTN_R);
    tap(BTN_RIGHT);
    tap(BTN_RIGHT);
    expect(app_job() != 0, "changing boxes loads sprites");
    app_run_job();
    app_probe(&p);
    expect(p.box_index == 1 && p.cursor == 2 && p.slot_species == 25, "cursor landed on Pikachu");
    expect(p.slot_shiny && p.slot_level == 50 && p.slot_nature == 10 && p.slot_version == 32, "Pikachu details");
    expect(p.slot_iv0 == 31 && p.slot_iv1 == 0 && strcmp(p.shown, "Spark") == 0 && strcmp(p.ot, "Ash") == 0, "IVs nickname OT");
    expect(p.sprite_ready && p.sprite_r > 180 && p.sprite_g > 160 && p.sprite_b < p.sprite_r, "shiny sprite");
    shot(out, "05-pikachu");
    tap(BTN_L);
    expect(app_job() != 0, "returning to a box reloads its sprites");
    app_run_job();
    tap(BTN_LEFT);
    tap(BTN_LEFT);
    tap(BTN_Y);
    app_probe(&p);
    expect(p.holding == 1 && p.box_index == 0 && p.cursor == 0 && p.slot_species == 1, "Y picks up Bulbasaur");
    shot(out, "11-move");
    tap(BTN_RIGHT);
    tap(BTN_RIGHT);
    tap(BTN_RIGHT);
    tap(BTN_RIGHT);
    tap(BTN_A);
    expect(app_job() != 0, "drop calls the bank");
    app_run_job();
    app_probe(&p);
    expect(p.holding == 0 && p.cursor == 4 && p.slot_species == 1, "Bulbasaur landed on Eevee's slot");
    expect(strstr(p.message, "Moved") != NULL, "move is confirmed");
    tap(BTN_LEFT);
    tap(BTN_LEFT);
    tap(BTN_LEFT);
    tap(BTN_LEFT);
    app_probe(&p);
    expect(p.cursor == 0 && p.slot_species == 133, "Eevee swapped into the old slot");
    shot(out, "08-after-move");
    tap(BTN_A);
    expect(app_job() == 0, "A does not favorite while browsing");
    app_probe(&p);
    expect(p.favorite == 0, "A left the favorite unchanged");
    touch_at(200 + 11, 6 + 11);
    expect(app_job() != 0, "the summary star toggles a favorite");
    app_run_job();
    app_probe(&p);
    expect(p.favorite == 1, "Eevee is a favorite");
    touch_at(200 + 11, 6 + 11);
    app_run_job();
    app_probe(&p);
    expect(p.favorite == 0, "favorite toggles off");
    tap(BTN_START);
    tap(BTN_DOWN);
    tap(BTN_DOWN);
    tap(BTN_A);
    expect(app_job() != 0, "favorites loads its page");
    app_run_job();
    app_probe(&p);
    expect(p.screen == SCR_VIEW && p.fav_view == 1 && p.fav_page == 0 && p.slot_species == 200,
           "favorites opens on the first page");
    tap(BTN_R);
    expect(app_job() != 0, "next favorites page loads sprites");
    app_run_job();
    app_probe(&p);
    expect(p.fav_page == 1 && p.cursor == 0 && p.slot_species == 230, "R reaches favorites past the first 30");
    tap(BTN_L);
    app_run_job();
    app_probe(&p);
    expect(p.fav_page == 0 && p.slot_species == 200, "L returns to the first favorites page");
    tap(BTN_START);
    tap(BTN_A);
    expect(app_job() != 0, "boxes reloads the grid");
    app_run_job();
    app_probe(&p);
    expect(p.fav_view == 0 && p.cursor == 0 && p.slot_species == 133, "Boxes leaves favorites");
    tap(BTN_X);
    app_probe(&p);
    expect(p.page == 1, "X opens the stats page");
    shot(out, "09-stats");
    tap(BTN_START);
    app_probe(&p);
    expect(p.screen == SCR_MENU, "START opens the menu");
    shot(out, "10-menu");
    tap(BTN_B);
    app_probe(&p);
    expect(p.screen == SCR_VIEW, "B closes the menu");
    tap(BTN_SELECT);
    app_probe(&p);
    expect(p.screen == SCR_SETTINGS, "SELECT opens settings");
    shot(out, "06-settings");
    tap(BTN_DOWN);
    tap(BTN_A);
    app_probe(&p);
    expect(p.screen == SCR_TRANSFER, "transfer row opens the stub");
    shot(out, "07-transfer");
    app_shutdown();
    app_boot();
    app_probe(&p);
    expect(p.screen == SCR_VIEW && p.job != 0 && strcmp(p.host, host) == 0, "saved address is loaded on the next launch");
    app_shutdown();
    draw_exit();
    if (fails) {
        fprintf(stderr, "%d check(s) failed\n", fails);
        return 1;
    }
    printf("preview ok\n");
    return 0;
}
