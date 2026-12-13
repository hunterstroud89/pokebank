/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Home boxes follow web/app.js homeBoxes(): drop inventory boxes (type -1000)
 * and boxes whose bankId belongs to an external bank, then sort by order.
 * A Pokémon is in a box when String(boxId) equals String(box.id).
 */
#include "model.h"
#include "jsonutil.h"

#include <stdio.h>
#include <string.h>

void model_clear(Model *m) {
    memset(m, 0, sizeof *m);
}

static void copy_err(const Json *j, char *err, int errlen) {
    if (!err || errlen <= 0) return;
    snprintf(err, (size_t)errlen, "%s", j->err[0] ? j->err : "invalid JSON");
}

static int foreach_field(Json *j, int (*fn)(Json *, const char *, void *), void *ud) {
    if (j->err[0]) return 0;
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != '{') {
        snprintf(j->err, sizeof j->err, "expected object");
        return 0;
    }
    j->i++;
    int first = 1;
    for (;;) {
        json_skip_ws(j);
        if (j->i < j->n && j->s[j->i] == '}') {
            j->i++;
            return j->err[0] == 0;
        }
        if (!first) {
            if (j->i >= j->n || j->s[j->i] != ',') {
                snprintf(j->err, sizeof j->err, "expected comma");
                return 0;
            }
            j->i++;
            json_skip_ws(j);
            if (j->i < j->n && j->s[j->i] == '}') {
                snprintf(j->err, sizeof j->err, "trailing comma");
                return 0;
            }
        }
        first = 0;
        char key[48];
        if (json_string(j, key, (int)sizeof key) != 1) {
            if (!j->err[0]) snprintf(j->err, sizeof j->err, "expected key");
            return 0;
        }
        json_skip_ws(j);
        if (j->i >= j->n || j->s[j->i] != ':') {
            snprintf(j->err, sizeof j->err, "expected colon");
            return 0;
        }
        j->i++;
        if (!fn(j, key, ud)) return 0;
    }
}

static int foreach_array(Json *j, int (*elem)(Json *, int, void *), void *ud) {
    if (j->err[0]) return 0;
    json_skip_ws(j);
    if (j->i >= j->n || j->s[j->i] != '[') {
        snprintf(j->err, sizeof j->err, "expected array");
        return 0;
    }
    j->i++;
    int first = 1;
    int index = 0;
    for (;;) {
        json_skip_ws(j);
        if (j->i < j->n && j->s[j->i] == ']') {
            j->i++;
            return j->err[0] == 0;
        }
        if (!first) {
            if (j->i >= j->n || j->s[j->i] != ',') {
                snprintf(j->err, sizeof j->err, "expected comma");
                return 0;
            }
            j->i++;
            json_skip_ws(j);
            if (j->i < j->n && j->s[j->i] == ']') {
                snprintf(j->err, sizeof j->err, "trailing comma");
                return 0;
            }
        }
        first = 0;
        if (!elem(j, index, ud)) return 0;
        index++;
    }
}

static int finish(Json *j, char *err, int errlen) {
    if (j->err[0] || !json_done(j)) {
        if (!j->err[0]) snprintf(j->err, sizeof j->err, "trailing data");
        copy_err(j, err, errlen);
        return 0;
    }
    if (err && errlen > 0) err[0] = 0;
    return 1;
}

