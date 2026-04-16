import json
import os

import numpy as np
from scipy.ndimage import gaussian_filter1d

from backend.config import GRID_SIZE

DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "fonts",
)


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def remove_duplicate_points(points, min_distance=0.005):
    if len(points) <= 2:
        return points
    result = [points[0]]
    for i in range(1, len(points) - 1):
        dx = points[i]["x"] - result[-1]["x"]
        dy = points[i]["y"] - result[-1]["y"]
        dist = (dx * dx + dy * dy) ** 0.5
        if dist >= min_distance:
            result.append(points[i])
    result.append(points[-1])
    return result


def smooth_stroke(points, sigma=1.0):
    if len(points) <= 2:
        return points
    xs = np.array([p["x"] for p in points])
    ys = np.array([p["y"] for p in points])
    xs_smooth = gaussian_filter1d(xs, sigma=sigma)
    ys_smooth = gaussian_filter1d(ys, sigma=sigma)
    xs_smooth[0] = xs[0]
    xs_smooth[-1] = xs[-1]
    ys_smooth[0] = ys[0]
    ys_smooth[-1] = ys[-1]
    return [{"x": float(x), "y": float(y)} for x, y in zip(xs_smooth, ys_smooth)]


def resample_stroke(points, num_points=50):
    if len(points) < 2:
        return points
    if len(points) == num_points:
        return points

    xs = np.array([p["x"] for p in points])
    ys = np.array([p["y"] for p in points])

    dx = np.diff(xs)
    dy = np.diff(ys)
    seg_lengths = np.sqrt(dx * dx + dy * dy)
    cum_lengths = np.concatenate([[0], np.cumsum(seg_lengths)])
    total_length = cum_lengths[-1]

    if total_length == 0:
        return [points[0]] * num_points

    target_lengths = np.linspace(0, total_length, num_points)
    new_xs = np.interp(target_lengths, cum_lengths, xs)
    new_ys = np.interp(target_lengths, cum_lengths, ys)

    return [{"x": float(x), "y": float(y)} for x, y in zip(new_xs, new_ys)]


def normalize_to_grid(points, grid_size=None):
    if grid_size is None:
        grid_size = GRID_SIZE["width"]
    return [
        {"x": int(round(p["x"] * grid_size)), "y": int(round(p["y"] * grid_size))}
        for p in points
    ]


def process_strokes(strokes, grid_size=None):
    if grid_size is None:
        grid_size = GRID_SIZE["width"]
    processed = []
    for stroke in strokes:
        points = stroke.get("points", [])
        if not points:
            continue
        points = remove_duplicate_points(points)
        points = smooth_stroke(points)
        points = resample_stroke(points)
        points = normalize_to_grid(points, grid_size)
        processed.append({"points": points})
    return processed


def get_char_path(char, grid_size=None):
    _ensure_data_dir()
    if grid_size is None:
        grid_size = GRID_SIZE["width"]
    filepath = os.path.join(DATA_DIR, f"{char}.json")
    if not os.path.exists(filepath):
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    strokes = data.get("strokes", [])
    processed = process_strokes(strokes, grid_size)
    return {"char": char, "grid_size": grid_size, "strokes": processed}


def check_char_available(char):
    _ensure_data_dir()
    filepath = os.path.join(DATA_DIR, f"{char}.json")
    return os.path.exists(filepath)
