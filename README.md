# PokéBank

A self-hosted replacement for Pokémon Bank / Pokémon HOME that you run yourself.
It combines three parts:

| Part | What it does |
| --- | --- |
| **PKVault** ([Chnapy/PKVault](https://github.com/Chnapy/PKVault)) | Stores Pokémon and save files, and provides the storage API. |
| **pkmaker** (`pkmaker/`) | A small .NET 10 service built on [PKHeX.Core](https://github.com/kwsch/PKHeX). It creates Pokémon, imports and exports `.pk*` files, and handles markings, box metadata (names and wallpapers) and save export. |
| **PokéBank Home UI** (`web/`) | A static web UI styled after Pokémon HOME. It has boxes (add, rename, wallpaper, delete), drag-and-drop, multi-select and release, a detail view with judge and stats, filter and sort, list view, statistics, a Pokédex with per-game completion, and transfer between boxes and saves. It talks to PKVault and pkmaker through the same-origin nginx proxy in `deploy/nginx.conf`. |

The live setup runs as a custom app on ZimaOS. An optional PHP reverse proxy
(`deploy/pokehome.php`) puts the UI behind a homelab dashboard login so it can be
reached from outside the LAN.

## Repository layout

```
web/        PokéBank Home UI (index.html, app.js, style.css, dexdata.json, img/type/)
pkmaker/    pkmaker source (Program.cs, pkmaker.csproj) and Dockerfile
deploy/     docker-compose.yml, nginx.conf, pokehome.php (login-protected proxy)
scripts/    fetch-sprites.sh + sprite-manifest.txt (downloads sprites from PokeAPI)
```

Runtime data (`data/`: the PKVault database, saves, generated `.pk*` files) and the
cached sprite images are **not** in the repo.

## Deploy

Requirements: Docker with Compose v2, `curl`, and bash.

```sh
git clone https://github.com/hunterstroud89/pokebank.git
cd pokebank

# 1. Get the sprites (about 3,100 PNGs from PokeAPI/sprites)
scripts/fetch-sprites.sh

# 2. Create the data folders
mkdir -p data/pkvault data/saves data/external-pkms data/meta

# 3. Build and start
docker compose -f deploy/docker-compose.yml up -d --build
```

Then open:

- PokéBank Home UI: <http://localhost:8090>
- PKVault: <http://localhost:3000>
- pkmaker (JSON index of its endpoints): <http://localhost:8080>

Set `POKEBANK_DIR` to keep the data somewhere else. The default is the repo root.
For example: `POKEBANK_DIR=/media/Storage/AppData/pokebank docker compose -f deploy/docker-compose.yml up -d`.

### ZimaOS

In the ZimaOS app store, choose **Install a customized app** and paste
`deploy/docker-compose.yml`. Then copy `web/`, `deploy/nginx.conf` and
`scripts/` into the folder that `POKEBANK_DIR` points to, and run
`scripts/fetch-sprites.sh` there.

### Homelab dashboard proxy (optional)

`deploy/pokehome.php` is a reverse proxy that requires a login. It forwards
`pokehome.php/...` to the UI on port 8090 and adds a `<base>` tag so relative
asset links work under the proxy path. It depends on the dashboard's own session
bootstrap (`app/api/_init.php`), which is not part of this repo. Before you use
it, change `YOUR_ZIMAOS_IP` to the address of the host running the stack.

> Security: PKVault and pkmaker have no login of their own. Keep ports 3000 and
> 8080 on your LAN, and only expose the UI through something that requires a login.

## Credits and licenses

- **PKVault** by [Chnapy](https://github.com/Chnapy/PKVault) is used as a container
  image (`ghcr.io/chnapy/pkvault`). See its repository for its license.
- **PKHeX.Core** by Kaphotics and contributors is **GPL-3.0**. pkmaker links
  against it, so this repository is licensed under **GPL-3.0** too (see `LICENSE`).
- **Sprites and ball icons** come from [PokeAPI/sprites](https://github.com/PokeAPI/sprites).
  Pokédex data in `web/dexdata.json` is derived from [PokeAPI](https://pokeapi.co).
- Pokémon and Pokémon HOME are trademarks of Nintendo, Creatures Inc. and
  GAME FREAK inc. This is an unofficial fan project and is not affiliated with them.

## Roadmap

- [ ] Android app
- [ ] Nintendo 3DS app
- [ ] Support every generation in the Pokémon maker (the create form currently
      offers a subset of games: Emerald, Black, X, Ultra Sun, Sword,
      Brilliant Diamond, Legends: Arceus, Scarlet, Violet and Legends Z-A)
- [ ] Box grid and drag-and-drop that look right at every screen size
