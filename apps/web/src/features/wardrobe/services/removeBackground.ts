import { preparePhoto } from "./preparePhoto";

// The model is loaded on demand and is cached by the browser where supported.
export async function removeBackground(file: File): Promise<string> {
  const source = await preparePhoto(file);
  const { pipeline } = await import("@huggingface/transformers");
  const segment = await pipeline("background-removal", "onnx-community/ormbg-ONNX", { dtype: "q8" });
  const result = await segment(source);
  const image = Array.isArray(result) ? result[0] : result;
  const transparent = image.toCanvas() as HTMLCanvasElement;
  const canvas = document.createElement("canvas");
  canvas.width = transparent.width;
  canvas.height = transparent.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Không thể tạo ảnh xem trước.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(transparent, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob) throw new Error("Không thể tạo ảnh đã xử lý.");
  return preparePhoto(new File([blob], "processed.webp", { type: "image/webp" }));
}
