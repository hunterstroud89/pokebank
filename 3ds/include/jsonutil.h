/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_JSONUTIL_H
#define POKEBANK_JSONUTIL_H

typedef struct Json {
    const char *s;
    int n;
    int i;
    int depth;
    char err[96];
} Json;

void json_init(Json *j, const char *s, int n);
int json_peek(const Json *j);
void json_skip_ws(Json *j);
int json_done(Json *j);
int json_string(Json *j, char *dst, int cap);
int json_number(Json *j, long long *out, int *is_float, int *overflow);
int json_skip_value(Json *j);

#endif
