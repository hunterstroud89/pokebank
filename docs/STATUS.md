# PokéBank status and handoff

Last updated: 2026-12-13. This is a pause-point note so the project is easy to pick up again.

## Current versions

| Part | State |
| --- | --- |
| 3DS app | **v0.2.4**, released 2026-12-13 ([release `3ds-v0.2.4`](https://github.com/hunterstroud89/pokebank/releases/tag/3ds-v0.2.4)). Built from `main`. Includes the in-app updater (Settings → Check for updates), box moves, favorites, and the v0.2.4 layout (bigger sprites, nav buttons above the card, page dots). |
| Web UI (`web/`) | **`main` is behind what is deployed.** The deployed UI is the tip of the stacked PR chain #22 → #38 (branch `feat/sprite-fixes`, "Round 9"). It is not merged yet. A test merge of that tip into `main` is conflict-free. |
| pkmaker (`pkmaker/`) | The deployed build appears to come from `main`: it has `/favorites` (needed by the 3DS app) but not the `/legalize/{id}` route from PR #38. So the web UI's **Make legal** button will not work on the deployed server until #38 is merged and pkmaker is rebuilt. |
| nginx / compose | `deploy/nginx.conf` is identical to the deployed one. `deploy/docker-compose.yml` differs from the deployed compose file only in paths (the deployed one uses absolute host paths and a prebuilt pkmaker folder instead of building from `pkmaker/`). |

The deployed server has no code that is missing from GitHub.

## Architecture

- **PKVault** (container image) stores Pokémon and save files and exposes the storage API.
- **pkmaker** (.NET 10, PKHeX.Core) creates, imports and exports `.pk*` files and stores box names, wallpapers, favorites and other metadata.
- **Web UI** (`web/`, static) is a Home-style front end served by nginx. nginx proxies PKVault and pkmaker on the same origin (`deploy/nginx.conf`).
- **3DS client** (`3ds/`) speaks plain HTTP to the same nginx port. It reads boxes, moves Pokémon, and marks favorites. It checks GitHub Releases for updates.
- Runtime data (PKVault database, saves, generated `.pk*`, sprite caches) lives outside the repo. Nothing personal, no saves, ROMs or Nintendo assets are committed.

## Building and releasing the 3DS app

1. Work on a branch and open a PR. CI (`.github/workflows/3ds.yml`) runs a host preview and builds the `.3dsx` with devkitARM, then packs the `.cia`.
2. Bump the app version (`3ds/include/version.h` and `APP_DESCRIPTION` in `3ds/Makefile`), update `3ds/README.md` if controls changed, and merge.
3. Tag the merge commit `3ds-vX.Y.Z` and push the tag. CI attaches `PokeBank.cia`, `PokeBank.3dsx` and `PokeBank.smdh` to the GitHub Release.
4. On the server, copy the new CIA to `web/3ds/PokeBank.cia` (or run `scripts/fetch-3ds-cia.sh`) so the FBI QR code installs it.
5. Installed apps update themselves from **Settings → Check for updates**, which reads the GitHub Releases list for stable `3ds-v*` tags.

## Open pull requests

All 17 open PRs are web UI work stacked on each other. Each PR's base is the previous PR's branch, so they merge from the bottom up (or merge the top one into `main` in one go). CI is green on all of them except one flaky-looking 3DS preview job on #35.

| PR | Branch | What it adds |
| --- | --- | --- |
| #22 | `fix/box-move-lag` | Instant box moves, saving to PKVault in the background (base: `main`) |
| #23 | `feat/copy-or-transfer-saves` | Import from game saves: Copy or Transfer, source-game tag |
| #24 | `feat/unbound-reader` | Read Pokémon Unbound saves (Copy only), Transfer page fixes |
| #25 | `feat/transfer-clarity` | Transfer clarity, shared preview card, multi-select (marked WIP) |
| #26 | `feat/box-reorder-wallpapers` | Drag to reorder boxes, box wallpaper picker |
| #27 | `feat/hack-origin-legality` | Hack imports show their own game, real PKHeX legality, **Make legal** (adds pkmaker `/legalize`) |
| #28 | `feat/select-bar-top` | Select bar at the top |
| #29 | `feat/transfer-compact` | Slim Transfer top row, game icons, `docs/DESIGN.md` |
| #30 | `feat/box-page-top-rename` | Box page top row, inline box rename |
| #31 | `feat/box-picker` | Slim HOME-style box picker |
| #32 | `feat/summary-quickfixes` | Home > Boxes opens All, Pokémon GO tile, bigger summary sprite |
| #33 | `feat/summary-home-build` | HOME-style summary card |
| #34 | `feat/summary-polish` | PP, short screens, side card, animated sprites |
| #35 | `feat/smooth-models` | Smooth animated models, calmer home |
| #36 | `feat/home-renders` | 3D HOME renders in grids, Sprite style setting |
| #37 | `feat/animated-pixel` | Animated pixel sprites, Box sprites setting |
| #38 | `feat/sprite-fixes` | Sprite size fixes (rounds 8 and 9). **Tip of the stack: this equals the deployed web UI.** |

**Decision needed:** merge the stack. The simplest path is to retarget #38 to `main` (or open one PR from `feat/sprite-fixes` to `main`), review, and merge. That brings `main` in line with what is deployed and adds the pkmaker `/legalize` route. After that, rebuild and redeploy pkmaker and close #22–#37 as included. The deployed web UI should not need to change.

## Known issues and next ideas

- **pkmaker restart:** the deployed pkmaker should be restarted so `/api/maker/favorites` and `/api/maker/games` can be checked end to end. These routes are only verified at the code level so far.
- **Box reordering, wallpapers and Make legal** exist only in the unmerged stack (#26, #27, #38).
- **GitHub project board:** not created. It needs `gh auth refresh -s project` first.
- Open issues are tracked in [GitHub issues](https://github.com/hunterstroud89/pokebank/issues). Nothing there is closed by merged work yet.
- 3DS: reading game saves directly (issue #3) is not started.

## If this goes public

Not planned yet, but worth keeping in mind:

- A one-command Docker setup that is tested from a clean clone (issue #16).
- README screenshots of the web UI and the 3DS app.
- A GPL and third-party attribution check. PKHeX.Core is GPL-3.0, so the repo is GPL-3.0; 3DS bundled fonts and libraries are listed in `3ds/THIRD_PARTY.md`.
- Make the default trainer name configurable (issue #15) and decouple `deploy/pokehome.php` from the personal dashboard (issue #17).
- Keep the repo free of LAN addresses, domains, secrets, saves, ROMs and Nintendo art.

