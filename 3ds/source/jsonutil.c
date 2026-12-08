/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include "jsonutil.h"

#include <stdio.h>
#include <string.h>

static void jfail(Json *j, const char *msg) {
    if (!j->err[0]) snprintf(j->err, sizeof j->err, "%s", msg);
}

void json_init(Json *j, const char *s, int n) {
    j->s = s ? s : "";
    j->n = n < 0 ? (int)strlen(j->s) : n;
    j->i = 0;
    j->depth = 0;
    j->err[0] = 0;
    if (j->n >= 3 && (unsigned char)j->s[0] == 0xEF &&
        (unsigned char)j->s[1] == 0xBB && (unsigned char)j->s[2] == 0xBF)
        j->i = 3;
}

void json_skip_ws(Json *j) {
    while (j->i < j->n) {
        char c = j->s[j->i];
        if (c == ' ' || c == '\t' || c == '\n' || c == '\r') j->i++;
        else break;
    }
}

int json_peek(const Json *j) {
    int i = j->i;
    while (i < j->n) {
        char c = j->s[i];
        if (c == ' ' || c == '\t' || c == '\n' || c == '\r') i++;
        else return (unsigned char)c;
    }
    return 0;
}

int json_done(Json *j) {
    json_skip_ws(j);
    return j->err[0] == 0 && j->i >= j->n;
}

static int hexval(int c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static void put_utf8(char *dst, int cap, int *len, unsigned cp) {
    unsigned char tmp[3];
    int k = 0;
    if (cp < 0x20) cp = ' ';
    if (cp < 0x80) tmp[k++] = (unsigned char)cp;
    else if (cp < 0x800) {
        tmp[k++] = (unsigned char)(0xC0 | (cp >> 6));
        tmp[k++] = (unsigned char)(0x80 | (cp & 0x3F));
    } else if (cp <= 0xFFFF) {
        tmp[k++] = (unsigned char)(0xE0 | (cp >> 12));
        tmp[k++] = (unsigned char)(0x80 | ((cp >> 6) & 0x3F));
        tmp[k++] = (unsigned char)(0x80 | (cp & 0x3F));
    } else {
        tmp[k++] = '?';
    }
    if (!dst || cap <= 1) return;
    if (*len + k >= cap) return;
    memcpy(dst + *len, tmp, (size_t)k);
    *len += k;
}

int json_string(Json *j, char *dst, int cap) {
    if (j->err[0]) return -1;
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != '"') return 0;
    j->i++;
    int len = 0;
    if (dst && cap > 0) dst[0] = 0;
    while (j->i < j->n) {
        unsigned char c = (unsigned char)j->s[j->i++];
        if (c == '"') {
            if (dst && cap > 0) dst[len] = 0;
            return 1;
        }
        if (c == '\\') {
            if (j->i >= j->n) {
                jfail(j, "bad string");
                return -1;
            }
            char e = j->s[j->i++];
            unsigned cp = 0;
            switch (e) {
            case '"':
            case '\\':
            case '/': cp = (unsigned char)e; break;
            case 'b':
            case 'f':
            case 'n':
            case 'r':
            case 't': cp = ' '; break;
            case 'u': {
                unsigned v = 0;
                for (int k = 0; k < 4; k++) {
                    if (j->i >= j->n) {
                        jfail(j, "bad unicode escape");
                        return -1;
                    }
                    int h = hexval((unsigned char)j->s[j->i++]);
                    if (h < 0) {
                        jfail(j, "bad unicode escape");
                        return -1;
                    }
                    v = (v << 4) | (unsigned)h;
                }
                cp = (v >= 0xD800 && v <= 0xDFFF) ? (unsigned)'?' : v;
                break;
            }
            default:
                jfail(j, "bad escape");
                return -1;
            }
            put_utf8(dst, cap, &len, cp);
        } else if (c < 0x20) {
            jfail(j, "raw control in string");
            return -1;
        } else if (dst && cap > 1 && len + 1 < cap) {
            dst[len++] = (char)c;
        }
    }
    jfail(j, "unterminated string");
    return -1;
}

