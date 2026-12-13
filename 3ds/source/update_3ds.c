/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The bank itself stays on plain HTTP. This file is the only place that
 * talks to GitHub, and it does that over HTTPS with certificate checks
 * off because the console trust store cannot validate current public CAs.
 */
#include "update_net.h"
#include "http.h"
#include "version.h"

#include <3ds.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#define RELEASES_URL "https://api.github.com/repos/hunterstroud89/pokebank/releases?per_page=10"
#define FALLBACK_3DSX "sdmc:/3ds/PokeBank/PokeBank.3dsx"
#define DOWNLOAD_MAX (2 * 1024 * 1024)

static Thread check_thread;
static volatile int phase;
static int result_code;
static UpdateOffer result_offer;
static char result_err[120];

static void check_entry(void *arg) {
    HttpResponse r;
    UpdateOffer offer;
    int rc;
    (void)arg;
    memset(&r, 0, sizeof r);
    memset(&offer, 0, sizeof offer);
    http_get(RELEASES_URL, 4000, 256 * 1024, &r);
    if (r.error[0] || r.status != 200 || !r.body) {
        snprintf(result_err, sizeof result_err, "Update check failed");
        result_code = -1;
    } else {
        rc = update_parse_releases((const char *)r.body, r.length, APP_VERSION, &offer);
        if (rc < 0) {
            snprintf(result_err, sizeof result_err, "Update check failed");
            result_code = -1;
        } else if (rc == 0) {
            result_err[0] = 0;
            result_code = 0;
        } else {
            result_offer = offer;
            result_err[0] = 0;
            result_code = 1;
        }
    }
    http_free(&r);
    phase = 2;
}

int update_net_running(void) { return phase == 1; }

void update_net_start(void) {
    s32 prio = 0x30;
    if (phase != 0) return;
    memset(&result_offer, 0, sizeof result_offer);
    result_err[0] = 0;
    result_code = 0;
    phase = 1;
    svcGetThreadPriority(&prio, CUR_THREAD_HANDLE);
    if (prio < 0 || prio > 0x3E) prio = 0x30;
    check_thread = threadCreate(check_entry, NULL, 128 * 1024, prio + 1, -2, false);
    if (!check_thread) {
        snprintf(result_err, sizeof result_err, "Update check failed");
        result_code = -1;
        phase = 2;
    }
}

void update_net_shutdown(void) {
    if (check_thread) {
        threadJoin(check_thread, U64_MAX);
        threadFree(check_thread);
        check_thread = NULL;
    }
    phase = 0;
}

int update_net_poll(UpdateOffer *offer, char *err, int errlen, int *code) {
    if (phase != 2) return 0;
    if (check_thread) {
        threadJoin(check_thread, U64_MAX);
        threadFree(check_thread);
        check_thread = NULL;
    }
    if (offer) *offer = result_offer;
    if (code) *code = result_code;
    if (err && errlen > 0) snprintf(err, (size_t)errlen, "%s", result_err);
    phase = 0;
    return 1;
}

typedef struct {
    Handle cia;
    FILE *file;
    u64 offset;
    int failed;
    int total;
    void (*progress)(int pct, void *user);
    void *user;
} Sink;

static void report(Sink *s, int got, int total) {
    int pct = -1;
    if (!s->progress) return;
    if (total > 0) {
        pct = got * 100 / total;
        if (pct > 100) pct = 100;
    }
    s->progress(pct, s->user);
}

static int on_chunk(const uint8_t *data, int n, int got, int total, void *user) {
    Sink *s = (Sink *)user;
    if (s->file) {
        if ((int)fwrite(data, 1, (size_t)n, s->file) != n) {
            s->failed = 1;
            return 1;
        }
    } else {
        u32 wrote = 0;
        if (R_FAILED(FSFILE_Write(s->cia, &wrote, s->offset, data, (u32)n, 0)) || (int)wrote != n) {
            s->failed = 1;
            return 1;
        }
        s->offset += (u64)n;
    }
    report(s, got, total);
    return 0;
}

static int ends_with_3dsx(const char *path) {
    int n = path ? (int)strlen(path) : 0;
    if (n < 5) return 0;
    return strcasecmp(path + n - 5, ".3dsx") == 0;
}

static void homebrew_dest(const char *launch, char *dst, int cap) {
    if (launch && ends_with_3dsx(launch) && (strncmp(launch, "sdmc:/", 6) == 0 || launch[0] == '/')) {
        if (launch[0] == '/') snprintf(dst, (size_t)cap, "sdmc:%s", launch);
        else snprintf(dst, (size_t)cap, "%s", launch);
        return;
    }
    snprintf(dst, (size_t)cap, "%s", FALLBACK_3DSX);
}

