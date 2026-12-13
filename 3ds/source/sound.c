/* PokéBank 3DS client.
 * Copyright (C) 2026 the PokéBank contributors.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Adapted from 3dsDL (GPL-3.0-or-later), commit
 * 2dd1f19626807474fcd9277b4200ba18d918de6f:
 *   source/core/chime.cpp  — the five synthesized bell tones
 *   source/app/sound.cpp   — ndsp playback, two lanes per effect
 * The tones are generated in code. No audio files are shipped.
 */
#include "sound.h"

#ifndef __3DS__

void sound_init(void) {}
void sound_exit(void) {}
void sound_play(int effect) { (void)effect; }

#else

#include <3ds.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

#define CHIME_RATE 32728
#define CHIME_COUNT 5
#define LANES 2
#define FIRST_CH 8
#define MOVE_GAP_MS 55
#define MAX_SAMPLES 24000

typedef struct Note {
    double start, hz, length, decay, level, glide;
} Note;

typedef struct Voice {
    Note notes[3];
    int n;
    double peak;
} Voice;

typedef struct Clip {
    int16_t *samples;
    size_t count;
    ndspWaveBuf buffers[LANES];
    int next;
} Clip;

static int started;
static Clip clips[CHIME_COUNT];
static u64 last_move;

static Voice design(int effect) {
    Voice v;
    memset(&v, 0, sizeof v);
    if (effect == SND_MOVE) {
        v.notes[0] = (Note){0, 1174.7, 0.045, 0.010, 1.0, 0.94};
        v.n = 1;
        v.peak = 0.10;
    } else if (effect == SND_SELECT) {
        v.notes[0] = (Note){0, 659.3, 0.160, 0.040, 0.8, 1.0};
        v.notes[1] = (Note){0.055, 987.8, 0.220, 0.055, 1.0, 1.0};
        v.n = 2;
        v.peak = 0.20;
    } else if (effect == SND_BACK) {
        v.notes[0] = (Note){0, 880.0, 0.160, 0.040, 0.9, 1.0};
        v.notes[1] = (Note){0.055, 587.3, 0.220, 0.055, 1.0, 1.0};
        v.n = 2;
        v.peak = 0.19;
    } else if (effect == SND_ERROR) {
        v.notes[0] = (Note){0, 392.0, 0.200, 0.070, 1.0, 0.99};
        v.notes[1] = (Note){0.110, 311.1, 0.300, 0.090, 1.0, 0.99};
        v.n = 2;
        v.peak = 0.22;
    } else {
        v.notes[0] = (Note){0, 784.0, 0.420, 0.110, 0.9, 1.0};
        v.notes[1] = (Note){0.075, 987.8, 0.420, 0.110, 0.9, 1.0};
        v.notes[2] = (Note){0.150, 1174.7, 0.520, 0.140, 1.0, 1.0};
        v.n = 3;
        v.peak = 0.18;
    }
    return v;
}

static double bell(const Note *note, double t) {
    const double pi = 3.14159265358979323846;
    const double attack = 0.004;
    const double release = 0.025;
    double envelope, tail, rate, phase, body, shine;
    if (t < 0 || t >= note->length) return 0;
    envelope = exp(-t / note->decay);
    if (t < attack) envelope *= 0.5 - 0.5 * cos(pi * t / attack);
    tail = note->length - t;
    if (tail < release) envelope *= 0.5 - 0.5 * cos(pi * tail / release);
    rate = log(note->glide) / note->length;
    phase = fabs(rate) < 1e-9 ? 2 * pi * note->hz * t
                              : 2 * pi * note->hz * (exp(rate * t) - 1) / rate;
    body = sin(phase);
    shine = 0.18 * exp(-t / (note->decay * 0.35)) * sin(2 * phase);
    return note->level * envelope * (body + shine);
}

