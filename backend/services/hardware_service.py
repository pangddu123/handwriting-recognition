import json
import os

DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "hardware",
)

DEFAULT_CONFIG = {
    "name": "默认配置",
    "description": "默认硬件配置",
    "work_area_width_mm": 200,
    "work_area_height_mm": 200,
    "writing_speed_mm_per_min": 1000,
    "travel_speed_mm_per_min": 3000,
    "z_pen_up_mm": 5.0,
    "z_pen_down_mm": 0.0,
    "z_pressure_range_mm": 0.5,
    "pen_type": "ballpoint",
    "origin_x_mm": 0,
    "origin_y_mm": 0,
}


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def _config_path(name):
    return os.path.join(DATA_DIR, f"{name}.json")


def _active_path():
    return os.path.join(DATA_DIR, "active.json")


def list_configs():
    _ensure_data_dir()
    configs = []
    for fname in sorted(os.listdir(DATA_DIR)):
        if fname == "active.json":
            continue
        if not fname.endswith(".json"):
            continue
        filepath = os.path.join(DATA_DIR, fname)
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
            configs.append({"name": data.get("name", fname[:-5]), "filename": fname[:-5]})
        except (json.JSONDecodeError, IOError):
            continue
    return configs


def get_config(name):
    _ensure_data_dir()
    filepath = _config_path(name)
    if not os.path.exists(filepath):
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def create_config(data):
    _ensure_data_dir()
    name = data.get("name", "unnamed")
    filename = _safe_filename(name)
    filepath = _config_path(filename)
    if os.path.exists(filepath):
        return None
    data["name"] = name
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return data


def update_config(name, data):
    _ensure_data_dir()
    filepath = _config_path(name)
    if not os.path.exists(filepath):
        return None
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return data


def delete_config(name):
    _ensure_data_dir()
    filepath = _config_path(name)
    if not os.path.exists(filepath):
        return False
    os.remove(filepath)
    active = get_active_config()
    if active and active.get("name") == name:
        try:
            os.remove(_active_path())
        except OSError:
            pass
    return True


def activate_config(name):
    _ensure_data_dir()
    with open(_active_path(), "w", encoding="utf-8") as f:
        json.dump({"active": name}, f, ensure_ascii=False, indent=2)
    return True


def get_active_config():
    _ensure_data_dir()
    active_path = _active_path()
    if not os.path.exists(active_path):
        return DEFAULT_CONFIG
    try:
        with open(active_path, "r", encoding="utf-8") as f:
            active_data = json.load(f)
        active_name = active_data.get("active")
        if active_name:
            config = get_config(active_name)
            if config:
                return config
    except (json.JSONDecodeError, IOError):
        pass
    return DEFAULT_CONFIG


def _safe_filename(name):
    return "".join(c if c.isalnum() or c in "_-" else "_" for c in name)


def _z_calibration_path(name):
    return os.path.join(DATA_DIR, f"z_calibration_{name}.json")


def save_z_calibration(name, corners):
    _ensure_data_dir()
    filename = _safe_filename(name)
    filepath = _z_calibration_path(filename)
    data = {
        "name": name,
        "filename": filename,
        "corners": corners,
    }
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return data


def get_z_calibration(name):
    _ensure_data_dir()
    filepath = _z_calibration_path(name)
    if not os.path.exists(filepath):
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def list_z_calibrations():
    _ensure_data_dir()
    calibrations = []
    for fname in sorted(os.listdir(DATA_DIR)):
        if not fname.startswith("z_calibration_") or not fname.endswith(".json"):
            continue
        filepath = os.path.join(DATA_DIR, fname)
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
            calibrations.append({
                "name": data.get("name", fname.replace("z_calibration_", "")[:-5]),
                "filename": data.get("filename", fname.replace("z_calibration_", "")[:-5]),
            })
        except (json.JSONDecodeError, IOError):
            continue
    return calibrations


def compute_z_offset(x, y, calibration, work_area):
    corners = calibration["corners"]
    tl = corners["top_left"]
    tr = corners["top_right"]
    bl = corners["bottom_left"]
    br = corners["bottom_right"]

    w = work_area["width"]
    h = work_area["height"]

    u = max(0.0, min(1.0, x / w)) if w > 0 else 0.0
    v = max(0.0, min(1.0, y / h)) if h > 0 else 0.0

    z = (1 - u) * (1 - v) * tl + u * (1 - v) * tr + (1 - u) * v * bl + u * v * br
    return z
