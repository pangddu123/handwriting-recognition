import os

from backend.services import hardware_service, stroke_processor

OUTPUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "output",
)


def _ensure_output_dir():
    os.makedirs(OUTPUT_DIR, exist_ok=True)


def generate_char_gcode(char_x, char_y, font_size, strokes, grid_size, hw_config, z_offset=0.0):
    lines = []
    pen_up = hw_config["z_pen_up_mm"]
    pen_down = hw_config["z_pen_down_mm"]
    pressure_range = hw_config.get("z_pressure_range_mm", 0.5)
    write_speed = hw_config["writing_speed_mm_per_min"]
    scale = font_size / grid_size

    for stroke in strokes:
        points = stroke.get("points", [])
        if len(points) < 2:
            continue

        first = points[0]
        abs_x = char_x + first["x"] * scale
        abs_y = char_y + first["y"] * scale

        lines.append(f"G0 Z{pen_up:.2f}")
        lines.append(f"G0 X{abs_x:.2f} Y{abs_y:.2f}")
        lines.append(f"G0 Z{pen_down + pressure_range + z_offset:.3f}")
        lines.append(f"G1 F{write_speed}")

        total_pts = len(points)
        for i, pt in enumerate(points[1:], 1):
            abs_x = char_x + pt["x"] * scale
            abs_y = char_y + pt["y"] * scale

            progress = i / total_pts
            z_pressure = pen_down + pressure_range * (1.0 - progress * 0.6) + z_offset

            lines.append(f"G1 X{abs_x:.2f} Y{abs_y:.2f} Z{z_pressure:.3f}")

        lines.append(f"G0 Z{pen_up:.2f}")

    return lines


def optimize_char_order(rendered_chars):
    if not rendered_chars:
        return rendered_chars
    chars_with_tolerance = []
    for c in rendered_chars:
        fs = c.get("font_size", 5)
        row_key = round(c["y"] / fs) if fs > 0 else c["y"]
        chars_with_tolerance.append((row_key, c["x"], c))
    chars_with_tolerance.sort(key=lambda t: (t[0], t[1]))
    return [item[2] for item in chars_with_tolerance]


def generate_page_gcode(rendered_chars, hw_config=None, z_calibration=None, page_num=1):
    if hw_config is None:
        hw_config = hardware_service.get_active_config()

    grid_size = 100
    pen_up = hw_config["z_pen_up_mm"]
    travel_speed = hw_config.get("travel_speed_mm_per_min", 3000)
    origin_x = hw_config.get("origin_x_mm", 0)
    origin_y = hw_config.get("origin_y_mm", 0)

    work_area = {
        "width": hw_config.get("work_area_width_mm", 200),
        "height": hw_config.get("work_area_height_mm", 200),
    }

    ordered_chars = optimize_char_order(rendered_chars)

    lines = []
    lines.append(f"; === PAGE {page_num} ===")
    lines.append("; 教案自动写字机器人 G-code")
    lines.append("; ----")
    lines.append("G21")
    lines.append("G90")
    lines.append(f"G0 Z{pen_up:.2f}")
    lines.append(f"G0 X0 Y0")
    lines.append(f"G1 F{travel_speed}")
    lines.append("; ----")

    missing_chars = []

    for char_info in ordered_chars:
        char = char_info["char"]
        char_x = char_info["x"] + origin_x
        char_y = char_info["y"] + origin_y
        font_size = char_info["font_size"]

        char_path = stroke_processor.get_char_path(char, grid_size)
        if char_path is None:
            if char not in missing_chars:
                missing_chars.append(char)
            continue

        strokes = char_path.get("strokes", [])
        if not strokes:
            continue

        z_offset = 0.0
        if z_calibration is not None:
            z_offset = hardware_service.compute_z_offset(
                char_x, char_y, z_calibration, work_area
            )

        lines.append(f"; 字: {char}")
        char_gcode = generate_char_gcode(
            char_x, char_y, font_size, strokes, grid_size, hw_config, z_offset
        )
        lines.extend(char_gcode)

    lines.append("; ----")
    lines.append(f"G0 Z{pen_up:.2f}")
    lines.append("G0 X0 Y0")
    lines.append("M2")
    lines.append(f"; === END PAGE {page_num} ===")

    return {
        "gcode": "\n".join(lines),
        "missing_chars": missing_chars,
        "total_chars": len(rendered_chars),
        "written_chars": len(rendered_chars) - len(missing_chars),
    }


def generate_batch_gcode(pages, hw_config=None, z_calibration=None):
    if hw_config is None:
        hw_config = hardware_service.get_active_config()

    all_lines = []
    pen_up = hw_config["z_pen_up_mm"]
    all_lines.append("; 教案自动写字机器人 批量G-code")
    all_lines.append(f"; 总页数: {len(pages)}")
    all_lines.append("; === BATCH START ===")
    all_lines.append("G21")
    all_lines.append("G90")
    all_lines.append(f"G0 Z{pen_up:.2f}")

    all_missing = []
    total_chars = 0
    total_written = 0
    per_page_stats = []

    for page_idx, page_chars in enumerate(pages):
        page_num = page_idx + 1
        result = generate_page_gcode(
            page_chars, hw_config, z_calibration, page_num
        )

        page_gcode_lines = result["gcode"].split("\n")
        all_lines.extend(page_gcode_lines)

        for mc in result["missing_chars"]:
            if mc not in all_missing:
                all_missing.append(mc)

        total_chars += result["total_chars"]
        total_written += result["written_chars"]

        per_page_stats.append({
            "page": page_num,
            "total_chars": result["total_chars"],
            "written_chars": result["written_chars"],
            "missing_chars": result["missing_chars"],
        })

        if page_num < len(pages):
            all_lines.append("; ----")
            all_lines.append(f"G0 Z{pen_up:.2f}")
            all_lines.append(f"M0 ; 翻页后继续 (第{page_num}页完成)")
            all_lines.append("; ----")

    all_lines.append("; === BATCH END ===")
    all_lines.append(f"G0 Z{pen_up:.2f}")
    all_lines.append("G0 X0 Y0")
    all_lines.append("M2")

    return {
        "gcode": "\n".join(all_lines),
        "missing_chars": all_missing,
        "total_chars": total_chars,
        "written_chars": total_written,
        "total_pages": len(pages),
        "per_page_stats": per_page_stats,
    }


