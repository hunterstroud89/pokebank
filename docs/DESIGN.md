# PokéBank design: flows, components, wording

One flow and one feel on every platform. The web app is the reference; the 3DS app follows the same flows and wording with its
own look. Targets: web (phone + desktop), 3DS (main next target), Thor / Linux single screen, Linux dual screen, Android.

**Rules that apply everywhere**

1. Nothing may shift. Turning a mode on, opening a list or showing a result never moves the thing the user is aiming at. Extra
   UI is an overlay (popover/sheet) or lives in a slot that is always reserved.
2. Every hover has a non-hover equivalent: a focus (D-pad highlight / keyboard focus) and a long-press or a button (`Details`).
   Nothing is reachable only by hover or right-click.
3. Every drag has a button route: pick up with long-press (or A), put down with tap (or A). Dragging is a shortcut, never the only way.
4. A save is never written unless the user chose a Move out of it. Copy never touches the save. Wording says so.
5. Behaviour follows Pokémon HOME where we know it (select modes, box list, summary layout, where controls sit). Ideas are recreated, never copied assets.
6. Real art (box art, wallpapers, hack logos) stays on the server and out of git. Every place that shows art has a generated fallback.

## Shared flows

| Flow | Steps | Notes |
|---|---|---|
| Browse boxes | Box view (one box) · List (every Pokémon, dense) · All (every box as a tile) | Same three names everywhere. |
| Select | `Select` turns select mode on. Tap/A toggles. `All` / `None` for the current box. `Range`: tap first, tap last. Count pill shows `N selected`, taps open the chip list. | Modes match HOME: single, multi, range. Chip list = who is selected, with `×` to drop one. |
| Reorder boxes | All view. Desktop drag; touch: long-press then drag; D-pad: A on a box to pick it up, D-pad to move, A to drop, B to cancel. | One save per drop. |
| Summary | Tap/A on a Pokémon. Sheet with tabs Info · Stats · Judge · Moves · Ribbons. | Sections below. |
| Legality | Summary shows `Legal (PKHeX)` or `Not legal · N problems` with `What PKHeX found`. If not legal and it is a PokéBank copy: `Make legal`. | Make legal previews the changes, asks, then changes **only the PokéBank copy**. |
| Game party | The game's party is the first entry in the game-save box list, labelled `★ Your team` with a yellow outline, so it isn't mistaken for a PC box named Party. |
| Transfer | 1 Open a save (or pick a recent one) · 2 check the game is right (`ⓘ`, `Change`) · 3 choose Copy or Move · 4 select Pokémon on the left · 5 pick the PokéBank box on the right · 6 confirm button `Copy 3 to Box 1`. | Same six steps and words on every platform. |
| Origin | A Pokémon shows the game it came from with that game's icon. ROM hack imports show the hack (`Pokémon Unbound`), never the game PKHeX stores them as. | Internal version value is untouched. |

## Components

