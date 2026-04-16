import uuid

from flask import Blueprint, jsonify, request

from backend.services import ocr_service
from backend.services.image_processor import extract_strokes_from_image, preprocess_image
from backend.services.stroke_order_service import match_strokes_to_order

ocr_bp = Blueprint("ocr", __name__, url_prefix="/api/ocr")

_results_cache = {}


@ocr_bp.route("/upload", methods=["POST"])
def upload():
    if "file" not in request.files:
        return jsonify({"error": "未找到上传文件"}), 400
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "文件名为空"}), 400

    filepath, filename = ocr_service.save_upload_file(file)
    chars, image_size = ocr_service.detect_and_recognize(filepath)

    result_id = uuid.uuid4().hex
    _results_cache[result_id] = {
        "image_path": filepath,
        "image_size": image_size,
        "chars": chars,
    }

    return jsonify({
        "result_id": result_id,
        "chars": chars,
        "image_size": image_size,
        "total": len(chars),
    })


@ocr_bp.route("/result/<result_id>", methods=["GET"])
def get_result(result_id):
    result = _results_cache.get(result_id)
    if result is None:
        return jsonify({"error": "结果不存在或已过期"}), 404
    return jsonify({
        "result_id": result_id,
        "chars": result["chars"],
        "image_size": result["image_size"],
        "total": len(result["chars"]),
    })


@ocr_bp.route("/update/<result_id>/<int:char_index>", methods=["PUT"])
def update_char(result_id, char_index):
    result = _results_cache.get(result_id)
    if result is None:
        return jsonify({"error": "结果不存在"}), 404
    if char_index < 0 or char_index >= len(result["chars"]):
        return jsonify({"error": "索引越界"}), 400

    data = request.get_json()
    if not data:
        return jsonify({"error": "缺少更新数据"}), 400

    if "text" in data:
        result["chars"][char_index]["text"] = data["text"]
    if "deleted" in data:
        result["chars"][char_index]["deleted"] = data["deleted"]

    return jsonify({"message": "更新成功"})


@ocr_bp.route("/import/<result_id>", methods=["POST"])
def import_to_font_db(result_id):
    from backend.services.font_service import save_stroke_data

    result = _results_cache.get(result_id)
    if result is None:
        return jsonify({"error": "结果不存在"}), 404

    data = request.get_json() or {}
    overwrite = data.get("overwrite", False)
    selected_indices = data.get("selected_indices", None)

    chars = result["chars"]
    image_path = result["image_path"]

    char_infos = []
    for i, ch in enumerate(chars):
        if ch.get("deleted"):
            continue
        if selected_indices is not None and i not in selected_indices:
            continue
        char_infos.append(ch)

    crops = ocr_service.crop_char_images(image_path, char_infos)

    imported = []
    skipped = []
    errors = []

    for crop_info in crops:
        char_text = crop_info["char"]
        if len(char_text) != 1:
            skipped.append(char_text)
            continue

        try:
            img_array = crop_info["image"]
            processed = preprocess_image(img_array)
            raw_strokes = extract_strokes_from_image(processed)

            if not raw_strokes:
                errors.append(char_text)
                continue

            ordered_strokes, is_auto = match_strokes_to_order(raw_strokes, char_text)

            stroke_data = []
            for stroke_points in ordered_strokes:
                stroke_data.append({"points": stroke_points})

            save_data = {
                "char": char_text,
                "strokes": stroke_data,
            }
            if is_auto:
                save_data["stroke_order_auto"] = True

            save_stroke_data(char_text, stroke_data)
            imported.append(char_text)
        except Exception as e:
            errors.append(f"{char_text}: {str(e)}")

    return jsonify({
        "imported": imported,
        "imported_count": len(imported),
        "skipped": skipped,
        "errors": errors,
    })
