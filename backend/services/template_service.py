import json
import os


def _get_templates_dir():
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    templates_dir = os.path.join(base_dir, "data", "templates")
    os.makedirs(templates_dir, exist_ok=True)
    return templates_dir


def list_templates():
    templates_dir = _get_templates_dir()
    result = []
    for filename in sorted(os.listdir(templates_dir)):
        if filename.endswith(".json"):
            filepath = os.path.join(templates_dir, filename)
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
            result.append({
                "name": data.get("name", filename[:-5]),
                "filename": filename,
                "field_count": len(data.get("fields", [])),
                "background_image": data.get("background_image"),
            })
    return result


def get_template(name):
    templates_dir = _get_templates_dir()
    filepath = os.path.join(templates_dir, f"{name}.json")
    if not os.path.exists(filepath):
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def create_template(data):
    templates_dir = _get_templates_dir()
    name = data["name"]
    filepath = os.path.join(templates_dir, f"{name}.json")
    if os.path.exists(filepath):
        return None
    template = {
        "name": name,
        "fields": data.get("fields", []),
    }
    if "background_image" in data:
        template["background_image"] = data["background_image"]
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(template, f, ensure_ascii=False, indent=2)
    return template


def update_template(name, data):
    templates_dir = _get_templates_dir()
    filepath = os.path.join(templates_dir, f"{name}.json")
    if not os.path.exists(filepath):
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        template = json.load(f)
    if "fields" in data:
        template["fields"] = data["fields"]
    if "background_image" in data:
        template["background_image"] = data["background_image"]
    if "name" in data and data["name"] != name:
        new_filepath = os.path.join(templates_dir, f"{data['name']}.json")
        os.remove(filepath)
        filepath = new_filepath
        template["name"] = data["name"]
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(template, f, ensure_ascii=False, indent=2)
    return template


def delete_template(name):
    templates_dir = _get_templates_dir()
    filepath = os.path.join(templates_dir, f"{name}.json")
    if not os.path.exists(filepath):
        return False
    os.remove(filepath)
    return True


def render_template(template_name, content):
    template = get_template(template_name)
    if template is None:
        return None

    chars = []
    truncated_fields = []

    for field in template["fields"]:
        field_name = field["name"]
        text = content.get(field_name, "")
        if not text:
            continue

        fx = field["x"]
        fy = field["y"]
        fw = field["width"]
        fh = field["height"]
        font_size = field["font_size"]
        line_height = field["line_height"]
        alignment = field.get("alignment", "left")

        max_chars_per_line = int(fw / font_size)
        if max_chars_per_line < 1:
            max_chars_per_line = 1
        max_lines = int(fh / line_height)
        if max_lines < 1:
            max_lines = 1

        lines = []
        remaining = text
        while remaining:
            line_text = remaining[:max_chars_per_line]
            remaining = remaining[max_chars_per_line:]
            lines.append(line_text)

        if len(lines) > max_lines:
            truncated_fields.append(field_name)
            lines = lines[:max_lines]

        for line_idx, line_text in enumerate(lines):
            line_width = len(line_text) * font_size
            if alignment == "center":
                start_x = fx + (fw - line_width) / 2
            elif alignment == "right":
                start_x = fx + fw - line_width
            else:
                start_x = fx

            char_y = fy + line_idx * line_height

            for char_idx, char in enumerate(line_text):
                char_x = start_x + char_idx * font_size
                chars.append({
                    "char": char,
                    "x": round(char_x, 2),
                    "y": round(char_y, 2),
                    "font_size": font_size,
                })

    return {
        "template_name": template_name,
        "chars": chars,
        "truncated_fields": truncated_fields,
    }


def render_batch(template_name, pages_content):
    template = get_template(template_name)
    if template is None:
        return None

    results = []
    all_missing = []

    for content in pages_content:
        rendered = render_template(template_name, content)
        if rendered is None:
            continue
        results.append(rendered)

    return results
