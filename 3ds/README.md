# PokéBank for Nintendo 3DS

A homebrew client for the self-hosted bank in this repo. It speaks plain HTTP to the same web UI the browser uses (the nginx port, usually `8090`). The 3DS does not use HTTPS; its TLS stack is too old for a current server.

The first version is a box viewer. It does not read a game save.

## Install

`make` writes `pokebank.3dsx`, `pokebank.smdh`, and `pokebank.cia` in this directory. GitHub Actions uploads those files as the `pokebank-3ds` artifact, named `PokeBank.3dsx`, `PokeBank.smdh`, and `PokeBank.cia`. A tag named `3ds-v*` attaches the same files to the GitHub Release.

**FBI QR code.** On the web UI, open **3DS app**. Set **Server LAN address** to the plain HTTP address of the UI, then on the 3DS open FBI, **Remote Install**, **Scan QR Code**. The code is `http://<lan-host>/3ds/PokeBank.cia`. Run `scripts/fetch-3ds-cia.sh` on the server first, or copy a built `pokebank.cia` to `web/3ds/PokeBank.cia`. Old FBI builds want plain HTTP. The page also shows a GitHub Release code, which is HTTPS and is only a fallback.

**Homebrew Launcher.** Copy `pokebank.3dsx` (or `PokeBank.3dsx` from a release) to `sdmc:/3ds/` and launch it from the Homebrew Launcher. Put the `.smdh` next to it if you want the icon in the list. A folder layout also works: `sdmc:/3ds/pokebank/pokebank.3dsx`.

**CIA from a file.** Install `pokebank.cia` with FBI from the SD card. The title is PokéBank and the title id is `000400000F71B100`. The CIA is built with the homebrew logo and is meant for a console that can install unsigned CIAs.

## Server address

On the first launch the software keyboard opens. Type the computer's address and the web UI port, for example `host:8090`. Do not type `http://`. An `https://` address is rejected.

The address is saved at `sdmc:/3ds/pokebank/config.ini`. Open settings with X and choose **Change server** to edit it. Use the same host and port you use for the web UI on your LAN. The login proxy in `deploy/pokehome.php` is not supported; point the 3DS at the UI port directly.

## Controls

| Input | Action |
| --- | --- |
| A | Type the server address on first run. Retry on the error screen. Activate a settings row. |
| B | Back |
| X | Settings |
| Y | Refresh the box list |
| L / R | Previous / next box |
| D-pad | Move the cursor. From the left edge, Left opens the previous box. From the right edge, Right opens the next box. |
| Touch | Select a slot, or a settings row |
| START | Quit |

The current box is a 6 by 5 grid on the bottom screen. The highlighted Pokémon's species, nickname, level, shiny flag, nature, OT, game of origin, and IVs are shown on the top screen when the server sent them.

## Sprites

Sprites are the same small PNGs the web UI serves: `/img/pokemon/<species>.png` and `/img/pokemon/shiny/<species>.png`. They are decoded with [stb_image](https://github.com/nothings/stb) (public domain) and scaled to 32×32. Run `scripts/fetch-sprites.sh` on the server or the tiles fall back to the dex number and a short name. After two network failures in a row, further sprite downloads are skipped until the next refresh (Y) so a dead server cannot stall the grid. PNGs larger than 512 pixels on a side are skipped.

Text uses the public-domain [font8x8](https://github.com/dhepper/font8x8) bitmap font, so the UI does not depend on the 3DS system font.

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
- No move, edit, release, or game-save transfer.
- The icon and banner are original. The title on the Home Menu is PokéBank.

## License

GPL-3.0-or-later, the same as the rest of this repository. `third_party/stb_image.h` and `third_party/font8x8_basic.h` keep their public-domain terms.
