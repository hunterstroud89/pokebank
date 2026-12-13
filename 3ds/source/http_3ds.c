/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Plain HTTP only. The system proxy is left off so a LAN address is reached
 * directly. Every wait uses a timeout, and a failed download is cancelled
 * before the context is closed so httpcCloseContext cannot hang.
 */
#include "http.h"
#include "version.h"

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
    if (!url || (strncmp(url, "http://", 7) != 0 && strncmp(url, "https://", 8) != 0)) {
        fail(out, 1, "Only an http or https address is supported.");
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
    httpcAddRequestHeaderField(&ctx, "User-Agent", "PokeBank-3DS/" APP_VERSION);
    httpcAddRequestHeaderField(&ctx, "Connection", "close");
    /* The console trust store does not include current public CAs. */
    if (!strncmp(url, "https://", 8)) httpcSetSSLOpt(&ctx, SSLCOPT_DisableVerify);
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

static int redirect_code(u32 status) {
    return status == 301 || status == 302 || status == 303 || status == 307 || status == 308;
}

static int open_get(const char *url, httpcContext *ctx, u32 *status, u64 ns, char *err, int errlen) {
    if (strncmp(url, "http://", 7) != 0 && strncmp(url, "https://", 8) != 0) {
        snprintf(err, (size_t)errlen, "The download address is not a link.");
        return 0;
    }
    if (R_FAILED(httpcOpenContext(ctx, HTTPC_METHOD_GET, url, 0))) {
        snprintf(err, (size_t)errlen, "Could not reach GitHub.");
        return 0;
    }
    httpcSetKeepAlive(ctx, HTTPC_KEEPALIVE_DISABLED);
    httpcAddRequestHeaderField(ctx, "User-Agent", "PokeBank-3DS/" APP_VERSION);
    httpcAddRequestHeaderField(ctx, "Connection", "close");
    if (!strncmp(url, "https://", 8)) httpcSetSSLOpt(ctx, SSLCOPT_DisableVerify);
    if (R_FAILED(httpcBeginRequest(ctx))) {
        cancel_close(ctx);
        snprintf(err, (size_t)errlen, "Could not reach GitHub.");
        return 0;
    }
    if (R_FAILED(httpcGetResponseStatusCodeTimeout(ctx, status, ns))) {
        cancel_close(ctx);
        snprintf(err, (size_t)errlen, "GitHub took too long to answer.");
        return 0;
    }
    return 1;
}

int http_stream(const char *url, int timeout_ms, int max_total,
                int (*on_chunk)(const uint8_t *data, int n, int got, int total, void *user),
                void *user, char *err, int errlen) {
    char current[2048];
    char next[2048];
    httpcContext ctx;
    uint8_t *chunk;
    u32 status = 0;
    u32 start = 0;
    u32 total = 0;
    u32 seen = 0;
    u64 ns;
    u64 deadline;
    int hop;
    int opened = 0;
    Result dl;
    if (!err || errlen < 8) return -1;
    err[0] = 0;
    if (!url || strlen(url) >= sizeof current) {
        snprintf(err, (size_t)errlen, "The download address is too long.");
        return -1;
    }
    if (timeout_ms < 1) timeout_ms = 1;
    if (max_total < 1) max_total = 1;
    snprintf(current, sizeof current, "%s", url);
    ns = (u64)timeout_ms * 1000000ULL;
    for (hop = 0; hop < 4; hop++) {
        if (!open_get(current, &ctx, &status, ns, err, errlen)) return -1;
        opened = 1;
        if (!redirect_code(status)) break;
        memset(next, 0, sizeof next);
        if (R_FAILED(httpcGetResponseHeader(&ctx, "Location", next, sizeof next - 1)) ||
            (strncmp(next, "https://", 8) != 0 && strncmp(next, "http://", 7) != 0)) {
            cancel_close(&ctx);
            snprintf(err, (size_t)errlen, "GitHub did not provide a download.");
            return -1;
        }
        cancel_close(&ctx);
        opened = 0;
        snprintf(current, sizeof current, "%s", next);
    }
    if (!opened) {
        snprintf(err, (size_t)errlen, "GitHub did not provide a download.");
        return -1;
    }
    if (status != 200) {
        cancel_close(&ctx);
        snprintf(err, (size_t)errlen, "GitHub returned HTTP %lu.", (unsigned long)status);
        return -1;
    }
    httpcGetDownloadSizeState(&ctx, &start, &total);
    if (total > (u32)max_total) {
        cancel_close(&ctx);
        snprintf(err, (size_t)errlen, "The download is too large.");
        return -1;
    }
    chunk = (uint8_t *)malloc(16 * 1024);
    if (!chunk) {
        cancel_close(&ctx);
        snprintf(err, (size_t)errlen, "Not enough memory.");
        return -1;
    }
    seen = start;
    dl = HTTPC_RESULTCODE_DOWNLOADPENDING;
    deadline = osGetTime() + (u64)timeout_ms;
    while (dl == HTTPC_RESULTCODE_DOWNLOADPENDING) {
        u32 now = 0;
        int n;
        Result gr;
        if (osGetTime() > deadline) {
            free(chunk);
            cancel_close(&ctx);
            snprintf(err, (size_t)errlen, "GitHub took too long to answer.");
            return -1;
        }
        dl = httpcReceiveDataTimeout(&ctx, chunk, 16 * 1024, ns);
        gr = httpcGetDownloadSizeState(&ctx, &now, NULL);
        if (R_FAILED(gr) || now < seen) {
            free(chunk);
            cancel_close(&ctx);
            snprintf(err, (size_t)errlen, "Could not reach GitHub.");
            return -1;
        }
        n = (int)(now - seen);
        seen = now;
        if (n > 16 * 1024) {
            free(chunk);
            cancel_close(&ctx);
            snprintf(err, (size_t)errlen, "Could not reach GitHub.");
            return -1;
        }
        if ((int)(seen - start) > max_total) {
            free(chunk);
            cancel_close(&ctx);
            snprintf(err, (size_t)errlen, "The download is too large.");
            return -1;
        }
        if (n > 0 && on_chunk && on_chunk(chunk, n, (int)(seen - start), (int)total, user)) {
            free(chunk);
            cancel_close(&ctx);
            snprintf(err, (size_t)errlen, "The download was stopped.");
            return -1;
        }
    }
    free(chunk);
    if (dl != 0) {
        cancel_close(&ctx);
        if (dl == HTTPC_RESULTCODE_TIMEDOUT) snprintf(err, (size_t)errlen, "GitHub took too long to answer.");
        else snprintf(err, (size_t)errlen, "Could not reach GitHub.");
        return -1;
    }
    httpcCloseContext(&ctx);
    return 0;
}
