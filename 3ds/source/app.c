/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "app.h"

#include "config.h"
#include "draw.h"
#include "font.h"
#include "http.h"
#include "model.h"

#include <stdio.h>
#include <string.h>

#define COL_TOP PK_RGBA(8, 36, 42, 255)
#define COL_BOT PK_RGBA(14, 122, 116, 255)
#define COL_SLOT PK_RGBA(232, 248, 246, 255)
#define COL_EMPTY PK_RGBA(255, 255, 255, 46)
#define COL_GOLD PK_RGBA(244, 196, 48, 255)
#define COL_TEXT PK_RGBA(255, 255, 255, 255)
#define COL_DIM PK_RGBA(214, 236, 234, 255)
#define COL_DARK PK_RGBA(12, 48, 52, 255)
#define COL_ERR PK_RGBA(255, 196, 160, 255)
#define COL_OK PK_RGBA(186, 245, 214, 255)
#define COL_PANEL PK_RGBA(6, 58, 62, 230)

#define GRID_X 12
#define GRID_Y 20
#define SLOT_W 46
#define SLOT_H 36
#define SLOT_GAP 4
#define JSON_MAX (6 * 1024 * 1024)
#define PNG_MAX (512 * 1024)
#define JSON_MS 12000
#define PNG_MS 2500

enum { JOB_NONE = 0, JOB_ALL = 1, JOB_SPRITES = 2 };

static const char *NATURES[25] = {
    "Hardy", "Lonely", "Brave", "Adamant", "Naughty",
    "Bold", "Docile", "Relaxed", "Impish", "Lax",
    "Timid", "Hasty", "Serious", "Jolly", "Naive",
    "Modest", "Mild", "Quiet", "Bashful", "Rash",
    "Calm", "Gentle", "Sassy", "Careful", "Quirky"
};

static const struct { int id; const char *name; } GAMES[] = {
    {1, "Sapphire"}, {2, "Ruby"}, {3, "Emerald"}, {4, "FireRed"}, {5, "LeafGreen"},
    {7, "HeartGold"}, {8, "SoulSilver"}, {10, "Diamond"}, {11, "Pearl"}, {12, "Platinum"},
    {15, "Colosseum/XD"}, {20, "White"}, {21, "Black"}, {22, "White 2"}, {23, "Black 2"},
    {24, "X"}, {25, "Y"}, {26, "Alpha Sapphire"}, {27, "Omega Ruby"},
    {30, "Sun"}, {31, "Moon"}, {32, "Ultra Sun"}, {33, "Ultra Moon"}, {34, "Pokemon GO"},
    {35, "Red (VC)"}, {36, "Green (VC)"}, {37, "Blue (VC)"}, {38, "Yellow (VC)"},
    {39, "Gold (VC)"}, {40, "Silver (VC)"}, {41, "Crystal (VC)"},
    {42, "Let's Go Pikachu"}, {43, "Let's Go Eevee"}, {44, "Sword"}, {45, "Shield"},
    {47, "Legends: Arceus"}, {48, "Brilliant Diamond"}, {49, "Shining Pearl"},
    {50, "Scarlet"}, {51, "Violet"}, {52, "Legends: Z-A"}
};

static struct {
    Model live;
    Sprite sprites[30];
    char host[96];
    char message[160];
    int screen;
    int back_screen;
    int box_index;
    int cursor;
    int reachable;
    int job;
    int kbd_pending;
    int quit;
    int sprite_box;
    int sprite_note;
    int save_warning;
    int settings_row;
} g;

static void set_msg(const char *s) {
    snprintf(g.message, sizeof g.message, "%s", s ? s : "");
}

static int starts_ci(const char *s, const char *pfx) {
    while (*pfx) {
        unsigned char a = (unsigned char)*s++;
        unsigned char b = (unsigned char)*pfx++;
        if (a >= 'A' && a <= 'Z') a = (unsigned char)(a + 32);
        if (b >= 'A' && b <= 'Z') b = (unsigned char)(b + 32);
        if (a != b) return 0;
    }
    return 1;
}

static int host_char(unsigned char c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
           c == '.' || c == '_' || c == '-' || c == ':';
}

