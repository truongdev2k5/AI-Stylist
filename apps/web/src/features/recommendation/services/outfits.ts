import { normalize, type Garment } from "../../wardrobe/types/garment.ts";

export const occasions = ["Đi làm", "Đi chơi", "Hẹn hò", "Dự tiệc"] as const;
export type Occasion = (typeof occasions)[number];
export const directions = [
  "Tự do", "Ưu tiên váy liền", "Thêm áo khoác", "Không dùng túi", "Chỉ áo và quần / váy",
] as const;
export type Direction = (typeof directions)[number];
export const requirementOptions = [
  ["dress", "Ưu tiên váy liền"],
  ["separates", "Ưu tiên áo + quần/váy"],
  ["coat", "Thêm áo khoác"],
  ["shoes", "Thêm giày"],
  ["bag", "Thêm túi"],
  ["noCoat", "Không dùng áo khoác"],
  ["noShoes", "Không dùng giày"],
  ["noBag", "Không dùng túi"],
  ["favorite", "Ưu tiên món yêu thích"],
  ["personal", "Ưu tiên phong cách cá nhân"],
  ["colorMatch", "Ưu tiên phối cùng màu"],
  ["colorHarmony", "Ưu tiên phối màu hài hòa"],
] as const;
export type Requirement = (typeof requirementOptions)[number][0];
export type Requirements = Partial<Record<Requirement, boolean>> & {
  excludedCategories?: string[];
};
type CategoryChoice = { id: string; name: string; base: string; active: boolean };
const aliases: Record<string, Requirement> = {
  "khong giay": "noShoes",
  "khong mang giay": "noShoes",
  "khong dung giay": "noShoes",
  "bo giay": "noShoes",
  "them giay": "shoes",
  "co giay": "shoes",
  "khong tui": "noBag",
  "khong dung tui": "noBag",
  "them tui": "bag",
  "khong ao khoac": "noCoat",
  "khong dung ao khoac": "noCoat",
  "them ao khoac": "coat",
  "vay lien": "dress",
  "uu tien vay lien": "dress",
};
export function parseRequirements(text: string, categories?: CategoryChoice[]) {
  const keys: Requirement[] = [];
  const unknown: string[] = [];
  const excludedCategories: string[] = [];
  for (const part of text.split(/[,;\n]+|\s+và\s+(?=không\s)/iu).map((s) => s.trim()).filter(Boolean)) {
    const normalized = normalize(part);
    const exclusion = normalized.match(/^khong (?:dung |mang |mac |chon )?(.+)$/);
    if (categories && exclusion) {
      const name = exclusion[1];
      const active = categories.filter((c) => c.active);
      let matches = active.filter((c) => normalize(c.base) === name);
      if (!matches.length) matches = active.filter((c) => normalize(c.name) === name);
      if (!matches.length && name === "vay")
        matches = active.filter((c) => ["vay lien", "quan / vay"].includes(normalize(c.base)));
      if (matches.length) {
        excludedCategories.push(...matches.map((c) => c.id));
        continue;
      }
      unknown.push(part);
      continue;
    }
    const key = aliases[normalized] ??
      requirementOptions.find(([, label]) => normalize(label) === normalized)?.[0];
    if (key) keys.push(key);
    else unknown.push(part);
  }
  return { keys, unknown, ...(categories ? { excludedCategories: [...new Set(excludedCategories)] } : {}) };
}
export function excludeCategory(current: Requirements, id: string, excluded: boolean): Requirements {
  const ids = new Set(current.excludedCategories ?? []);
  if (excluded) ids.add(id);
  else ids.delete(id);
  return { ...current, excludedCategories: [...ids] };
}
const categoryPreferences: Record<string, Requirement> = {
  "ao khoac": "coat", "giay": "shoes", "tui": "bag", "vay lien": "dress",
};
export function setCategoryExclusion(current: Requirements, category: CategoryChoice, excluded: boolean) {
  const next = excludeCategory(current, category.id, excluded);
  const preference = categoryPreferences[normalize(category.base)];
  if (excluded && preference) delete next[preference];
  return next;
}
export function toggleCatalogRequirement(current: Requirements, key: Requirement, categories: CategoryChoice[]) {
  const next = toggleRequirement(current, key);
  if (next[key]) {
    const base = Object.keys(categoryPreferences).find((b) => categoryPreferences[b] === key);
    if (base) next.excludedCategories = (next.excludedCategories ?? []).filter((id) =>
      !categories.some((c) => c.id === id && normalize(c.base) === base));
  }
  return next;
}
const conflicts: Partial<Record<Requirement, Requirement>> = {
  dress: "separates", separates: "dress", coat: "noCoat", noCoat: "coat",
  shoes: "noShoes", noShoes: "shoes", bag: "noBag", noBag: "bag",
};
export function toggleRequirement(current: Requirements, key: Requirement): Requirements {
  const next = { ...current, [key]: !current[key] };
  const opposite = conflicts[key];
  if (next[key] && opposite) delete next[opposite];
  return next;
}
function requirementsOf(input: Requirements | Direction): Requirements {
  if (typeof input !== "string") return input;
  switch (input) {
    case "Ưu tiên váy liền": return { dress: true };
    case "Thêm áo khoác": return { coat: true };
    case "Không dùng túi": return { noBag: true };
    case "Chỉ áo và quần / váy": return { separates: true, noCoat: true, noShoes: true, noBag: true };
    default: return {};
  }
}
export type Outfit = Garment[];
type Candidate = Garment & {
  preferredStyles?: string[];
  signals?: Record<string, number>;
};
function preference(item: Candidate, occasion: string) {
  const score = item.signals?.[occasion + "/" + item.id] ?? 0;
  const bonus = item.preferredStyles?.some((s) => normalize(item.style).includes(normalize(s))) ? 0.25 : 0;
  return Math.max(-1, Math.min(1, score / 2 + bonus));
}
export const eligible = (g: Garment) =>
  g.status === "Sẵn sàng" && !g.archived && !g.deletedAt && !g.blocked &&
  !!g.name.trim() && !!g.color.trim();
