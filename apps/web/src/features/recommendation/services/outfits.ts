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
export type Requirements = Partial<Record<Requirement, boolean>>;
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
  const pool = items.filter(eligible);
  const group = (type: string) => pool.filter((i) => i.category === type)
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
  const missing = [
    ...(req.coat && !coats.length ? ["áo khoác"] : []),
    ...(req.shoes && !shoes.length ? ["giày"] : []),
    ...(req.bag && !bags.length ? ["túi"] : []),
  ];
  if (missing.length) return {
    looks: [], reason: "Chưa có " + missing.join(", ") +
      " sẵn sàng. Hãy bỏ yêu cầu tương ứng hoặc cập nhật tủ đồ.",
  };
  const candidates = bases.map((base, index) => {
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
      pick(coats);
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
export function replacements(items: Garment[], look: Outfit, target: Garment) {
  return items.filter((i) => eligible(i) && i.category === target.category && !look.some((g) => g.id === i.id));
}
export function explain(look: Outfit, occasion: Occasion, title: string = occasion) {
  const match = look.find((g) => matchesStyle(g, occasion));
  if (match) return match.name + " có phong cách " + match.style.toLowerCase() + ", phù hợp khi " + title.toLowerCase() + ".";
  return "Bộ này kết hợp " + look.map((g) => g.color.toLowerCase()).join(", ") + ". Các món đều đang sẵn sàng trong tủ.";
}
