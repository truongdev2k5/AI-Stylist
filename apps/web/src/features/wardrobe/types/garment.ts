export const categories = [
  "Áo",
  "Quần / váy",
  "Váy liền",
  "Áo khoác",
  "Giày",
  "Túi",
] as const;
export const states = [
  "Sẵn sàng",
  "Đang giặt",
  "Đang mặc",
  "Tạm không dùng",
] as const;
export type Garment = {
  id: string;
  name: string;
  color: string;
  style: string;
  category: string;
  categoryId?: string;
  status: (typeof states)[number];
  version?: number;
  image?: string;
  /** Transparent image prepared for the camera, stored separately from the wardrobe photo. */
  tryOnImage?: string;
  tile?: number;
  favorite?: boolean;
  archived?: boolean;
  deletedAt?: string;
  blocked?: boolean;
  libraryId?: string;
  sourceLibraryId?: string;
  fromLibrary?: boolean;
};
export type View = "Tủ đồ" | "Yêu thích" | "Kho lưu trữ";

export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .trim();
}

export function inView(item: Garment, view: View) {
  if (item.deletedAt) return false;
  if (view === "Kho lưu trữ") return item.archived;
  return !item.archived && (view === "Tủ đồ" || item.favorite);
}
