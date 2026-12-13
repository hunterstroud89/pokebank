/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "update.h"
#include "jsonutil.h"

#include <stdio.h>
#include <string.h>

int update_cmp(int a_maj, int a_min, int a_pat, int b_maj, int b_min, int b_pat) {
    if (a_maj != b_maj) return a_maj < b_maj ? -1 : 1;
    if (a_min != b_min) return a_min < b_min ? -1 : 1;
    if (a_pat != b_pat) return a_pat < b_pat ? -1 : 1;
    return 0;
}

static int parse_numbers(const char *s, int *maj, int *min, int *pat, const char **end) {
    int m = 0;
    int n = 0;
    int p = 0;
    if (!s || *s < '0' || *s > '9') return 0;
    while (*s >= '0' && *s <= '9') {
        m = m * 10 + (*s - '0');
        if (m > 9999) return 0;
        s++;
    }
    if (*s == '.') {
        s++;
        if (*s < '0' || *s > '9') return 0;
        while (*s >= '0' && *s <= '9') {
            n = n * 10 + (*s - '0');
            if (n > 9999) return 0;
            s++;
        }
        if (*s == '.') {
            s++;
            if (*s < '0' || *s > '9') return 0;
            while (*s >= '0' && *s <= '9') {
                p = p * 10 + (*s - '0');
                if (p > 9999) return 0;
                s++;
            }
        }
    }
    *maj = m;
    *min = n;
    *pat = p;
    if (end) *end = s;
    return 1;
}

int update_parse_version(const char *text, int *maj, int *min, int *pat) {
    const char *end = NULL;
    if (!parse_numbers(text, maj, min, pat, &end)) return 0;
    return *end == 0;
}

int update_parse_tag(const char *tag, int *maj, int *min, int *pat) {
    if (!tag || strncmp(tag, "3ds-v", 5) != 0) return 0;
    return parse_numbers(tag + 5, maj, min, pat, NULL);
}

static int word_at(const Json *j, const char *word) {
    int n = (int)strlen(word);
    char next;
    if (j->i + n > j->n || memcmp(j->s + j->i, word, (size_t)n) != 0) return 0;
    next = j->i + n < j->n ? j->s[j->i + n] : 0;
    return next != '_' && (next < 'a' || next > 'z') && (next < 'A' || next > 'Z') && (next < '0' || next > '9');
}

static int take_bool(Json *j, int *out) {
    json_skip_ws(j);
    if (word_at(j, "true")) {
        j->i += 4;
        *out = 1;
        return 1;
    }
    if (word_at(j, "false")) {
        j->i += 5;
        *out = 0;
        return 1;
    }
    return json_skip_value(j);
}

static int take_string(Json *j, char *dst, int cap) {
    int rc = json_string(j, dst, cap);
    if (rc == 1 && dst && cap > 1 && (int)strlen(dst) >= cap - 1) dst[0] = 0;
    return rc;
}

static void keep_url(char *dst, int cap, const char *name, const char *url, const char *want) {
    if (strcmp(name, want) != 0) return;
    if (strncmp(url, "https://", 8) != 0 && strncmp(url, "http://", 7) != 0) return;
    if ((int)strlen(url) >= cap) return;
    snprintf(dst, (size_t)cap, "%s", url);
}

static int parse_asset(Json *j, char *cia, int cia_cap, char *dsx, int dsx_cap) {
    char name[64];
    char url[480];
    int first = 1;
    name[0] = 0;
    url[0] = 0;
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != '{') return 0;
    j->i++;
    while (1) {
        char key[40];
        json_skip_ws(j);
        if (!first) {
            if (j->i < j->n && j->s[j->i] == ',') j->i++;
            else if (j->i < j->n && j->s[j->i] == '}') {
                j->i++;
                break;
            } else return 0;
            json_skip_ws(j);
        }
        first = 0;
        if (j->i < j->n && j->s[j->i] == '}') {
            j->i++;
            break;
        }
        if (take_string(j, key, (int)sizeof key) != 1) return 0;
        json_skip_ws(j);
        if (j->i >= j->n || j->s[j->i] != ':') return 0;
        j->i++;
        if (strcmp(key, "name") == 0) {
            if (take_string(j, name, (int)sizeof name) != 1) return 0;
        } else if (strcmp(key, "browser_download_url") == 0) {
            if (take_string(j, url, (int)sizeof url) != 1) return 0;
        } else if (!json_skip_value(j)) return 0;
        if (j->err[0]) return 0;
    }
    keep_url(cia, cia_cap, name, url, "PokeBank.cia");
    keep_url(dsx, dsx_cap, name, url, "PokeBank.3dsx");
    return j->err[0] == 0;
}

