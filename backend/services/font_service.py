import json
import os
from collections import Counter

from backend.config import COMMON_CHARS

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "fonts")


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def get_next_char(collected_set=None):
    if collected_set is None:
        collected_set = get_collected_chars()
    for ch in COMMON_CHARS:
        if ch not in collected_set:
            return ch
    return None


def get_progress():
    collected = get_collected_chars()
    return len(collected), len(COMMON_CHARS)


def save_stroke_data(char, strokes):
    _ensure_data_dir()
    filepath = os.path.join(DATA_DIR, f"{char}.json")
    data = {"char": char, "strokes": strokes}
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def get_collected_chars():
    _ensure_data_dir()
    chars = set()
    for filename in os.listdir(DATA_DIR):
        if filename.endswith(".json"):
            chars.add(filename[:-5])
    return chars


def delete_char(char):
    filepath = os.path.join(DATA_DIR, f"{char}.json")
    if os.path.exists(filepath):
        os.remove(filepath)
        return True
    return False


def _is_chinese_char(ch):
    return '\u4e00' <= ch <= '\u9fff'


def check_coverage(text):
    counter = Counter(ch for ch in text if _is_chinese_char(ch))
    unique_chars = set(counter.keys())
    collected = get_collected_chars()
    missing_chars_set = unique_chars - collected
    missing_list = sorted(missing_chars_set, key=lambda c: counter[c], reverse=True)
    char_details = {}
    for ch in unique_chars:
        char_details[ch] = {"count": counter[ch], "available": ch in collected}
    total_unique = len(unique_chars)
    collected_count = len(unique_chars - missing_chars_set)
    missing_count = len(missing_chars_set)
    coverage_rate = round(collected_count / total_unique * 100, 2) if total_unique > 0 else 0.0
    return {
        "total_unique": total_unique,
        "collected": collected_count,
        "missing": missing_count,
        "missing_chars": missing_list,
        "coverage_rate": coverage_rate,
        "char_details": char_details,
    }