static int normalize_host(const char *in, char *out, int outlen, char *err, int errlen) {
    char tmp[128];
    const char *s = in ? in : "";
    int n = 0;
    while (*s == ' ' || *s == '\t') s++;
    while (*s && n + 1 < (int)sizeof tmp) tmp[n++] = *s++;
    tmp[n] = 0;
    while (n > 0 && (tmp[n - 1] == ' ' || tmp[n - 1] == '\t')) tmp[--n] = 0;
    if (starts_ci(tmp, "https://")) {
        snprintf(err, (size_t)errlen, "The 3DS cannot use HTTPS. Enter host:port.");
        return 0;
    }
    if (starts_ci(tmp, "http://")) {
        memmove(tmp, tmp + 7, strlen(tmp + 7) + 1);
        n = (int)strlen(tmp);
    }
    while (n > 0 && tmp[n - 1] == '/') tmp[--n] = 0;
    if (n == 0) {
        snprintf(err, (size_t)errlen, "Enter a host and optional port.");
        return 0;
    }
    if (n > 80) {
        snprintf(err, (size_t)errlen, "That address is too long.");
        return 0;
    }
    for (int i = 0; i < n; i++) {
        if (!host_char((unsigned char)tmp[i])) {
            snprintf(err, (size_t)errlen, "Use only letters, numbers, dots, and a port.");
            return 0;
        }
    }
    char *colon = strchr(tmp, ':');
    if (colon) {
        if (strchr(colon + 1, ':')) {
            snprintf(err, (size_t)errlen, "Enter host:port. IPv6 is not supported.");
            return 0;
        }
        if (colon == tmp || colon[1] == 0) {
            snprintf(err, (size_t)errlen, "Enter host:port.");
            return 0;
        }
        int port = 0;
        for (char *p = colon + 1; *p; p++) {
            if (*p < '0' || *p > '9') {
                snprintf(err, (size_t)errlen, "The port must be a number.");
                return 0;
            }
            port = port * 10 + (*p - '0');
            if (port > 65535) {
                snprintf(err, (size_t)errlen, "The port must be 1 to 65535.");
                return 0;
            }
        }
        if (port < 1) {
            snprintf(err, (size_t)errlen, "The port must be 1 to 65535.");
            return 0;
        }
    }
    snprintf(out, (size_t)outlen, "%s", tmp);
    if (err && errlen > 0) err[0] = 0;
    return 1;
}

static void release_sprites(void) {
    draw_forget_sprites();
    for (int i = 0; i < 30; i++) sprite_clear(&g.sprites[i]);
    g.sprite_box = -1;
}

void app_boot(void) {
    char raw[96], norm[96], err[120];
    release_sprites();
    memset(&g, 0, sizeof g);
    g.sprite_box = -1;
    g.back_screen = SCR_VIEW;
    if (config_load(raw, (int)sizeof raw) && normalize_host(raw, norm, (int)sizeof norm, err, (int)sizeof err)) {
        snprintf(g.host, sizeof g.host, "%s", norm);
        g.screen = SCR_VIEW;
        g.job = JOB_ALL;
    } else {
        g.screen = SCR_SETUP;
        g.kbd_pending = 1;
    }
}

void app_shutdown(void) {
    release_sprites();
}

int app_quit_requested(void) { return g.quit; }
int app_job(void) { return g.job; }

int app_take_keyboard(char *prefill, int prefill_len) {
    if (!g.kbd_pending) return 0;
    g.kbd_pending = 0;
    snprintf(prefill, (size_t)prefill_len, "%s", g.host);
    return 1;
}

void app_cancel_keyboard(void) {
    g.kbd_pending = 0;
    if (!g.host[0]) {
        g.screen = SCR_SETUP;
        set_msg("Press A to enter the server address.");
    }
}

void app_submit_host(const char *raw) {
    char norm[96], err[120];
    if (!normalize_host(raw, norm, (int)sizeof norm, err, (int)sizeof err)) {
        set_msg(err);
        if (!g.live.loaded) g.screen = g.host[0] ? SCR_ERROR : SCR_SETUP;
        return;
    }
    g.save_warning = !config_save(norm);
    snprintf(g.host, sizeof g.host, "%s", norm);
    g.box_index = 0;
    g.cursor = 0;
    g.screen = SCR_VIEW;
    g.job = JOB_ALL;
    g.message[0] = 0;
}

