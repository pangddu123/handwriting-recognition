from flask import Blueprint, jsonify, request

from backend.services.template_service import (
    create_template,
    delete_template,
    get_template,
    list_templates,
    render_template,
    update_template,
)

template_bp = Blueprint("template", __name__, url_prefix="/api/template")


@template_bp.route("/list", methods=["GET"])
def api_list_templates():
    templates = list_templates()
    return jsonify({"ok": True, "templates": templates})


@template_bp.route("/get/<name>", methods=["GET"])
def api_get_template(name):
    template = get_template(name)
    if template is None:
        return jsonify({"ok": False, "error": "模板不存在"}), 404
    return jsonify({"ok": True, "template": template})


@template_bp.route("/create", methods=["POST"])
def api_create_template():
    data = request.get_json()
    if not data or "name" not in data:
        return jsonify({"ok": False, "error": "缺少模板名称"}), 400
    template = create_template(data)
    if template is None:
        return jsonify({"ok": False, "error": "模板已存在"}), 409
    return jsonify({"ok": True, "template": template}), 201


@template_bp.route("/update/<name>", methods=["PUT"])
def api_update_template(name):
    data = request.get_json()
    if not data:
        return jsonify({"ok": False, "error": "缺少更新数据"}), 400
    template = update_template(name, data)
    if template is None:
        return jsonify({"ok": False, "error": "模板不存在"}), 404
    return jsonify({"ok": True, "template": template})


@template_bp.route("/delete/<name>", methods=["DELETE"])
def api_delete_template(name):
    success = delete_template(name)
    if not success:
        return jsonify({"ok": False, "error": "模板不存在"}), 404
    return jsonify({"ok": True})


@template_bp.route("/render", methods=["POST"])
def api_render_template():
    data = request.get_json()
    if not data or "template_name" not in data or "content" not in data:
        return jsonify({"ok": False, "error": "缺少模板名称或内容"}), 400
    result = render_template(data["template_name"], data["content"])
    if result is None:
        return jsonify({"ok": False, "error": "模板不存在"}), 404
    return jsonify({"ok": True, "result": result})