export const keyOf = (look: Outfit) => JSON.stringify(look.map((i) => i.id));
// Chỉ nhận diện cardigan theo tên; không suy đoán kiểu áo từ ảnh.
const isCardigan = (item: Garment) => /\bcardigan\b/.test(normalize(item.name));
const cues: Record<Occasion, string[]> = {
  "Đi làm": ["cong so", "hop", "thanh lich"],
  "Đi chơi": ["co ban", "toi gian", "nang dong"],
  "Hẹn hò": ["nu tinh", "thanh lich", "co dien"],
  "Dự tiệc": ["thanh lich", "sang trong", "du tiec"],
};
export function matchesStyle(g: Garment, occasion: Occasion) {
  return cues[occasion].some((word) => normalize(g.style).includes(word));
}
// Basic colour families used for ranking. Unrecognised colours remain neutral to the score.
function colorFamily(color: string) {
  const value = normalize(color);
  const families = [
    ["neutral", ["trang", "den", "xam", "be", "kem", "nau"]],
    ["blue", ["xanh duong", "xanh nhat", "xanh navy", "navy", "blue"]],
    ["green", ["xanh la", "o liu", "olive", "green"]],
    ["red", ["do", "do do", "burgundy", "red"]],
    ["pink", ["hong", "pink"]], ["purple", ["tim", "purple"]],
    ["yellow", ["vang", "yellow"]], ["orange", ["cam", "orange"]],
  ] as const;
  return families.find(([, names]) => names.some((name) => value === name || value.startsWith(name + " ")))?.[0];
}
function colorScore(parts: Outfit, harmony: boolean) {
  let score = 0;
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const a = colorFamily(parts[i].color), b = colorFamily(parts[j].color);
    if (normalize(parts[i].color) === normalize(parts[j].color)) score += 1;
    else if (a && b && a === b) score += 0.7;
    else if (harmony && a && b && (a === "neutral" || b === "neutral")) score += 0.8;
  }
  return score / Math.max(1, parts.length * (parts.length - 1) / 2);
}
export function generate(
  items: Candidate[], occasion: Occasion, input: Requirements | Direction,
  round = 0, signalId: string = occasion,
) {
  const req = requirementsOf(input);
  const pool = items.filter((item) => eligible(item) &&
    !req.excludedCategories?.includes(item.categoryId ?? item.category));
  const group = (type: string, filter: (item: Garment) => boolean = () => true) => pool.filter((i) => i.category === type && filter(i))
    .sort((a, b) => {
      const bonus = (g: Candidate) => Number(matchesStyle(g, occasion)) + preference(g, signalId) +
        (req.favorite && g.favorite ? 2 : 0) + (req.personal ? preference(g, signalId) * 2 : 0);
      return bonus(b) - bonus(a);
    }).slice(0, 12);
  const bases: Outfit[] = [];
  for (const dress of group("Váy liền")) bases.push([dress]);
  for (const top of group("Áo"))
    for (const bottom of group("Quần / váy")) bases.push([top, bottom]);
  if (!bases.length) return {
    looks: [], reason: "Cần một váy liền hoặc một áo và một quần / váy phù hợp với bộ lọc.",
  };
  const coats = group("Áo khoác"), shoes = group("Giày"), bags = group("Túi");
  const cardigans = group("Áo khoác", isCardigan);
  const missing = [
    ...(req.coat && !coats.length ? ["áo khoác"] : []),
    ...(req.shoes && !shoes.length ? ["giày"] : []),
    ...(req.bag && !bags.length ? ["túi"] : []),
  ];
  if (missing.length) return {
    looks: [], reason: "Chưa có " + missing.join(", ") +
      " sẵn sàng. Hãy bỏ yêu cầu tương ứng hoặc cập nhật tủ đồ.",
  };
  const validBases = bases.filter((base) => !req.coat || base.length !== 1 || cardigans.length > 0);
  if (!validBases.length) return {
    looks: [], reason: "Chưa có áo cardigan sẵn sàng để phối với váy. Hãy bỏ yêu cầu thêm áo khoác hoặc thêm áo cardigan vào tủ.",
  };
  const candidates = validBases.map((base, index) => {
    const dress = base.length === 1;
    const parts = [...base];
    const pick = (choices: Garment[]) => {
      if (!choices.length) return;
      const offset = (index + round) % choices.length;
      const rotated = [...choices.slice(offset), ...choices.slice(0, offset)];
      if (req.colorMatch || req.colorHarmony || req.favorite || req.personal) {
        const rank = (g: Garment) =>
          (req.favorite && g.favorite ? 2 : 0) +
          (req.personal ? preference(g, signalId) * 2 : 0) +
          (req.colorMatch || req.colorHarmony ? colorScore([...parts, g], !!req.colorHarmony) * 3 : 0);
        rotated.sort((a, b) => rank(b) - rank(a));
      }
      parts.push(rotated[0]);
    };
    if (!req.noCoat && (req.coat || ((occasion === "Đi làm" || occasion === "Dự tiệc") && (index + round) % 3 === 0)))
      pick(dress ? cardigans : coats);
    if (!req.noShoes) pick(shoes);
    if (!req.noBag && (req.bag || ((occasion !== "Đi chơi") !== (round % 2 === 1)))) pick(bags);
    const score = parts.reduce((sum, g) => sum + preference(g, signalId) +
      (req.favorite && g.favorite ? 2 : 0) + (req.personal ? preference(g, signalId) * 2 : 0), 0) / parts.length +
      base.filter((i) => matchesStyle(i, occasion)).length / base.length +
      Number(dress === (occasion === "Hẹn hò" || occasion === "Dự tiệc")) +
      (req.dress && dress || req.separates && !dress ? 4 : 0) +
      (req.colorMatch ? colorScore(parts, false) * 3 : 0) +
      (req.colorHarmony ? colorScore(parts, true) * 3 : 0);
    return { parts, score };
  });
  const ranked = candidates.sort((a, b) => b.score - a.score).map((c) => c.parts);
  const start = round % ranked.length;
  return { looks: [...ranked.slice(start), ...ranked.slice(0, start)].slice(0, 3), reason: "" };
}
export function replacements(items: Garment[], look: Outfit, target: Garment, requirements: Requirements = {}) {
  return items.filter((i) => eligible(i) &&
    !requirements.excludedCategories?.includes(i.categoryId ?? i.category) &&
    !(requirements.noShoes && normalize(i.category) === "giay") &&
    !(requirements.noBag && normalize(i.category) === "tui") &&
    !(requirements.noCoat && normalize(i.category) === "ao khoac") &&
    !(normalize(i.category) === "ao khoac" && look.some((g) => normalize(g.category) === "vay lien") && !isCardigan(i)) &&
    !(normalize(i.category) === "vay lien" && look.some((g) => normalize(g.category) === "ao khoac" && !isCardigan(g))) &&
    i.category === target.category && !look.some((g) => g.id === i.id));
}
export function explain(look: Outfit, occasion: Occasion, title: string = occasion) {
  const match = look.find((g) => matchesStyle(g, occasion));
  if (match) return match.name + " có phong cách " + match.style.toLowerCase() + ", phù hợp khi " + title.toLowerCase() + ".";
  return "Bộ này kết hợp " + look.map((g) => g.color.toLowerCase()).join(", ") + ". Các món đều đang sẵn sàng trong tủ.";
}
