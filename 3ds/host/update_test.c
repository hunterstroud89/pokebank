/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Host checks for the release parser. No network.
 */
#include "update.h"
#include "version.h"

#include <stdio.h>
#include <string.h>

static int fails;

static void expect(int cond, const char *msg) {
    if (cond) return;
    fprintf(stderr, "FAIL %s\n", msg);
    fails++;
}

static const char *SAMPLE =
    "["
    "{\"tag_name\":\"3ds-v0.9.0\",\"draft\":true,\"prerelease\":false,\"assets\":["
    "{\"name\":\"PokeBank.cia\",\"browser_download_url\":\"https://example/draft.cia\"}]},"
    "{\"tag_name\":\"3ds-v0.2.4\",\"draft\":false,\"prerelease\":true,\"html_url\":\"https://example/pre\","
    "\"assets\":[{\"name\":\"PokeBank.cia\",\"browser_download_url\":\"https://example/pre.cia\"}]},"
    "{\"tag_name\":\"v1.0.0\",\"draft\":false,\"prerelease\":false,\"assets\":["
    "{\"name\":\"PokeBank.cia\",\"browser_download_url\":\"https://example/other.cia\"}]},"
    "{\"tag_name\":\"3ds-v0.2.1\",\"draft\":false,\"prerelease\":false,\"id\":3,"
    "\"assets\":["
    "{\"name\":\"PokeBank.smdh\",\"browser_download_url\":\"https://example/old.smdh\"},"
    "{\"name\":\"PokeBank.cia\",\"browser_download_url\":\"https://example/old.cia\"},"
    "{\"name\":\"PokeBank.3dsx\",\"browser_download_url\":\"https://example/old.3dsx\"}]},"
    "{\"tag_name\":\"3ds-v0.2.3\",\"name\":\"Pokebank\",\"draft\":false,\"prerelease\":false,"
    "\"assets\":["
    "{\"name\":\"notes.txt\",\"browser_download_url\":\"https://example/notes.txt\"},"
    "{\"name\":\"PokeBank.3dsx\",\"browser_download_url\":\"https://example/new.3dsx\"},"
    "{\"name\":\"PokeBank.cia\",\"browser_download_url\":\"https://example/new.cia\"}]}"
    "]";

int main(void) {
    UpdateOffer offer;
    int maj = 0;
    int min = 0;
    int pat = 0;
    int rc;

    expect(strcmp(APP_VERSION, "0.2.4") == 0, "compiled version is 0.2.4");
    expect(update_parse_version(APP_VERSION, &maj, &min, &pat) && maj == 0 && min == 2 && pat == 4, "compiled version parses");
    expect(update_cmp(0, 2, 2, 0, 2, 3) < 0, "0.2.2 is older than 0.2.3");
    expect(update_cmp(0, 2, 2, 0, 2, 2) == 0, "0.2.2 equals itself");
    expect(update_cmp(0, 10, 0, 0, 9, 9) > 0, "0.10.0 is newer than 0.9.9");
    expect(update_cmp(1, 0, 0, 0, 9, 9) > 0, "1.0.0 is newer than 0.9.9");
    expect(update_parse_version("0.2.2", &maj, &min, &pat) && maj == 0 && min == 2 && pat == 2, "parse 0.2.2");
    expect(update_parse_version("0.2", &maj, &min, &pat) && maj == 0 && min == 2 && pat == 0, "missing patch is 0");
    expect(!update_parse_version("v0.2.2", &maj, &min, &pat), "a bare v tag is not a version");
    expect(update_parse_tag("3ds-v0.2.3", &maj, &min, &pat) && maj == 0 && min == 2 && pat == 3, "tag 3ds-v0.2.3");
    expect(update_parse_tag("3ds-v0.2.3-beta", &maj, &min, &pat) && pat == 3, "a suffix does not break the numbers");
    expect(!update_parse_tag("v1.0.0", &maj, &min, &pat), "tags must start with 3ds-v");
    expect(!update_parse_tag("3ds-v", &maj, &min, &pat), "a tag needs a number");

    rc = update_parse_releases(SAMPLE, (int)strlen(SAMPLE), "0.2.2", &offer);
    expect(rc == 1, "the sample has a release");
    expect(offer.newer == 1, "0.2.3 is newer than 0.2.2");
    expect(strcmp(offer.version, "0.2.3") == 0, "the newest stable tag wins");
    expect(strcmp(offer.tag, "3ds-v0.2.3") == 0, "the tag is kept");
    expect(strcmp(offer.cia_url, "https://example/new.cia") == 0, "cia asset url");
    expect(strcmp(offer.dsx_url, "https://example/new.3dsx") == 0, "3dsx asset url");

    rc = update_parse_releases(SAMPLE, (int)strlen(SAMPLE), "0.2.3", &offer);
    expect(rc == 1 && offer.newer == 0, "the same version is not an update");
    rc = update_parse_releases(SAMPLE, (int)strlen(SAMPLE), "0.2.4", &offer);
    expect(rc == 1 && offer.newer == 0 && strcmp(offer.version, "0.2.3") == 0, "a newer prerelease is ignored");

    rc = update_parse_releases("[]", 2, "0.2.2", &offer);
    expect(rc == 0, "an empty list is not a failure");
    {
        const char *denied = "{\"message\":\"rate limit\"}";
        rc = update_parse_releases(denied, (int)strlen(denied), "0.2.2", &offer);
    }
    expect(rc == -1, "an error object is a failure");
    rc = update_parse_releases("[", 1, "0.2.2", &offer);
    expect(rc == -1, "a truncated list is a failure");
    {
        const char *bare = "[{\"tag_name\":\"3ds-v0.3.0\",\"draft\":false,\"prerelease\":false}]";
        rc = update_parse_releases(bare, (int)strlen(bare), "0.2.2", &offer);
    }
    expect(rc == 1 && offer.newer == 1 && offer.cia_url[0] == 0 && offer.dsx_url[0] == 0, "a release can lack assets");

    if (fails) {
        fprintf(stderr, "%d update checks failed\n", fails);
        return 1;
    }
    printf("update checks passed\n");
    return 0;
}
