export const styles = [
  "Tối giản",
  "Thanh lịch",
  "Năng động",
  "Nữ tính",
  "Cá tính",
  "Cổ điển",
];
export const purposes = {
  ranking: [
    "Cá nhân hóa gợi ý",
    "Dùng phong cách, phản hồi và lịch sử mặc để xếp hạng bộ phối.",
  ],
  images: [
    "Phân tích ảnh bằng AI",
    "Cho phép nhận diện trang phục bằng Gemini khi bạn chủ động yêu cầu và xác nhận gửi ảnh mẫu không có dữ liệu cá nhân. Bạn có thể tắt quyền bất cứ lúc nào.",
  ],
};
export type Purpose = keyof typeof purposes;
export type RequestKind = "export" | "delete";
export type Details = { name: string; styles: string[] };
export type Account = {
  details: Details;
  consents: {
    purpose: Purpose;
    granted: boolean;
    at: number;
    version: string;
  }[];
  requests: { kind: RequestKind; at: number }[];
};
export const defaults: Account = {
  details: { name: "Linh", styles: [] },
  consents: [],
  requests: [],
};
export const key = "ai-stylist.account.v1";
export function load(storageKey: string, fallback: Account): Account {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (
      typeof value?.details?.name === "string" &&
      Array.isArray(value.details.styles) &&
      Array.isArray(value.consents) &&
      Array.isArray(value.requests) &&
      value.consents.every((c: any) => typeof c?.granted === "boolean") &&
      value.requests.every((r: any) => Number.isFinite(r?.at))
    )
      return value;
  } catch {
    /* Storage may be disabled. */
  }
  return fallback;
}
export const allowed = (account: Account, purpose: Purpose) =>
  account.consents.find((c) => c.purpose === purpose)?.granted === true;
export const recent = (at: number | null, now: number) =>
  at !== null && now >= at && now - at <= 600000;
export const initial = (name: string) =>
  Array.from(name.trim().split(/\s+/).at(-1) || "L")[0].toUpperCase();
