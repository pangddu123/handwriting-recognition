import os
import uuid

import cv2
import numpy as np
from paddleocr import PaddleOCR

from backend.config import OCR_CONFIG

UPLOAD_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "ocr_uploads",
)

_ocr_engine = None


def _get_engine():
    global _ocr_engine
    if _ocr_engine is None:
        _ocr_engine = PaddleOCR(
            use_angle_cls=True,
            lang=OCR_CONFIG["lang"],
            use_gpu=OCR_CONFIG["use_gpu"],
            det_limit_side_len=OCR_CONFIG["det_limit_side_len"],
            det_db_thresh=OCR_CONFIG["det_db_thresh"],
            det_db_box_thresh=OCR_CONFIG["det_db_box_thresh"],
            show_log=False,
        )
    return _ocr_engine


def save_upload_file(file_storage):
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file_storage.filename)[1] or ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    file_storage.save(filepath)
    return filepath, filename


def detect_and_recognize(image_path):
    engine = _get_engine()
    result = engine.ocr(image_path, cls=True)

    img = cv2.imread(image_path)
    if img is None:
        return [], None

    img_height, img_width = img.shape[:2]

    chars = []
    if result and result[0]:
        for line in result[0]:
            box = line[0]
            text = line[1][0]
            confidence = line[1][1]

            x_min = int(min(p[0] for p in box))
            y_min = int(min(p[1] for p in box))
            x_max = int(max(p[0] for p in box))
            y_max = int(max(p[1] for p in box))

            padding = 3
            x_min = max(0, x_min - padding)
            y_min = max(0, y_min - padding)
            x_max = min(img_width, x_max + padding)
            y_max = min(img_height, y_max + padding)

            crop = img[y_min:y_max, x_min:x_max]

            chars.append({
                "text": text,
                "confidence": float(confidence),
                "box": [[int(p[0]), int(p[1])] for p in box],
                "rect": {"x": x_min, "y": y_min, "w": x_max - x_min, "h": y_max - y_min},
                "crop_shape": list(crop.shape) if crop.size > 0 else [0, 0, 0],
            })

    return chars, {"width": img_width, "height": img_height}


def crop_char_images(image_path, char_infos):
    img = cv2.imread(image_path)
    if img is None:
        return []

    img_height, img_width = img.shape[:2]
    crops = []

    for info in char_infos:
        rect = info["rect"]
        x, y, w, h = rect["x"], rect["y"], rect["w"], rect["h"]

        x = max(0, x)
        y = max(0, y)
        w = min(w, img_width - x)
        h = min(h, img_height - y)

        crop = img[y:y+h, x:x+w]
        if crop.size > 0:
            crops.append({
                "char": info["text"],
                "image": crop,
                "rect": rect,
            })

    return crops
