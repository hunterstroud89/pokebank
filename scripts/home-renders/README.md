# HOME renders cache (server only)

Boxes, All view, Transfer, the list and the drag ghost show still 3D renders from PokeAPI's Pokémon HOME sprites
(`sprites/pokemon/other/home/`). The images are **never committed**; they live in `html/sprites-home/` (gitignored).

1. `python3 fetch-metadata.py` – file list + species varieties (writes `home-tree.json`, `varieties.json`).
2. `python3 build_manifest.py` – maps PokéBank keys (`species`, `speciesfFORM`) to a render file with `forms.json`
   (PKHeX form names per species), writes `manifest.json`: `m` key → file stem, `s` shiny, `f` female, `sf` shiny female, `a` forms that use the base render.
3. `OUT=/path/to/html/sprites-home python3 fetch-renders.py` – downloads each render once, resizes to 256 px, writes the PNGs; copy `manifest.json` into the same folder.

No render for a Pokémon → the app falls back to the old static sprite.