static void open_settings(void) {
    g.back_screen = g.screen == SCR_SETTINGS || g.screen == SCR_TRANSFER ? g.back_screen : g.screen;
    g.screen = SCR_SETTINGS;
    g.settings_row = 0;
}

static void shift_box(int dir) {
    int n = g.live.box_count;
    if (n <= 0) return;
    g.box_index = (g.box_index + dir + n) % n;
    if (g.sprite_box != g.box_index && g.job != JOB_ALL) g.job = JOB_SPRITES;
}

static void slot_xy(int slot, int *x, int *y) {
    *x = GRID_X + (slot % 6) * (SLOT_W + SLOT_GAP);
    *y = GRID_Y + (slot / 6) * (SLOT_H + SLOT_GAP);
}

static void activate_setting(int row) {
    g.settings_row = row;
    if (row == 0) g.kbd_pending = 1;
    else if (row == 1) g.screen = SCR_TRANSFER;
    else g.screen = g.back_screen;
}

void app_handle_input(const Input *in) {
    if (!in) return;
    if (in->down & BTN_START) {
        g.quit = 1;
        return;
    }
    if (g.screen == SCR_SETUP) {
        if (in->down & BTN_A) g.kbd_pending = 1;
        return;
    }
    if (g.screen == SCR_TRANSFER) {
        if (in->down & (BTN_B | BTN_A)) g.screen = SCR_SETTINGS;
        return;
    }
    if (g.screen == SCR_SETTINGS) {
        if (in->down & BTN_UP) {
            if (g.settings_row > 0) g.settings_row--;
        }
        if (in->down & BTN_DOWN) {
            if (g.settings_row < 2) g.settings_row++;
        }
        if (in->down & BTN_A) activate_setting(g.settings_row);
        if (in->down & BTN_B) g.screen = g.back_screen;
        if (in->touch) {
            for (int i = 0; i < 3; i++) {
                int y = 28 + i * 44;
                if (in->ty >= y && in->ty < y + 36 && in->tx >= 8 && in->tx < 312) activate_setting(i);
            }
        }
        if ((in->down & BTN_Y) && g.host[0]) g.job = JOB_ALL;
        return;
    }
    if ((in->down & BTN_Y) && g.host[0]) g.job = JOB_ALL;
    if ((in->down & BTN_X) && g.host[0]) open_settings();
    if (g.screen == SCR_ERROR) {
        if ((in->down & BTN_A) && g.host[0]) g.job = JOB_ALL;
        return;
    }
    if (g.screen != SCR_VIEW || g.live.box_count <= 0) return;
    int col = g.cursor % 6;
    int row = g.cursor / 6;
    if (in->down & BTN_L) shift_box(-1);
    if (in->down & BTN_R) shift_box(1);
    if (in->down & BTN_LEFT) {
        if (col == 0) {
            shift_box(-1);
            g.cursor = row * 6 + 5;
        } else g.cursor--;
    }
    if (in->down & BTN_RIGHT) {
        if (col == 5) {
            shift_box(1);
            g.cursor = row * 6;
        } else g.cursor++;
    }
    if ((in->down & BTN_UP) && row > 0) g.cursor -= 6;
    if ((in->down & BTN_DOWN) && row < 4) g.cursor += 6;
    if (in->touch) {
        for (int slot = 0; slot < 30; slot++) {
            int x, y;
            slot_xy(slot, &x, &y);
            if (in->tx >= x && in->tx < x + SLOT_W && in->ty >= y && in->ty < y + SLOT_H) g.cursor = slot;
        }
    }
}

static int fetch_doc(const char *path, const char *what, HttpResponse *r, char *err, int errlen) {
    char url[256];
    snprintf(url, sizeof url, "http://%s%s", g.host, path);
    http_get(url, JSON_MS, JSON_MAX, r);
    if (r->transport || r->status == 0) {
        snprintf(err, (size_t)errlen, "%s", r->error[0] ? r->error : "Could not reach the server.");
        return 0;
    }
    if (r->status != 200) {
        snprintf(err, (size_t)errlen, "The server returned HTTP %d while loading %s.", r->status, what);
        return 0;
    }
    if (!r->body || r->length <= 0) {
        snprintf(err, (size_t)errlen, "The server sent an empty %s response.", what);
        return 0;
    }
    return 1;
}

