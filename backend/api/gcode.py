import os
import time

from flask import Blueprint, jsonify, request, send_file

from backend.services import gcode_generator, hardware_service, template_service

gcode_bp = Blueprint("gcode", __name__, url_prefix="/api/gcode")


@gcode_bp.route("/generate", methods=["POST"])
def generate():
    data = request.get_json()
    if not data:
        return jsonify({"error": "缺少请求数据"}), 400

    template_name = data.get("template_name")
    content = data.get("content")

    if not template_name or not content:
        return jsonify({"error": "缺少模板名称或内容"}), 400

    rendered = template_service.render_template(template_name, content)
    if rendered is None:
        return jsonify({"error": "模板不存在"}), 404

    hw_config = hardware_service.get_active_config()
    result = gcode_generator.generate_page_gcode(rendered["chars"], hw_config)

    timestamp = time.strftime("%Y%m%d_%H%M%S")
    filename = f"lesson_plan_{timestamp}.gcode"
    filepath = gcode_generator.save_gcode(result["gcode"], filename)

    return jsonify({
        "filename": filename,
        "filepath": filepath,
        "total_chars": result["total_chars"],
        "written_chars": result["written_chars"],
        "missing_chars": result["missing_chars"],
        "truncated_fields": rendered.get("truncated_fields", []),
        "gcode_preview": result["gcode"][:2000],
    })


@gcode_bp.route("/download/<filename>", methods=["GET"])
def download(filename):
    output_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "output",
    )
    filepath = os.path.join(output_dir, filename)
    if not os.path.exists(filepath):
        return jsonify({"error": "文件不存在"}), 404
    return send_file(filepath, as_attachment=True, download_name=filename)


@gcode_bp.route("/list", methods=["GET"])
def list_files():
    output_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "output",
    )
    os.makedirs(output_dir, exist_ok=True)
    files = []
    for fname in sorted(os.listdir(output_dir), reverse=True):
        if fname.endswith(".gcode"):
            fpath = os.path.join(output_dir, fname)
            size = os.path.getsize(fpath)
            size_str = f"{size / 1024:.1f}KB" if size < 1024 * 1024 else f"{size / 1024 / 1024:.1f}MB"
            files.append({"filename": fname, "size": size_str})
    return jsonify({"files": files})


@gcode_bp.route("/calibration", methods=["POST"])
def generate_calibration():
    hw_config = hardware_service.get_active_config()
    gcode = gcode_generator.generate_z_calibration_gcode(hw_config)
    filepath = gcode_generator.save_gcode(gcode, "z_calibration.gcode")
    return jsonify({
        "filepath": filepath,
        "gcode_preview": gcode[:2000],
    })


@gcode_bp.route("/preview", methods=["POST"])
def preview():
    data = request.get_json()
    if not data:
        return jsonify({"error": "缺少请求数据"}), 400

    template_name = data.get("template_name")
    content = data.get("content")

    if not template_name or not content:
        return jsonify({"error": "缺少模板名称或内容"}), 400

    rendered = template_service.render_template(template_name, content)
    if rendered is None:
        return jsonify({"error": "模板不存在"}), 404

    hw_config = hardware_service.get_active_config()
    result = gcode_generator.generate_page_gcode(rendered["chars"], hw_config)

    return jsonify({
        "total_chars": result["total_chars"],
        "written_chars": result["written_chars"],
        "missing_chars": result["missing_chars"],
        "chars": rendered["chars"],
        "truncated_fields": rendered.get("truncated_fields", []),
        "hardware": hw_config.get("name", "默认"),
    })


@gcode_bp.route("/batch_generate", methods=["POST"])
def batch_generate():
    data = request.get_json()
    if not data:
        return jsonify({"error": "缺少请求数据"}), 400

    template_name = data.get("template_name")
    pages = data.get("pages")

    if not template_name or not pages:
        return jsonify({"error": "缺少模板名称或页面数据"}), 400

    rendered_pages = template_service.render_batch(template_name, pages)
    if rendered_pages is None:
        return jsonify({"error": "模板不存在"}), 404

    hw_config = hardware_service.get_active_config()
    z_cal_name = data.get("z_calibration")
    z_calibration = None
    if z_cal_name:
        z_calibration = hardware_service.get_z_calibration(z_cal_name)

    all_chars = [rp["chars"] for rp in rendered_pages]
    all_truncated = []
    for rp in rendered_pages:
        all_truncated.extend(rp.get("truncated_fields", []))

    result = gcode_generator.generate_batch_gcode(
        all_chars, hw_config, z_calibration
    )

    timestamp = time.strftime("%Y%m%d_%H%M%S")
    filename = f"batch_{len(pages)}pages_{timestamp}.gcode"
    filepath = gcode_generator.save_gcode(result["gcode"], filename)

    return jsonify({
        "filename": filename,
        "filepath": filepath,
        "total_pages": result["total_pages"],
        "total_chars": result["total_chars"],
        "written_chars": result["written_chars"],
        "missing_chars": result["missing_chars"],
        "truncated_fields": list(set(all_truncated)),
        "per_page_stats": result["per_page_stats"],
        "gcode_preview": result["gcode"][:3000],
    })


@gcode_bp.route("/resume/<filename>", methods=["POST"])
def resume(filename):
    data = request.get_json() if request.is_json else {}
    start_page = data.get("start_page", 1) if data else 1

    output_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "output",
    )
    filepath = os.path.join(output_dir, filename)
    if not os.path.exists(filepath):
        return jsonify({"error": "文件不存在"}), 404

    with open(filepath, "r", encoding="utf-8") as f:
        gcode_content = f.read()

    result = gcode_generator.extract_page_from_batch(gcode_content, start_page)
    if result is None:
        return jsonify({"error": f"未找到第{start_page}页的数据"}), 404

    timestamp = time.strftime("%Y%m%d_%H%M%S")
    new_filename = f"resume_p{start_page}_{timestamp}.gcode"
    new_filepath = gcode_generator.save_gcode(result["gcode"], new_filename)

    return jsonify({
        "filename": new_filename,
        "filepath": new_filepath,
        "start_page": result["start_page"],
        "end_page": result["end_page"],
        "total_pages": result["total_pages"],
        "gcode_preview": result["gcode"][:3000],
    })
