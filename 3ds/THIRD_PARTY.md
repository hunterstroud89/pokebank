# Third-party code in the 3DS client

## 3dsDL

[ankushKun/3dsDL](https://github.com/ankushKun/3dsDL) at commit `2dd1f19626807474fcd9277b4200ba18d918de6f` is **GPL-3.0-or-later**, the same license as this repository.

`source/sound.c` is a C port of:

- `source/core/chime.cpp` — the five synthesized UI tones (move, select, back, error, notify), including the bell envelope and the low-pass
- `source/app/sound.cpp` — ndsp playback with two lanes per effect so a repeat does not click

The rounded summary card and the cursor ring follow `source/app/ui.cpp` (`fillShape`, `drawFocus`). Button bodies follow `drawButtonBody`: a drop shadow, a darker edge, a vertical gloss, and a one-pixel sink while the key is held. Key caps (A, B, X, Y, L, R, START) are drawn the way `drawKeyCap` draws them when the system font has no button glyph. Corners are a small antialiased circle mask, not citro2d's procedural circle and not 3dsDL's `icons.png` atlas. No 3dsDL image files are copied into this tree. The greens are the web UI's `--teal` `#1cc0b1`, `--teal2` `#0f9a8d`, and `--teal3` `#0b7d73` from `web/style.css`.

Text is a 12px and 16px bitmap of Rounded M+ 1c Medium, rasterized once so the console and the host preview draw the same glyphs at 1:1 pixels (nearest filter, no scale-up). The bitmaps stay under the SIL Open Font License; see `third_party/MPLUSRounded1c-OFL.txt`. `third_party/font8x8_basic.h` is unused. The gear, star, folder, and info marks in `source/icon.c` are original drawings.

## Other

`third_party/stb_image.h` and `third_party/font8x8_basic.h` stay under their public-domain terms.
