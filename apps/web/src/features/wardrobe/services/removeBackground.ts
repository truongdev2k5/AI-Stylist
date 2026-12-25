import { preparePhoto, prepareForMatting } from "./preparePhoto";
import { hasCutout } from "./wardrobeImage";

export type MattingTarget = "auto" | "upper" | "blazer" | "dress" | "skirt" | "pants";

export async function removeBackgroundAuto(file: File, target: MattingTarget, brightness = 100, sharpness = 0): Promise<string> {
  const prepared = await prepareForMatting(file);
  if (await hasCutout(prepared)) {
    const bitmap = await createImageBitmap(prepared);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width; canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("Không thể xử lý ảnh.");
      ctx.drawImage(bitmap, 0, 0);
      return await finishPhoto(canvas, brightness, sharpness, 0);
    } finally { bitmap.close(); }
  }
  try {
    return await removeBackgroundV1(prepared, target, brightness, sharpness);
  } catch (error) {
    // The optional local service may be absent in a fresh demo installation.
    if (!(error instanceof Error) || !error.message.startsWith("Chưa kết nối được dịch vụ")) throw error;
    return removeBackground(prepared, brightness, sharpness, 0);
  }
}

export async function removeBackgroundV1(file: File, target: MattingTarget, brightness = 100, sharpness = 0): Promise<string> {
  const prepared = await prepareForMatting(file);
  let response: Response;
  try {
    response = await fetch("http://127.0.0.1:8765/matting?target=" + target, {
      method: "POST", headers: { "Content-Type": "application/octet-stream" },
      body: prepared, signal: AbortSignal.timeout(600000),
    });
  } catch {
    throw Error("Chưa kết nối được dịch vụ tách nền v1.0. Hãy chạy tools/matting/server.py theo hướng dẫn dự án.");
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw Error(detail?.error ?? "Dịch vụ tách nền v1.0 gặp lỗi.");
  }
  const bitmap = await createImageBitmap(await response.blob());
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Không thể xử lý ảnh.");
    ctx.drawImage(bitmap, 0, 0);
    return await finishPhoto(canvas, brightness, sharpness, 0);
  } finally { bitmap.close(); }
}

// Reuse one WASM session across photos to avoid accumulating model allocations.
async function loadBrowserSegment() {
  const { pipeline } = await import("@huggingface/transformers");
  return pipeline("background-removal", "Xenova/modnet", { dtype: "fp32", device: "wasm" });
}
let browserSegment: ReturnType<typeof loadBrowserSegment> | undefined;

// The model is loaded on demand and cached by the browser where supported.
export async function removeBackground(file: File, brightness = 100, sharpness = 0, cut = 10): Promise<string> {
  const prepared = await prepareForMatting(file, 1600);
  const source = await preparePhoto(prepared);
  let segment: Awaited<ReturnType<typeof loadBrowserSegment>>;
  try {
    browserSegment ??= loadBrowserSegment();
    segment = await browserSegment;
  } catch (error) {
    browserSegment = undefined;
    console.error("Không tải được mô hình tách nền", error);
    throw new Error("Không tải được mô hình tách nền. Kiểm tra kết nối mạng và thử lại, hoặc dùng dịch vụ trên máy.");
  }
  let result;
  try {
    result = await segment(source);
  } catch (error) {
    console.warn("Thử lại mô hình với ảnh 1024 px", error);
    try {
      result = await segment(await preparePhoto(await prepareForMatting(prepared, 1024)));
    } catch (retryError) {
      browserSegment = undefined;
      await segment.dispose().catch(() => {});
      console.error("Lỗi xử lý ảnh bằng MODNet", retryError);
      throw new Error("Trình duyệt không đủ tài nguyên hoặc không xử lý được ảnh. Hãy đóng bớt tab, thử lại hoặc dùng tách nền trên máy.");
    }
  }
  const image = Array.isArray(result) ? result[0] : result;
  const transparent = image.toCanvas() as HTMLCanvasElement;
  return finishPhoto(transparent, brightness, sharpness, cut);
}

async function finishPhoto(transparent: HTMLCanvasElement, brightness: number, sharpness: number, cut: number): Promise<string> {
  const layer = document.createElement("canvas");
  layer.width = transparent.width;
  layer.height = transparent.height;
  const layerContext = layer.getContext("2d");
  if (!layerContext) throw new Error("Không thể xử lý ảnh.");
  layerContext.drawImage(transparent, 0, 0);
  const pixels = layerContext.getImageData(0, 0, layer.width, layer.height);
  const original = new Uint8ClampedArray(pixels.data);
  const amount = Math.max(0, Math.min(sharpness, 50)) / 100;
  const light = Math.max(80, Math.min(brightness, 150)) / 100;
  const threshold = Math.max(0, Math.min(cut, 90)) / 100 * 255;
  for (let y = 0; y < layer.height; y++) for (let x = 0; x < layer.width; x++) {
    const p = (y * layer.width + x) * 4;
    if (!original[p + 3]) continue;
    // Giảm vùng nền mờ; giữ cạnh chuyển tiếp nhẹ để tránh viền răng cưa.
    pixels.data[p + 3] = Math.max(0, Math.min(255, (original[p + 3] - threshold) * 255 / 32));
    for (let c = 0; c < 3; c++) {
      let value = original[p + c];
      if (amount && x > 0 && y > 0 && x < layer.width - 1 && y < layer.height - 1) {
        const left = p - 4, right = p + 4, above = p - layer.width * 4, below = p + layer.width * 4;
        const neighbor = (n: number) => original[n + 3] > 240 ? original[n + c] : value;
        value += amount * (4 * value - neighbor(left) - neighbor(right) - neighbor(above) - neighbor(below));
      }
      pixels.data[p + c] = Math.max(0, Math.min(255, value * light));
    }
  }
  layerContext.putImageData(pixels, 0, 0);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.max(transparent.width, transparent.height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Không thể tạo ảnh xem trước.");
  // Keep the alpha channel for the Camera 2D overlay.
  context.drawImage(layer, (canvas.width - layer.width) / 2, (canvas.height - layer.height) / 2);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob) throw new Error("Không thể tạo ảnh đã xử lý.");
  return preparePhoto(new File([blob], "processed.webp", { type: "image/webp" }));
}
