import { useLayoutEffect, useMemo, useRef } from "react";
import type { PoseFrame } from "./pose-data";
import type { BodyMap, P } from "./mapping";
import { drawPatch } from "./mesh";

const mix = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const move = (a: P, d: P, t: number): P => ({ x: a.x + d.x * t, y: a.y + d.y * t });
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export function OnePieceOverlay({ frame, map, image, mirror, kind }: {
  frame: PoseFrame; map: BodyMap; image: HTMLImageElement; mirror: boolean; kind: "skirt" | "dress";
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || !canvas.width || !canvas.height) return null;
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let l = canvas.width, r = -1, top = canvas.height, bottom = -1;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3] < 48) continue;
      l = Math.min(l, x); r = Math.max(r, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return r > l && bottom > top ? { canvas, l, top, w: r - l + 1, h: bottom - top + 1 } : null;
  }, [image]);
  useLayoutEffect(() => {
    const canvas = ref.current, axes = map.data?.axes;
    if (!canvas || !axes || !texture) return;
    canvas.width = frame.source.width; canvas.height = frame.source.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { shoulder, hip, across, hipAxis, down, spanPx, hipPx, torsoPx } = axes;
    const dress = kind === "dress";
    const start = dress ? move(shoulder, down, -.09 * spanPx) : move(hip, down, -.08 * torsoPx);
    const width = dress ? Math.max(spanPx * 1.28, hipPx * 1.3) : hipPx * 1.35;
    const length = clamp(width * texture.h / texture.w, torsoPx * (dress ? 1.12 : .45), torsoPx * (dress ? 2.65 : 1.65));
    const edge = (t: number, u: number): P => {
      const distance = length * t;
      const toHip = Math.min(1, distance / Math.max(1, torsoPx));
      const axis = dress ? mix(across, hipAxis, toHip) : hipAxis;
      const norm = Math.hypot(axis.x, axis.y) || 1;
      const center = dress
        ? distance < torsoPx ? mix(start, hip, toHip) : move(hip, down, distance - torsoPx)
        : move(start, down, distance);
      return move(center, { x: axis.x / norm, y: axis.y / norm }, (u - .5) * width);
    };
    ctx.save();
    if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) {
      const a = y / 16, b = (y + 1) / 16, l = x / 4, r = (x + 1) / 4;
      const source = (u: number, v: number) => ({ x: texture.l + u * texture.w, y: texture.top + v * texture.h });
      drawPatch(ctx, texture.canvas, {
        src: [source(l, a), source(r, a), source(r, b), source(l, b)],
        dst: [edge(a, l), edge(a, r), edge(b, r), edge(b, l)],
      });
    }
    ctx.restore();
  }, [frame, map, texture, mirror, kind]);
  return <canvas ref={ref} className="pose-canvas" aria-label="Váy theo cơ thể" />;
}
