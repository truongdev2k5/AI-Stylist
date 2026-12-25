import type { Entry } from "../../../shared/catalog";

type LibraryRecord = {
  id: string; base: string; name: string; color: string; style: string;
  gender: "male" | "female" | "unspecified"; hasCutout?: boolean;
};
export type LibrarySample = Omit<LibraryRecord, "base"> & {
  category: string; image: string; cutoutImage?: string;
};

const manifests = import.meta.glob<LibraryRecord[]>("../../../../../../database/library/manifest.json", {
  eager: true, import: "default",
});
const photos = import.meta.glob<string>("../../../../../../database/library/assets/*.webp", {
  eager: true, import: "default", query: "?url",
});
const records = Object.values(manifests)[0] ?? [];
const urls = new Map(Object.entries(photos).map(([path, url]) => [path.split("/").at(-1), url]));

export function demoLibrary(categories: Entry[]): LibrarySample[] {
  return records.flatMap(entry => {
    const category = categories.find(c => c.active && c.base === entry.base);
    const image = urls.get(entry.id + ".webp");
    if (!category || !image) return [];
    return [{ ...entry, category: category.id, image,
      cutoutImage: entry.hasCutout ? urls.get(entry.id + ".cutout.webp") : undefined }];
  });
}

export async function libraryPhotoData(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw Error("Không đọc được ảnh thư viện.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Không đọc được ảnh thư viện."));
    reader.readAsDataURL(blob);
  });
}
