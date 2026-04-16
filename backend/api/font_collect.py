from flask import Blueprint, jsonify, request

from backend.services import font_service

font_collect_bp = Blueprint("font_collect", __name__, url_prefix="/api/font")


@font_collect_bp.route("/next", methods=["GET"])
def next_char():
    ch = font_service.get_next_char()
    if ch is None:
        return jsonify({"char": None, "message": "所有汉字已采集完毕"})
    return jsonify({"char": ch})


@font_collect_bp.route("/progress", methods=["GET"])
def progress():
    collected, total = font_service.get_progress()
    return jsonify({"collected": collected, "total": total})


@font_collect_bp.route("/save", methods=["POST"])
def save():
    data = request.get_json()
    if not data or "char" not in data or "strokes" not in data:
        return jsonify({"error": "缺少必要参数"}), 400
    char = data["char"]
    strokes = data["strokes"]
    font_service.save_stroke_data(char, strokes)
    collected, total = font_service.get_progress()
    return jsonify({"message": "保存成功", "char": char, "collected": collected, "total": total})


@font_collect_bp.route("/list", methods=["GET"])
def list_chars():
    chars = sorted(font_service.get_collected_chars())
    return jsonify({"chars": chars, "count": len(chars)})


@font_collect_bp.route("/delete/<char>", methods=["DELETE"])
def delete(char):
    if len(char) != 1:
        return jsonify({"error": "无效的汉字"}), 400
    success = font_service.delete_char(char)
    if success:
        return jsonify({"message": f"已删除 {char} 的采集数据"})
    return jsonify({"error": f"未找到 {char} 的采集数据"}), 404


@font_collect_bp.route("/coverage", methods=["POST"])
def coverage():
    data = request.get_json()
    if not data or "text" not in data:
        return jsonify({"error": "缺少必要参数"}), 400
    result = font_service.check_coverage(data["text"])
    return jsonify(result)
