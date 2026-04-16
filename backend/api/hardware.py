import os

from flask import Blueprint, jsonify, request

from backend.services import hardware_service

hardware_bp = Blueprint("hardware", __name__, url_prefix="/api/hardware")


@hardware_bp.route("/list", methods=["GET"])
def list_configs():
    configs = hardware_service.list_configs()
    return jsonify({"configs": configs})


@hardware_bp.route("/get/<name>", methods=["GET"])
def get_config(name):
    config = hardware_service.get_config(name)
    if config is None:
        return jsonify({"error": "配置不存在"}), 404
    return jsonify(config)


@hardware_bp.route("/active", methods=["GET"])
def get_active():
    config = hardware_service.get_active_config()
    return jsonify(config)


@hardware_bp.route("/create", methods=["POST"])
def create_config():
    data = request.get_json()
    if not data or "name" not in data:
        return jsonify({"error": "缺少配置名称"}), 400
    result = hardware_service.create_config(data)
    if result is None:
        return jsonify({"error": "配置已存在"}), 409
    return jsonify(result), 201


@hardware_bp.route("/update/<name>", methods=["PUT"])
def update_config(name):
    data = request.get_json()
    if not data:
        return jsonify({"error": "缺少配置数据"}), 400
    result = hardware_service.update_config(name, data)
    if result is None:
        return jsonify({"error": "配置不存在"}), 404
    return jsonify(result)


@hardware_bp.route("/activate/<name>", methods=["POST"])
def activate_config(name):
    config = hardware_service.get_config(name)
    if config is None:
        return jsonify({"error": "配置不存在"}), 404
    hardware_service.activate_config(name)
    return jsonify({"message": "已激活", "active": name})


@hardware_bp.route("/delete/<name>", methods=["DELETE"])
def delete_config(name):
    success = hardware_service.delete_config(name)
    if not success:
        return jsonify({"error": "配置不存在"}), 404
    return jsonify({"message": "已删除"})


@hardware_bp.route("/z_calibration/save", methods=["POST"])
def save_z_calibration():
    data = request.get_json()
    if not data or "name" not in data or "corners" not in data:
        return jsonify({"error": "缺少校准名称或四角数据"}), 400
    corners = data["corners"]
    required = ["top_left", "top_right", "bottom_left", "bottom_right"]
    for key in required:
        if key not in corners:
            return jsonify({"error": f"缺少角落数据: {key}"}), 400
    result = hardware_service.save_z_calibration(data["name"], corners)
    return jsonify(result), 201


@hardware_bp.route("/z_calibration/<name>", methods=["GET"])
def get_z_calibration(name):
    calibration = hardware_service.get_z_calibration(name)
    if calibration is None:
        return jsonify({"error": "校准数据不存在"}), 404
    return jsonify(calibration)


@hardware_bp.route("/z_calibration/list", methods=["GET"])
def list_z_calibrations():
    calibrations = hardware_service.list_z_calibrations()
    return jsonify({"calibrations": calibrations})


@hardware_bp.route("/z_calibration/delete/<name>", methods=["DELETE"])
def delete_z_calibration(name):
    _ensure_hardware_data_dir()
    filepath = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "data", "hardware", f"z_calibration_{name}.json"
    )
    if not os.path.exists(filepath):
        return jsonify({"error": "校准数据不存在"}), 404
    os.remove(filepath)
    return jsonify({"message": "已删除"})


@hardware_bp.route("/z_calibration/measure_gcode", methods=["POST"])
def generate_measure_gcode():
    from backend.services import gcode_generator
    hw_config = hardware_service.get_active_config()
    gcode = gcode_generator.generate_corner_measure_gcode(hw_config)
    filepath = gcode_generator.save_gcode(gcode, "corner_measure.gcode")
    return jsonify({
        "filepath": filepath,
        "gcode_preview": gcode[:2000],
    })


def _ensure_hardware_data_dir():
    data_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "data", "hardware"
    )
    os.makedirs(data_dir, exist_ok=True)
