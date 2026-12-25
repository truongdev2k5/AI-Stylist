"""Prepare transparent previews for single-product library photos using a local ONNX model.

Requires the matting environment and its best.onnx model. Never downloads a model.
Review the generated previews before publishing them.
"""
import argparse
import ast
import json
from pathlib import Path
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image
from scipy import ndimage as ndi
import instance_helpers as detector


def guided_alpha(rgb, mask):
    gray = np.asarray(rgb.convert("L"), dtype=np.float32) / 255
    alpha = ndi.gaussian_filter(mask.astype(np.float32), 1.1)
    radius = max(2, round(min(gray.shape) * .002))
    mean = lambda a: ndi.uniform_filter(a, size=2 * radius + 1, mode="reflect")
    mg, ma = mean(gray), mean(alpha)
    a = (mean(gray * alpha) - mg * ma) / (mean(gray * gray) - mg * mg + .0001)
    b = ma - a * mg
    result = np.clip(mean(a) * gray + mean(b), 0, 1)
    result[ndi.binary_erosion(mask, iterations=4)] = 1
    result[~ndi.binary_dilation(mask, iterations=5)] = 0
    return np.rint(result * 255).astype(np.uint8)


def clean_mask(mask):
    # Close small gaps in patterned fabric while preserving openings to the exterior.
    mask = ndi.binary_closing(mask, iterations=3)
    components, count = ndi.label(mask)
    if count:
        sizes = np.bincount(components.ravel())
        sizes[0] = 0
        mask &= sizes[components] >= max(25, sizes.max() * .001)
    holes = ndi.binary_fill_holes(mask) & ~mask
    labels, count = ndi.label(holes)
    if count:
        sizes = np.bincount(labels.ravel())
        mask |= holes & (sizes[labels] <= max(30, mask.sum() * .08))
    return mask


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--library", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--sam", required=True, type=Path)
    parser.add_argument("--vendor", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    if args.vendor:
        sys.path.insert(0, str(args.vendor))
    import torch
    from sam2.build_sam import build_sam2
    from sam2.sam2_image_predictor import SAM2ImagePredictor
    torch.set_num_threads(4)
    sam = SAM2ImagePredictor(build_sam2("configs/sam2.1/sam2.1_hiera_l.yaml", str(args.sam), device="cpu"))
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    session = ort.InferenceSession(str(args.model), sess_options=options, providers=["CPUExecutionProvider"])
    detector.session, detector.inp = session, session.get_inputs()[0]
    detector.height, detector.width = detector.inp.shape[2:4]
    detector.names = ast.literal_eval(session.get_modelmeta().custom_metadata_map["names"])
    allowed = {"Áo": range(0, 6), "Áo khoác": range(0, 6),
               "Quần / váy": range(6, 9), "Váy liền": range(9, 13)}
    report = []
    for entry in json.loads((args.library / "manifest.json").read_text(encoding="utf-8")):
        if entry.get("hasCutout") or entry["base"] not in allowed:
            continue
        name = entry["id"]
        with Image.open(args.library / "assets" / (name + ".webp")) as source:
            rgb = source.convert("RGB")
        candidates = [(mask, score) for mask, score, cls, _ in detector.predict(rgb)
                      if cls in allowed[entry["base"]] and .025 < mask.mean() < .90]
        score = max(candidates, key=lambda x: x[1])[1] if candidates else 0
        work = rgb.copy()
        work.thumbnail((640, 640), Image.Resampling.LANCZOS)
        w, h = work.size
        if candidates:
            prior = max(candidates, key=lambda x: x[1])[0]
            small = np.asarray(Image.fromarray(prior.astype("uint8")).resize(work.size, Image.Resampling.NEAREST)).astype(bool)
            distance = ndi.distance_transform_edt(small)
            y, x = np.unravel_index(distance.argmax(), distance.shape)
        else:
            small = None
            x, y = w // 2, h // 2
        with torch.inference_mode():
            sam.set_image(np.asarray(work).copy())
            masks, scores, _ = sam.predict(
                box=np.array([w*.03, h*.03, w*.97, h*.97]),
                point_coords=np.array([[x, y], [w*.02, h*.02], [w*.98, h*.02],
                                       [w*.02, h*.98], [w*.98, h*.98]]),
                point_labels=np.array([1, 0, 0, 0, 0]), multimask_output=True)
        def rank(mask):
            edge = np.concatenate([mask[0], mask[-1], mask[:, 0], mask[:, -1]]).mean()
            area = mask.mean()
            overlap = (mask & small).sum() / max(1, small.sum()) if small is not None else 1
            return 3 * edge + max(0, area - .58) * 4 + max(0, .06 - area) * 5 + (1 - overlap) - area * .12
        masks = np.asarray(masks) > 0
        chosen = min(masks, key=rank)
        if small is not None and (chosen & small).sum() / max(1, small.sum()) > .45:
            chosen = chosen | small
        chosen = clean_mask(chosen)
        mask = np.asarray(Image.fromarray(chosen.astype("uint8")).resize(rgb.size, Image.Resampling.NEAREST)).astype(bool)
        rgba = rgb.convert("RGBA")
        rgba.putalpha(Image.fromarray(guided_alpha(rgb, mask)))
        rgba.save(args.output / (name + ".cutout.webp"), "WEBP", quality=92, method=4)
        report.append({"id": name, "status": "processed", "confidence": round(float(score), 3)})
        print("Processed", name, flush=True)
    (args.output / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Processed", sum(r["status"] == "processed" for r in report), "of", len(report))


if __name__ == "__main__":
    main()
