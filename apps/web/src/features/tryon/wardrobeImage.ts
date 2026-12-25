import atlas from "../../assets/images/wardrobe.png";
import type { Garment } from "../wardrobe/types/garment";

export async function wardrobeImage(item: Garment): Promise<Blob> {
  if (item.image) {
    const response = await fetch(item.image);
    if (!response.ok) throw Error("Không đọc được ảnh trong tủ đồ.");
    return response.blob();
  }
  if (item.tile === undefined) throw Error("Món này chưa có ảnh.");
  const image = new Image();
  image.src = atlas;
  await image.decode();
  const width = image.naturalWidth / 4, height = image.naturalHeight / 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width); canvas.height = Math.round(height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Không đọc được ảnh mẫu.");
  ctx.drawImage(image, (item.tile % 4) * width, Math.floor(item.tile / 4) * height,
    width, height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(Error("Không đọc được ảnh mẫu.")), "image/png"));
}

export async function hasCutout(blob: Blob): Promise<boolean> {
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0, solid = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 16) clear++;
      if (pixels[i] > 220) solid++;
    }
    return clear >= pixels.length / 4 * .012 && solid >= pixels.length / 4 * .025;
  } finally { bitmap.close(); }
}