static int reload(void) {
    static Model scratch;
    HttpResponse r;
    char err[160];
    model_clear(&scratch);
    memset(&r, 0, sizeof r);
    if (!fetch_doc("/api/vault/storage/main/bank", "the bank list", &r, err, (int)sizeof err) ||
        !model_parse_banks(&scratch, (const char *)r.body, r.length, err, (int)sizeof err)) {
        if (!r.error[0] && err[0] == 0) snprintf(err, sizeof err, "Could not read the bank list.");
        http_free(&r);
        g.reachable = 0;
        set_msg(err[0] ? err : "Could not read the bank list.");
        return 0;
    }
    http_free(&r);
    if (!fetch_doc("/api/vault/storage/box", "the box list", &r, err, (int)sizeof err) ||
        !model_parse_boxes(&scratch, (const char *)r.body, r.length, err, (int)sizeof err)) {
        http_free(&r);
        g.reachable = 0;
        set_msg(err[0] ? err : "Could not read the box list.");
        return 0;
    }
    http_free(&r);
    if (!fetch_doc("/api/vault/storage/main/pkm-version", "Pokemon", &r, err, (int)sizeof err) ||
        !model_parse_pkm(&scratch, (const char *)r.body, r.length, err, (int)sizeof err)) {
        http_free(&r);
        g.reachable = 0;
        set_msg(err[0] ? err : "Could not read the Pokemon list.");
        return 0;
    }
    http_free(&r);
    if (fetch_doc("/api/maker/names", "names", &r, err, (int)sizeof err)) {
        if (!model_parse_names(&scratch, (const char *)r.body, r.length, err, (int)sizeof err)) {
            scratch.species_count = 0;
            scratch.ability_count = 0;
            scratch.nature_count = 0;
        }
    }
    http_free(&r);
    scratch.loaded = 1;
    g.live = scratch;
    if (g.box_index >= g.live.box_count) g.box_index = g.live.box_count > 0 ? g.live.box_count - 1 : 0;
    if (g.cursor < 0 || g.cursor > 29) g.cursor = 0;
    g.reachable = 1;
    g.screen = SCR_VIEW;
    if (g.save_warning) set_msg("Connected, but the address could not be saved.");
    else g.message[0] = 0;
    return 1;
}

static void load_sprites(void) {
    int streak = 0;
    release_sprites();
    g.sprite_box = g.box_index;
    g.sprite_note = 0;
    if (!g.live.loaded || g.box_index < 0 || g.box_index >= g.live.box_count) return;
    for (int slot = 0; slot < 30; slot++) {
        const Pkm *p = model_slot(&g.live, g.box_index, slot);
        HttpResponse r;
        char url[192];
        if (!p || p->species <= 0) continue;
        if (streak >= 2) {
            g.sprite_note = 1;
            break;
        }
        snprintf(url, sizeof url, "http://%s/img/pokemon/%s%d.png", g.host, p->shiny ? "shiny/" : "", p->species);
        http_get(url, PNG_MS, PNG_MAX, &r);
        if (r.transport || r.status == 0) streak++;
        else {
            streak = 0;
            if (r.status == 200 && r.body && r.length > 0) {
                if (!sprite_from_png(&g.sprites[slot], r.body, r.length)) sprite_clear(&g.sprites[slot]);
            }
        }
        http_free(&r);
    }
}

void app_run_job(void) {
    int job = g.job;
    g.job = 0;
    if (!g.host[0]) {
        g.screen = SCR_SETUP;
        return;
    }
    if (job == JOB_ALL && !reload()) {
        if (!g.live.loaded) g.screen = SCR_ERROR;
        return;
    }
    if (job == JOB_ALL || job == JOB_SPRITES) load_sprites();
}

static const char *species_name(int id) {
    if (id >= 0 && id < g.live.species_count && g.live.species[id][0]) return g.live.species[id];
    return NULL;
}

