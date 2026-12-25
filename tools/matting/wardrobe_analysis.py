"""Local suggestions for the wardrobe form using the installed garment detector."""
import ast
import io
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
detector_ready = False

LABELS = {
    "short_sleeve_top": ("Áo", "Áo ngắn tay"),
    "long_sleeve_top": ("Áo", "Áo dài tay"),
    "short_sleeve_outwear": ("Áo khoác", "Áo khoác ngắn tay"),
    "long_sleeve_outwear": ("Áo khoác", "Áo khoác dài tay"),
    "vest": ("Áo", "Áo không tay"),
    "sling": ("Áo", "Áo hai dây"),
    "shorts": ("Quần / váy", "Quần shorts"),
    "trousers": ("Quần / váy", "Quần dài"),
    "skirt": ("Quần / váy", "Chân váy"),
    "short_sleeve_dress": ("Váy liền", "Váy ngắn tay"),
    "long_sleeve_dress": ("Váy liền", "Váy dài tay"),
    "vest_dress": ("Váy liền", "Váy không tay"),
    "sling_dress": ("Váy liền", "Váy hai dây"),
}
FALLBACK = {
    "auto": ("Áo", "Áo"),
    "upper": ("Áo", "Áo"),
    "blazer": ("Áo khoác", "Áo khoác"),
    "dress": ("Váy liền", "Váy liền"),
    "skirt": ("Quần / váy", "Chân váy"),
    "pants": ("Quần / váy", "Quần"),
}

TARGETS = {
    "short_sleeve_top": "upper", "long_sleeve_top": "upper", "vest": "upper", "sling": "upper",
    "short_sleeve_outwear": "blazer", "long_sleeve_outwear": "blazer",
    "shorts": "pants", "trousers": "pants", "skirt": "skirt",
    "short_sleeve_dress": "dress", "long_sleeve_dress": "dress",
    "vest_dress": "dress", "sling_dress": "dress",
}


def detect_label(image):
    from PIL import Image
    global detector_ready
    import onnxruntime as ort
    import instance_helpers as detector
    if not detector_ready:
        folder = Path(os.environ.get("STYLIST_MATTING_MODELS", ROOT / "models"))
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        detector.session = ort.InferenceSession(str(folder / "best.onnx"), sess_options=options, providers=["CPUExecutionProvider"])
        detector.inp = detector.session.get_inputs()[0]
        detector.height, detector.width = detector.inp.shape[2:4]
        detector.names = ast.literal_eval(detector.session.get_modelmeta().custom_metadata_map["names"])
        detector_ready = True
    rgba = image.convert("RGBA")
    background = Image.new("RGBA", rgba.size, (210, 210, 210, 255))
    background.alpha_composite(rgba)
    rgb = background.convert("RGB")
    rgb.thumbnail((1200, 1200))
    for _, score, cls, _ in detector.predict(rgb):
        label = detector.names.get(cls) if isinstance(detector.names, dict) else detector.names[cls]
        if score >= .30 and label in LABELS:
            yield label


def detect_target(data):
    from PIL import Image, ImageOps
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > 100_000_000:
            raise ValueError("Ảnh vượt quá 100 triệu pixel.")
        image = ImageOps.exif_transpose(source)
        try:
            label = next(detect_label(image), None)
        except Exception as exc:
            raise ValueError("Chưa nhận diện được loại đồ. Hãy chọn loại trong Tùy chỉnh xử lý ảnh.") from exc
    if not label:
        raise ValueError("Chưa nhận diện được loại đồ. Hãy chọn loại trong Tùy chỉnh xử lý ảnh.")
    return TARGETS[label]


def dominant_color(rgba):
    import numpy as np
    from PIL import Image
    # Sample only the opaque garment. Transparent padding must not count as black.
    small = rgba.copy()
    small.thumbnail((240, 240))
    pixels = np.asarray(small)
    mask = pixels[:, :, 3] >= 200
    if not mask.any():
        return ""
    hsv = np.asarray(small.convert("RGB").convert("HSV"))[mask].astype(float)
    h, s, v = hsv.T
    # Pillow HSV channels use 0..255.
    hue = h * 360 / 255
    sat, val = s / 255, v / 255
    buckets = {
        "Đen": val < .20,
        "Trắng": (val >= .78) & (sat < .15),
        "Xám": (val >= .20) & (sat < .18) & (val < .78),
        "Be": (hue >= 25) & (hue < 65) & (sat >= .15) & (sat < .48) & (val >= .65),
        "Nâu": (hue >= 12) & (hue < 55) & (sat >= .18) & (val < .65),
        "Đỏ": ((hue < 16) | (hue >= 345)) & (sat >= .18) & (val >= .20),
        "Cam": (hue >= 16) & (hue < 42) & (sat >= .48) & (val >= .20),
        "Vàng": (hue >= 42) & (hue < 70) & (sat >= .38) & (val >= .20),
        "Xanh lá": (hue >= 70) & (hue < 170) & (sat >= .18) & (val >= .20),
        "Xanh dương": (hue >= 170) & (hue < 255) & (sat >= .18) & (val >= .20),
        "Tím": (hue >= 255) & (hue < 315) & (sat >= .18) & (val >= .20),
        "Hồng": (hue >= 315) & (hue < 345) & (sat >= .18) & (val >= .20),
    }
    counts = {name: int(values.sum()) for name, values in buckets.items()}
    return max(counts, key=counts.get) if max(counts.values()) else "Xám"


def analyze_image(data, target):
    from PIL import Image, ImageOps
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > 100_000_000:
            raise ValueError("Ảnh vượt quá 100 triệu pixel.")
        image = ImageOps.exif_transpose(source).convert("RGBA")
    color = dominant_color(image)
    category, name = FALLBACK[target]
    # A generic suggestion remains useful when the detector cannot identify a garment.
    try:
        for label in detect_label(image):
            if label in LABELS:
                detected_category, detected_name = LABELS[label]
                if target == "auto":
                    category, name = detected_category, detected_name
                    break
                if target == "skirt" and label != "skirt":
                    continue
                if target == "pants" and label not in ("shorts", "trousers"):
                    continue
                # Explicit target selections take precedence over conflicting detections.
                if (target == "upper" and detected_category in ("Áo", "Áo khoác")) or detected_category == category:
                    category, name = detected_category, detected_name
                    break
    except Exception:
        # ONNX Runtime exposes its own exception types when weights are unavailable.
        pass
    return {"name": f"{name} {color.lower()}" if color else name,
            "category": category, "color": color, "style": ""}