static int install_3dsx(const char *url, const char *launch, void (*progress)(int, void *), void *user, char *err, int errlen) {
    char dst[256];
    char tmp[272];
    Sink sink;
    FILE *fp;
    homebrew_dest(launch, dst, (int)sizeof dst);
    if ((int)strlen(dst) + 5 >= (int)sizeof tmp) {
        snprintf(err, (size_t)errlen, "The install path is too long.");
        return -1;
    }
    snprintf(tmp, sizeof tmp, "%s.tmp", dst);
    {
        char parent[256];
        char *slash;
        snprintf(parent, sizeof parent, "%s", dst);
        slash = strrchr(parent, '/');
        if (slash && slash != parent) {
            *slash = 0;
            mkdir(parent, 0777);
        }
    }
    fp = fopen(tmp, "wb");
    if (!fp) {
        snprintf(err, (size_t)errlen, "Could not write the update.");
        return -1;
    }
    memset(&sink, 0, sizeof sink);
    sink.file = fp;
    sink.progress = progress;
    if (http_stream(url, 60000, DOWNLOAD_MAX, on_chunk, &sink, err, errlen) != 0 || sink.failed) {
        fclose(fp);
        remove(tmp);
        if (!err[0]) snprintf(err, (size_t)errlen, "Could not write the update.");
        return -1;
    }
    {
        long bytes = ftell(fp);
        int closed = fclose(fp);
        if (bytes <= 0 || closed != 0) {
            remove(tmp);
            snprintf(err, (size_t)errlen, "Could not write the update.");
            return -1;
        }
    }
    remove(dst);
    if (rename(tmp, dst) != 0) {
        remove(tmp);
        snprintf(err, (size_t)errlen, "Could not replace the app.");
        return -1;
    }
    if (progress) progress(100, user);
    return 0;
}

static int title_db_ready(void) {
    bool available = false;
    if (R_SUCCEEDED(AM_QueryAvailableExternalTitleDatabase(&available)) && available) return 1;
    return R_SUCCEEDED(AM_InitializeExternalTitleDatabase(false));
}

static int install_cia(const char *url, void (*progress)(int, void *), void *user, char *err, int errlen) {
    Handle cia = 0;
    Sink sink;
    if (R_FAILED(amInit())) {
        snprintf(err, (size_t)errlen, "Could not start the installer.");
        return -1;
    }
    if (!title_db_ready() || R_FAILED(AM_StartCiaInstall(MEDIATYPE_SD, &cia))) {
        amExit();
        snprintf(err, (size_t)errlen, "Could not start the installer.");
        return -1;
    }
    memset(&sink, 0, sizeof sink);
    sink.cia = cia;
    sink.progress = progress;
    if (http_stream(url, 60000, DOWNLOAD_MAX, on_chunk, &sink, err, errlen) != 0 || sink.failed || sink.offset == 0) {
        AM_CancelCIAInstall(cia);
        amExit();
        if (!err[0]) snprintf(err, (size_t)errlen, "The install failed.");
        return -1;
    }
    /* Finish moves the handle into the service, so it is not cancelled afterwards. */
    if (R_FAILED(AM_FinishCiaInstall(cia))) {
        amExit();
        snprintf(err, (size_t)errlen, "The install failed.");
        return -1;
    }
    amExit();
    if (progress) progress(100, user);
    return 0;
}

int update_net_install(const UpdateOffer *offer, const char *launch_path,
                       void (*progress)(int pct, void *user), void *user,
                       char *err, int errlen) {
    const char *url;
    if (err && errlen > 0) err[0] = 0;
    if (!offer) {
        if (err && errlen > 0) snprintf(err, (size_t)errlen, "Update failed");
        return -1;
    }
    if (envIsHomebrew()) {
        url = offer->dsx_url;
        if (!url[0]) {
            if (err && errlen > 0) snprintf(err, (size_t)errlen, "This release has no 3DSX.");
            return -1;
        }
        return install_3dsx(url, launch_path, progress, user, err, errlen);
    }
    url = offer->cia_url;
    if (!url[0]) {
        if (err && errlen > 0) snprintf(err, (size_t)errlen, "This release has no CIA.");
        return -1;
    }
    return install_cia(url, progress, user, err, errlen);
}
