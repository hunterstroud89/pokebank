/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Background release check and the CIA / 3DSX install. 3DS only.
 */
#ifndef POKEBANK_UPDATE_NET_H
#define POKEBANK_UPDATE_NET_H

#include "update.h"

int update_net_running(void);
void update_net_start(void);
void update_net_shutdown(void);
/* 1 when a check has finished. code is 1 (offer), 0 (none), or -1 (failed). */
int update_net_poll(UpdateOffer *offer, char *err, int errlen, int *code);
/* 0 on success. progress is 0-100, or -1 when the size is unknown. */
int update_net_install(const UpdateOffer *offer, const char *launch_path,
                       void (*progress)(int pct, void *user), void *user,
                       char *err, int errlen);

#endif
