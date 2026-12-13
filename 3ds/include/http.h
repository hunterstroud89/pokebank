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
/* method is GET, PUT, or POST. body is optional JSON. 2xx is success for writes. */
void http_call(const char *method, const char *url, const char *body, int timeout_ms, int max_body, HttpResponse *out);
void http_free(HttpResponse *r);

#endif
