/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Semver and GitHub Releases parsing. No network calls live here, so the
 * host tests can run the same code the 3DS uses.
 */
#ifndef POKEBANK_UPDATE_H
#define POKEBANK_UPDATE_H

typedef struct UpdateOffer {
    int major;
    int minor;
    int patch;
    int newer;
    char tag[32];
    char version[16];
    char cia_url[480];
    char dsx_url[480];
} UpdateOffer;

/* Negative when a is older, 0 when equal, positive when a is newer. */
int update_cmp(int a_maj, int a_min, int a_pat, int b_maj, int b_min, int b_pat);
/* "0.2.2" or "0.10.0". A missing patch is 0. Returns 1 on a real version. */
int update_parse_version(const char *text, int *maj, int *min, int *pat);
/* "3ds-v0.2.3" and the same with a trailing suffix. Returns 1 on a match. */
int update_parse_tag(const char *tag, int *maj, int *min, int *pat);
/* Newest non-draft, non-prerelease tag that starts with "3ds-v".
 * 1 fills out (newer is set against current), 0 means no such release,
 * -1 means the body is not a release list. */
int update_parse_releases(const char *json, int length, const char *current, UpdateOffer *out);

#endif
