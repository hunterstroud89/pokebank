# Third-party code in the 3DS client

## 3dsDL

[ankushKun/3dsDL](https://github.com/ankushKun/3dsDL) at commit `2dd1f19626807474fcd9277b4200ba18d918de6f` is **GPL-3.0-or-later**, the same license as this repository.

`source/sound.c` is a C port of:

- `source/core/chime.cpp` — the five synthesized UI tones (move, select, back, error, notify), including the bell envelope and the low-pass
- `source/app/sound.cpp` — ndsp playback with two lanes per effect so a repeat does not click

The rounded summary card and the cursor ring follow `source/app/ui.cpp` (`fillShape`, `drawFocus`). The bottom tabs follow `drawTab` and `tabRect`: 126 by 31 at y 209, flush with the outer and bottom edges, with only the inner top corner rounded, and the key plus label centred with a 6px inset off that corner. Hint buttons follow `drawButton` (radius 10 at height 36) and `drawButtonBody`'s white body, cool-grey bevel, and drop shadow, without a dark stroke. Key caps are drawn here because the host preview has no system-font button glyphs. The gear, star, folder, and info marks in `source/icon.c` are the alpha masks of those cells in `romfs/ui/icons.png` from the same commit. The greens are the web UI's `--teal` `#1cc0b1`, `--teal2` `#0f9a8d`, and `--teal3` `#0b7d73` from `web/style.css`, and the tab gradient is the box frame `#3fd0c3` to `#0f9a8d`.

Text is a 12px and 16px bitmap of Rounded M+ 1c Medium and Bold, rasterized once so the console and the host preview draw the same glyphs at 1:1 pixels (nearest filter, no scale-up). Button labels, menu titles, and Pokémon names use the Bold face. The bitmaps stay under the SIL Open Font License; see `third_party/MPLUSRounded1c-OFL.txt`. `third_party/font8x8_basic.h` is unused.

## Other

`third_party/stb_image.h` and `third_party/font8x8_basic.h` stay under their public-domain terms.
