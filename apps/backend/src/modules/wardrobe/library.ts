import { readFile } from "node:fs/promises";
import { z } from "zod";
import { categories } from "../../../../web/src/features/wardrobe/types/garment.ts";
import { fail } from "../../shared/core.ts";

export const libraryEntry = z.object({
  id: z.string().regex(/^(?:(?:male|female)-)?(ao|quan-vay|vay-lien|ao-khoac|giay|tui)-\d{3}$/),
  base: z.enum(categories),
  name: z.string().trim().min(1).max(160),
  color: z.string().trim().min(1).max(100),
  style: z.string().max(80),
  gender: z.enum(["male", "female", "unspecified"]).default("unspecified"),
  hasCutout: z.boolean().optional(),
});
export type LibraryEntry = z.infer<typeof libraryEntry>;
export interface LibraryPort {
  list(): Promise<LibraryEntry[]>;
  photo(id: string): Promise<Buffer>;
  cutout?(id: string): Promise<Buffer>;
}
const directory = new URL("../../../../../database/library/", import.meta.url);
export function fileLibrary(): LibraryPort {
  async function list() {
    const raw = await readFile(new URL("manifest.json", directory), "utf8");
    const entries = z.array(libraryEntry).parse(JSON.parse(raw));
    if (new Set(entries.map((e) => e.id)).size !== entries.length)
      throw Error("Duplicate library ID");
    return entries;
  }
  return {
    list,
    async photo(id) {
      if (!(await list()).some((e) => e.id === id)) fail(404, "Không tìm thấy ảnh mẫu.");
      return readFile(new URL(`assets/${id}.webp`, directory));
    },
    async cutout(id) {
      if (!(await list()).some((e) => e.id === id && e.hasCutout))
        fail(404, "Mẫu chưa có ảnh tách nền.");
      return readFile(new URL(`assets/${id}.cutout.webp`, directory));
    },
  };
}