static const char *nature_name(int id) {
    if (id >= 0 && id < g.live.nature_count && g.live.natures[id][0]) return g.live.natures[id];
    if (id >= 0 && id < 25) return NATURES[id];
    return "Unknown";
}

static const char *game_name(int v) {
    static char buf[24];
    for (size_t i = 0; i < sizeof GAMES / sizeof GAMES[0]; i++) {
        if (GAMES[i].id == v) return GAMES[i].name;
    }
    snprintf(buf, sizeof buf, "Game %d", v);
    return buf;
}

static const char *gender_name(int gender) {
    if (gender == 0) return "Male";
    if (gender == 1) return "Female";
    if (gender == 2) return "Genderless";
    return "Unknown";
}

static void show_name(const Pkm *p, char *dst, int n) {
    const char *sp;
    if (p->nicknamed && p->nickname[0]) {
        snprintf(dst, (size_t)n, "%s", p->nickname);
        return;
    }
    sp = species_name(p->species);
    if (sp) snprintf(dst, (size_t)n, "%s", sp);
    else snprintf(dst, (size_t)n, "#%d", p->species);
}

static int text_line(int x, int y, int scale, uint32_t col, const char *text) {
    draw_text(x, y, scale, col, text);
    return y + 8 * scale + 4;
}

static void draw_wrap(int x, int y, int scale, int max_w, uint32_t col, const char *text) {
    char line[96];
    const char *p = text ? text : "";
    line[0] = 0;
    while (*p) {
        char word[48];
        char trial[96];
        int wlen = 0;
        while (*p == ' ') p++;
        if (!*p) break;
        while (*p && *p != ' ' && wlen + 1 < (int)sizeof word) word[wlen++] = *p++;
        word[wlen] = 0;
        if (!line[0]) snprintf(trial, sizeof trial, "%s", word);
        else snprintf(trial, sizeof trial, "%s %s", line, word);
        if (line[0] && font_width_px(trial, scale) > max_w) {
            draw_text(x, y, scale, col, line);
            y += 8 * scale + 3;
            snprintf(line, sizeof line, "%s", word);
        } else snprintf(line, sizeof line, "%s", trial);
    }
    if (line[0]) draw_text(x, y, scale, col, line);
}

static int box_filled(int box_index) {
    int seen[30];
    int n = 0;
    const char *id;
    if (box_index < 0 || box_index >= g.live.box_count) return 0;
    id = g.live.boxes[box_index].id;
    memset(seen, 0, sizeof seen);
    for (int i = 0; i < g.live.pkm_count; i++) {
        int s = g.live.pkm[i].slot;
        if (s >= 0 && s < 30 && !seen[s] && strcmp(g.live.pkm[i].box_id, id) == 0) {
            seen[s] = 1;
            n++;
        }
    }
    return n;
}

static void draw_status(int y) {
    char count[16], boxes[24], line[80];
    const char *lead;
    uint32_t col = COL_DIM;
    if (g.job == JOB_ALL && !g.live.loaded) {
        draw_text(16, y, 1, COL_DIM, "Loading...");
        return;
    }
    if (!g.live.loaded) {
        draw_text(16, y, 1, COL_DIM, g.host[0] ? "Not connected" : "No server yet");
        return;
    }
    if (g.live.pkm_truncated) snprintf(count, sizeof count, "%d+", g.live.pkm_count);
    else snprintf(count, sizeof count, "%d", g.live.pkm_count);
    if (g.live.box_truncated) snprintf(boxes, sizeof boxes, "%d+ boxes", g.live.box_count);
    else snprintf(boxes, sizeof boxes, "%d boxes", g.live.box_count);
    lead = g.reachable ? "Reachable" : "Unreachable";
    col = g.reachable ? COL_OK : COL_ERR;
    snprintf(line, sizeof line, "%s | %s Pokemon | %s", lead, count, boxes);
    draw_text(16, y, 1, col, line);
}

