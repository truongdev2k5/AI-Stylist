"""Loopback bridge for the v1.0 single-garment matting pipeline."""
import io
import json
import os
import re
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent
MAX_BYTES = 100 * 1024 * 1024
MAX_PIXELS = 100_000_000
ALLOWED = set(filter(None, os.environ.get("STYLIST_MATTING_ORIGINS", "").split(",")))
models = None


def allowed_origin(origin):
    return bool(origin and (re.fullmatch(r"http://(?:localhost|127\.0\.0\.1):\d+", origin) or origin in ALLOWED))


def process_image(data, target):
    global models
    # Heavy dependencies and weights are loaded only on the first request.
    import tach_nen as pipeline
    from PIL import Image, ImageOps
    from transformers import SegformerImageProcessor, SegformerForSemanticSegmentation
    from sam2.build_sam import build_sam2
    from sam2.sam2_image_predictor import SAM2ImagePredictor
    if models is None:
        folder = Path(os.environ.get("STYLIST_MATTING_MODELS", ROOT / "models"))
        parser_dir = Path(os.environ.get("STYLIST_MATTING_PARSER", folder / "parser"))
        sam_file = Path(os.environ.get("STYLIST_MATTING_SAM", folder / "sam2.1_hiera_large.pt"))
        if not (parser_dir / "config.json").is_file() or not sam_file.is_file():
            raise RuntimeError("Chưa cài mô hình. Chạy install.ps1 trong tools/matting.")
        pipeline.torch.set_num_threads(4)
        processor = SegformerImageProcessor.from_pretrained(str(parser_dir), local_files_only=True)
        parser = SegformerForSemanticSegmentation.from_pretrained(str(parser_dir), local_files_only=True).eval()
        sam = SAM2ImagePredictor(build_sam2("configs/sam2.1/sam2.1_hiera_l.yaml", str(sam_file), device="cpu"))
        models = processor, parser, sam
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > MAX_PIXELS:
            raise ValueError("Ảnh vượt quá 100 triệu pixel.")
        original = ImageOps.exif_transpose(source)
        original.thumbnail((2560, 2560), Image.Resampling.LANCZOS)
        original = original.convert("RGB")
    work = original.copy()
    work.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
    with pipeline.torch.inference_mode():
        mask, prob, category = pipeline.semantic_mask(work, *models, target)
    cutout = pipeline.core.matte(work, mask, prob, original, category, False)
    if target == "blazer":
        cutout = pipeline.remove_grey_inner(cutout)
    output = io.BytesIO()
    cutout.save(output, format="PNG")
    return output.getvalue()


class Handler(BaseHTTPRequestHandler):
    def valid_request(self):
        return self.headers.get("Host") in ("localhost:8765", "127.0.0.1:8765") and allowed_origin(self.headers.get("Origin"))

    def reply(self, status, data=b"", content_type="application/json"):
        self.send_response(status)
        if self.valid_request():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def error(self, status, message):
        self.reply(status, json.dumps({"error": message}, ensure_ascii=False).encode("utf-8"))

    def do_OPTIONS(self):
        self.reply(204 if self.valid_request() else 403)

    def do_GET(self):
        if self.headers.get("Host") not in ("localhost:8765", "127.0.0.1:8765") or self.path != "/health":
            return self.error(404, "Không tìm thấy dịch vụ.")
        self.reply(200, b'{"service":"ai-stylist-matting","version":1}')

    def do_POST(self):
        if not self.valid_request():
            return self.error(403, "Nguồn yêu cầu không được phép.")
        url = urlsplit(self.path)
        target = parse_qs(url.query).get("target", ["upper"])[0]
        if url.path not in ("/matting", "/analyze") or target not in ("auto", "upper", "blazer", "dress", "skirt", "pants"):
            return self.error(400, "Loại trang phục không hợp lệ.")
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if self.headers.get_content_type() != "application/octet-stream" or not 0 < size <= MAX_BYTES:
            return self.error(400, "Ảnh phải có dung lượng tối đa 100 MB.")
        try:
            data = self.rfile.read(size)
            if len(data) != size:
                raise ValueError("Ảnh tải lên chưa đầy đủ.")
            if url.path == "/analyze":
                from wardrobe_analysis import analyze_image
                result = analyze_image(data, target)
                self.reply(200, json.dumps(result, ensure_ascii=False).encode("utf-8"))
            else:
                if target == "auto":
                    from wardrobe_analysis import detect_target
                    target = detect_target(data)
                self.reply(200, process_image(data, target), "image/png")
        except Exception as exc:
            self.error(422, str(exc))

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    print("Tách nền v1.0 tại http://127.0.0.1:8765", flush=True)
    HTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