int json_number(Json *j, long long *out, int *is_float, int *overflow) {
    if (j->err[0]) return -1;
    json_skip_ws(j);
    int i = j->i;
    if (i >= j->n) return 0;
    int neg = 0;
    if (j->s[i] == '-') {
        neg = 1;
        i++;
    } else if (j->s[i] < '0' || j->s[i] > '9') {
        return 0;
    }
    if (i >= j->n || j->s[i] < '0' || j->s[i] > '9') {
        jfail(j, "bad number");
        return -1;
    }
    unsigned long long v = 0;
    int ov = 0;
    while (i < j->n && j->s[i] >= '0' && j->s[i] <= '9') {
        unsigned digit = (unsigned)(j->s[i] - '0');
        if (v > (18446744073709551615ULL - digit) / 10) ov = 1;
        else v = v * 10 + digit;
        i++;
    }
    int fl = 0;
    if (i < j->n && j->s[i] == '.') {
        fl = 1;
        i++;
        if (i >= j->n || j->s[i] < '0' || j->s[i] > '9') {
            jfail(j, "bad number");
            return -1;
        }
        while (i < j->n && j->s[i] >= '0' && j->s[i] <= '9') i++;
    }
    if (i < j->n && (j->s[i] == 'e' || j->s[i] == 'E')) {
        fl = 1;
        i++;
        if (i < j->n && (j->s[i] == '+' || j->s[i] == '-')) i++;
        if (i >= j->n || j->s[i] < '0' || j->s[i] > '9') {
            jfail(j, "bad number");
            return -1;
        }
        while (i < j->n && j->s[i] >= '0' && j->s[i] <= '9') i++;
    }
    j->i = i;
    if (is_float) *is_float = fl;
    if (overflow) *overflow = ov;
    if (out && !ov) {
        if (!neg && v > 9223372036854775807ULL) {
            if (overflow) *overflow = 1;
        } else {
            *out = neg ? -(long long)v : (long long)v;
        }
    }
    return 1;
}

static int consume_word(Json *j, const char *lit) {
    json_skip_ws(j);
    int n = (int)strlen(lit);
    if (j->i + n <= j->n && memcmp(j->s + j->i, lit, (size_t)n) == 0) {
        unsigned char c = (j->i + n < j->n) ? (unsigned char)j->s[j->i + n] : 0;
        if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '_') {
            jfail(j, "invalid JSON");
            return 0;
        }
        j->i += n;
        return 1;
    }
    jfail(j, "invalid JSON");
    return 0;
}

static int skip_container(Json *j, char open, char close) {
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != open) {
        jfail(j, "invalid JSON");
        return 0;
    }
    j->i++;
    j->depth++;
    int first = 1;
    for (;;) {
        json_skip_ws(j);
        if (j->i < j->n && j->s[j->i] == close) {
            j->i++;
            j->depth--;
            return 1;
        }
        if (!first) {
            if (j->i >= j->n || j->s[j->i] != ',') {
                jfail(j, "expected comma");
                return 0;
            }
            j->i++;
            json_skip_ws(j);
            if (j->i < j->n && j->s[j->i] == close) {
                jfail(j, "trailing comma");
                return 0;
            }
        }
        first = 0;
        if (open == '{') {
            if (json_string(j, NULL, 0) != 1) {
                jfail(j, "expected key");
                return 0;
            }
            json_skip_ws(j);
            if (j->i >= j->n || j->s[j->i] != ':') {
                jfail(j, "expected colon");
                return 0;
            }
            j->i++;
        }
        if (!json_skip_value(j)) return 0;
    }
}

int json_skip_value(Json *j) {
    if (j->err[0]) return 0;
    if (j->depth > 40) {
        jfail(j, "JSON is too nested");
        return 0;
    }
    int c = json_peek(j);
    if (c == 0) {
        jfail(j, "unexpected end");
        return 0;
    }
    if (c == '"') return json_string(j, NULL, 0) == 1;
    if (c == '{') return skip_container(j, '{', '}');
    if (c == '[') return skip_container(j, '[', ']');
    if (c == 't') return consume_word(j, "true");
    if (c == 'f') return consume_word(j, "false");
    if (c == 'n') return consume_word(j, "null");
    if (c == '-' || (c >= '0' && c <= '9')) return json_number(j, NULL, NULL, NULL) == 1;
    jfail(j, "unexpected token");
    return 0;
}
