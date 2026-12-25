import { scopedKey } from "../../../shared/session";
import type { Garment } from "../types/garment";

const seed: Garment[] = [
  {
    id: "1",
    name: "Sơ mi trắng công sở",
    category: "Áo",
    color: "Trắng",
    style: "Công sở, tối giản",
    status: "Sẵn sàng",
    tile: 0,
    favorite: true,
  },
  {
    id: "2",
    name: "Blazer màu be",
    category: "Áo khoác",
    color: "Be sáng",
    style: "Công sở, thanh lịch",
    status: "Sẵn sàng",
    tile: 1,
  },
  {
    id: "3",
    name: "Quần tây ống rộng",
    category: "Quần / váy",
    color: "Đen",
    style: "Công sở, cơ bản",
    status: "Sẵn sàng",
    tile: 2,
  },
  {
    id: "4",
    name: "Túi xách da nâu",
    category: "Túi",
    color: "Nâu",
    style: "Cổ điển",
    status: "Sẵn sàng",
    tile: 3,
    favorite: true,
  },
  {
    id: "5",
    name: "Sơ mi xanh nhạt",
    category: "Áo",
    color: "Xanh nhạt",
    style: "Thanh lịch",
    status: "Sẵn sàng",
    tile: 4,
  },
  {
    id: "6",
    name: "Chân váy chữ A",
    category: "Quần / váy",
    color: "Be",
    style: "Nữ tính, công sở",
    status: "Đang giặt",
    tile: 5,
  },
  {
    id: "7",
    name: "Váy liền xanh navy",
    category: "Váy liền",
    color: "Xanh navy",
    style: "Thanh lịch, họp",
    status: "Sẵn sàng",
    tile: 6,
    favorite: true,
  },
  {
    id: "8",
    name: "Loafer da nâu",
    category: "Giày",
    color: "Nâu đỏ",
    style: "Cổ điển",
    status: "Sẵn sàng",
    tile: 7,
  },
];
const key = "ai-stylist.demo.wardrobe.v1";
function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ai-stylist-wardrobe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspaces");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("Kho ảnh đang bị khóa."));
  });
}

async function readStored(id: string): Promise<Garment[] | undefined> {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("workspaces", "readonly");
      const request = tx.objectStore("workspaces").get(id);
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : undefined);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export const wardrobe = {
  load(id: string): Garment[] {
    try {
      const data = JSON.parse(
        localStorage.getItem(scopedKey(key, id)) ?? "null",
      );
      if (Array.isArray(data)) return data;
    } catch {
      /* The demo also works with browser storage disabled. */
    }
    return seed;
  },
  async loadStored(id: string): Promise<Garment[]> {
    if (typeof indexedDB === "undefined") return this.load(id);
    try { return await readStored(id) ?? this.load(id); }
    catch { return this.load(id); }
  },
  async save(items: Garment[], id: string) {
    if (typeof indexedDB === "undefined") {
      localStorage.setItem(scopedKey(key, id), JSON.stringify(items));
      return;
    }
    const db = await openStore();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("workspaces", "readwrite");
        tx.objectStore("workspaces").put(items, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? Error("Không lưu được tủ đồ."));
      });
    } finally { db.close(); }
  },
  defaults: () => seed,
};
