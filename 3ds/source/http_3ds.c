/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Plain HTTP only. The system proxy is left off so a LAN address is reached
 * directly. Every wait uses a timeout, and a failed download is cancelled
 * before the context is closed so httpcCloseContext cannot hang.
 */
#include "http.h"

#include <3ds.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>

static void fail(HttpResponse *out, int transport, const char *msg) {
    out->transport = transport;
    snprintf(out->error, sizeof out->error, "%s", msg);
}

static void cancel_close(httpcContext *ctx) {
    httpcCancelConnection(ctx);
    httpcCloseContext(ctx);
}

void http_free(HttpResponse *r) {
    if (!r) return;
    free(r->body);
    r->body = NULL;
    r->length = 0;
}

void http_get(const char *url, int timeout_ms, int max_body, HttpResponse *out) {
    http_call("GET", url, NULL, timeout_ms, max_body, out);
}

void http_call(const char *method, const char *url, const char *payload, int timeout_ms, int max_body, HttpResponse *out) {
    httpcContext ctx;
    HTTPC_RequestMethod verb = HTTPC_METHOD_GET;
    u64 ns;
    u64 deadline;
    u32 status = 0;
    u32 start = 0;
    u32 total = 0;
    u32 pos = 0;
    Result dl;
    uint8_t *buf = NULL;
    int writing;
    memset(out, 0, sizeof *out);
    if (!url || strncmp(url, "http://", 7) != 0) {
        fail(out, 1, "Only plain HTTP is supported.");
        return;
    }
    if (!method || !method[0]) method = "GET";
    if (!strcmp(method, "POST")) verb = HTTPC_METHOD_POST;
    else if (!strcmp(method, "PUT")) verb = HTTPC_METHOD_PUT;
    else verb = HTTPC_METHOD_GET;
    writing = verb != HTTPC_METHOD_GET;
    if (timeout_ms < 1) timeout_ms = 1;
    if (max_body < 1) max_body = 1;
    ns = (u64)timeout_ms * 1000000ULL;
    if (R_FAILED(httpcOpenContext(&ctx, verb, url, 0))) {
        fail(out, 1, "Could not reach the server.");
        return;
    }
    httpcSetKeepAlive(&ctx, HTTPC_KEEPALIVE_DISABLED);
    httpcAddRequestHeaderField(&ctx, "User-Agent", "PokeBank3DS/0.2");
    httpcAddRequestHeaderField(&ctx, "Connection", "close");
    if (payload && payload[0]) {
        httpcAddRequestHeaderField(&ctx, "Content-Type", "application/json");
        if (R_FAILED(httpcAddPostDataRaw(&ctx, (const u32 *)payload, (u32)strlen(payload)))) {
            cancel_close(&ctx);
            fail(out, 1, "Could not reach the server.");
            return;
        }
    }
    if (R_FAILED(httpcBeginRequest(&ctx))) {
        cancel_close(&ctx);
        fail(out, 1, "Could not reach the server.");
        return;
    }
    if (R_FAILED(httpcGetResponseStatusCodeTimeout(&ctx, &status, ns))) {
        cancel_close(&ctx);
        fail(out, 1, "The server took too long to answer.");
        return;
    }
    out->status = (int)status;
    if (writing ? (status < 200 || status >= 300) : (status != 200)) {
        cancel_close(&ctx);
        snprintf(out->error, sizeof out->error, "The server returned HTTP %lu.", (unsigned long)status);
        return;
    }
    if (status != 200) {
        httpcCloseContext(&ctx);
        out->error[0] = 0;
        return;
    }
    httpcGetDownloadSizeState(&ctx, &start, &total);
    if (total > (u32)max_body) {
        cancel_close(&ctx);
        fail(out, 0, "The response is too large.");
        out->status = 200;
        return;
    }
    buf = (uint8_t *)malloc((size_t)max_body + 1);
    if (!buf) {
        cancel_close(&ctx);
        fail(out, 1, "Not enough memory.");
        return;
    }
    dl = HTTPC_RESULTCODE_DOWNLOADPENDING;
    deadline = osGetTime() + (u64)timeout_ms;
    while (pos < (u32)max_body && dl == HTTPC_RESULTCODE_DOWNLOADPENDING) {
        u32 now = 0;
        Result gr;
        if (osGetTime() > deadline) {
            dl = HTTPC_RESULTCODE_TIMEDOUT;
            break;
        }
        dl = httpcReceiveDataTimeout(&ctx, buf + pos, (u32)max_body - pos, ns);
        gr = httpcGetDownloadSizeState(&ctx, &now, NULL);
        if (R_FAILED(gr)) {
            dl = gr;
            break;
        }
        if (now < start) break;
        pos = now - start;
    }
    if (dl == 0) {
        buf[pos] = 0;
        httpcCloseContext(&ctx);
        out->body = buf;
        out->length = (int)pos;
        out->status = 200;
        out->error[0] = 0;
        return;
    }
    free(buf);
    cancel_close(&ctx);
    out->status = 200;
    if (dl == HTTPC_RESULTCODE_TIMEDOUT) fail(out, 1, "The server took too long to answer.");
    else if (pos >= (u32)max_body) fail(out, 0, "The response is too large.");
    else fail(out, 1, "Could not reach the server.");
}