- **Select bar** (`Select bar` pill): white pill with teal outline, **yellow count** on the left, `All`, `Range`, actions, `Done` on the right. Sits in the slot above the grid. Chip list and the `⋯` menu are popovers. Same bar on Boxes and Transfer.
- **Transfer row**: one slim row: game chip (icon · game · trainer · count, `▾` = recent saves), `ⓘ` details (tag, eggs, notes, `Change`), `Open`, `Import`. `Copy | Move` switch sits in the header.
- **Box card**: header `◀ Box name ▶`, 6×5 grid, footer with box list and count. Box wallpaper behind the grid (real wallpaper or built-in).
- **Box name pill**: tap the name to rename it in place. It saves by itself on Enter or when the field is left; Esc cancels. The `⋯` at the end of the pill (or a long-press / right-click on the name) opens Box options: wallpaper, move, delete. A wallpaper is saved as soon as it is picked; there is no Save button.
- **Box count in the pill**: the name pill shows how many Pokémon are in the box on its right side, just left of `⋯` (like HOME's "Bank 1 … 4"). The name sits on the left after the list button.
- **Home screen**: centred wide column on the same mint background. Trainer card (placeholder avatar marked "soon"; name from Settings, else the first game save's trainer, else "Trainer"; real counts: Pokémon, Boxes, Shiny, Saves), one dismissible yellow TIP (a different tip each visit; ✕ hides it until the next visit), four tiles (Boxes → All view, Transfer, Pokémon List → List view, Settings; 2×2 on phones, 4 across on desktop), a small row for Pokédex / Statistics / Create / 3DS app, and slow floating mint CSS cubes behind it (off with Calm mode or reduced motion). No bottom tab bar or other app chrome: it is an ordinary responsive page.
- **Settings**: one plain page of teal-banded cards, only things that exist. Trainer name, Floating cubes, Calm mode, Tips on/off (all kept in this browser's localStorage under `pokebank.*`), a read-only PKVault block (connection, counts, game saves), and a link to the 3DS page. Wallpapers stay per box (Box options).
- **Summary card** (HOME-style, one card, no tabs): a type-themed header (gradient, soft bokeh, spotlight under a big idle-bobbing sprite; shiny sparkles on open; Alpha / G-Max badges; ball and origin tiles), a compact legality strip (pill, `Make legal`, `What PKHeX found` collapsed), then sections: Stats (hexagon coloured by nature, ▲/▼ on the stats it changes, IV/EV/judge folded), Moves (type-coloured pills with the move's power), Info, Trainer memo (met sentence + characteristic when it can be known), Games it can travel to (from PKVault's compatible versions), Markings, Ribbons. Desktop: wide centred card over a scrim, two columns. Phone: full-height sheet with jump chips. ‹ › move through the box; ← → / Esc work on a keyboard. Sprite is scaled by its visible pixels so it is clearly bigger than a grid slot. Origin is shown once as the game's tile.
- **Round 4 polish**: the header is a plain type-tinted gradient with a soft static spotlight under the sprite (no floating circles, no bobbing). A shiny gets one sparkle on open. Big sprites are Pokémon Showdown's animated GIFs from a server-only cache (`html/sprites-ani/`, gitignored, `manifest.json` lists what exists, `NNN.gif` / `NNNs.gif` shiny / `NNNfK.gif` regional forms); anything missing, Calm mode and reduced motion use the normal static sprite. Move pills show `PP cur/max`: current PP and PP Ups are read from the Pokémon's own file via the existing export endpoint, base PP is `movepp.json` (PKHeX tables per generation); unsupported formats just show power. The pop-up never exceeds the viewport (max-height 100dvh minus margin, body scrolls, Export/Release pinned, header gets compact on short screens).
- **Side card** (Box page panel, Transfer panel, phone sheet, landscape strip): the same look in small: type-tinted header with the animated sprite, name / level / types / ball + origin, a mini nature hexagon, move pills with PP, ability + item, and a ⤢ / "Open full card" button.
- **Home → Boxes** opens the Boxes page in the All view (every box); the Box view is one tap away.
- **Box picker**: a small list button on the left of the name pill opens a slim popover under the pill: search on top, ✕ close, one pill row per box (wallpaper chip · name · count), green check on the current box. Tap a row to jump there. Closes with ✕, Esc or a click outside. It is an overlay, so nothing moves. The ◀ ▶ arrows and the footer `▦ Boxes` button stay.
- **Box top row**: one slim row, like the Transfer row: `Search` · `Filter & sort` · `☑` Select (toggle, yellow while on) · `＋` menu (`Add box`, `Import .pk`). The select bar lies over this row, so select mode moves nothing. The old row under the box (Add box, Box, Select, Import .pk) is gone.
- **Hover bubble**: only on the Transfer page, where it is larger than the slot. The Box page has none: its slot sprites are already big, and the bubble looked smaller than them. On desktop the side panel shows the card instead.
- **Summary card** sections: hero (art, name, number, level, types, ball, origin icon + game, source tag, legality) then tabs. Wording: `Origin game`, `Source game`, `Conversion notes`, `Met`, `Stored in`.
- **Game tile**: box art height-fit, or generated colour tile with initials.
- **Toast**: one line, 3-6 s, for results. **Confirm**: plain question, lists exactly what will change.

## Tokens

Teal `#1cc0b1` (`--teal`), dark teal `#0f9a8d` / `#0b7d73`, background gradient `#e6f8f5 → #c4ede7`, ink `#1f3338`, muted `#6f858a`,
selection yellow `#ffd23f`, card white, danger `#e5484d`, legal green `#118a4f`, not-checked grey `#5b6670`, Move amber `#f5a300`.
Radius: pills 20-22 px, cards 16-18 px. Sprites and wallpapers scale pixelated; box art and logos scale smooth.

## Wording (use these exact words)

`Copy` leaves the original where it is, your save isn't touched · `Move` takes it out of the save and puts it in PokéBank ·
`Select all in this box` (button: `All`) · `Make legal` · `Not legal · N problems` · `Legal (PKHeX)` ·
`Copies are tagged ★ <game>` · `Copy only, your save won't be touched` (ROM hack saves) · `Nothing selected yet` · `Tap where to put N`.

## 3DS mapping (dual screen: top shows the summary, bottom shows the boxes)

| Web piece | 3DS |
|---|---|
| Box card + grid | Bottom screen, touch + D-pad. Same 6×5 grid. |
| Summary sheet / side panel | Top screen, always showing the Pokémon under the cursor: hover bubble = focus, so the top screen **is** the hover. Tabs on L/R. |
| Select bar | Strip on the bottom screen above the grid: `N selected`, `All`, `Range`, `Move…`, `⋯`, `Done`. A toggles, Y = select mode, X = Range. Chip list = a list screen on Y-hold. |
| Transfer row | Bottom screen top strip: save chip, `Open` (file picker), `Import`. The Copy/Move switch is on the shoulder (R). Details (`ⓘ`) = Select. |
| Two panels (save / PokéBank) | Left/right pages on the bottom screen (L/R flips), top screen shows the focused Pokémon and the plan (`Copy 3 to Box 1`). |
| Legality / Make legal | Top screen shows the verdict; `Make legal` is a button on the bottom screen that opens a confirm listing the changes. |
| Box reorder | A on a box in the All view picks it up, D-pad moves it, A drops, B cancels. |
| Game icons | Same names; art converted to small t3x tiles on the SD card; generated tiles are drawn by the app when a file is missing. |
| Wallpapers | Bottom screen background under the grid, scaled pixel-exact. |
| Box name pill | A on the name = rename (on-screen keyboard; saves on confirm, B cancels). X, or holding A, = Box options. `⋯` is also a D-pad stop to the right of the name. |
| Box top row | Bottom screen top strip: Search (keyboard), `Filter & sort` (Y), Select (Select button), `＋` (Start or a `+` button) opens Add box / Import .pk. |

Other targets: Thor / Linux single screen = the phone layout with D-pad focus; Linux dual screen = the 3DS layout; Android = the phone web layout natively. The wording, step order and component rules above do not change.

## Round 5
- **Animated models everywhere**: the Showdown 3D-model GIFs are used in the Box grid, the All view, Transfer, the List, the drag ghost, the side card and the pop-up, rendered smoothly (no `image-rendering: pixelated`; that stays only for the static pixel sprites). Size comes from one rule: scale = min(frame / 80 GIF px, 0.94 × frame / the GIF's longer side), using CSS container units, so a typical model fills about 80% of its frame, small ones stay proportionally small and big ones shrink to fit. Nothing transforms or animates the image, and the GIF canvas is constant across frames so there is no size jump. Calm mode and reduced motion swap every image to the static sprite in place (`syncAni`), and a missing GIF falls back to the static sprite.
- **Home**: the trainer card and the small pills are gone. A compact profile (avatar + name) sits in the top-right and opens a menu with the counts, Settings, Pokédex, Statistics, Create and 3DS app. Below the four tiles: a featured random Pokémon from the Bank (animated model, name, level, types; tap opens its summary; a new one each visit) and a preview of the most recently opened box (mini grid, tap opens that box) with a "Show all boxes" link to the All view.

## Round 6

- **Still 3D HOME renders in every grid** (Box, All view, Transfer, Pokémon List, drag ghost, home recent-box preview): PokeAPI's Pokémon HOME renders from a server-only cache (`html/sprites-home/`, gitignored; `manifest.json` maps species/form/shiny/female to a file, see `scripts/home-renders/`). Smooth rendering, `object-fit: contain`, one square frame per slot, no animation. A Pokémon without a render keeps the old static sprite.
- **Animated Showdown models only in the big views** (pop-up card, side card, home featured Pokémon), shown at most about 1.4x their own pixel size. If the GIF is a pixel one, is missing, or is too small to look good in its frame, that view shows the HOME render instead. Calm mode and reduced motion show the HOME render everywhere. `data-k/sh/fem/role` on each `<img>` let everything swap in place.
- **Home**: tiles are Boxes, Transfer and Pokémon List (Settings lives in the profile menu). On phone the featured Pokémon comes first, then the compact tiles, then the recent box.

## Round 7

- **One pixel style**: Pokémon Showdown's animated pixel GIFs (server-only `html/sprites-ani/`). They animate only in the pop-up card, side card and home featured Pokémon.
- **Grids** (Box, All view, Transfer, List, drag ghost, recent-box preview) show the same sprite frozen on its first frame, pre-extracted to PNG (`html/sprites-ani-still/`, server only, same names incl. shinies/forms; `manifest.json` holds the first-frame canvas and visible-pixel box of each).
- **Settings > Box sprites**: Pixel (default, frozen first frames) or 3D (the still HOME renders in `html/sprites-home/`), grids only; applied live. The round 6 `pokebank.sprites` key is removed on load.
- Calm mode / reduced motion: frozen first frame everywhere. Fallback: GIF / first frame, then the old sprite.
- Crisp: `image-rendering: pixelated`, whole-number scale chosen per frame so the visible Pokémon is near one target size, bottom-centred; sprites bigger than their frame stay 1x and are shrunk with `object-fit: contain`.
