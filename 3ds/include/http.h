/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_HTTP_H
#define POKEBANK_HTTP_H

#include <stdint.h>

typedef struct HttpResponse {
    int status;
    int transport;
    uint8_t *body;
    int length;
    char error[120];
} HttpResponse;

void http_get(const char *url, int timeout_ms, int max_body, HttpResponse *out);
void http_free(HttpResponse *r);

#endif
