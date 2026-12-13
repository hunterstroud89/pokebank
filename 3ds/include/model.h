/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#ifndef POKEBANK_MODEL_H
#define POKEBANK_MODEL_H

#define MAX_BANKS 32
#define MAX_BOXES 64
#define MAX_PKM 720
#define MAX_SPECIES 1200
#define MAX_ABILITIES 400
#define MAX_NATURES 25
#define MAX_MOVE_NAMES 1000
#define MAX_ITEM_NAMES 2048
#define MAX_TYPE_NAMES 32
#define NAME_W 24
#define NATURE_W 16
#define TYPE_W 16
#define ID_W 40
#define NICK_W 32
#define OT_W 24
#define LABEL_W 40

typedef struct Bank {
    char id[ID_W];
    char name[LABEL_W];
    int is_external;
    int is_default;
    int order;
} Bank;

typedef struct Box {
    char id[ID_W];
    char bank_id[ID_W];
    char name[LABEL_W];
    int type;
    int order;
    int slot_count;
} Box;

typedef struct Pkm {
    char id[ID_W];
    char box_id[ID_W];
    int slot;
    int species;
    int form;
    int level;
    int shiny;
    int nicknamed;
    int nature;
    int gender;
    int version;
    int generation;
    int ability;
    int hidden_ability;
    int ivs[6];
    int has_ivs;
    int evs[6];
    int has_evs;
    int moves[4];
    int move_count;
    int types[2];
    int type_count;
    int held_item;
    int favorite;
    char nickname[NICK_W];
    char ot[OT_W];
} Pkm;

typedef struct Model {
    Bank banks[MAX_BANKS];
    int bank_count;
    Box boxes[MAX_BOXES];
    int box_count;
    int box_truncated;
    Pkm pkm[MAX_PKM];
    int pkm_count;
    int pkm_truncated;
    char species[MAX_SPECIES][NAME_W];
    int species_count;
    char abilities[MAX_ABILITIES][NAME_W];
    int ability_count;
    char natures[MAX_NATURES][NATURE_W];
    int nature_count;
    char move_names[MAX_MOVE_NAMES][NAME_W];
    int move_name_count;
    char item_names[MAX_ITEM_NAMES][NAME_W];
    int item_name_count;
    char type_names[MAX_TYPE_NAMES][TYPE_W];
    int type_name_count;
    int loaded;
} Model;

void model_clear(Model *m);
int model_parse_banks(Model *m, const char *s, int n, char *err, int errlen);
int model_parse_boxes(Model *m, const char *s, int n, char *err, int errlen);
int model_parse_pkm(Model *m, const char *s, int n, char *err, int errlen);
int model_parse_names(Model *m, const char *s, int n, char *err, int errlen);
int model_parse_favorites(Model *m, const char *s, int n, char *err, int errlen);
const Pkm *model_slot(const Model *m, int box_index, int slot);

#endif
