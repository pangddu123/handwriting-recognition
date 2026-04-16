import os

from flask import Flask, render_template

from backend.api.font_collect import font_collect_bp as font_bp
from backend.api.gcode import gcode_bp
from backend.api.hardware import hardware_bp
from backend.api.ocr import ocr_bp
from backend.api.template import template_bp
from backend.config import DEFAULT_PORT


def create_app():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    app = Flask(
        __name__,
        template_folder=os.path.join(base_dir, "frontend", "templates"),
        static_folder=os.path.join(base_dir, "frontend", "static"),
    )

    app.config.from_object("backend.config")

    app.register_blueprint(font_bp)
    app.register_blueprint(template_bp)
    app.register_blueprint(hardware_bp)
    app.register_blueprint(gcode_bp)
    app.register_blueprint(ocr_bp)

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/collect")
    def collect():
        return render_template("collect.html")

    @app.route("/template")
    def template_editor():
        return render_template("template_editor.html")

    @app.route("/hardware")
    def hardware_config():
        return render_template("hardware.html")

    @app.route("/writer")
    def writer():
        return render_template("writer.html")

    @app.route("/ocr_collect")
    def ocr_collect():
        return render_template("ocr_collect.html")

    @app.route("/batch_writer")
    def batch_writer():
        return render_template("batch_writer.html")

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=DEFAULT_PORT, debug=True)
