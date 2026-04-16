import json
import math
import os

DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "stroke_order",
)

STROKE_TYPE_NAMES = {1: "heng", 2: "shu", 3: "pie", 4: "na", 5: "zhe"}

_stroke_order_db = None


def _load_db():
    global _stroke_order_db
    if _stroke_order_db is None:
        filepath = os.path.join(DATA_DIR, "stroke_orders.json")
        if os.path.exists(filepath):
            with open(filepath, "r", encoding="utf-8") as f:
                _stroke_order_db = json.load(f)
        else:
            _stroke_order_db = {}
    return _stroke_order_db


def get_stroke_order(char):
    db = _load_db()
    return db.get(char)


def classify_stroke_direction(points):
    if len(points) < 2:
        return 1
    start = points[0]
    end = points[-1]
    if isinstance(start, dict):
        dx = end["x"] - start["x"]
        dy = end["y"] - start["y"]
    else:
        dx = end[0] - start[0]
        dy = end[1] - start[1]
    angle = math.degrees(math.atan2(-dy, dx))
    if angle < 0:
        angle += 360

    if (0 <= angle < 22.5) or (337.5 <= angle <= 360) or (157.5 < angle <= 202.5):
        return 1
    elif (67.5 <= angle < 112.5) or (247.5 < angle <= 292.5):
        return 2
    elif 22.5 <= angle < 67.5 or 202.5 < angle <= 247.5:
        return 3
    elif 112.5 <= angle < 157.5 or 292.5 < angle <= 337.5:
        if dy < 0:
            return 4
        else:
            return 5
    return 1


def match_strokes_to_order(stroke_paths, char):
    order_info = get_stroke_order(char)
    if order_info is None:
        return heuristic_sort(stroke_paths), True

    expected_count = order_info["count"]
    expected_types = order_info["strokes"]

    if len(stroke_paths) != expected_count:
        return heuristic_sort(stroke_paths), True

    path_types = []
    for path in stroke_paths:
        pts = path.get("points", path)
        if isinstance(pts, list) and len(pts) > 0:
            path_types.append(classify_stroke_direction(pts))
        else:
            path_types.append(1)

    type_to_indices = {}
    for i, t in enumerate(path_types):
        type_to_indices.setdefault(t, []).append(i)

    result = [None] * len(stroke_paths)
    used = set()

    for order_idx, expected_type in enumerate(expected_types):
        candidates = type_to_indices.get(expected_type, [])
        for c in candidates:
            if c not in used:
                result[order_idx] = stroke_paths[c]
                used.add(c)
                break

    for i in range(len(result)):
        if result[i] is None:
            for j in range(len(stroke_paths)):
                if j not in used:
                    result[i] = stroke_paths[j]
                    used.add(j)
                    break

    return result, False


def heuristic_sort(stroke_paths):
    def sort_key(path):
        pts = path.get("points", path) if isinstance(path, dict) else path
        if not pts:
            return (0, 0)
        first = pts[0]
        if isinstance(first, dict):
            return (first.get("y", 0), first.get("x", 0))
        return (first[1], first[0])

    return sorted(stroke_paths, key=sort_key)


def reload_db():
    global _stroke_order_db
    _stroke_order_db = None
    _load_db()
