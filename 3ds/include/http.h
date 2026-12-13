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
/* GET a file, following a few redirects. on_chunk returns non-zero to stop.
 * got/total are bytes; total is 0 when the server did not say. 0 is success. */
int http_stream(const char *url, int timeout_ms, int max_total,
                int (*on_chunk)(const uint8_t *data, int n, int got, int total, void *user),
                void *user, char *err, int errlen);

#endif
