/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Top screen is the box. Bottom screen is the summary card from the v4 mockup.
 * Move uses PKVault PUT /api/vault/storage/move/pkm and POST .../action/save.
 * Favorites use pkmaker PUT /api/maker/favorites.
 * Button bodies, the cursor ring, and the chimes follow 3dsDL (GPL-3.0-or-later).
 */
#include "app.h"

#include "config.h"
#include "draw.h"
#include "font.h"
#include "http.h"
#include "icon.h"
#include "model.h"
#include "sound.h"
#include "version.h"

#ifdef __3DS__
#include "update_net.h"
#endif

#include <stdio.h>
#include <string.h>

/* Copied from web/style.css, not a nearby Tailwind green.
 * --teal #1cc0b1, --teal2 #0f9a8d, --teal3 #0b7d73,
 * --bg1 #e6f8f5, --bg2 #c4ede7, --ink #1f3338, --muted #6f858a.
 * The box frame is #3fd0c3 down to #18a99c. */
#define INK PK_RGBA(0x1F, 0x33, 0x38, 255)
#define INK_STRONG PK_RGBA(0x16, 0x30, 0x2C, 255)
#define INK_BUTTON PK_RGBA(0x0B, 0x7D, 0x73, 255)
#define INK_SOFT PK_RGBA(0x6F, 0x85, 0x8A, 255)
#define ACCENT PK_RGBA(0x1C, 0xC0, 0xB1, 255)
#define TEAL2 PK_RGBA(0x0F, 0x9A, 0x8D, 255)
#define TEAL3 PK_RGBA(0x0B, 0x7D, 0x73, 255)
#define FOCUS ACCENT
#define WHITE PK_RGBA(255, 255, 255, 255)
#define TOP_A PK_RGBA(0xE3, 0xF7, 0xF4, 255)
#define TOP_B PK_RGBA(0xC4, 0xED, 0xE7, 255)
#define BOT_A PK_RGBA(0xDF, 0xF7, 0xF3, 255)
#define BOT_B PK_RGBA(0xE8, 0xFA, 0xF7, 255)
#define SLOT_EMPTY PK_RGBA(0xE6, 0xF8, 0xF5, 255)
#define STAGE PK_RGBA(0xEA, 0xFA, 0xF7, 255)
#define SHINY_BG PK_RGBA(0xFB, 0xEE, 0xCB, 255)
#define SHINY_INK PK_RGBA(0xA8, 0x74, 0x0F, 255)
#define TYPE_BG PK_RGBA(0xE7, 0xF6, 0xF3, 255)
#define TRACK PK_RGBA(0xD4, 0xEF, 0xE9, 255)
#define IV_BAR ACCENT
#define EV_BAR TEAL3
#define GOLD PK_RGBA(224, 160, 32, 255)
#define COL_ERR PK_RGBA(176, 64, 48, 255)
#define TAB_TOP PK_RGBA(0x3F, 0xD0, 0xC3, 255)
#define TAB_BOT PK_RGBA(0x0F, 0x9A, 0x8D, 255)
#define EDGE PK_RGBA(0xCF, 0xE9, 0xE5, 255)
#define DOT_OFF PK_RGBA(0xB9, 0xD6, 0xD2, 255)
#define HINT_BOT PK_RGBA(0xF1, 0xF6, 0xF7, 255)
#define HINT_LIP PK_RGBA(0xD3, 0xDE, 0xE1, 255)
#define HINT_CAPC PK_RGBA(0xE3, 0xEA, 0xEC, 255)
#define RING PK_RGBA(0xCF, 0xE9, 0xE5, 255)
#define SHADOW PK_RGBA(0x0E, 0x8F, 0x84, 56)
#define BTN_BOT PK_RGBA(0xD4, 0xDE, 0xE2, 255)
#define BTN_SHADOW PK_RGBA(0x6A, 0x88, 0x90, 50)
#define CAP PK_RGBA(0xD7, 0xE0, 0xE4, 255)
#define CAP_INK PK_RGBA(0x1F, 0x33, 0x38, 255)
#define MINT_TILE PK_RGBA(0xD4, 0xF3, 0xEE, 255)
#define BOLD 3
#define BOLD_LG 4

#define SLOT_W 63
#define SLOT_H 39
#define GAP_X 3
#define GAP_Y 3
#define GRID_X0 4
#define GRID_Y0 27
#define NAV_Y 5
#define NAV_H 28
#define TAB_Y 209
#define STAR_X 283
#define STAR_Y 53
#define STAR_W 18
#define STAR_H 17
#define GEAR_X 281
#define GEAR_Y 6
#define GEAR_S 26
#define TAB_H 31
#define TAB_W 126
#define SET_ROWS 5
#define SET_Y0 20
#define SET_STEP 32
#define SET_H 28
#define JSON_MAX (6 * 1024 * 1024)
#define PNG_MAX (512 * 1024)
#define JSON_MS 12000
#define PNG_MS 2500

enum { JOB_NONE = 0, JOB_ALL = 1, JOB_SPRITES = 2, JOB_MOVE = 3, JOB_FAV = 4 };
enum {
    UPD_IDLE = 0,
    UPD_CHECKING,
    UPD_CURRENT,
    UPD_AVAILABLE,
    UPD_FAILED,
    UPD_DOWNLOADING,
    UPD_DONE
};

static const char *NATURES[25] = {
    "Hardy", "Lonely", "Brave", "Adamant", "Naughty",
    "Bold", "Docile", "Relaxed", "Impish", "Lax",
    "Timid", "Hasty", "Serious", "Jolly", "Naive",
    "Modest", "Mild", "Quiet", "Bashful", "Rash",
    "Calm", "Gentle", "Sassy", "Careful", "Quirky"
};

