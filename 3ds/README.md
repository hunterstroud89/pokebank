# PokéBank for Nintendo 3DS

A homebrew client for the self-hosted bank in this repo. It speaks plain HTTP to the same web UI the browser uses (the nginx port, usually `8090`). Bank traffic stays on plain HTTP. Update checks are the one HTTPS call, and they go to GitHub rather than the bank.

It opens on your Home boxes. You can move a Pokémon between slots and boxes, and mark favorites. It does not read a game save.

## Install

`make` writes `pokebank.3dsx`, `pokebank.smdh`, and `pokebank.cia` in this directory. GitHub Actions uploads those files as the `pokebank-3ds` artifact, named `PokeBank.3dsx`, `PokeBank.smdh`, and `PokeBank.cia`. A tag named `3ds-v*` attaches the same files to the GitHub Release.

**FBI QR code.** On the web UI, open **3DS app**. Set **Server LAN address** to the plain HTTP address of the UI, then on the 3DS open FBI, **Remote Install**, **Scan QR Code**. The code is `http://<lan-host>/3ds/PokeBank.cia`. Run `scripts/fetch-3ds-cia.sh` on the server first, or copy a built `pokebank.cia` to `web/3ds/PokeBank.cia`. Old FBI builds want plain HTTP. The page also shows a GitHub Release code, which is HTTPS and is only a fallback.

**Homebrew Launcher.** Copy `pokebank.3dsx` (or `PokeBank.3dsx` from a release) to `sdmc:/3ds/` and launch it from the Homebrew Launcher. Put the `.smdh` next to it if you want the icon in the list. A folder layout also works: `sdmc:/3ds/pokebank/pokebank.3dsx`.

**CIA from a file.** Install `pokebank.cia` with FBI from the SD card. The title is PokéBank and the title id is `000400000F71B100`. The CIA is built with the homebrew logo and is meant for a console that can install unsigned CIAs.

## Server address

On the first launch the software keyboard opens. Type the computer's address and the web UI port, for example `host:8090`. Do not type `http://`. An `https://` address is rejected.

The address is saved at `sdmc:/3ds/pokebank/config.ini`. Open settings with SELECT, or with START and then Settings, and choose **Change server** to edit it. Use the same host and port you use for the web UI on your LAN. The login proxy in `deploy/pokehome.php` is not supported; point the 3DS at the UI port directly.

## Updates

After the boxes have loaded, the app asks GitHub once for `https://api.github.com/repos/hunterstroud89/pokebank/releases?per_page=10`. The check runs on a side thread with a short timeout, so a missing network or a rate limit does not block the box grid. Settings also has **Check for updates**. When a newer stable tag named `3ds-v*` is published, the row becomes **Update to vX.Y.Z** and a small dot appears on the Settings row in the menu.

Choosing that row downloads `PokeBank.cia` or `PokeBank.3dsx` from the release. An installed CIA is installed to the SD card with the AM service. A Homebrew Launcher `.3dsx` is written over the running path, or to `sdmc:/3ds/PokeBank/PokeBank.3dsx` when the launch path is not a `.3dsx`. Restart the app to use the new version. The console trust store cannot validate current public certificates, so this GitHub connection does not check the certificate. The bank connection is unchanged and still refuses `https://`.

## Controls

| Input | Action |
| --- | --- |
| D-pad | Move the cursor on the top-screen box. From the left edge, Left opens the previous box. From the right edge, Right opens the next box. In Favorites those edges turn the page. |
| L / R | Previous / next box. In Favorites, the same buttons turn the page when more than 30 are marked. The sprite row reloads. Touch **Prev** and **Next** do the same. |
| X | Flip the summary card between the info page and the IV/EV page. The corner tab and the dots between the tabs do the same, and the tab label names the other page. |
| Y | Pick up the selected Pokémon. While it is held, **A** drops it (or swaps if the slot is full) and **B** cancels. The right corner tab does the same as Y. |
| A | Drop a Pokémon you are holding. While browsing, A does nothing, so it cannot favorite by accident. On the first run, A types the server address. |
| B | Cancel a move, or go back from a menu. |
| START | Menu: Boxes, Pokédex, Favorites, Settings. On the first-run screen, START quits. |
| SELECT | Settings. Quit is a settings row. |
| Touch | The bottom-screen buttons: previous box, menu, next box, the two corner tabs, the page dots, menu rows, and settings rows. The box grid is on the top screen, which is not a touch screen. |

The box is a 6 by 5 grid on the top screen. The bottom screen is the summary: species, nickname, level, gender, shiny, nature, ability, OT, game of origin, held item, dex number, moves, and a second page of IVs and EVs.

Changing boxes reloads that box. A move asks the bank to commit, then reloads the grid.

## Writing to the bank

A move is the same call the web UI uses:

