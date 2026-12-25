export const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
export const MAX_SOURCE_PIXELS = 100_000_000;
const MAX_SAVED_BYTES = 5 * 1024 * 1024;
const formats = ["image/jpeg", "image/png", "image/webp"];

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.readAsDataURL(blob);
  });
}

export function validatePhoto(file: File) {
  if (!formats.includes(file.type) || file.size > MAX_SOURCE_BYTES)
    throw Error("Chọn ảnh JPG, PNG hoặc WebP tối đa 100 MB.");
}

async function bitmapFor(file: File) {
  validatePhoto(file);
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw Error("Không giải mã được ảnh. Hãy kiểm tra định dạng hoặc thử ảnh khác."); }
  if (bitmap.width * bitmap.height > MAX_SOURCE_PIXELS) {
    bitmap.close();
    throw Error("Ảnh vượt quá 100 triệu pixel. Hãy giảm kích thước ảnh.");
  }
  return bitmap;
}

async function encode(bitmap: ImageBitmap, side: number, limit: number): Promise<Blob> {
  for (const dimension of [side, Math.round(side * .8), Math.round(side * .6)]) {
    const scale = Math.min(1, dimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Không thể xử lý ảnh.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [.94, .85, .72, .55]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
      if (blob?.type === "image/webp" && blob.size <= limit) return blob;
    }
  }
  throw Error("Không thể nén ảnh để lưu. Hãy thử ảnh khác.");
}

// Keep inference memory bounded even when the original is a high-resolution photo.
export async function prepareForMatting(file: File, side = 2048): Promise<File> {
  const bitmap = await bitmapFor(file);
  try {
    if (Math.max(bitmap.width, bitmap.height) <= side && file.size <= 10 * 1024 * 1024) return file;
    const blob = await encode(bitmap, side, 10 * 1024 * 1024);
    return new File([blob], "matting.webp", { type: blob.type });
  } finally { bitmap.close(); }
}

export async function preparePhoto(file: File): Promise<string> {
  const bitmap = await bitmapFor(file);
  try {
    if (file.size <= MAX_SAVED_BYTES && Math.max(bitmap.width, bitmap.height) <= 2560)
      return await dataUrl(file);
    return await dataUrl(await encode(bitmap, 2560, MAX_SAVED_BYTES));
  } finally { bitmap.close(); }
}
