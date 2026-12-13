# Third-party code in the 3DS client

## 3dsDL

[ankushKun/3dsDL](https://github.com/ankushKun/3dsDL) at commit `2dd1f19626807474fcd9277b4200ba18d918de6f` is **GPL-3.0-or-later**, the same license as this repository.

`source/sound.c` is a C port of:

- `source/core/chime.cpp` — the five synthesized UI tones (move, select, back, error, notify), including the bell envelope and the low-pass
- `source/app/sound.cpp` — ndsp playback with two lanes per effect so a repeat does not click

The rounded summary card, buttons, and cursor ring follow `source/app/ui.cpp` (`fillShape`, `drawButtonBody`, `drawFocus`) using citro2d rectangles and circles instead of 3dsDL's icon atlas. The M PLUS Rounded font files in that project are SIL Open Font License; this client keeps the public-domain font8x8 bitmap so the host preview and the console draw the same text. No 3dsDL image files are copied into this tree.

## Other

`third_party/stb_image.h` and `third_party/font8x8_basic.h` stay under their public-domain terms.
