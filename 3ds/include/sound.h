/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The five effects are the 3dsDL chimes (ankushKun/3dsDL, GPL-3.0-or-later,
 * commit 2dd1f19626807474fcd9277b4200ba18d918de6f, source/core/chime.cpp).
 */
#ifndef POKEBANK_SOUND_H
#define POKEBANK_SOUND_H

enum {
    SND_MOVE = 0,
    SND_SELECT = 1,
    SND_BACK = 2,
    SND_ERROR = 3,
    SND_NOTIFY = 4
};

void sound_init(void);
void sound_exit(void);
void sound_play(int effect);

#endif
