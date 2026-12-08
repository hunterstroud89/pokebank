/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_CONFIG_H
#define POKEBANK_CONFIG_H

int config_load(char *host, int hostlen);
int config_save(const char *host);

#endif
