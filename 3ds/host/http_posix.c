/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Host stand-in for httpc. HTTP/1.0 with Content-Length or read-until-close.
 * Used by the screenshot harness, not by the 3DS build.
 */
#include "http.h"

#include <errno.h>
#include <fcntl.h>
#include <netdb.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <time.h>
#include <unistd.h>

static void fail(HttpResponse *out, int transport, const char *msg) {
    out->transport = transport;
    snprintf(out->error, sizeof out->error, "%s", msg);
}

static int elapsed_ms(const struct timespec *start) {
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    return (int)((now.tv_sec - start->tv_sec) * 1000 + (now.tv_nsec - start->tv_nsec) / 1000000);
}

static void tune(int fd, int ms) {
    struct timeval tv;
    if (ms < 1) ms = 1;
    tv.tv_sec = ms / 1000;
    tv.tv_usec = (ms % 1000) * 1000;
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
    setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof tv);
}

static int send_all(int fd, const char *buf, int n, const struct timespec *start, int timeout_ms) {
    int off = 0;
    while (off < n) {
        ssize_t w;
        if (elapsed_ms(start) > timeout_ms) return 0;
        w = send(fd, buf + off, (size_t)(n - off), MSG_NOSIGNAL);
        if (w < 0) {
            if (errno == EINTR) continue;
            return 0;
        }
        off += (int)w;
    }
    return 1;
}

static int header_value(const char *hdr, int hdr_len, const char *key, char *dst, int dstlen) {
    int klen = (int)strlen(key);
    int i = 0;
    while (i + klen + 1 < hdr_len) {
        int line = i;
        int match = 1;
        while (i < hdr_len && hdr[i] != '\n') i++;
        if (i == line) break;
        if (i < hdr_len && hdr[i] == '\n') i++;
        for (int c = 0; c < klen; c++) {
            char a = hdr[line + c];
            char b = key[c];
            if (a >= 'A' && a <= 'Z') a = (char)(a + 32);
            if (b >= 'A' && b <= 'Z') b = (char)(b + 32);
            if (line + c >= hdr_len || a != b) {
                match = 0;
                break;
            }
        }
        if (match && line + klen < hdr_len && hdr[line + klen] == ':') {
            const char *v = hdr + line + klen + 1;
            int n = 0;
            while (*v == ' ' || *v == '\t') v++;
            while (v[n] && v[n] != '\r' && v[n] != '\n' && n + 1 < dstlen) {
                dst[n] = v[n];
                n++;
            }
            dst[n] = 0;
            return 1;
        }
    }
    return 0;
}

