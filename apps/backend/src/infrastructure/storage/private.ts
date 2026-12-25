import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { fail, uuid } from "../../shared/core.ts";
export interface StoragePort {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}
export function localPrivate(folder: string): StoragePort {
  const path = (key: string) => join(folder, uuid.parse(key) + ".webp");
  return {
    async put(key, data) {
      await mkdir(folder, { recursive: true, mode: 0o700 });
      await writeFile(path(key), data, { flag: "wx", mode: 0o600 });
    },
    get: (key) => readFile(path(key)),
    remove: (key) => unlink(path(key)),
  };
}
export async function decodePhoto(value: string) {
  const match = /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+=*)$/.exec(
    value,
  );
  if (!match) fail(400, "Ảnh không hợp lệ.");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 1048576) fail(400, "Ảnh vượt quá 1 MB.");
  try {
    const image = sharp(bytes, {
      limitInputPixels: 16000000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if (meta.format !== match[1] || (meta.pages ?? 1) > 1) throw Error();
    return await image
      .rotate()
      .resize({
        width: 1800,
        height: 1800,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp()
      .toBuffer();
  } catch {
    fail(400, "Không đọc được ảnh.");
  }
}

export async function decodeCutout(value: string) {
  const bytes = await decodePhoto(value);
  const image = sharp(bytes);
  const meta = await image.metadata();
  if (!meta.hasAlpha) fail(400, "Ảnh thử đồ phải được tách nền.");
  const { channels } = await image.stats();
  if (!channels[3] || channels[3].min >= 16 || channels[3].max <= 220)
    fail(400, "Ảnh thử đồ phải có nền trong suốt.");
  return bytes;
}
