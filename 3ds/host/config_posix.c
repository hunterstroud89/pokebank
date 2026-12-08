/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "config.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

static const char *cfg_path(void) {
    const char *e = getenv("POKEBANK_CONFIG");
    return (e && e[0]) ? e : "/tmp/pokebank-3ds-preview.ini";
}

static void trim(char *s) {
    char *e;
    while (*s == ' ' || *s == '\t' || *s == '\r' || *s == '\n') memmove(s, s + 1, strlen(s));
    e = s + strlen(s);
    while (e > s && (e[-1] == ' ' || e[-1] == '\t' || e[-1] == '\r' || e[-1] == '\n')) *--e = 0;
}

int config_load(char *host, int hostlen) {
    FILE *f = fopen(cfg_path(), "r");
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
    FILE *f = fopen(cfg_path(), "w");
    if (!f) return 0;
    fprintf(f, "# PokeBank\nhost=%s\n", host ? host : "");
    if (fclose(f) != 0) return 0;
    return 1;
}
