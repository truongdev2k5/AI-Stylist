import { online, api } from "./api";
import { useSyncExternalStore, useMemo } from "react";
import { categories, normalize } from "../features/wardrobe/types/garment";
import { occasions } from "../features/recommendation/services/outfits";
import { restoreSession } from "./session";
import { adminDemo } from "./access";

export const bases = { category: categories, occasion: occasions };
export type Kind = keyof typeof bases;
export type Entry = { id: string; name: string; base: string; active: boolean };
type Catalog = Record<Kind, Entry[]>;
const key = "ai-stylist.catalog.v1";
function defaults(kind: Kind) {
  return bases[kind].map((name) => ({
    name,
    id: name,
    base: name,
    active: true,
  }));
}
function parse(raw: string | null): Catalog {
  if (raw) return JSON.parse(raw);
  return { category: defaults("category"), occasion: defaults("occasion") };
}
let remote: string | null = null;
export async function refreshCatalog() {
  remote = JSON.stringify(await api("catalog"));
  window.dispatchEvent(new Event(key));
}
function snapshot() {
  if (online) return remote;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(key, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(key, update);
  };
}
export function useCatalog() {
  const raw = useSyncExternalStore(subscribe, snapshot);
  return useMemo(() => parse(raw), [raw]);
}
export function label(entries: Entry[], id: string) {
  return entries.find((e) => e.id === id)?.name ?? id;
}
export async function saveEntry(
  kind: Kind,
  original: Entry | undefined,
  draft: Entry,
) {
  if (online) {
    remote = JSON.stringify(await api("catalog", { kind, original, draft }));
    window.dispatchEvent(new Event(key));
    return;
  }
  if (restoreSession()?.id !== adminDemo.id)
    throw new Error("Cần đăng nhập lại bằng tài khoản quản trị.");
  const catalog = parse(localStorage.getItem(key));
  const list = catalog[kind];
  const name = draft.name.trim().replace(/\s+/g, " ");
  if (!name || name.length > 40 || normalize(name) === "tat ca")
    throw new Error("Nhập tên từ 1 đến 40 ký tự, khác “Tất cả”.");
  if (!bases[kind].some((base) => base === draft.base))
    throw new Error("Chọn nhóm phối đồ hợp lệ.");
  if (
    original &&
    JSON.stringify(list.find((e) => e.id === original.id)) !==
      JSON.stringify(original)
  )
    throw new Error("Dữ liệu đã thay đổi. Hãy đóng và mở lại mục này.");
  if (
    list.some(
      (e) => e.id !== original?.id && normalize(e.name) === normalize(name),
    )
  )
    throw new Error("Tên này đã tồn tại trong danh mục.");
  const next = { ...draft, name, id: original?.id ?? crypto.randomUUID() };
  catalog[kind] = original
    ? list.map((e) => (e.id === original.id ? next : e))
    : [...list, next];
  localStorage.setItem(key, JSON.stringify(catalog));
  window.dispatchEvent(new Event(key));
}
