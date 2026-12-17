#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Проверка карты озвучки и WAV-файлов."""
import json
import os
import sys
import wave

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)

import generate_voices as g  # noqa: E402

VOICES = os.path.join(HERE, 'voices')
js = open(os.path.join(VOICES, 'voices.js'), encoding='utf-8').read()
mapping = json.loads(js[js.find('{'):js.rfind('}') + 1])

missing_phrases = [p for p in g.PHRASES if p not in mapping]
extra_phrases = [p for p in mapping if p not in g.PHRASES]

bad = []
durations = []
used = set()
for phrase, rel in mapping.items():
    name = os.path.basename(rel)
    used.add(name)
    path = os.path.join(VOICES, name)
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        bad.append((phrase, rel, 'нет файла или 0 байт'))
        continue
    try:
        with wave.open(path, 'rb') as w:
            nframes = w.getnframes()
            rate = w.getframerate()
            if nframes <= 0 or rate <= 0:
                bad.append((phrase, rel, 'пустой звук'))
            else:
                durations.append((nframes / rate, phrase, rel))
    except Exception as e:  # noqa: BLE001
        bad.append((phrase, rel, 'ошибка WAV: %s' % e))

wavs = {n for n in os.listdir(VOICES) if n.lower().endswith('.wav')}
orphans = sorted(wavs - used)

print('Фраз в генераторе: %d' % len(g.PHRASES))
print('Фраз в карте:      %d' % len(mapping))
print('Нет в карте:       %d' % len(missing_phrases))
print('Лишних в карте:    %d' % len(extra_phrases))
print('Битых файлов:      %d' % len(bad))
print('Сирот (WAV без ссылки): %d %s' % (len(orphans), ' '.join(orphans)))
for p in missing_phrases:
    print('MISSING:', p)
for p in extra_phrases:
    print('EXTRA:', p)
for p, rel, err in bad:
    print('BAD:', rel, '|', err, '|', p)
if durations:
    total = sum(d[0] for d in durations)
    print('Длительность всех записей: %.1f с (мин %.2f, макс %.2f)' % (
        total, min(durations)[0], max(durations)[0]))
    print('Самая короткая: %.2f с — %s' % (min(durations)[0], min(durations)[1]))
    print('Самая длинная:  %.2f с — %s' % (max(durations)[0], max(durations)[1]))
sys.exit(1 if (missing_phrases or extra_phrases or bad or orphans) else 0)