static const char *TYPES[18] = {
    "Normal", "Fighting", "Flying", "Poison", "Ground", "Rock", "Bug", "Ghost", "Steel",
    "Fire", "Water", "Grass", "Electric", "Psychic", "Ice", "Dragon", "Dark", "Fairy"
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

static const char *STAT_LBL[6] = {"HP", "Atk", "Def", "SpA", "SpD", "Spe"};
static uint8_t gear_px[14 * 14 * 4];
static uint8_t gear_menu[16 * 16 * 4];
static uint8_t star_on[18 * 17 * 4];
static uint8_t star_off[18 * 17 * 4];
static uint8_t star_slot[9 * 9 * 4];
static uint8_t star_teal[16 * 16 * 4];
static uint8_t folder_px[16 * 16 * 4];
static uint8_t info_px[16 * 16 * 4];
static int icons_ready;

static void ensure_icons(void) {
    if (icons_ready) return;
    icon_gear(gear_px, 14);
    icon_gear(gear_menu, 16);
    icon_mark_wh(star_on, 18, 17, 3, 224, 160, 32);
    icon_mark_wh(star_off, 18, 17, 4, 0x0F, 0x9A, 0x8D);
    icon_star(star_slot, 9, 1);
    icon_mark(star_teal, 16, 3, 0x0F, 0x9A, 0x8D);
    icon_folder(folder_px, 16);
    icon_info(info_px, 16);
    icons_ready = 1;
}

static struct {
    Model live;
    Sprite sprites[30];
    Sprite held;
    char host[96];
    char message[160];
    char hold_id[ID_W];
    char pend_id[ID_W];
    char pend_box[ID_W];
    int screen;
    int back_screen;
    int menu_back;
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
    int menu_row;
    int holding;
    int hold_box;
    int hold_slot;
    int pend_slot;
    int pend_on;
    int page;
    int fav_view;
    int fav_page;
    int dex_row;
    int dex_n;
    int dex_ids[160];
    int buttons;
    int update_state;
    int update_started;
    int update_again;
    int update_install;
    int update_pct;
    char update_status[96];
    char update_version[16];
    char update_cia[480];
    char update_dsx[480];
    char launch_path[256];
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
    {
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
    }
    snprintf(out, (size_t)outlen, "%s", tmp);
    if (err && errlen > 0) err[0] = 0;
    return 1;
}

static int safe_id(const char *s) {
    int n = 0;
    if (!s || !s[0]) return 0;
    for (; s[n]; n++) {
        char c = s[n];
        int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_';
        if (!ok || n >= 40) return 0;
    }
    return 1;
}

static void release_sprites(void) {
    draw_forget_sprites();
    for (int i = 0; i < 30; i++) sprite_clear(&g.sprites[i]);
    g.sprite_box = -1;
}

void app_boot(void) {
    char raw[96], norm[96], err[120];
    sprite_clear(&g.held);
    release_sprites();
    memset(&g, 0, sizeof g);
    g.sprite_box = -1;
    g.back_screen = SCR_VIEW;
    g.menu_back = SCR_VIEW;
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
#ifdef __3DS__
    update_net_shutdown();
#endif
    sprite_clear(&g.held);
    release_sprites();
}

void app_set_launch_path(const char *path) {
    snprintf(g.launch_path, sizeof g.launch_path, "%s", path ? path : "");
}

int app_update_busy(void) {
#ifdef __3DS__
    return g.update_state == UPD_DOWNLOADING || g.update_install || update_net_running();
#else
    return 0;
#endif
}

#ifdef __3DS__
static void paint_update(void) {
    draw_start();
    app_draw();
    draw_present();
}

static void on_update_progress(int pct, void *user) {
    (void)user;
    g.update_pct = pct;
    if (pct >= 0) snprintf(g.update_status, sizeof g.update_status, "Downloading v%s... %d%%", g.update_version, pct);
    else snprintf(g.update_status, sizeof g.update_status, "Downloading v%s...", g.update_version);
    paint_update();
}

static void apply_update_result(const UpdateOffer *offer, int code) {
    if (code < 0) {
        g.update_state = UPD_FAILED;
        snprintf(g.update_status, sizeof g.update_status, "Update check failed");
        return;
    }
    if (code == 0 || !offer || !offer->newer) {
        g.update_state = UPD_CURRENT;
        g.update_version[0] = 0;
        snprintf(g.update_status, sizeof g.update_status, "Up to date (v%s)", APP_VERSION);
        return;
    }
    g.update_state = UPD_AVAILABLE;
    snprintf(g.update_version, sizeof g.update_version, "%s", offer->version);
    snprintf(g.update_cia, sizeof g.update_cia, "%s", offer->cia_url);
    snprintf(g.update_dsx, sizeof g.update_dsx, "%s", offer->dsx_url);
    snprintf(g.update_status, sizeof g.update_status, "Update available: v%s", offer->version);
}
#endif

int app_service(void) {
#ifdef __3DS__
    UpdateOffer offer;
    char err[120];
    int code = 0;
    if (g.update_install && g.update_state == UPD_AVAILABLE) {
        UpdateOffer inst;
        memset(&inst, 0, sizeof inst);
        snprintf(inst.version, sizeof inst.version, "%s", g.update_version);
        snprintf(inst.cia_url, sizeof inst.cia_url, "%s", g.update_cia);
        snprintf(inst.dsx_url, sizeof inst.dsx_url, "%s", g.update_dsx);
        g.update_install = 0;
        g.update_state = UPD_DOWNLOADING;
        g.update_pct = -1;
        snprintf(g.update_status, sizeof g.update_status, "Downloading v%s...", g.update_version);
        paint_update();
        if (update_net_install(&inst, g.launch_path, on_update_progress, NULL, err, (int)sizeof err) == 0) {
            g.update_state = UPD_DONE;
            snprintf(g.update_status, sizeof g.update_status, "Updated to v%s - restart app to apply", g.update_version);
        } else {
            g.update_state = UPD_AVAILABLE;
            snprintf(g.update_status, sizeof g.update_status, "Update failed");
        }
        return 1;
    }
    if (update_net_running()) return 0;
    if (update_net_poll(&offer, err, (int)sizeof err, &code)) {
        apply_update_result(&offer, code);
        return 1;
    }
    if ((g.update_again || !g.update_started) && g.screen != SCR_SETUP && !g.kbd_pending && !g.job) {
        g.update_again = 0;
        g.update_started = 1;
        g.update_state = UPD_CHECKING;
        snprintf(g.update_status, sizeof g.update_status, "Checking GitHub...");
        update_net_start();
        return 1;
    }
    return 0;
#else
    if (g.update_install) {
        g.update_install = 0;
        g.update_state = UPD_FAILED;
        snprintf(g.update_status, sizeof g.update_status, "Update check failed");
        return 1;
    }
    if (g.update_again) {
        g.update_again = 0;
        g.update_state = UPD_FAILED;
        snprintf(g.update_status, sizeof g.update_status, "Update check failed");
        return 1;
    }
    return 0;
#endif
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
    g.holding = 0;
    g.fav_view = 0;
    g.fav_page = 0;
    sprite_clear(&g.held);
    g.screen = SCR_VIEW;
    g.job = JOB_ALL;
    g.message[0] = 0;
}

static void open_settings(void) {
    g.back_screen = (g.screen == SCR_SETTINGS || g.screen == SCR_TRANSFER) ? g.back_screen : g.screen;
    g.screen = SCR_SETTINGS;
    g.settings_row = 0;
}

static void open_menu(void) {
    if (g.screen == SCR_MENU) return;
    g.menu_back = g.screen;
    g.menu_row = 0;
    g.screen = SCR_MENU;
    sound_play(SND_SELECT);
}

static int fav_count(void) {
    int n = 0;
    for (int i = 0; i < g.live.pkm_count; i++) if (g.live.pkm[i].favorite) n++;
    return n;
}

static const Pkm *fav_at(int slot) {
    int n = 0;
    if (slot < 0) return NULL;
    for (int i = 0; i < g.live.pkm_count; i++) {
        if (!g.live.pkm[i].favorite) continue;
        if (n == slot) return &g.live.pkm[i];
        n++;
    }
    return NULL;
}

static int fav_pages(void) {
    int n = fav_count();
    if (n <= 0) return 1;
    return (n + 29) / 30;
}

static void clamp_fav_page(void) {
    int pages = fav_pages();
    if (g.fav_page >= pages) g.fav_page = pages - 1;
    if (g.fav_page < 0) g.fav_page = 0;
}

static const Pkm *shown(int slot) {
    if (g.fav_view) return fav_at(g.fav_page * 30 + slot);
    return model_slot(&g.live, g.box_index, slot);
}

static void shift_box(int dir) {
    int n = g.live.box_count;
    if (g.fav_view || n <= 0) return;
    g.box_index = (g.box_index + dir + n) % n;
    if (g.sprite_box != g.box_index && g.job != JOB_ALL && g.job != JOB_MOVE && g.job != JOB_FAV) g.job = JOB_SPRITES;
    sound_play(SND_MOVE);
}

static void shift_fav(int dir) {
    int pages = fav_pages();
    if (pages <= 1) return;
    g.fav_page = (g.fav_page + dir + pages) % pages;
    if (g.job != JOB_ALL && g.job != JOB_MOVE && g.job != JOB_FAV) g.job = JOB_SPRITES;
    sound_play(SND_MOVE);
}

static void shift_view(int dir) {
    if (g.fav_view) shift_fav(dir);
    else shift_box(dir);
}

static void slot_xy(int slot, int *x, int *y) {
    *x = GRID_X0 + (slot % 6) * (SLOT_W + GAP_X);
    *y = GRID_Y0 + (slot / 6) * (SLOT_H + GAP_Y);
}

static int hit(const Input *in, int x, int y, int w, int h) {
    return in->touch && in->tx >= x && in->ty >= y && in->tx < x + w && in->ty < y + h;
}

static void cancel_hold(void) {
    if (!g.holding) return;
    g.holding = 0;
    sprite_clear(&g.held);
    sound_play(SND_BACK);
}

static void begin_move(void) {
    const Pkm *p;
    if (g.fav_view) {
        set_msg("Open Boxes to move a Pokemon.");
        sound_play(SND_ERROR);
        return;
    }
    p = shown(g.cursor);
    if (!p || !safe_id(p->id)) {
        set_msg(p ? "This Pokemon has no id, so it cannot be moved." : "That slot is empty.");
        sound_play(SND_ERROR);
        return;
    }
    g.holding = 1;
    g.hold_box = g.box_index;
    g.hold_slot = g.cursor;
    snprintf(g.hold_id, sizeof g.hold_id, "%s", p->id);
    sprite_clear(&g.held);
    if (g.cursor >= 0 && g.cursor < 30) sprite_clone(&g.held, &g.sprites[g.cursor]);
    g.message[0] = 0;
    sound_play(SND_SELECT);
}

static void request_drop(void) {
    const Box *box;
    if (!g.holding) return;
    if (g.fav_view || g.box_index < 0 || g.box_index >= g.live.box_count) {
        set_msg("Open a box before dropping.");
        sound_play(SND_ERROR);
        return;
    }
    if (g.hold_box == g.box_index && g.hold_slot == g.cursor) {
        cancel_hold();
        set_msg("Put back.");
        return;
    }
    box = &g.live.boxes[g.box_index];
    if (!safe_id(g.hold_id) || !safe_id(box->id)) {
        set_msg("That box cannot be written.");
        sound_play(SND_ERROR);
        return;
    }
    snprintf(g.pend_id, sizeof g.pend_id, "%s", g.hold_id);
    snprintf(g.pend_box, sizeof g.pend_box, "%s", box->id);
    g.pend_slot = g.cursor;
    g.job = JOB_MOVE;
}

static void request_fav(void) {
    const Pkm *p = shown(g.cursor);
    if (g.holding) {
        request_drop();
        return;
    }
    if (!p || !safe_id(p->id)) {
        set_msg(p ? "This Pokemon has no id." : "That slot is empty.");
        sound_play(SND_ERROR);
        return;
    }
    snprintf(g.pend_id, sizeof g.pend_id, "%s", p->id);
    g.pend_on = !p->favorite;
    g.job = JOB_FAV;
}

static void activate_setting(int row) {
    g.settings_row = row;
    if (row == 0) g.kbd_pending = 1;
    else if (row == 1) g.screen = SCR_TRANSFER;
    else if (row == 2) {
        if (g.update_state == UPD_CHECKING || g.update_state == UPD_DOWNLOADING) return;
        if (g.update_state == UPD_AVAILABLE) g.update_install = 1;
        else g.update_again = 1;
    } else if (row == 3) g.quit = 1;
    else g.screen = g.back_screen;
    sound_play(row == 4 ? SND_BACK : SND_SELECT);
}

static void build_dex(void) {
    g.dex_n = 0;
    g.dex_row = 0;
    for (int i = 0; i < g.live.pkm_count; i++) {
        int sp = g.live.pkm[i].species;
        int seen = 0;
        if (sp <= 0) continue;
        for (int k = 0; k < g.dex_n; k++) if (g.dex_ids[k] == sp) seen = 1;
        if (seen || g.dex_n >= (int)(sizeof g.dex_ids / sizeof g.dex_ids[0])) continue;
        g.dex_ids[g.dex_n++] = sp;
    }
    for (int i = 1; i < g.dex_n; i++) {
        int key = g.dex_ids[i];
        int j = i - 1;
        while (j >= 0 && g.dex_ids[j] > key) {
            g.dex_ids[j + 1] = g.dex_ids[j];
            j--;
        }
        g.dex_ids[j + 1] = key;
    }
}

static void activate_menu(int row) {
    g.menu_row = row;
    if (row == 0) {
        g.fav_view = 0;
        g.screen = SCR_VIEW;
        if (g.live.loaded) g.job = JOB_SPRITES;
        sound_play(SND_SELECT);
    } else if (row == 1) {
        build_dex();
        g.screen = SCR_DEX;
        sound_play(SND_SELECT);
    } else if (row == 2) {
        g.fav_view = 1;
        g.fav_page = 0;
        g.cursor = 0;
        g.screen = SCR_VIEW;
        if (g.live.loaded) g.job = JOB_SPRITES;
        sound_play(SND_SELECT);
    } else {
        open_settings();
        sound_play(SND_SELECT);
    }
}

static void move_cursor(int dirx, int diry) {
    int col = g.cursor % 6;
    int row = g.cursor / 6;
    if (dirx < 0) {
        if (col == 0) {
            if (g.fav_view) {
                if (fav_pages() > 1) {
                    shift_fav(-1);
                    g.cursor = row * 6 + 5;
                }
            } else {
                shift_box(-1);
                g.cursor = row * 6 + 5;
            }
        } else {
            g.cursor--;
            sound_play(SND_MOVE);
        }
    } else if (dirx > 0) {
        if (col == 5) {
            if (g.fav_view) {
                if (fav_pages() > 1) {
                    shift_fav(1);
                    g.cursor = row * 6;
                }
            } else {
                shift_box(1);
                g.cursor = row * 6;
            }
        } else {
            g.cursor++;
            sound_play(SND_MOVE);
        }
    } else if (diry < 0 && row > 0) {
        g.cursor -= 6;
        sound_play(SND_MOVE);
    } else if (diry > 0 && row < 4) {
        g.cursor += 6;
        sound_play(SND_MOVE);
    }
}

void app_handle_input(const Input *in) {
    if (!in) return;
    g.buttons = in->held;
    if (g.screen == SCR_SETUP) {
        if (in->down & BTN_A) g.kbd_pending = 1;
        if (in->down & BTN_START) g.quit = 1;
        return;
    }
    if (g.screen == SCR_TRANSFER) {
        if (in->down & (BTN_B | BTN_A)) {
            g.screen = SCR_SETTINGS;
            sound_play(SND_BACK);
        }
        return;
    }
    if (g.screen == SCR_DEX) {
        if ((in->down & BTN_UP) && g.dex_row > 0) g.dex_row--;
        if ((in->down & BTN_DOWN) && g.dex_row + 1 < g.dex_n) g.dex_row++;
        if (in->down & BTN_B) {
            g.screen = SCR_MENU;
            sound_play(SND_BACK);
        }
        return;
    }
    if (g.screen == SCR_MENU) {
        if ((in->down & BTN_UP) && g.menu_row > 0) g.menu_row--;
        if ((in->down & BTN_DOWN) && g.menu_row < 3) g.menu_row++;
        if (in->down & BTN_A) activate_menu(g.menu_row);
        if (in->down & (BTN_B | BTN_START)) {
            g.screen = g.menu_back == SCR_MENU ? SCR_VIEW : g.menu_back;
            sound_play(SND_BACK);
        }
        if (in->touch) {
            for (int i = 0; i < 4; i++) {
                if (hit(in, 12, 36 + i * 44, 296, 38)) activate_menu(i);
            }
        }
        return;
    }
    if (g.screen == SCR_SETTINGS) {
        if ((in->down & BTN_UP) && g.settings_row > 0) g.settings_row--;
        if ((in->down & BTN_DOWN) && g.settings_row < SET_ROWS - 1) g.settings_row++;
        if (in->down & BTN_A) activate_setting(g.settings_row);
        if (in->down & (BTN_B | BTN_SELECT)) {
            g.screen = g.back_screen;
            sound_play(SND_BACK);
        }
        if (in->touch) {
            for (int i = 0; i < SET_ROWS; i++) {
                if (hit(in, 8, SET_Y0 + i * SET_STEP, 304, SET_H)) activate_setting(i);
            }
        }
        if ((in->down & BTN_Y) && g.host[0]) g.job = JOB_ALL;
        return;
    }
    if (g.screen == SCR_ERROR) {
        if ((in->down & (BTN_A | BTN_Y)) && g.host[0]) g.job = JOB_ALL;
        if (in->down & BTN_SELECT) open_settings();
        if (in->down & BTN_START) open_menu();
        return;
    }
    if (g.screen != SCR_VIEW) return;
    if (in->down & BTN_START) {
        open_menu();
        return;
    }
    if ((in->down & BTN_SELECT) || hit(in, GEAR_X, GEAR_Y, GEAR_S, GEAR_S)) {
        open_settings();
        sound_play(SND_SELECT);
        return;
    }
    if ((in->down & BTN_X) || hit(in, 0, TAB_Y, TAB_W, TAB_H)) {
        g.page ^= 1;
        sound_play(SND_SELECT);
        return;
    }
    if ((in->down & BTN_Y) || hit(in, 320 - TAB_W, TAB_Y, TAB_W, TAB_H)) {
        if (!g.holding) begin_move();
        return;
    }
    if (g.holding) {
        if ((in->down & BTN_A) || hit(in, 8, NAV_Y, 130, NAV_H)) {
            request_drop();
            return;
        }
        if ((in->down & BTN_B) || hit(in, 144, NAV_Y, 130, NAV_H)) {
            cancel_hold();
            set_msg("Cancelled.");
            return;
        }
    } else {
        if (hit(in, 8, NAV_Y, 71, NAV_H)) shift_view(-1);
        if (hit(in, 83, NAV_Y, 112, NAV_H)) {
            open_menu();
            return;
        }
        if (hit(in, 199, NAV_Y, 71, NAV_H)) shift_view(1);
        if (hit(in, STAR_X, STAR_Y, STAR_W, STAR_H)) request_fav();
        if (in->down & BTN_B) sound_play(SND_BACK);
    }
    if (g.live.box_count <= 0 && !g.fav_view) return;
    if (in->down & BTN_L) shift_view(-1);
    if (in->down & BTN_R) shift_view(1);
    if (in->down & BTN_LEFT) move_cursor(-1, 0);
    if (in->down & BTN_RIGHT) move_cursor(1, 0);
    if (in->down & BTN_UP) move_cursor(0, -1);
    if (in->down & BTN_DOWN) move_cursor(0, 1);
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

static int write_json(const char *method, const char *path, const char *json, char *err, int errlen) {
    HttpResponse r;
    char url[256];
    memset(&r, 0, sizeof r);
    snprintf(url, sizeof url, "http://%s%s", g.host, path);
    http_call(method, url, json, JSON_MS, 64 * 1024, &r);
    if (r.transport || r.status == 0) {
        snprintf(err, (size_t)errlen, "%s", r.error[0] ? r.error : "Could not reach the server.");
        http_free(&r);
        return 0;
    }
    if (r.status < 200 || r.status >= 300) {
        snprintf(err, (size_t)errlen, "The server returned HTTP %d.", r.status);
        http_free(&r);
        return 0;
    }
    http_free(&r);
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
    if (fetch_doc("/api/maker/favorites", "favorites", &r, err, (int)sizeof err)) {
        model_parse_favorites(&scratch, (const char *)r.body, r.length, err, (int)sizeof err);
    }
    http_free(&r);
    scratch.loaded = 1;
    g.live = scratch;
    if (g.box_index >= g.live.box_count) g.box_index = g.live.box_count > 0 ? g.live.box_count - 1 : 0;
    if (g.cursor < 0 || g.cursor > 29) g.cursor = 0;
    clamp_fav_page();
    g.reachable = 1;
    g.screen = SCR_VIEW;
    if (g.save_warning) set_msg("Connected, but the address could not be saved.");
    else g.message[0] = 0;
    return 1;
}

static int refresh_favorites(void) {
    HttpResponse r;
    char err[120];
    memset(&r, 0, sizeof r);
    if (!fetch_doc("/api/maker/favorites", "favorites", &r, err, (int)sizeof err) ||
        !model_parse_favorites(&g.live, (const char *)r.body, r.length, err, (int)sizeof err)) {
        http_free(&r);
        set_msg(err[0] ? err : "Could not read favorites.");
        return 0;
    }
    http_free(&r);
    return 1;
}

static void load_sprites(void) {
    int streak = 0;
    release_sprites();
    g.sprite_box = g.fav_view ? -2 : g.box_index;
    g.sprite_note = 0;
    if (!g.live.loaded) return;
    for (int slot = 0; slot < 30; slot++) {
        const Pkm *p = shown(slot);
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

static int do_move(char *err, int errlen) {
    char json[192];
    snprintf(json, sizeof json,
             "{\"pkmIds\":[\"%s\"],\"sourceSaveId\":null,\"targetSaveId\":null,"
             "\"targetBoxId\":\"%s\",\"targetBoxSlots\":[%d],\"attached\":false}",
             g.pend_id, g.pend_box, g.pend_slot);
    if (!write_json("PUT", "/api/vault/storage/move/pkm", json, err, errlen)) return 0;
    if (!write_json("POST", "/api/vault/storage/action/save", "{}", err, errlen)) {
        snprintf(err, (size_t)errlen, "Moved, but the bank did not save. Refresh and check.");
        return 1;
    }
    err[0] = 0;
    return 1;
}

static int do_fav(char *err, int errlen) {
    char json[96];
    snprintf(json, sizeof json, "{\"id\":\"%s\",\"on\":%s}", g.pend_id, g.pend_on ? "true" : "false");
    return write_json("PUT", "/api/maker/favorites", json, err, errlen);
}

void app_run_job(void) {
    int job = g.job;
    char err[160];
    g.job = 0;
    if (!g.host[0]) {
        g.screen = SCR_SETUP;
        return;
    }
    if (job == JOB_MOVE) {
        err[0] = 0;
        if (!do_move(err, (int)sizeof err)) {
            set_msg(err[0] ? err : "Could not move that Pokemon.");
            sound_play(SND_ERROR);
            return;
        }
        g.holding = 0;
        sprite_clear(&g.held);
        if (!reload()) {
            if (!g.live.loaded) g.screen = SCR_ERROR;
            return;
        }
        load_sprites();
        set_msg(err[0] ? err : "Moved.");
        sound_play(SND_NOTIFY);
        return;
    }
    if (job == JOB_FAV) {
        err[0] = 0;
        if (!do_fav(err, (int)sizeof err)) {
            set_msg(err[0] ? err : "Could not update favorites.");
            sound_play(SND_ERROR);
            return;
        }
        if (!refresh_favorites()) {
            sound_play(SND_ERROR);
            return;
        }
        if (g.fav_view) {
            clamp_fav_page();
            load_sprites();
        }
        set_msg(g.pend_on ? "Marked as a favorite." : "Removed from favorites.");
        sound_play(SND_SELECT);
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

static const char *type_name(int id) {
    if (id >= 0 && id < g.live.type_name_count && g.live.type_names[id][0]) return g.live.type_names[id];
    if (id >= 0 && id < 18) return TYPES[id];
    return NULL;
}

static const char *move_name(int id) {
    if (id > 0 && id < g.live.move_name_count && g.live.move_names[id][0]) return g.live.move_names[id];
    return NULL;
}

static const char *item_name(int id) {
    if (id > 0 && id < g.live.item_name_count && g.live.item_names[id][0]) return g.live.item_names[id];
    return "None";
}

static const char *game_name(int v) {
    static char buf[24];
    for (size_t i = 0; i < sizeof GAMES / sizeof GAMES[0]; i++) {
        if (GAMES[i].id == v) return GAMES[i].name;
    }
    snprintf(buf, sizeof buf, "Game %d", v);
    return buf;
}

static const char *gender_short(int gender) {
    if (gender == 0) return "M";
    if (gender == 1) return "F";
    if (gender == 2) return "-";
    return "?";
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

static void backdrop(int bottom) {
    draw_screen(bottom ? 1 : 0);
    draw_vgradient(bottom ? BOT_A : TOP_A, bottom ? BOT_B : TOP_B);
}

static uint32_t mix(uint32_t a, uint32_t b, int num, int den) {
    int ch;
    uint32_t out = 0;
    if (den <= 0) return a;
    for (ch = 0; ch < 4; ch++) {
        int shift = ch * 8;
        int av = (int)((a >> shift) & 255);
        int bv = (int)((b >> shift) & 255);
        out |= (uint32_t)(av + (bv - av) * num / den) << shift;
    }
    return out;
}

static uint32_t dim(uint32_t c) {
    return PK_RGBA(((c & 255) * 9) / 10, (((c >> 8) & 255) * 9) / 10, (((c >> 16) & 255) * 9) / 10, (c >> 24) & 255);
}

enum { CR_TL = 1, CR_TR = 2, CR_BL = 4, CR_BR = 8, CR_ALL = 15 };

static int corner_inset(int row, int h, int radius, int top) {
    int cy, dy, dx2, dx;
    if (radius <= 0) return 0;
    cy = top ? radius : (h - 1 - radius);
    dy = row - cy;
    dx2 = radius * radius - dy * dy;
    if (dx2 <= 0) return radius;
    dx = 0;
    while ((dx + 1) * (dx + 1) <= dx2) dx++;
    return radius - dx;
}

/* Rounded on the corners named in `corners`. Three-stop vertical gloss. */
static void fill_ramp(int x, int y, int w, int h, int radius, int corners,
                      uint32_t c0, uint32_t c1, uint32_t c2, int linear) {
    int row;
    if (w <= 0 || h <= 0) return;
    if (radius > h / 2) radius = h / 2;
    if (radius > w / 2) radius = w / 2;
    for (row = 0; row < h; row++) {
        int left = 0, right = 0, span, mid = h / 2;
        uint32_t color;
        if (row < radius) {
            int d = corner_inset(row, h, radius, 1);
            if (corners & CR_TL) left = d;
            if (corners & CR_TR) right = d;
        } else if (row >= h - radius) {
            int d = corner_inset(row, h, radius, 0);
            if (corners & CR_BL) left = d;
            if (corners & CR_BR) right = d;
        }
        span = w - left - right;
        if (span <= 0) continue;
        if (linear) color = h <= 1 ? c0 : mix(c0, c2, row, h - 1);
        else if (mid < 1) color = c0;
        else if (row < mid) color = mix(c0, c1, row, mid);
        else color = mix(c1, c2, row - mid, h - mid > 0 ? h - mid : 1);
        draw_fill(x + left, y + row, span, 1, color);
    }
}

static void fill_shade(int x, int y, int w, int h, int radius, int corners,
                       uint32_t c0, uint32_t c1, uint32_t c2) {
    fill_ramp(x, y, w, h, radius, corners, c0, c1, c2, 0);
}

static void fill_linear(int x, int y, int w, int h, int radius, int corners, uint32_t c0, uint32_t c2) {
    fill_ramp(x, y, w, h, radius, corners, c0, c0, c2, 1);
}

static void plate(int x, int y, int w, int h, int radius, uint32_t fill) {
    draw_round(x, y + 2, w, h, radius, SHADOW);
    draw_round(x - 1, y - 1, w + 2, h + 2, radius + 1, EDGE);
    draw_round(x, y, w, h, radius, fill);
}

/* 3dsDL drawKeyCap: a 16px circle for one letter, a rounded cap for START.
 * diameter is the cap height. The letter is Bold 12 so it sits inside the cap. */
static int cap_w(const char *key, int diameter) {
    int w = font_width_px(key, BOLD) + (key[1] ? 12 : 8);
    if (w < diameter) w = diameter;
    return w;
}

static void paint_cap(int x, int y, int diameter, int w, const char *key, uint32_t fill, uint32_t ink) {
    int tw = font_width_px(key, BOLD);
    int radius = key[1] == 0 ? diameter / 2 : 4;
    if (key[1] == 0) draw_circle(x + diameter / 2, y + diameter / 2, diameter / 2, fill);
    else draw_round(x, y, w, diameter, radius, fill);
    draw_text(x + (w - tw) / 2, y + (diameter - font_line_px(BOLD)) / 2, BOLD, ink, key);
}

static void key_cap(int x, int y, int diameter, const char *key, uint32_t fill, uint32_t ink) {
    paint_cap(x, y, diameter, cap_w(key, diameter), key, fill, ink);
}

static void bottom_lip(int x, int y, int w, int h, int radius, uint32_t color) {
    int row = h - 1;
    int left = 0;
    int right = 0;
    if (row < 0) return;
    if (radius > 0) {
        int d = corner_inset(row, h, radius, 0);
        left = d;
        right = d;
    }
    if (w - left - right > 0) draw_fill(x + left, y + row, w - left - right, 1, color);
}

/* 3dsDL drawButton: height >= 34 uses radius 9. White body, cool-grey bevel,
 * layered shadow, no dark stroke. Label is Bold 16, centred with the cap. */
static void hint_button(int x, int y, int w, int h, int cap_d, const char *key, const char *label, int pressed) {
    int multi = key[0] && key[1];
    int bw = multi ? font_width_px(key, BOLD) + 10 : cap_w(key, cap_d);
    int lw = font_width_px(label, BOLD_LG);
    int gap = 5;
    int total = bw + gap + lw;
    int sx = x + (w - total) / 2;
    int py = y + (pressed ? 1 : 0);
    int radius = h >= 34 ? 10 : 8;
    uint32_t mid = mix(WHITE, HINT_BOT, 1, 2);
    if (pressed) {
        fill_shade(x, py, w, h, radius, CR_ALL, dim(WHITE), dim(mid), dim(HINT_BOT));
    } else {
        draw_round(x, y + 2, w, h, radius, PK_RGBA(0x6A, 0x88, 0x90, 22));
        fill_shade(x, y, w, h, radius, CR_ALL, WHITE, mid, HINT_BOT);
        bottom_lip(x, y, w, h, radius, HINT_LIP);
    }
    paint_cap(sx, py + (h - cap_d) / 2, cap_d, bw, key, HINT_CAPC, CAP_INK);
    draw_text(sx + bw + gap, py + (h - font_line_px(BOLD_LG)) / 2, BOLD_LG, CAP_INK, label);
}

/* 3dsDL drawTab: y=209, h=31, w=126, only the inner top corner rounded
 * (radius = min(22, h/2)). The key and the Bold 16 label are centred on the
 * flat part of the tab, inset 6px away from the rounded corner. */
static void tab_key(int x, const char *key, const char *label, int right, int pressed) {
    int corners = right ? CR_TL : CR_TR;
    int radius = TAB_H / 2;
    int cap_d = 16;
    int bw = cap_d;
    int gap = 5;
    int lw = font_width_px(label, BOLD_LG);
    int inset = 6;
    int centre = right ? x + inset + (TAB_W - inset) / 2 : x + (TAB_W - inset) / 2;
    int total = bw + gap + lw;
    int py = TAB_Y + (pressed ? 1 : 0);
    int body_h = TAB_H - (pressed ? 1 : 0);
    int sx = centre - total / 2;
    uint32_t c0 = pressed ? dim(TAB_TOP) : TAB_TOP;
    uint32_t c2 = pressed ? dim(TAB_BOT) : TAB_BOT;
    fill_linear(x, py, TAB_W, body_h, radius, corners, c0, c2);
    key_cap(sx, py + (body_h - cap_d) / 2 + 1, cap_d, key, WHITE, TEAL3);
    draw_text(sx + bw + gap, py + (body_h - font_line_px(BOLD_LG)) / 2 + 2, BOLD_LG, WHITE, label);
}

static void gear_at(void) {
    ensure_icons();
    draw_circle(294, 19, 13, RING);
    draw_circle(294, 19, 12, WHITE);
    draw_rgba(287, 12, 14, 14, gear_px, 14, 14);
    if (g.update_state == UPD_AVAILABLE) draw_circle(GEAR_X + GEAR_S - 4, GEAR_Y + 4, 3, PK_RGBA(0xE0, 0x48, 0x30, 255));
}

static void blit_fit(const Sprite *sp, int box_w, int box_h, int cx, int cy) {
    int dw, dh;
    if (!sp || !sp->ready || sp->w < 1 || sp->h < 1 || box_w < 1 || box_h < 1) return;
    if ((long)sp->w * box_h <= (long)sp->h * box_w) {
        dh = box_h;
        dw = (int)((long)sp->w * box_h / sp->h);
    } else {
        dw = box_w;
        dh = (int)((long)sp->h * box_w / sp->w);
    }
    if (dw < 1) dw = 1;
    if (dh < 1) dh = 1;
    draw_sprite(cx - dw / 2, cy - dh / 2, dw, dh, sp);
}

static void paint_cell(int x, int y, int selected, int occupied) {
    int radius = 8;
    if (selected) {
        draw_round(x, y + 2, SLOT_W, SLOT_H, radius, PK_RGBA(0x6A, 0x88, 0x90, 22));
        draw_round(x - 2, y - 2, SLOT_W + 4, SLOT_H + 4, radius + 2, ACCENT);
        draw_round(x, y, SLOT_W, SLOT_H, radius, WHITE);
    } else if (occupied) {
        draw_round(x, y + 2, SLOT_W, SLOT_H, radius, PK_RGBA(0x6A, 0x88, 0x90, 22));
        draw_round(x, y, SLOT_W, SLOT_H, radius, WHITE);
    } else {
        draw_round(x, y, SLOT_W, SLOT_H, radius, SLOT_EMPTY);
    }
}

static void draw_slot(int slot) {
    const Pkm *p = shown(slot);
    int x, y;
    int hide = g.holding && !g.fav_view && g.box_index == g.hold_box && slot == g.hold_slot;
    int occupied = p && !hide;
    slot_xy(slot, &x, &y);
    paint_cell(x, y, slot == g.cursor, occupied);
    if (!occupied) return;
    if (g.sprites[slot].ready) blit_fit(&g.sprites[slot], SLOT_W - 8, SLOT_H - 3, x + SLOT_W / 2, y + SLOT_H / 2);
    else {
        char dex[12];
        if (p->species >= 0 && p->species < 1000) snprintf(dex, sizeof dex, "#%03d", p->species);
        else snprintf(dex, sizeof dex, "#%d", p->species);
        draw_text(x + 8, y + 12, 1, INK, dex);
    }
    if (p->shiny) draw_fill(x + SLOT_W - 8, y + 3, 5, 5, GOLD);
    if (p->favorite) draw_rgba(x + 2, y + 2, 9, 9, star_slot, 9, 9);
}

static void draw_box_top(void) {
    const Box *box = (!g.fav_view && g.live.box_count > 0) ? &g.live.boxes[g.box_index] : NULL;
    char title[48], meta[40];
    const char *name = g.fav_view ? "Favorites" : (box && box->name[0] ? box->name : "Box");
    int tw, sx, sy;
    int filled = g.fav_view ? fav_count() : box_filled(g.box_index);
    snprintf(title, sizeof title, "%s", name);
    tw = font_width_px(title, 2);
    if (tw > 240) {
        tw = font_width_px(title, 1);
        draw_text(200 - tw / 2, 13 - font_line_px(1) / 2, 1, INK_STRONG, title);
    } else {
        draw_text(200 - tw / 2, 13 - font_line_px(2) / 2, 2, INK_STRONG, title);
    }
    if (g.fav_view) {
        int pages = fav_pages();
        if (pages > 1) snprintf(meta, sizeof meta, "%d marked  %d/%d", filled, g.fav_page + 1, pages);
        else snprintf(meta, sizeof meta, "%d marked", filled);
    }
    else snprintf(meta, sizeof meta, "%d of 30", filled);
    draw_text(396 - font_width_px(meta, 1), 13 - font_line_px(1) / 2, 1, INK_SOFT, meta);
    if (!g.live.loaded) {
        draw_text(16, 100, 1, INK_SOFT, "Waiting for the server.");
        return;
    }
    if (!g.fav_view && !box) {
        draw_text(16, 100, 2, INK_STRONG, "No boxes");
        return;
    }
    for (int slot = 0; slot < 30; slot++) draw_slot(slot);
    slot_xy(g.cursor, &sx, &sy);
    if (g.holding && g.held.ready) {
        int hy = sy - 40;
        if (hy < 24) hy = 24;
        blit_fit(&g.held, 48, 36, sx + SLOT_W / 2, hy + 18);
    }
    if (g.sprite_note) draw_text(8, 222, 1, INK_SOFT, "Some sprites did not load.");
}

static void stat_bar(int x, int y, const char *k, int value, int maximum, uint32_t col) {
    char num[8];
    int bw = 70;
    int filled;
    draw_text(x, y, 1, INK_SOFT, k);
    draw_round(x + 28, y + 1, bw, 6, 3, TRACK);
    if (value > 0 && maximum > 0) {
        filled = value * bw / maximum;
        if (filled < 4) filled = 4;
        if (filled > bw) filled = bw;
        draw_round(x + 28, y + 1, filled, 6, 3, col);
    }
    snprintf(num, sizeof num, "%d", value);
    draw_text(x + 104, y, 1, INK_STRONG, num);
}

static void clip_text(char *dst, int cap, const char *src, int scale, int max_px) {
    const char *p = src ? src : "";
    int n = 0;
    if (cap < 1) return;
    dst[0] = 0;
    while (*p && n < cap - 1) {
        const char *next = p;
        int index = 0;
        int bytes;
        if (!font_next(&next, &index)) break;
        bytes = (int)(next - p);
        if (n + bytes >= cap) break;
        memcpy(dst + n, p, (size_t)bytes);
        dst[n + bytes] = 0;
        if (font_width_px(dst, scale) > max_px) {
            dst[n] = 0;
            break;
        }
        n += bytes;
        p = next;
    }
}

static void pill(int x, int y, int w, const char *text, uint32_t fill, uint32_t ink) {
    int tw = font_width_px(text, 1);
    draw_round(x, y, w, 18, 9, fill);
    draw_text(x + (w - tw) / 2, y + (18 - font_line_px(1)) / 2, 1, ink, text);
}

static void draw_summary_page(const Pkm *p) {
    char name[64], shown_name[64], line[80], value[48];
    const char *sp;
    int cursor = 144;
    int hide = g.holding && !g.fav_view && g.box_index == g.hold_box && g.cursor == g.hold_slot;
    draw_round(18, 49, 112, 144, 14, STAGE);
    if (!hide && g.cursor >= 0 && g.cursor < 30 && g.sprites[g.cursor].ready)
        blit_fit(&g.sprites[g.cursor], 88, 88, 74, 121);
    show_name(p, name, (int)sizeof name);
    clip_text(shown_name, (int)sizeof shown_name, name, BOLD_LG, STAR_X - 144 - 8);
    draw_text(144, 50, BOLD_LG, INK_STRONG, shown_name);
    ensure_icons();
    draw_rgba(STAR_X, STAR_Y, STAR_W, STAR_H, p->favorite ? star_on : star_off, 18, 17);
    sp = species_name(p->species);
    snprintf(line, sizeof line, "%s  Lv %d  %s", sp ? sp : "", p->level, gender_short(p->gender));
    clip_text(value, (int)sizeof value, line[0] == ' ' ? line + 2 : line, 1, 160);
    draw_text(144, 74, 1, sp ? ACCENT : INK, value);
    if (p->shiny) {
        int pw = font_width_px("Shiny", 1) + 18;
        pill(cursor, 94, pw, "Shiny", SHINY_BG, SHINY_INK);
        cursor += pw + 6;
    }
    for (int i = 0; i < p->type_count && i < 2; i++) {
        const char *tn = type_name(p->types[i]);
        int pw;
        if (!tn || !tn[0]) continue;
        pw = font_width_px(tn, 1) + 18;
        if (cursor + pw > 304) break;
        pill(cursor, 94, pw, tn, TYPE_BG, TEAL2);
        cursor += pw + 6;
    }
    clip_text(value, (int)sizeof value, nature_name(p->nature), 1, 100);
    draw_text(144, 124, 1, INK_SOFT, "Nature");
    draw_text(202, 124, 1, INK_STRONG, value);
    {
        char abil[40];
        const char *ab = NULL;
        if (p->ability >= 0 && p->ability < g.live.ability_count && g.live.abilities[p->ability][0])
            ab = g.live.abilities[p->ability];
        if (ab) snprintf(abil, sizeof abil, "%s%s", ab, p->hidden_ability ? "*" : "");
        else snprintf(abil, sizeof abil, "-");
        clip_text(value, (int)sizeof value, abil, 1, 100);
    }
    draw_text(144, 146, 1, INK_SOFT, "Ability");
    draw_text(202, 146, 1, INK_STRONG, value);
    clip_text(value, (int)sizeof value, item_name(p->held_item), 1, 100);
    draw_text(144, 168, 1, INK_SOFT, "Item");
    draw_text(202, 168, 1, INK_STRONG, value);
}

static void draw_stats_page(const Pkm *p) {
    char dex[16], value[48], moves[96];
    int n = 0;
    draw_text(18, 48, 1, ACCENT, "Individual");
    draw_text(168, 48, 1, ACCENT, "Effort");
    for (int i = 0; i < 6; i++) {
        int sy = 64 + i * 14;
        stat_bar(18, sy, STAT_LBL[i], p->has_ivs ? p->ivs[i] : 0, 31, IV_BAR);
        stat_bar(168, sy, STAT_LBL[i], p->has_evs ? p->evs[i] : 0, 252, EV_BAR);
    }
    clip_text(value, (int)sizeof value, p->ot[0] ? p->ot : "-", 1, 70);
    draw_text(18, 152, 1, INK_SOFT, "OT");
    draw_text(40, 152, 1, INK_STRONG, value);
    clip_text(value, (int)sizeof value, p->version >= 0 ? game_name(p->version) : "-", 1, 78);
    draw_text(118, 152, 1, INK_SOFT, "Origin");
    draw_text(166, 152, 1, INK_STRONG, value);
    if (p->species >= 0 && p->species < 1000) snprintf(dex, sizeof dex, "%03d", p->species);
    else snprintf(dex, sizeof dex, "%d", p->species);
    draw_text(248, 152, 1, INK_SOFT, "No.");
    draw_text(274, 152, 1, INK_STRONG, dex);
    moves[0] = 0;
    for (int i = 0; i < p->move_count && i < 4; i++) {
        const char *mv = move_name(p->moves[i]);
        int left = (int)sizeof moves - n;
        int wrote;
        if (!mv || !mv[0]) mv = "-";
        wrote = snprintf(moves + n, left > 0 ? (size_t)left : 0, "%s%s", n ? ", " : "", mv);
        if (wrote < 0 || wrote >= left) break;
        n += wrote;
    }
    if (!moves[0]) snprintf(moves, sizeof moves, "-");
    clip_text(value, (int)sizeof value, moves, 1, 230);
    draw_text(18, 170, 1, ACCENT, "Moves");
    draw_text(64, 170, 1, INK_STRONG, value);
}

static void draw_summary(const Pkm *p) {
    char line[80];
    plate(8, 39, 304, 164, 12, WHITE);
    if (!p) {
        draw_round(18, 49, 112, 144, 14, STAGE);
        draw_text(144, 74, BOLD_LG, INK_STRONG, g.fav_view && fav_count() == 0 ? "No favorites" : "Empty slot");
        if (g.fav_view && fav_count() > 0 && fav_pages() > 1)
            snprintf(line, sizeof line, "Page %d of %d", g.fav_page + 1, fav_pages());
        else if (g.fav_view && fav_count() > 0)
            snprintf(line, sizeof line, "Favorite %d of %d", g.cursor + 1, fav_count());
        else snprintf(line, sizeof line, "Slot %d of 30", g.cursor + 1);
        draw_text(144, 98, 1, INK_SOFT, line);
        return;
    }
    if (g.page == 0) draw_summary_page(p);
    else draw_stats_page(p);
}

static void draw_hints(void) {
    gear_at();
    if (g.holding) {
        hint_button(8, NAV_Y, 130, NAV_H, 18, "A", "Drop", g.buttons & BTN_A);
        hint_button(144, NAV_Y, 130, NAV_H, 18, "B", "Cancel", g.buttons & BTN_B);
    } else {
        hint_button(8, NAV_Y, 71, NAV_H, 18, "L", "Prev", g.buttons & BTN_L);
        hint_button(83, NAV_Y, 112, NAV_H, 18, "START", "Menu", g.buttons & BTN_START);
        hint_button(199, NAV_Y, 71, NAV_H, 18, "R", "Next", g.buttons & BTN_R);
    }
    tab_key(0, "X", g.page == 0 ? "Stats" : "Summary", 0, g.buttons & BTN_X);
    tab_key(320 - TAB_W, "Y", "Move", 1, g.buttons & BTN_Y);
}

static void draw_view_bottom(void) {
    const Pkm *p = (g.live.loaded && (g.fav_view || g.live.box_count > 0)) ? shown(g.cursor) : NULL;
    if (!g.live.loaded) {
        draw_text(16, 48, 2, INK_STRONG, "Boxes");
        draw_text(16, 80, 1, INK, "The summary will appear here.");
    } else if (!g.fav_view && g.live.box_count <= 0) {
        draw_text(16, 48, 2, INK_STRONG, "No boxes");
        draw_text(16, 80, 1, INK, "This bank has no Home boxes yet.");
    } else {
        draw_summary(p);
    }
    if (g.message[0]) draw_text(18, 188, 1, COL_ERR, g.message);
    draw_hints();
}

static void draw_menu(void) {
    static const char *rows[4] = {"Boxes", "Pokedex", "Favorites", "Settings"};
    static const char *subs[4] = {"Box list", "Caught in the bank", "Marked Pokemon", "Server and quit"};
    int bw, mw, hx;
    ensure_icons();
    bw = cap_w("START", 18);
    mw = font_width_px("Menu", BOLD_LG);
    hx = (320 - (bw + 8 + mw)) / 2;
    key_cap(hx, 8, 18, "START", CAP, CAP_INK);
    draw_text(hx + bw + 8, 8 + (18 - font_line_px(BOLD_LG)) / 2, BOLD_LG, INK_STRONG, "Menu");
    for (int i = 0; i < 4; i++) {
        int y = 36 + i * 44;
        int on = i == g.menu_row;
        const uint8_t *icon = folder_px;
        if (on) {
            draw_round(12, y + 2, 296, 38, 12, BTN_SHADOW);
            draw_round(12, y, 296, 38, 12, ACCENT);
            fill_shade(13, y + 1, 294, 36, 11, CR_ALL, WHITE, WHITE, PK_RGBA(0xF4, 0xF8, 0xF7, 255));
        } else {
            draw_round(12, y + 2, 296, 38, 12, BTN_SHADOW);
            fill_shade(12, y, 296, 38, 12, CR_ALL, WHITE, WHITE, PK_RGBA(0xF4, 0xF8, 0xF7, 255));
        }
        draw_round(22, y + 6, 26, 26, 8, MINT_TILE);
        if (i == 1) icon = info_px;
        else if (i == 2) icon = star_teal;
        else if (i == 3) icon = gear_menu;
        draw_rgba(27, y + 11, 16, 16, icon, 16, 16);
        draw_text(56, y + 2, BOLD_LG, INK_STRONG, rows[i]);
        draw_text(56, y + 22, 1, INK_SOFT, subs[i]);
        if (i == 3 && g.update_state == UPD_AVAILABLE) draw_circle(290, y + 19, 3, PK_RGBA(0xE0, 0x48, 0x30, 255));
    }
    bw = cap_w("B", 16);
    mw = font_width_px("Close", 1);
    hx = (320 - (bw + 6 + mw)) / 2;
    key_cap(hx, 214, 16, "B", CAP, CAP_INK);
    draw_text(hx + bw + 6, 214 + (16 - font_line_px(1)) / 2, 1, INK_SOFT, "Close");
}

static void draw_settings(void) {
    static const char *rows[SET_ROWS] = {"Change server", "Transfer from game (soon)", "Check for updates", "Quit", "Back"};
    draw_text(16, 4, 1, INK_STRONG, "Settings");
    draw_text(120, 4, 1, ACCENT, APP_VERSION_LABEL);
    for (int i = 0; i < SET_ROWS; i++) {
        char label[40];
        const char *text = rows[i];
        int y = SET_Y0 + i * SET_STEP;
        int on = i == g.settings_row;
        if (i == 2 && (g.update_state == UPD_AVAILABLE || g.update_state == UPD_DOWNLOADING) && g.update_version[0]) {
            snprintf(label, sizeof label, "Update to v%s", g.update_version);
            text = label;
        }
        if (on) {
            draw_round(8, y + 2, 304, SET_H, 10, SHADOW);
            fill_shade(8, y, 304, SET_H, 10, CR_ALL, TAB_TOP, ACCENT, TAB_BOT);
        } else {
            draw_round(8, y + 2, 304, SET_H, 10, BTN_SHADOW);
            fill_shade(8, y, 304, SET_H, 10, CR_ALL, WHITE, WHITE, PK_RGBA(0xF4, 0xF8, 0xF7, 255));
        }
        draw_text(18, y + (SET_H - font_line_px(BOLD)) / 2, BOLD, on ? WHITE : CAP_INK, text);
    }
    if (g.update_status[0]) draw_text(16, 186, 1, g.update_state == UPD_FAILED ? COL_ERR : INK_STRONG, g.update_status);
    if (g.update_state == UPD_DOWNLOADING) {
        int pct = g.update_pct < 0 ? 0 : g.update_pct;
        if (pct > 100) pct = 100;
        draw_round(16, 206, 288, 8, 4, PK_RGBA(0xC4, 0xED, 0xE7, 255));
        if (pct > 0) draw_round(16, 206, 288 * pct / 100, 8, 4, ACCENT);
    } else {
        draw_text(16, 214, 1, INK_SOFT, "A select    B back");
    }
}

static void draw_dex(void) {
    char head[48];
    int start;
    snprintf(head, sizeof head, "Caught %d", g.dex_n);
    draw_text(16, 8, 2, INK_STRONG, "Pokedex");
    draw_text(16, 28, 1, INK_SOFT, head);
    start = g.dex_row;
    if (start > 0 && g.dex_n - start < 8) start = g.dex_n > 8 ? g.dex_n - 8 : 0;
    if (g.dex_n == 0) draw_text(16, 60, 1, INK, "No Pokemon stored yet.");
    for (int i = 0; i < 8 && start + i < g.dex_n; i++) {
        int sp = g.dex_ids[start + i];
        const char *nm = species_name(sp);
        char line[48];
        int y = 48 + i * 20;
        int on = (start + i) == g.dex_row;
        snprintf(line, sizeof line, "%03d  %s", sp, nm ? nm : "");
        if (on) draw_round(10, y - 2, 300, 18, 6, WHITE);
        draw_text(18, y, 1, on ? ACCENT : INK_STRONG, line);
    }
    draw_text(16, 220, 1, INK_SOFT, "Up Down    B back");
}

static void draw_setup(void) {
    draw_text(16, 16, 2, INK_STRONG, "PokeBank");
    draw_text(16, 48, 1, INK, "Connect to your bank. Type the address");
    draw_text(16, 62, 1, INK, "of the computer running the web UI.");
    draw_text(16, 86, 1, INK_SOFT, "Plain HTTP, for example host:8090.");
    draw_text(16, 100, 1, INK_SOFT, "HTTPS is not supported.");
    backdrop(1);
    draw_text(16, 48, 2, INK_STRONG, "Server address");
    if (g.message[0]) draw_text(16, 88, 1, COL_ERR, g.message);
    else draw_text(16, 88, 1, INK, "Press A to type the address.");
    draw_text(16, 210, 1, INK_SOFT, "START quits");
}

static void draw_top_chrome(void) {
    backdrop(0);
    if (g.screen == SCR_SETUP) {
        draw_setup();
        return;
    }
    if (g.screen == SCR_SETTINGS) {
        draw_text(16, 16, 2, INK_STRONG, "Settings");
        draw_text(16, 42, 1, ACCENT, APP_VERSION_LABEL);
        draw_text(16, 68, 1, INK_SOFT, "Server");
        draw_text(16, 84, 1, INK_STRONG, g.host[0] ? g.host : "Not set");
        draw_text(16, 112, 1, INK_SOFT, "Saved as 3ds/pokebank/config.ini.");
        return;
    }
    if (g.screen == SCR_TRANSFER) {
        draw_text(16, 16, 2, INK_STRONG, "Transfer");
        draw_text(16, 48, 1, INK, "Reading a game save is not in this");
        draw_text(16, 62, 1, INK, "version. Use the web UI for that.");
        return;
    }
    if (g.screen == SCR_ERROR) {
        draw_text(16, 16, 2, INK_STRONG, "PokeBank");
        draw_text(16, 56, 1, COL_ERR, g.message[0] ? g.message : "Something went wrong.");
        draw_text(16, 96, 1, INK, "Press Y to retry.");
        draw_text(16, 112, 1, INK_SOFT, "SELECT settings. START menu.");
        return;
    }
    draw_box_top();
    if (g.job) {
        const char *t = g.job == JOB_SPRITES ? "Loading sprites..." :
                        g.job == JOB_MOVE ? "Moving..." :
                        g.job == JOB_FAV ? "Saving favorite..." : "Loading boxes...";
        draw_round(80, 104, 240, 24, 8, WHITE);
        draw_text(96, 112, 1, INK, t);
    }
}

static void draw_bottom_chrome(void) {
    if (g.screen == SCR_SETUP) return;
    backdrop(1);
    if (g.screen == SCR_MENU) draw_menu();
    else if (g.screen == SCR_SETTINGS) draw_settings();
    else if (g.screen == SCR_DEX) draw_dex();
    else if (g.screen == SCR_TRANSFER) {
        draw_text(16, 36, 1, INK, "Transfer from game is not in this");
        draw_text(16, 50, 1, INK, "build. It does not read a save.");
        draw_text(16, 210, 1, INK_SOFT, "Press B to go back");
    } else if (g.screen == SCR_ERROR) {
        draw_text(16, 40, 1, COL_ERR, g.message[0] ? g.message : "Could not reach the server.");
        draw_text(16, 80, 1, INK, "Press Y to retry.");
        draw_text(16, 210, 1, INK_SOFT, "SELECT settings   START menu");
    } else draw_view_bottom();
}

void app_draw(void) {
    ensure_icons();
    draw_top_chrome();
    draw_bottom_chrome();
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
    out->holding = g.holding;
    out->page = g.page;
    out->menu_row = g.menu_row;
    out->fav_view = g.fav_view;
    out->fav_page = g.fav_page;
    snprintf(out->host, sizeof out->host, "%s", g.host);
    snprintf(out->message, sizeof out->message, "%s", g.message);
    if (g.live.box_count > 0) snprintf(out->box0, sizeof out->box0, "%s", g.live.boxes[0].name);
    if (g.live.box_count > 1) snprintf(out->box1, sizeof out->box1, "%s", g.live.boxes[1].name);
    for (int i = 0; i < g.live.pkm_count; i++) {
        if (g.live.pkm[i].species == 150) out->has_mewtwo = 1;
    }
    p = shown(g.cursor);
    if (p) {
        out->slot_species = p->species;
        out->slot_shiny = p->shiny;
        out->slot_level = p->level;
        out->slot_nature = p->nature;
        out->slot_iv0 = p->has_ivs ? p->ivs[0] : -1;
        out->slot_iv1 = p->has_ivs ? p->ivs[1] : -1;
        out->slot_version = p->version;
        out->slot_nicknamed = p->nicknamed;
        out->favorite = p->favorite;
        show_name(p, out->shown, (int)sizeof out->shown);
        if (p->type_count > 0) {
            const char *tn = type_name(p->types[0]);
            if (tn) snprintf(out->slot_type, sizeof out->slot_type, "%s", tn);
        }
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