static int parse_url(const char *url, char *host, int hostlen, int *port, char *path, int pathlen) {
    const char *p;
    const char *slash;
    char auth[128];
    char *colon;
    if (strncmp(url, "http://", 7) != 0) return 0;
    p = url + 7;
    slash = strchr(p, '/');
    if (!slash) {
        if (strlen(p) >= sizeof auth) return 0;
        snprintf(auth, sizeof auth, "%s", p);
        snprintf(path, (size_t)pathlen, "/");
    } else {
        int n = (int)(slash - p);
        if (n <= 0 || n >= (int)sizeof auth) return 0;
        memcpy(auth, p, (size_t)n);
        auth[n] = 0;
        snprintf(path, (size_t)pathlen, "%s", slash);
    }
    colon = strrchr(auth, ':');
    *port = 80;
    if (colon) {
        *colon = 0;
        *port = atoi(colon + 1);
        if (*port <= 0 || *port > 65535 || !auth[0]) return 0;
    }
    if (!auth[0]) return 0;
    snprintf(host, (size_t)hostlen, "%s", auth);
    return 1;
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
    char host[128], path[192], req[512], hosthdr[160];
    char hdr[8192];
    int port = 80;
    int fd = -1;
    int hlen = 0;
    int header_end = -1;
    int content_length = -1;
    struct addrinfo hints, *res = NULL;
    struct timespec start;
    char portbuf[8];
    uint8_t *body = NULL;
    memset(out, 0, sizeof *out);
    if (timeout_ms < 1) timeout_ms = 1;
    if (max_body < 1) max_body = 1;
    if (!parse_url(url, host, (int)sizeof host, &port, path, (int)sizeof path)) {
        fail(out, 1, "Only plain HTTP is supported.");
        return;
    }
    clock_gettime(CLOCK_MONOTONIC, &start);
    memset(&hints, 0, sizeof hints);
    hints.ai_family = AF_INET;
    hints.ai_socktype = SOCK_STREAM;
    snprintf(portbuf, sizeof portbuf, "%d", port);
    if (getaddrinfo(host, portbuf, &hints, &res) != 0 || !res) {
        fail(out, 1, "Could not reach the server.");
        return;
    }
    fd = socket(res->ai_family, res->ai_socktype, res->ai_protocol);
    if (fd < 0) {
        freeaddrinfo(res);
        fail(out, 1, "Could not reach the server.");
        return;
    }
    {
        int flags = fcntl(fd, F_GETFL, 0);
        int rc;
        fcntl(fd, F_SETFL, flags | O_NONBLOCK);
        rc = connect(fd, res->ai_addr, res->ai_addrlen);
        if (rc < 0 && errno != EINPROGRESS) {
            close(fd);
            freeaddrinfo(res);
            fail(out, 1, "Could not reach the server.");
            return;
        }
        if (rc < 0) {
            fd_set wset;
            struct timeval tv;
            int left = timeout_ms - elapsed_ms(&start);
            int soerr = 0;
            socklen_t sl = sizeof soerr;
            if (left < 1) left = 1;
            FD_ZERO(&wset);
            FD_SET(fd, &wset);
            tv.tv_sec = left / 1000;
            tv.tv_usec = (left % 1000) * 1000;
            rc = select(fd + 1, NULL, &wset, NULL, &tv);
            if (rc <= 0 || getsockopt(fd, SOL_SOCKET, SO_ERROR, &soerr, &sl) < 0 || soerr) {
                close(fd);
                freeaddrinfo(res);
                fail(out, 1, rc <= 0 ? "The server took too long to answer." : "Could not reach the server.");
                return;
            }
        }
        fcntl(fd, F_SETFL, flags);
    }
    freeaddrinfo(res);
    res = NULL;
    tune(fd, 500);
    if (port == 80) snprintf(hosthdr, sizeof hosthdr, "%s", host);
    else snprintf(hosthdr, sizeof hosthdr, "%s:%d", host, port);
    if (!method || !method[0]) method = "GET";
    snprintf(req, sizeof req,
             "%s %s HTTP/1.0\r\nHost: %s\r\nUser-Agent: PokeBank3DS/0.2\r\nConnection: close\r\nAccept: */*\r\n",
             method, path, hosthdr);
    if (payload && payload[0]) {
        char extra[80];
        snprintf(extra, sizeof extra, "Content-Type: application/json\r\nContent-Length: %d\r\n\r\n", (int)strlen(payload));
        if ((int)strlen(req) + (int)strlen(extra) >= (int)sizeof req) {
            close(fd);
            fail(out, 1, "Could not reach the server.");
            return;
        }
        memcpy(req + strlen(req), extra, strlen(extra) + 1);
    } else {
        memcpy(req + strlen(req), "\r\n", 3);
    }
    if (!send_all(fd, req, (int)strlen(req), &start, timeout_ms) ||
        (payload && payload[0] && !send_all(fd, payload, (int)strlen(payload), &start, timeout_ms))) {
        close(fd);
        fail(out, 1, "Could not reach the server.");
        return;
    }
    while (hlen < (int)sizeof hdr - 1 && header_end < 0) {
        ssize_t n;
        if (elapsed_ms(&start) > timeout_ms) {
            close(fd);
            fail(out, 1, "The server took too long to answer.");
            return;
        }
        n = recv(fd, hdr + hlen, sizeof hdr - 1 - (size_t)hlen, 0);
        if (n < 0) {
            if (errno == EINTR) continue;
            close(fd);
            fail(out, 1, errno == EAGAIN || errno == EWOULDBLOCK ? "The server took too long to answer." : "Could not reach the server.");
            return;
        }
        if (n == 0) break;
        hlen += (int)n;
        hdr[hlen] = 0;
        for (int i = 0; i + 3 < hlen; i++) {
            if (hdr[i] == '\r' && hdr[i + 1] == '\n' && hdr[i + 2] == '\r' && hdr[i + 3] == '\n') {
                header_end = i + 4;
                break;
            }
        }
    }
    if (header_end < 0) {
        close(fd);
        fail(out, 1, "Could not reach the server.");
        return;
    }
    {
        char *sp = strchr(hdr, ' ');
        char cl[32];
        if (!sp) {
            close(fd);
            fail(out, 1, "Could not reach the server.");
            return;
        }
        out->status = atoi(sp + 1);
        if (header_value(hdr, header_end, "content-length", cl, (int)sizeof cl)) content_length = atoi(cl);
    }
    {
        int writing = strcmp(method, "GET") != 0;
        int ok = writing ? (out->status >= 200 && out->status < 300) : (out->status == 200);
        if (!ok) {
            close(fd);
            snprintf(out->error, sizeof out->error, "The server returned HTTP %d.", out->status);
            return;
        }
    }
    if (out->status != 200 && out->status != 0) {
        /* 204 and other empty successes. */
        if (content_length <= 0) {
            close(fd);
            out->body = NULL;
            out->length = 0;
            out->transport = 0;
            out->error[0] = 0;
            return;
        }
    }
    if (content_length > max_body) {
        close(fd);
        fail(out, 0, "The response is too large.");
        out->status = 200;
        return;
    }
    {
        int already = hlen - header_end;
        int got;
        if (content_length >= 0) {
            body = (uint8_t *)malloc((size_t)content_length + 1);
            if (!body) {
                close(fd);
                fail(out, 1, "Not enough memory.");
                return;
            }
            if (already > content_length) already = content_length;
            if (already > 0) memcpy(body, hdr + header_end, (size_t)already);
            got = already;
            while (got < content_length) {
                ssize_t n;
                if (elapsed_ms(&start) > timeout_ms) {
                    free(body);
                    close(fd);
                    fail(out, 1, "The server took too long to answer.");
                    return;
                }
                n = recv(fd, body + got, (size_t)(content_length - got), 0);
                if (n < 0) {
                    if (errno == EINTR) continue;
                    free(body);
                    close(fd);
                    fail(out, 1, errno == EAGAIN || errno == EWOULDBLOCK ? "The server took too long to answer." : "Could not reach the server.");
                    return;
                }
                if (n == 0) break;
                got += (int)n;
            }
            if (got < content_length) {
                free(body);
                close(fd);
                fail(out, 1, "The server closed the connection.");
                return;
            }
        } else {
            int cap = already > 4096 ? already : 4096;
            if (cap > max_body) cap = max_body;
            body = (uint8_t *)malloc((size_t)cap + 1);
            if (!body) {
                close(fd);
                fail(out, 1, "Not enough memory.");
                return;
            }
            if (already > cap) already = cap;
            if (already > 0) memcpy(body, hdr + header_end, (size_t)already);
            got = already;
            for (;;) {
                ssize_t n;
                if (got >= max_body) {
                    free(body);
                    close(fd);
                    fail(out, 0, "The response is too large.");
                    out->status = 200;
                    return;
                }
                if (elapsed_ms(&start) > timeout_ms) {
                    free(body);
                    close(fd);
                    fail(out, 1, "The server took too long to answer.");
                    return;
                }
                if (got == cap) {
                    int ncap = cap * 2;
                    uint8_t *grown;
                    if (ncap > max_body) ncap = max_body;
                    grown = (uint8_t *)realloc(body, (size_t)ncap + 1);
                    if (!grown) {
                        free(body);
                        close(fd);
                        fail(out, 1, "Not enough memory.");
                        return;
                    }
                    body = grown;
                    cap = ncap;
                }
                n = recv(fd, body + got, (size_t)(cap - got), 0);
                if (n < 0) {
                    if (errno == EINTR) continue;
                    free(body);
                    close(fd);
                    fail(out, 1, errno == EAGAIN || errno == EWOULDBLOCK ? "The server took too long to answer." : "Could not reach the server.");
                    return;
                }
                if (n == 0) break;
                got += (int)n;
            }
        }
        body[got] = 0;
        out->body = body;
        out->length = got;
        out->transport = 0;
        out->error[0] = 0;
    }
    close(fd);
}

int http_stream(const char *url, int timeout_ms, int max_total,
                int (*on_chunk)(const uint8_t *data, int n, int got, int total, void *user),
                void *user, char *err, int errlen) {
    (void)url;
    (void)timeout_ms;
    (void)max_total;
    (void)on_chunk;
    (void)user;
    if (err && errlen > 0) snprintf(err, (size_t)errlen, "Downloads are only available on the 3DS.");
    return -1;
}