static int16_t *render_effect(int effect, size_t *count) {
    Voice voice = design(effect);
    double end = 0;
    double *mixed;
    double first = 0, second = 0, loudest = 0, scale;
    const double pi = 3.14159265358979323846;
    const double alpha = 1.0 - exp(-2 * pi * 5000.0 / CHIME_RATE);
    int16_t *out;
    size_t n, i, k;
    for (k = 0; k < (size_t)voice.n; k++) {
        double e = voice.notes[k].start + voice.notes[k].length;
        if (e > end) end = e;
    }
    n = (size_t)(end * CHIME_RATE) + 1;
    if (n > MAX_SAMPLES) n = MAX_SAMPLES;
    mixed = (double *)calloc(n, sizeof(double));
    out = (int16_t *)malloc(n * sizeof(int16_t));
    if (!mixed || !out) {
        free(mixed);
        free(out);
        *count = 0;
        return NULL;
    }
    for (i = 0; i < n; i++) {
        double t = (double)i / CHIME_RATE;
        for (k = 0; k < (size_t)voice.n; k++) mixed[i] += bell(&voice.notes[k], t - voice.notes[k].start);
    }
    for (i = 0; i < n; i++) {
        first += alpha * (mixed[i] - first);
        second += alpha * (first - second);
        mixed[i] = second;
        if (fabs(second) > loudest) loudest = fabs(second);
    }
    scale = loudest > 0 ? voice.peak / loudest : 0;
    for (i = 0; i < n; i++) {
        double s = mixed[i] * scale;
        if (s > 1) s = 1;
        if (s < -1) s = -1;
        out[i] = (int16_t)lround(s * 32767.0);
    }
    free(mixed);
    *count = n;
    return out;
}

void sound_init(void) {
    int index;
    if (started || R_FAILED(ndspInit())) return;
    started = 1;
    ndspSetOutputMode(NDSP_OUTPUT_STEREO);
    for (index = 0; index < CHIME_COUNT; index++) {
        size_t count = 0;
        int16_t *pcm = render_effect(index, &count);
        Clip *clip = &clips[index];
        size_t bytes;
        int lane;
        if (!pcm || count == 0) {
            free(pcm);
            continue;
        }
        bytes = count * sizeof(int16_t);
        clip->samples = (int16_t *)linearAlloc(bytes);
        if (!clip->samples) {
            free(pcm);
            continue;
        }
        memcpy(clip->samples, pcm, bytes);
        free(pcm);
        clip->count = count;
        DSP_FlushDataCache(clip->samples, bytes);
        for (lane = 0; lane < LANES; lane++) {
            int channel = FIRST_CH + index * LANES + lane;
            ndspWaveBuf *buffer;
            float mix[12];
            ndspChnReset(channel);
            ndspChnSetInterp(channel, NDSP_INTERP_POLYPHASE);
            ndspChnSetRate(channel, (float)CHIME_RATE);
            ndspChnSetFormat(channel, NDSP_FORMAT_MONO_PCM16);
            memset(mix, 0, sizeof mix);
            mix[0] = mix[1] = 1.0f;
            ndspChnSetMix(channel, mix);
            buffer = &clip->buffers[lane];
            memset(buffer, 0, sizeof *buffer);
            buffer->data_pcm16 = clip->samples;
            buffer->nsamples = (u32)count;
            buffer->looping = false;
            buffer->status = NDSP_WBUF_DONE;
        }
    }
}

void sound_exit(void) {
    int channel;
    if (!started) return;
    for (channel = 0; channel < CHIME_COUNT * LANES; channel++) ndspChnWaveBufClear(FIRST_CH + channel);
    ndspExit();
    for (channel = 0; channel < CHIME_COUNT; channel++) {
        if (clips[channel].samples) linearFree(clips[channel].samples);
        memset(&clips[channel], 0, sizeof clips[channel]);
    }
    started = 0;
}

void sound_play(int effect) {
    Clip *clip;
    int lane, channel;
    ndspWaveBuf *buffer;
    if (!started || effect < 0 || effect >= CHIME_COUNT) return;
    if (effect == SND_MOVE) {
        u64 now = osGetTime();
        if (now - last_move < MOVE_GAP_MS) return;
        last_move = now;
    }
    clip = &clips[effect];
    if (clip->count == 0) return;
    lane = clip->next;
    clip->next = (clip->next + 1) % LANES;
    channel = FIRST_CH + effect * LANES + lane;
    buffer = &clip->buffers[lane];
    if (buffer->status == NDSP_WBUF_QUEUED || buffer->status == NDSP_WBUF_PLAYING) ndspChnWaveBufClear(channel);
    buffer->status = NDSP_WBUF_FREE;
    ndspChnWaveBufAdd(channel, buffer);
}

#endif