static void draw_details(const Pkm *p) {
    char name[64], meta[80], iv1[64], iv2[64], dex[16];
    const char *sp;
    const char *ab = NULL;
    int y = 78;
    int scale;
    if (!p) {
        text_line(16, y, 2, COL_TEXT, "Empty slot");
        snprintf(meta, sizeof meta, "Slot %d of 30", g.cursor + 1);
        text_line(16, y + 24, 1, COL_DIM, meta);
        return;
    }
    show_name(p, name, (int)sizeof name);
    scale = font_width_px(name, 2) <= 360 ? 2 : 1;
    y = 86;
    y = text_line(16, y, scale, COL_TEXT, name);
    sp = species_name(p->species);
    if (p->nicknamed && sp) y = text_line(16, y, 1, COL_DIM, sp);
    if (p->species >= 0 && p->species < 1000) snprintf(dex, sizeof dex, "No. %03d", p->species);
    else snprintf(dex, sizeof dex, "No. %d", p->species);
    snprintf(meta, sizeof meta, "%s   Lv %d   %s", dex, p->level, gender_name(p->gender));
    y = text_line(16, y, 1, COL_TEXT, meta);
    y = text_line(16, y, 1, p->shiny ? COL_GOLD : COL_TEXT, p->shiny ? "Shiny: Yes" : "Shiny: No");
    snprintf(meta, sizeof meta, "Nature: %s", nature_name(p->nature));
    y = text_line(16, y, 1, COL_TEXT, meta);
    if (p->ability >= 0 && p->ability < g.live.ability_count && g.live.abilities[p->ability][0])
        ab = g.live.abilities[p->ability];
    if (ab) {
        snprintf(meta, sizeof meta, "Ability: %s%s", ab, p->hidden_ability ? " (hidden)" : "");
        y = text_line(16, y, 1, COL_TEXT, meta);
    }
    snprintf(meta, sizeof meta, "OT: %s", p->ot[0] ? p->ot : "-");
    y = text_line(16, y, 1, COL_TEXT, meta);
    snprintf(meta, sizeof meta, "Origin: %s", p->version >= 0 ? game_name(p->version) : "Unknown");
    y = text_line(16, y, 1, COL_TEXT, meta);
    if (p->has_ivs) {
        snprintf(iv1, sizeof iv1, "HP %d   Atk %d   Def %d", p->ivs[0], p->ivs[1], p->ivs[2]);
        snprintf(iv2, sizeof iv2, "SpA %d   SpD %d   Spe %d", p->ivs[3], p->ivs[4], p->ivs[5]);
        y = text_line(16, y, 1, COL_TEXT, iv1);
        text_line(16, y, 1, COL_TEXT, iv2);
    } else {
        text_line(16, y, 1, COL_DIM, "IVs unknown");
    }
}

static void draw_top(void) {
    draw_screen(0);
    draw_clear(COL_TOP);
    draw_text(16, 8, 2, COL_TEXT, "Pok\xC3\xA9" "Bank");
    if (g.screen == SCR_SETUP) {
        draw_wrap(16, 40, 1, 360, COL_TEXT, "Connect to your bank. Type the address of the computer running the web UI.");
        draw_wrap(16, 78, 1, 360, COL_DIM, "Plain HTTP on your home network, for example host:8090. HTTPS is not supported.");
    } else if (g.screen == SCR_SETTINGS) {
        draw_text(16, 40, 1, COL_DIM, "Server");
        draw_text(16, 56, 2, COL_TEXT, g.host[0] ? g.host : "Not set");
        draw_wrap(16, 88, 1, 360, COL_DIM, "Saved on the SD card as 3ds/pokebank/config.ini. The 3DS uses plain HTTP.");
    } else if (g.screen == SCR_TRANSFER) {
        draw_text(16, 40, 2, COL_TEXT, "Transfer from game");
        draw_wrap(16, 72, 1, 360, COL_TEXT,
                  "Reading a Gen 6 or Gen 7 save and uploading one Pokemon is not in this version. "
                  "That needs FSUSER archive access and a PK6 or PK7 reader. Use the Pokebank web UI to move Pokemon for now.");
    } else if (g.screen == SCR_ERROR) {
        draw_status(36);
        draw_wrap(16, 64, 1, 360, COL_ERR, g.message[0] ? g.message : "Something went wrong.");
        draw_text(16, 150, 1, COL_TEXT, "Press Y to retry.");
        draw_text(16, 166, 1, COL_DIM, "Press X for settings. START quits.");
    } else {
        const Box *box = (g.live.box_count > 0) ? &g.live.boxes[g.box_index] : NULL;
        draw_status(36);
        if (g.sprite_note) draw_text(16, 50, 1, COL_DIM, "Some sprites did not load.");
        if (!g.live.loaded) {
            draw_text(16, 78, 1, COL_DIM, "Waiting for the server.");
        } else if (!box) {
            draw_text(16, 78, 2, COL_TEXT, "No boxes");
            draw_wrap(16, 108, 1, 360, COL_DIM, "This bank has no Home boxes yet. Inventory and external mirror boxes are hidden.");
        } else {
            char title[64];
            snprintf(title, sizeof title, "%s", box->name[0] ? box->name : "Box");
            draw_text(16, 64, 2, COL_TEXT, title);
            draw_details(model_slot(&g.live, g.box_index, g.cursor));
        }
        if (g.message[0]) draw_text(16, 214, 1, COL_ERR, g.message);
        else draw_text(16, 226, 1, COL_DIM, "Y refresh   X settings   START quit");
    }
    if (g.job) {
        const char *t = g.job == JOB_SPRITES ? "Loading sprites..." : "Loading boxes...";
        draw_fill(70, 100, 260, 28, COL_PANEL);
        draw_text(86, 108, 1, COL_TEXT, t);
    }
}