static int parse_assets(Json *j, char *cia, int cia_cap, char *dsx, int dsx_cap) {
    int first = 1;
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != '[') return json_skip_value(j);
    j->i++;
    cia[0] = 0;
    dsx[0] = 0;
    while (1) {
        json_skip_ws(j);
        if (!first) {
            if (j->i < j->n && j->s[j->i] == ',') j->i++;
            else if (j->i < j->n && j->s[j->i] == ']') {
                j->i++;
                break;
            } else return 0;
            json_skip_ws(j);
        }
        first = 0;
        if (j->i < j->n && j->s[j->i] == ']') {
            j->i++;
            break;
        }
        if (!parse_asset(j, cia, cia_cap, dsx, dsx_cap)) return 0;
    }
    return 1;
}

static int parse_release(Json *j, int *draft, int *pre, int *ok, int *maj, int *min, int *pat,
                         char *tag, int tag_cap, char *cia, int cia_cap, char *dsx, int dsx_cap) {
    int first = 1;
    *draft = 0;
    *pre = 0;
    *ok = 0;
    tag[0] = 0;
    cia[0] = 0;
    dsx[0] = 0;
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != '{') return 0;
    j->i++;
    while (1) {
        char key[40];
        json_skip_ws(j);
        if (!first) {
            if (j->i < j->n && j->s[j->i] == ',') j->i++;
            else if (j->i < j->n && j->s[j->i] == '}') {
                j->i++;
                break;
            } else return 0;
            json_skip_ws(j);
        }
        first = 0;
        if (j->i < j->n && j->s[j->i] == '}') {
            j->i++;
            break;
        }
        if (take_string(j, key, (int)sizeof key) != 1) return 0;
        json_skip_ws(j);
        if (j->i >= j->n || j->s[j->i] != ':') return 0;
        j->i++;
        if (strcmp(key, "tag_name") == 0) {
            if (take_string(j, tag, tag_cap) != 1) return 0;
            *ok = update_parse_tag(tag, maj, min, pat);
        } else if (strcmp(key, "draft") == 0) {
            if (!take_bool(j, draft)) return 0;
        } else if (strcmp(key, "prerelease") == 0) {
            if (!take_bool(j, pre)) return 0;
        } else if (strcmp(key, "assets") == 0) {
            if (!parse_assets(j, cia, cia_cap, dsx, dsx_cap)) return 0;
        } else if (!json_skip_value(j)) return 0;
        if (j->err[0]) return 0;
    }
    return j->err[0] == 0;
}

int update_parse_releases(const char *json, int length, const char *current, UpdateOffer *out) {
    Json j;
    int cur_maj = 0;
    int cur_min = 0;
    int cur_pat = 0;
    int best = 0;
    int first = 1;
    UpdateOffer pick;
    if (!out) return -1;
    memset(out, 0, sizeof *out);
    memset(&pick, 0, sizeof pick);
    if (!json || length < 0) return -1;
    if (!update_parse_version(current, &cur_maj, &cur_min, &cur_pat)) return -1;
    json_init(&j, json, length);
    json_skip_ws(&j);
    if (j.i >= j.n || j.s[j.i] != '[') return -1;
    j.i++;
    while (1) {
        int draft = 0;
        int pre = 0;
        int ok = 0;
        int maj = 0;
        int min = 0;
        int pat = 0;
        char tag[32];
        char cia[480];
        char dsx[480];
        json_skip_ws(&j);
        if (!first) {
            if (j.i < j.n && j.s[j.i] == ',') j.i++;
            else if (j.i < j.n && j.s[j.i] == ']') {
                j.i++;
                break;
            } else return -1;
            json_skip_ws(&j);
        }
        first = 0;
        if (j.i < j.n && j.s[j.i] == ']') {
            j.i++;
            break;
        }
        if (!parse_release(&j, &draft, &pre, &ok, &maj, &min, &pat, tag, (int)sizeof tag, cia, (int)sizeof cia, dsx, (int)sizeof dsx))
            return -1;
        if (!draft && !pre && ok) {
            if (!best || update_cmp(pick.major, pick.minor, pick.patch, maj, min, pat) < 0) {
                memset(&pick, 0, sizeof pick);
                pick.major = maj;
                pick.minor = min;
                pick.patch = pat;
                snprintf(pick.tag, sizeof pick.tag, "%s", tag);
                snprintf(pick.version, sizeof pick.version, "%d.%d.%d", maj, min, pat);
                snprintf(pick.cia_url, sizeof pick.cia_url, "%s", cia);
                snprintf(pick.dsx_url, sizeof pick.dsx_url, "%s", dsx);
                best = 1;
            }
        }
    }
    if (j.err[0] || !json_done(&j)) return -1;
    if (!best) return 0;
    pick.newer = update_cmp(cur_maj, cur_min, cur_pat, pick.major, pick.minor, pick.patch) < 0;
    *out = pick;
    return 1;
}
