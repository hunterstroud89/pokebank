/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "config.h"

#include <stdio.h>
#include <string.h>
#include <sys/stat.h>

#define CFG_PATH "sdmc:/3ds/pokebank/config.ini"

static void trim(char *s) {
    char *e;
    while (*s == ' ' || *s == '\t' || *s == '\r' || *s == '\n') memmove(s, s + 1, strlen(s));
    e = s + strlen(s);
    while (e > s && (e[-1] == ' ' || e[-1] == '\t' || e[-1] == '\r' || e[-1] == '\n')) *--e = 0;
}

int config_load(char *host, int hostlen) {
    FILE *f = fopen(CFG_PATH, "r");
    char line[160];
    if (!f) return 0;
    host[0] = 0;
    while (fgets(line, (int)sizeof line, f)) {
        char *eq;
        trim(line);
        if (!line[0] || line[0] == '#' || line[0] == ';') continue;
        eq = strchr(line, '=');
        if (!eq) continue;
        *eq = 0;
        trim(line);
        trim(eq + 1);
        if (!strcmp(line, "host") && eq[1]) snprintf(host, (size_t)hostlen, "%s", eq + 1);
    }
    fclose(f);
    return host[0] != 0;
}

int config_save(const char *host) {
    FILE *f;
    mkdir("sdmc:/3ds", 0777);
    mkdir("sdmc:/3ds/pokebank", 0777);
    f = fopen(CFG_PATH, "w");
    if (!f) return 0;
    fprintf(f, "# PokeBank\nhost=%s\n", host ? host : "");
    if (fclose(f) != 0) return 0;
    return 1;
}