static void draw_slot(int slot) {
    const Pkm *p = model_slot(&g.live, g.box_index, slot);
    int x, y;
    uint32_t fill = p ? COL_SLOT : COL_EMPTY;
    slot_xy(slot, &x, &y);
    if (slot == g.cursor) {
        draw_fill(x, y, SLOT_W, SLOT_H, COL_GOLD);
        draw_fill(x + 2, y + 2, SLOT_W - 4, SLOT_H - 4, fill);
    } else {
        draw_fill(x, y, SLOT_W, SLOT_H, fill);
    }
    if (!p) return;
    if (g.sprites[slot].ready) draw_sprite(x + 7, y + 2, SPRITE_PX, SPRITE_PX, &g.sprites[slot]);
    else {
        char dex[12], name[16];
        const char *sp = species_name(p->species);
        if (p->species >= 0 && p->species < 1000) snprintf(dex, sizeof dex, "#%03d", p->species);
        else snprintf(dex, sizeof dex, "#%d", p->species);
        draw_text(x + 7, y + 6, 1, COL_DARK, dex);
        if (sp) {
            snprintf(name, sizeof name, "%.5s", sp);
            draw_text(x + 4, y + 18, 1, COL_DARK, name);
        }
    }
    if (p->shiny) draw_fill(x + SLOT_W - 8, y + 3, 5, 5, COL_GOLD);
}