- `PUT /api/vault/storage/move/pkm` with `pkmIds`, `targetBoxId`, `targetBoxSlots`, and `attached: false`
- `POST /api/vault/storage/action/save` so PKVault commits it

One Pokémon at a time. Dropping on the same slot puts it back and does not call the server. Dropping on an occupied slot asks PKVault to swap. If the move is rejected, the Pokémon stays in your hand and the error is shown. If the move is accepted but the save call fails, the grid reloads and the message says to check the bank.

A favorite is stored by pkmaker, not by PKVault (PKVault has no favorite field):

- `GET /api/maker/favorites` returns `{ "ids": ["..."] }`
- `PUT /api/maker/favorites` with `{ "id": "...", "on": true }` or `"on": false`

The ids are kept in the existing meta file under `favorites`, next to box wallpapers. `PUT /api/maker/meta` keeps that list when the web UI saves a wallpaper, so an open browser cannot erase a mark made on the 3DS. nginx already forwards `/api/maker/` to pkmaker. Rebuild and restart the pkmaker container on Zima so this route exists. Until then, moves still work and a favorite toggle shows the HTTP error.

The menu's **Favorites** entry shows only marked Pokémon, 30 at a time. L and R turn the page when there are more. **Boxes** returns to the normal grid. **Pokédex** lists species that are actually in the bank.

A favorite is the star on the summary header. Touch it to mark or unmark the Pokémon on screen. A does not toggle it. Settings shows the installed version, `PokeBank 3DS v0.2.4`.

## Sprites

Sprites are the same small PNGs the web UI serves: `/img/pokemon/<species>.png` and `/img/pokemon/shiny/<species>.png`. They are decoded with [stb_image](https://github.com/nothings/stb) (public domain) and scaled to 32×32. Run `scripts/fetch-sprites.sh` on the server or the tiles fall back to the dex number and a short name. After two network failures in a row, further sprite downloads are skipped until the next box load, so a dead server cannot stall the grid. PNGs larger than 512 pixels on a side are skipped.

Text is Rounded M+ 1c Medium and Bold at 12px and 16px, so the console and the host preview draw the same glyphs. Button labels, menu titles, and Pokémon names are Bold. See `THIRD_PARTY.md`.

The cursor ring, the rounded buttons, and the five UI sounds follow [3dsDL](https://github.com/ankushKun/3dsDL) (GPL-3.0-or-later, commit `2dd1f19626807474fcd9277b4200ba18d918de6f`). The sounds are the chimes from `source/core/chime.cpp`, played the way `source/app/sound.cpp` plays them. See `THIRD_PARTY.md`.

## What is stubbed

**Transfer from game (coming soon)** is a menu item only. Reading a Gen 6 or Gen 7 save needs FSUSER archive access (cartridge and SD save paths differ by game) and a PK6/PK7 parser, then an upload into PKVault. This build does none of that. Use the web UI to move Pokémon.

## Build

The toolchain is devkitARM with libctru, citro2d, and citro3d.

`bannertool` and `makerom` are not in the devkitARM image. `make` builds `pokebank.3dsx`, `pokebank.smdh`, and `pokebank.cia`.

```sh
export DEVKITPRO=/opt/devkitpro
export DEVKITARM=$DEVKITPRO/devkitARM
sh tools/fetch_cia_tools.sh "$HOME/.local/bin"
export PATH="$DEVKITARM/bin:$DEVKITPRO/tools/bin:$HOME/.local/bin:$PATH"
make
```

A host preview draws the same screens and checks them against `tools/mock_server.py`:

```sh
sh tools/run_preview.sh /tmp/pokebank-preview
```

Regenerate the icon and banner with `python3 tools/gen_assets.py`. They are an original teal ball-and-box drawing. They are not Nintendo or Pokémon artwork.

## Known limits

- Plain HTTP only, one saved address, no login and no HTTPS.
- Home boxes only, using the same filter as the web UI: inventory boxes (`type` -1000) and boxes in an external bank are hidden. The grid is always 30 slots. A Pokémon whose `boxSlot` is outside 0–29 is counted but not drawn.
- At most 32 banks, 64 Home boxes, and 720 Pokémon. Past that, the status line shows a `+` and the rest is left out. Species names above 1199 are shown as a number.
- Names come from `GET /api/maker/names`. If that request fails, the grid still works and shows dex numbers.
- Move and favorite are the only writes. There is no release, no edit, and no game-save transfer.
- A Pokémon id may only contain letters, digits, `_`, and `-`. Anything else is refused before it is sent.
- The icon and banner are original. The title on the Home Menu is PokéBank.

## License

GPL-3.0-or-later, the same as the rest of this repository. `third_party/stb_image.h` and `third_party/font8x8_basic.h` keep their public-domain terms.