static int take_bool(Json *j, int *out) {
    json_skip_ws(j);
    if (j->i + 4 <= j->n && memcmp(j->s + j->i, "true", 4) == 0) {
        unsigned char c = (j->i + 4 < j->n) ? (unsigned char)j->s[j->i + 4] : 0;
        if (c < '0' || (c > '9' && c < 'A') || (c > 'Z' && c < 'a') || c > 'z') {
            if (c != '_') {
                j->i += 4;
                *out = 1;
                return 1;
            }
        }
    }
    if (j->i + 5 <= j->n && memcmp(j->s + j->i, "false", 5) == 0) {
        unsigned char c = (j->i + 5 < j->n) ? (unsigned char)j->s[j->i + 5] : 0;
        if (!((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '_')) {
            j->i += 5;
            *out = 0;
            return 1;
        }
    }
    snprintf(j->err, sizeof j->err, "expected boolean");
    return 0;
}

static int take_int(Json *j, int *out) {
    long long v = 0;
    int fl = 0, ov = 0;
    int r = json_number(j, &v, &fl, &ov);
    if (r != 1 || fl || ov) {
        if (!j->err[0]) snprintf(j->err, sizeof j->err, "expected integer");
        return 0;
    }
    *out = (int)v;
    return 1;
}

static int take_string(Json *j, char *dst, int n) {
    int pk = json_peek(j);
    if (pk == '"') return json_string(j, dst, n) == 1;
    if (pk == 'n') {
        dst[0] = 0;
        return json_skip_value(j);
    }
    snprintf(j->err, sizeof j->err, "expected string");
    return 0;
}

static int take_id(Json *j, char *dst, int n) {
    int pk = json_peek(j);
    long long v = 0;
    int fl = 0, ov = 0;
    if (pk == '"') return json_string(j, dst, n) == 1;
    if (pk == 'n') {
        dst[0] = 0;
        return json_skip_value(j);
    }
    if (json_number(j, &v, &fl, &ov) == 1 && !fl && !ov) {
        snprintf(dst, (size_t)n, "%lld", v);
        return 1;
    }
    if (!j->err[0]) snprintf(j->err, sizeof j->err, "expected id");
    return 0;
}

static int bank_external(const Model *m, const char *id) {
    if (!id || !id[0]) return 0;
    for (int i = 0; i < m->bank_count; i++) {
        if (strcmp(m->banks[i].id, id) == 0) return m->banks[i].is_external;
    }
    return 0;
}

static int home_box(const Model *m, const char *id) {
    if (!id) return 0;
    for (int i = 0; i < m->box_count; i++) {
        if (strcmp(m->boxes[i].id, id) == 0) return 1;
    }
    return 0;
}

static int bank_field(Json *j, const char *key, void *ud) {
    Bank *b = ud;
    if (!strcmp(key, "id")) return take_id(j, b->id, (int)sizeof b->id);
    if (!strcmp(key, "name")) return take_string(j, b->name, (int)sizeof b->name);
    if (!strcmp(key, "isExternal")) return take_bool(j, &b->is_external);
    if (!strcmp(key, "isDefault")) return take_bool(j, &b->is_default);
    if (!strcmp(key, "order")) return take_int(j, &b->order);
    return json_skip_value(j);
}

static int bank_elem(Json *j, int index, void *ud) {
    Model *m = ud;
    if (index >= MAX_BANKS) {
        snprintf(j->err, sizeof j->err, "too many banks");
        return 0;
    }
    if (json_peek(j) != '{') {
        snprintf(j->err, sizeof j->err, "expected object");
        return 0;
    }
    memset(&m->banks[index], 0, sizeof m->banks[index]);
    if (!foreach_field(j, bank_field, &m->banks[index])) return 0;
    m->bank_count = index + 1;
    return 1;
}

int model_parse_banks(Model *m, const char *s, int n, char *err, int errlen) {
    Json j;
    json_init(&j, s, n);
    m->bank_count = 0;
    if (!foreach_array(&j, bank_elem, m)) {
        copy_err(&j, err, errlen);
        return 0;
    }
    return finish(&j, err, errlen);
}

static int box_field(Json *j, const char *key, void *ud) {
    Box *b = ud;
    if (!strcmp(key, "id")) return take_id(j, b->id, (int)sizeof b->id);
    if (!strcmp(key, "bankId")) return take_id(j, b->bank_id, (int)sizeof b->bank_id);
    if (!strcmp(key, "name")) return take_string(j, b->name, (int)sizeof b->name);
    if (!strcmp(key, "type")) return take_int(j, &b->type);
    if (!strcmp(key, "order")) return take_int(j, &b->order);
    if (!strcmp(key, "slotCount")) return take_int(j, &b->slot_count);
    return json_skip_value(j);
}

static int box_elem(Json *j, int index, void *ud) {
    Model *m = ud;
    Box b;
    (void)index;
    if (json_peek(j) != '{') {
        snprintf(j->err, sizeof j->err, "expected object");
        return 0;
    }
    memset(&b, 0, sizeof b);
    if (!foreach_field(j, box_field, &b)) return 0;
    if (b.type == -1000 || bank_external(m, b.bank_id)) return 1;
    if (m->box_count >= MAX_BOXES) {
        m->box_truncated = 1;
        return 1;
    }
    m->boxes[m->box_count++] = b;
    return 1;
}

static void sort_boxes(Model *m) {
    for (int i = 1; i < m->box_count; i++) {
        Box key = m->boxes[i];
        int j = i - 1;
        while (j >= 0 && m->boxes[j].order > key.order) {
            m->boxes[j + 1] = m->boxes[j];
            j--;
        }
        m->boxes[j + 1] = key;
    }
}

int model_parse_boxes(Model *m, const char *s, int n, char *err, int errlen) {
    Json j;
    json_init(&j, s, n);
    m->box_count = 0;
    m->box_truncated = 0;
    if (!foreach_array(&j, box_elem, m)) {
        copy_err(&j, err, errlen);
        return 0;
    }
    if (!finish(&j, err, errlen)) return 0;
    sort_boxes(m);
    return 1;
}

static int stat_elem(Json *j, int index, int *slot, int nslot, int *flag) {
    long long v = 0;
    int fl = 0, ov = 0;
    if (json_number(j, &v, &fl, &ov) == 1 && !fl && !ov) {
        if (index >= 0 && index < nslot) slot[index] = (int)v;
        if (flag) *flag = 1;
        return 1;
    }
    if (!j->err[0]) snprintf(j->err, sizeof j->err, "expected integer");
    return 0;
}

static int iv_elem(Json *j, int index, void *ud) {
    Pkm *p = ud;
    return stat_elem(j, index, p->ivs, 6, &p->has_ivs);
}

static int ev_elem(Json *j, int index, void *ud) {
    Pkm *p = ud;
    return stat_elem(j, index, p->evs, 6, &p->has_evs);
}

static int move_elem(Json *j, int index, void *ud) {
    Pkm *p = ud;
    long long v = 0;
    int fl = 0, ov = 0;
    if (json_number(j, &v, &fl, &ov) == 1 && !fl && !ov) {
        if (v > 0 && p->move_count < 4) p->moves[p->move_count++] = (int)v;
        (void)index;
        return 1;
    }
    if (!j->err[0]) snprintf(j->err, sizeof j->err, "expected integer");
    return 0;
}

static int type_elem(Json *j, int index, void *ud) {
    Pkm *p = ud;
    long long v = 0;
    int fl = 0, ov = 0;
    (void)index;
    if (json_number(j, &v, &fl, &ov) == 1 && !fl && !ov) {
        /* PKVault uses PokeAPI ids (Normal = 1). Names and TYPES are PKHeX ids (Normal = 0). */
        if (v > 0 && p->type_count < 2) p->types[p->type_count++] = (int)v - 1;
        return 1;
    }
    if (!j->err[0]) snprintf(j->err, sizeof j->err, "expected integer");
    return 0;
}

static int pkm_field(Json *j, const char *key, void *ud) {
    Pkm *p = ud;
    if (!strcmp(key, "id")) return take_id(j, p->id, (int)sizeof p->id);
    if (!strcmp(key, "boxId")) return take_id(j, p->box_id, (int)sizeof p->box_id);
    if (!strcmp(key, "boxSlot")) return take_int(j, &p->slot);
    if (!strcmp(key, "species")) return take_int(j, &p->species);
    if (!strcmp(key, "form")) return take_int(j, &p->form);
    if (!strcmp(key, "nickname")) return take_string(j, p->nickname, (int)sizeof p->nickname);
    if (!strcmp(key, "isNicknamed")) return take_bool(j, &p->nicknamed);
    if (!strcmp(key, "level")) return take_int(j, &p->level);
    if (!strcmp(key, "isShiny")) return take_bool(j, &p->shiny);
    if (!strcmp(key, "nature")) return take_int(j, &p->nature);
    if (!strcmp(key, "gender")) return take_int(j, &p->gender);
    if (!strcmp(key, "originTrainerName")) return take_string(j, p->ot, (int)sizeof p->ot);
    if (!strcmp(key, "version")) return take_int(j, &p->version);
    if (!strcmp(key, "generation")) return take_int(j, &p->generation);
    if (!strcmp(key, "ability")) return take_int(j, &p->ability);
    if (!strcmp(key, "isAbilityHidden")) return take_bool(j, &p->hidden_ability);
    if (!strcmp(key, "iVs")) return foreach_array(j, iv_elem, p);
    if (!strcmp(key, "eVs")) return foreach_array(j, ev_elem, p);
    if (!strcmp(key, "moves")) return foreach_array(j, move_elem, p);
    if (!strcmp(key, "types")) return foreach_array(j, type_elem, p);
    if (!strcmp(key, "heldItem")) return take_int(j, &p->held_item);
    return json_skip_value(j);
}

static int pkm_elem(Json *j, int index, void *ud) {
    Model *m = ud;
    Pkm p;
    (void)index;
    if (json_peek(j) != '{') {
        snprintf(j->err, sizeof j->err, "expected object");
        return 0;
    }
    memset(&p, 0, sizeof p);
    p.slot = -1;
    p.nature = -1;
    p.gender = -1;
    p.ability = -1;
    p.version = -1;
    if (!foreach_field(j, pkm_field, &p)) return 0;
    if (!home_box(m, p.box_id)) return 1;
    if (m->pkm_count >= MAX_PKM) {
        m->pkm_truncated = 1;
        return 1;
    }
    m->pkm[m->pkm_count++] = p;
    return 1;
}

int model_parse_pkm(Model *m, const char *s, int n, char *err, int errlen) {
    Json j;
    json_init(&j, s, n);
    m->pkm_count = 0;
    m->pkm_truncated = 0;
    if (!foreach_array(&j, pkm_elem, m)) {
        copy_err(&j, err, errlen);
        return 0;
    }
    return finish(&j, err, errlen);
}

typedef struct NameSink {
    char *base;
    int width;
    int max;
    int *count;
} NameSink;

static int name_elem(Json *j, int index, void *ud) {
    NameSink *a = ud;
    int pk = json_peek(j);
    if (pk != '"') return json_skip_value(j);
    if (index < a->max) {
        if (json_string(j, a->base + index * a->width, a->width) != 1) return 0;
        if (index + 1 > *a->count) *a->count = index + 1;
        return 1;
    }
    return json_string(j, NULL, 0) == 1;
}

static int parse_names(Json *j, char *base, int width, int max, int *count) {
    NameSink a;
    a.base = base;
    a.width = width;
    a.max = max;
    a.count = count;
    *count = 0;
    return foreach_array(j, name_elem, &a);
}

static int names_field(Json *j, const char *key, void *ud) {
    Model *m = ud;
    if (!strcmp(key, "species"))
        return parse_names(j, &m->species[0][0], NAME_W, MAX_SPECIES, &m->species_count);
    if (!strcmp(key, "abilities"))
        return parse_names(j, &m->abilities[0][0], NAME_W, MAX_ABILITIES, &m->ability_count);
    if (!strcmp(key, "natures"))
        return parse_names(j, &m->natures[0][0], NATURE_W, MAX_NATURES, &m->nature_count);
    if (!strcmp(key, "moves"))
        return parse_names(j, &m->move_names[0][0], NAME_W, MAX_MOVE_NAMES, &m->move_name_count);
    if (!strcmp(key, "items"))
        return parse_names(j, &m->item_names[0][0], NAME_W, MAX_ITEM_NAMES, &m->item_name_count);
    if (!strcmp(key, "types"))
        return parse_names(j, &m->type_names[0][0], TYPE_W, MAX_TYPE_NAMES, &m->type_name_count);
    return json_skip_value(j);
}

int model_parse_names(Model *m, const char *s, int n, char *err, int errlen) {
    Json j;
    json_init(&j, s, n);
    memset(m->species, 0, sizeof m->species);
    memset(m->abilities, 0, sizeof m->abilities);
    memset(m->natures, 0, sizeof m->natures);
    memset(m->move_names, 0, sizeof m->move_names);
    memset(m->item_names, 0, sizeof m->item_names);
    memset(m->type_names, 0, sizeof m->type_names);
    m->species_count = 0;
    m->ability_count = 0;
    m->nature_count = 0;
    m->move_name_count = 0;
    m->item_name_count = 0;
    m->type_name_count = 0;
    if (!foreach_field(&j, names_field, m)) {
        copy_err(&j, err, errlen);
        return 0;
    }
    return finish(&j, err, errlen);
}

static int fav_id(Json *j, int index, void *ud) {
    Model *m = ud;
    char id[ID_W];
    (void)index;
    if (json_peek(j) != '"') return json_skip_value(j);
    if (json_string(j, id, (int)sizeof id) != 1) return 0;
    for (int i = 0; i < m->pkm_count; i++) {
        if (m->pkm[i].id[0] && strcmp(m->pkm[i].id, id) == 0) m->pkm[i].favorite = 1;
    }
    return 1;
}

static int fav_field(Json *j, const char *key, void *ud) {
    if (!strcmp(key, "ids")) return foreach_array(j, fav_id, ud);
    return json_skip_value(j);
}

int model_parse_favorites(Model *m, const char *s, int n, char *err, int errlen) {
    Json j;
    json_init(&j, s, n);
    for (int i = 0; i < m->pkm_count; i++) m->pkm[i].favorite = 0;
    if (!foreach_field(&j, fav_field, m)) {
        copy_err(&j, err, errlen);
        return 0;
    }
    return finish(&j, err, errlen);
}

const Pkm *model_slot(const Model *m, int box_index, int slot) {
    if (!m || box_index < 0 || box_index >= m->box_count || slot < 0 || slot > 29) return NULL;
    const char *id = m->boxes[box_index].id;
    for (int i = 0; i < m->pkm_count; i++) {
        if (m->pkm[i].slot == slot && strcmp(m->pkm[i].box_id, id) == 0) return &m->pkm[i];
    }
    return NULL;
}