static void draw_bottom(void) {
    draw_screen(1);
    draw_clear(COL_BOT);
    if (g.screen == SCR_SETUP) {
        draw_text(16, 48, 2, COL_TEXT, "Server address");
        if (g.message[0]) draw_wrap(16, 88, 1, 288, COL_ERR, g.message);
        else draw_wrap(16, 88, 1, 288, COL_TEXT, "Press A to type the address. For example, host:8090.");
        draw_text(16, 210, 1, COL_DIM, "START quits");
    } else if (g.screen == SCR_SETTINGS) {
        static const char *rows[3] = {
            "Change server",
            "Transfer from game (coming soon)",
            "Back"
        };
        draw_text(16, 6, 1, COL_TEXT, "Settings");
        for (int i = 0; i < 3; i++) {
            int y = 28 + i * 44;
            int on = i == g.settings_row;
            draw_fill(8, y, 304, 36, on ? COL_GOLD : COL_PANEL);
            draw_text(16, y + 14, 1, on ? COL_DARK : COL_TEXT, rows[i]);
        }
        draw_text(16, 210, 1, COL_DIM, "A select   B back");
    } else if (g.screen == SCR_TRANSFER) {
        draw_wrap(16, 36, 1, 288, COL_TEXT, "Transfer from game (coming soon). This build does not read a cartridge or SD save.");
        draw_text(16, 210, 1, COL_DIM, "Press B to go back");
    } else if (g.screen == SCR_ERROR) {
        draw_wrap(16, 40, 1, 288, COL_TEXT, g.message[0] ? g.message : "Could not reach the server.");
        draw_text(16, 150, 1, COL_TEXT, "Press Y to retry.");
        draw_text(16, 210, 1, COL_DIM, "X settings   START quit");
    } else if (!g.live.loaded || g.live.box_count <= 0) {
        draw_text(16, 48, 2, COL_TEXT, g.live.loaded ? "No boxes" : "Boxes");
        draw_wrap(16, 88, 1, 288, COL_TEXT, g.live.loaded ? "Nothing to show yet." : "The box grid will appear here.");
        draw_text(16, 210, 1, COL_DIM, "Y refresh   X settings   START quit");
    } else {
        const Box *box = &g.live.boxes[g.box_index];
        char right[48];
        snprintf(right, sizeof right, "%d/30  %d/%d", box_filled(g.box_index), g.box_index + 1, g.live.box_count);
        draw_text(12, 4, 1, COL_TEXT, box->name[0] ? box->name : "Box");
        draw_text(320 - 8 - font_width_px(right, 1), 4, 1, COL_DIM, right);
        for (int slot = 0; slot < 30; slot++) draw_slot(slot);
        draw_text(12, 226, 1, COL_DIM, "L R box  D-pad move  Touch");
    }
    if (g.job && g.screen != SCR_VIEW) {
        draw_fill(30, 180, 260, 24, COL_PANEL);
        draw_text(40, 186, 1, COL_TEXT, g.job == JOB_SPRITES ? "Loading sprites..." : "Loading boxes...");
    }
}

void app_draw(void) {
    draw_top();
    draw_bottom();
}

void app_probe(AppProbe *out) {
    const Pkm *p;
    const Sprite *sp;
    memset(out, 0, sizeof *out);
    out->screen = g.screen;
    out->job = g.job;
    out->boxes = g.live.box_count;
    out->pkm = g.live.pkm_count;
    out->box_index = g.box_index;
    out->cursor = g.cursor;
    out->reachable = g.reachable;
    out->settings_row = g.settings_row;
    snprintf(out->host, sizeof out->host, "%s", g.host);
    snprintf(out->message, sizeof out->message, "%s", g.message);
    if (g.live.box_count > 0) snprintf(out->box0, sizeof out->box0, "%s", g.live.boxes[0].name);
    if (g.live.box_count > 1) snprintf(out->box1, sizeof out->box1, "%s", g.live.boxes[1].name);
    for (int i = 0; i < g.live.pkm_count; i++) {
        if (g.live.pkm[i].species == 150) out->has_mewtwo = 1;
    }
    p = model_slot(&g.live, g.box_index, g.cursor);
    if (p) {
        out->slot_species = p->species;
        out->slot_shiny = p->shiny;
        out->slot_level = p->level;
        out->slot_nature = p->nature;
        out->slot_iv0 = p->has_ivs ? p->ivs[0] : -1;
        out->slot_iv1 = p->has_ivs ? p->ivs[1] : -1;
        out->slot_version = p->version;
        out->slot_nicknamed = p->nicknamed;
        show_name(p, out->shown, (int)sizeof out->shown);
        snprintf(out->ot, sizeof out->ot, "%s", p->ot);
    } else out->slot_species = -1;
    sp = (g.cursor >= 0 && g.cursor < 30) ? &g.sprites[g.cursor] : NULL;
    if (sp && sp->ready && sp->rgba && sp->w > 0 && sp->h > 0) {
        long rs = 0, gs = 0, bs = 0;
        int n = 0;
        out->sprite_ready = 1;
        out->sprite_corner_a = sp->rgba[3];
        for (int i = 0; i < sp->w * sp->h; i++) {
            if (sp->rgba[i * 4 + 3] > 200) {
                rs += sp->rgba[i * 4];
                gs += sp->rgba[i * 4 + 1];
                bs += sp->rgba[i * 4 + 2];
                n++;
            }
        }
        out->sprite_opaque = n;
        if (n) {
            out->sprite_r = (int)(rs / n);
            out->sprite_g = (int)(gs / n);
            out->sprite_b = (int)(bs / n);
        }
    }
}