def extract_page_from_batch(gcode_content, start_page):
    lines = gcode_content.split("\n")
    page_ranges = []
    current_page = None
    start_idx = 0

    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("; === PAGE "):
            try:
                current_page = int(stripped.split()[3])
                start_idx = i
            except (IndexError, ValueError):
                pass
        elif stripped.startswith("; === END PAGE "):
            if current_page is not None:
                page_ranges.append((current_page, start_idx, i + 1))
                current_page = None

    target_pages = [(p, s, e) for p, s, e in page_ranges if p >= start_page]
    if not target_pages:
        return None

    pen_up = None
    for line in lines:
        if line.strip().startswith("G0 Z") and "F" not in line:
            try:
                pen_up = float(line.strip().split("Z")[1])
            except (IndexError, ValueError):
                pass
            break

    result_lines = []
    result_lines.append("; 教案自动写字机器人 断点续写G-code")
    result_lines.append(f"; 从第{start_page}页续写")
    result_lines.append("G21")
    result_lines.append("G90")
    if pen_up is not None:
        result_lines.append(f"G0 Z{pen_up:.2f}")
    result_lines.append("G0 X0 Y0")

    for page_num, s, e in target_pages:
        page_lines = lines[s:e]
        result_lines.extend(page_lines)
        if page_num < page_ranges[-1][0]:
            result_lines.append(f"M0 ; 翻页后继续 (第{page_num}页完成)")

    result_lines.append("M2")

    return {
        "gcode": "\n".join(result_lines),
        "start_page": start_page,
        "end_page": target_pages[-1][0],
        "total_pages": len(target_pages),
    }


def save_gcode(gcode_content, filename="output.gcode"):
    _ensure_output_dir()
    filepath = os.path.join(OUTPUT_DIR, filename)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(gcode_content)
    return filepath


def generate_z_calibration_gcode(hw_config=None):
    if hw_config is None:
        hw_config = hardware_service.get_active_config()

    pen_up = hw_config["z_pen_up_mm"]
    pen_down = hw_config["z_pen_down_mm"]
    write_speed = hw_config["writing_speed_mm_per_min"]
    origin_x = hw_config.get("origin_x_mm", 0)
    origin_y = hw_config.get("origin_y_mm", 0)

    lines = []
    lines.append("; Z轴校准 G-code")
    lines.append("G21")
    lines.append("G90")
    lines.append(f"G0 Z{pen_up:.2f}")

    test_y = origin_y + 10
    z_values = [
        pen_down - 1.0,
        pen_down - 0.5,
        pen_down - 0.2,
        pen_down,
        pen_down + 0.2,
        pen_down + 0.5,
        pen_down + 1.0,
    ]

    for i, z_val in enumerate(z_values):
        x_start = origin_x + i * 20
        lines.append(f"G0 X{x_start:.2f} Y{test_y:.2f}")
        lines.append(f"G0 Z{z_val:.2f}")
        lines.append(f"G1 F{write_speed}")
        lines.append(f"G1 X{x_start + 15:.2f} Y{test_y:.2f}")
        lines.append(f"G0 Z{pen_up:.2f}")
        lines.append(f"; Z={z_val:.2f}mm")

    lines.append(f"G0 Z{pen_up:.2f}")
    lines.append("G0 X0 Y0")
    lines.append("M2")

    return "\n".join(lines)


def generate_corner_measure_gcode(hw_config=None):
    if hw_config is None:
        hw_config = hardware_service.get_active_config()

    pen_up = hw_config["z_pen_up_mm"]
    origin_x = hw_config.get("origin_x_mm", 0)
    origin_y = hw_config.get("origin_y_mm", 0)
    width = hw_config.get("work_area_width_mm", 200)
    height = hw_config.get("work_area_height_mm", 200)

    corners = [
        ("左上", origin_x, origin_y),
        ("右上", origin_x + width, origin_y),
        ("左下", origin_x, origin_y + height),
        ("右下", origin_x + width, origin_y + height),
    ]

    lines = []
    lines.append("; 四角Z高度测量 G-code")
    lines.append("; 请记录每个角落的Z高度值")
    lines.append("G21")
    lines.append("G90")
    lines.append(f"G0 Z{pen_up:.2f}")

    for label, x, y in corners:
        lines.append(f"; ---- {label} ----")
        lines.append(f"G0 X{x:.2f} Y{y:.2f}")
        lines.append("M0 ; 测量此角Z高度后继续")
        lines.append(f"G0 Z{pen_up:.2f}")

    lines.append(f"G0 Z{pen_up:.2f}")
    lines.append("G0 X0 Y0")
    lines.append("M2")

    return "\n".join(lines)
