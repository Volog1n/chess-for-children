#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Озвучка всех фраз приложения «Шахматы для малышей» голосом Silero.

Что делает:
  1. Проверяет, установлен ли silero-tts; если нет — ставит через pip.
  2. Для КАЖДОЙ фразы приложения генерирует WAV в папку voices/.
  3. Пишет voices/voices.js — карту «фраза -> файл», которую подхватывает index.html.

Запуск:
    python generate_voices.py              # полная регенерация всех фраз (переписывает WAV)
    python generate_voices.py --only-new   # догенерировать ТОЛЬКО фразы, которых ещё нет
                                           # в voices.js; старые WAV не трогаются

Требование: silero-tts и torch ставятся в ГЛОБАЛЬНЫЙ Python 3.11 (не venv) —
venv на Windows часто не видит пакеты из-за SSL при установке torch.
"""

import json
import os
import re
import subprocess
import sys

# ---------------------------------------------------------------------------
# 0. Настройки
# ---------------------------------------------------------------------------

HERE = os.path.dirname(os.path.abspath(__file__))   # папка с index.html
OUT_DIR = os.path.join(HERE, "voices")              # куда пишем wav
SPEAKER = "kseniya"                                 # голос ( aidar, baya, kseniya, xenia, eugene )
LANGUAGE = "ru"
MODEL = "v4_ru"

# Убирает эмодзи/символы перед отправкой в синтез (Silero их не переварит).
# Оставляет обычные буквы, цифры, пробелы и знаки препинания.
_EMOJI_RE = re.compile(
    "["
    "\U0001F000-\U0001FAFF"   # основные эмодзи
    "\u2600-\u27BF"           # ☀..➿ (в т.ч. шахматные фигуры♔-♟)
    "\u2190-\u21FF"           # стрелки
    "\u2B00-\u2BFF"           # доп. знаки
    "\uFE0F"                  # вариативный селектор
    "]+",
    flags=re.UNICODE,
)


def clean_for_tts(text: str) -> str:
    """Подготовить строку для озвучки: без эмодзи, '=' как запятая."""
    t = _EMOJI_RE.sub(" ", text)
    t = t.replace("=", ",")          # как в cleanSpeech() внутри index.html
    t = re.sub(r"\s+", " ", t)
    return t.strip()


# ---------------------------------------------------------------------------
# 1. ПОЛНЫЙ СПИСОК ФРАЗ
#     Ключ — ТОЧНО та строка, которую index.html передаёт в speak().
#     ВАЖНО: если вы поменяете текст в index.html,
#            измените его и здесь, иначе для новой фразы не будет записи,
#            и приложение вернётся к системному синтезу (fallback).
# ---------------------------------------------------------------------------

# 1.1 Явные вызовы speak('...') — ключ совпадает с литералом в коде
EXPLICIT_PHRASES = [
    "Привет! Я говорю. Звуки работают.",
    "Король стоит здесь. А теперь ферзь пойдёт сюда.",
    "Шах! Королю грозит опасность. Король должен убежать.",
    "Мат! Королю некуда бежать. Это победа! \U0001F389",   # 🎉
    "Ура! Ты поймал короля! Молодец!",
    "Пешка превратилась в ферзя!",
]

# «Молодец! <Фигура> сходил(а).» — с правильным родом для пешки и ладьи
EXPLICIT_PHRASES += [
    "Молодец! Пешка сходила.",
    "Молодец! Ладья сходила.",
    "Молодец! Конь сходил.",
    "Молодец! Слон сходил.",
    "Молодец! Ферзь сходил.",
    "Молодец! Король сходил.",
]

# Итоги партии с компьютером и объявления хода
EXPLICIT_PHRASES += [
    "Шах! Твой ход",
    "Мат! Ты выиграл партию. Молодец!",
    "Мат. Компьютер победил. Попробуй ещё.",
    "Ты сдался. Не беда! Попробуй ещё раз.",
    "Ничья. Пат — ходить некуда.",
    "Ничья. Фигуры закончились.",
    "Ничья. Долгая игра.",
    "Компьютер сдался. Ты выиграл! Молодец!",
]

# «Компьютер сходил <фигурой>.» — озвучка хода компьютера в партии
COMPUTER_MOVE_PHRASES = [
    "Компьютер сходил пешкой.",
    "Компьютер сходил ладьёй.",
    "Компьютер сходил конём.",
    "Компьютер сходил слоном.",
    "Компьютер сходил ферзём.",
    "Компьютер сходил королём.",
]
EXPLICIT_PHRASES += COMPUTER_MOVE_PHRASES

# «И съел твою/твоего <...>!» — объявление взятия после хода компьютера
CAPTURE_PHRASES = [
    "И съел твою пешку!",
    "И съел твоего коня!",
    "И съел твоего слона!",
    "И съел твою ладью!",
    "И съел твоего ферзя!",
]
EXPLICIT_PHRASES += CAPTURE_PHRASES

# 1.2 Тексты, которые index.html читает с экрана: они проходят cleanSpeech()
#     (эмодзи вырезаются, '=' -> ','), поэтому ключи — уже ОЧИЩЁННЫЕ строки.
SCREEN_PHRASES = [
    # Главное меню
    "Шахматы для малышей",
    "Нажми на любую надпись — и услышишь её!",

    # Заголовки разделов
    "Фигуры",
    "Как ходят",
    "Цель игры",
    "Играем!",

    # Названия фигур
    "Пешка", "Ладья", "Конь", "Слон", "Ферзь", "Король",

    # Описания фигур (раздел «Фигуры»)
    "Это пешка. Она ходит вперёд на одну клетку, а с начального места — сразу на две. Бьёт пешка по диагонали.",
    "Это ладья. Она ходит по прямым линиям — вверх, вниз и вбок.",
    "Это конь. Он прыгает буквой Г и может перепрыгивать другие фигуры.",
    "Это слон. Он ходит по диагоналям — косо.",
    "Это ферзь. Самая сильная фигура! Ходит во все стороны.",
    "Это король. Ходит на одну клетку во все стороны. Его нужно беречь!",

    # Подсказки
    "Нажми на фигуру — и увидишь, куда она ходит!",
    "Сходи ферзём и поймай короля!",
    "Теперь нажми на подсвеченную клетку.",
    "Хорошо! Теперь поймай короля.",

    # Раздел «Цель игры»
    "Поймай короля!",
    "Если королю грозит опасность — это шах.",
    "Если король нигде не спрячется — это мат. Мат — это победа!",

    # Раздел «Игра с компьютером» (тексты статуса и подсказки)
    "Игра с компьютером",
    "Твой ход",
    "Компьютер думает...",
    "Нажми свою фигуру, потом — клетку хода",
]

# Собираем все ключи, убираем дубли, сохраняя порядок
def _dedupe(seq):
    seen, out = set(), []
    for x in seq:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


PHRASES = _dedupe(EXPLICIT_PHRASES + SCREEN_PHRASES)


# ---------------------------------------------------------------------------
# 2. Установка silero-tts (если вдруг ещё не стоит)
# ---------------------------------------------------------------------------
def ensure_installed():
    try:
        import silero_tts  # noqa: F401
        print("[ok] silero-tts уже установлен")
        return
    except Exception:
        pass

    print("[..] ставлю silero-tts (это займёт минуты, качается PyTorch)...")
    subprocess.check_call(
        [sys.executable, "-m", "pip", "install", "silero-tts"]
    )
    print("[ok] silero-tts установлен")


# ---------------------------------------------------------------------------
# 3. Генерация одной фразы
# ---------------------------------------------------------------------------
def synth_one(text: str, out_path: str) -> bool:
    """Синтезировать text в out_path. Возвращает True при успехе."""
    to_say = clean_for_tts(text)
    if not to_say:
        # фраза состояла только из эмодзи — озвучивать нечего
        return False

    cmd = [
        sys.executable, "-m", "silero_tts",
        "--language", LANGUAGE,
        "--model", MODEL,
        "--speaker", SPEAKER,
        "--text", to_say,
        "--output-file", out_path,
    ]
    try:
        r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(out_path) and os.path.getsize(out_path) > 0:
            return True
        # silero-tts иногда пишет лог ошибки в stdout, покажем его
        print("    [!] код %s: %s" % (r.returncode, (r.stderr or r.stdout or "").strip()[:300]))
        return False
    except Exception as e:
        print("    [!] исключение: %s" % e)
        return False


# ---------------------------------------------------------------------------
# 4. Существующая карта фраз (для режима --only-new)
# ---------------------------------------------------------------------------
def load_existing_mapping():
    """Читает voices/voices.js. Возвращает (карта, следующий свободный индекс)."""
    js_path = os.path.join(OUT_DIR, "voices.js")
    if not os.path.exists(js_path):
        return {}, 0
    with open(js_path, "r", encoding="utf-8") as f:
        content = f.read()
    start = content.find("{")
    end = content.rfind("}")
    if start < 0 or end <= start:
        return {}, 0
    try:
        mapping = json.loads(content[start:end + 1])
    except Exception as e:
        print("[!] не удалось разобрать voices.js: %s — начну с нуля" % e)
        return {}, 0
    next_idx = 0
    for rel in mapping.values():
        m = re.match(r"voices/(\d+)\.wav$", rel or "")
        if m:
            next_idx = max(next_idx, int(m.group(1)) + 1)
    return mapping, next_idx


# ---------------------------------------------------------------------------
# 5. Главный сценарий
# ---------------------------------------------------------------------------
def main():
    only_new = "--only-new" in sys.argv

    print("=" * 60)
    print("  Озвучка фраз приложения голосом Silero")
    print("  Голос: %s, язык: %s%s" % (SPEAKER, LANGUAGE,
          "  (режим: только новые)" if only_new else "  (полная регенерация)"))
    print("=" * 60)

    ensure_installed()

    os.makedirs(OUT_DIR, exist_ok=True)

    if only_new:
        existing, next_idx = load_existing_mapping()
        # оставляем только фразы из актуального списка PHRASES
        mapping = {}
        for p in PHRASES:
            if p in existing:
                mapping[p] = existing[p]
        todo = [p for p in PHRASES if p not in mapping]
        print("Уже записано: %d, осталось синтезировать: %d" % (len(mapping), len(todo)))
    else:
        mapping = {}
        todo = list(PHRASES)
        next_idx = 0

    ok = fail = 0
    for phrase in todo:
        rel = "voices/%d.wav" % next_idx
        abs_path = os.path.join(OUT_DIR, "%d.wav" % next_idx)

        print("[%02d] %s" % (next_idx, phrase[:58]))
        if synth_one(phrase, abs_path):
            mapping[phrase] = rel
            ok += 1
        else:
            fail += 1
            print("         -> не получилось, эта фраза останется на системном голосе")
        next_idx += 1

    # -------------------------------------------------------------------------
    # 6. Пишем voices/voices.js — карту для index.html
    #     Классический <script src> работает даже с file:// (без CORS),
    #     поэтому используем его, а не fetch().
    # -------------------------------------------------------------------------
    js_path = os.path.join(OUT_DIR, "voices.js")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("// Создано генератором generate_voices.py — не редактируйте руками\n")
        f.write("window.VOICE_FILES = ")
        f.write(json.dumps(mapping, ensure_ascii=False, indent=0))
        f.write(";\n")

    # В режиме --only-new подскажем, какие WAV больше не используются
    if only_new:
        used = set(mapping.values())
        stale = []
        for name in sorted(os.listdir(OUT_DIR)):
            if re.match(r"\d+\.wav$", name) and ("voices/" + name) not in used:
                stale.append(name)
        if stale:
            print("Внимание: WAV без ссылок в voices.js (можно удалить): " + ", ".join(stale))

    print("-" * 60)
    print("Готово: записано %d, не удалось %d, всего в карте %d" % (ok, fail, len(mapping)))
    print("Карта фраз: %s" % js_path)
    if fail:
        print("Фразы с неудачей будут читаться системным голосом (если он работает).")
    print("Теперь откройте index.html — озвучка пойдёт из папки voices/.")


if __name__ == "__main__":
    main()
