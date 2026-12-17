import { normalize, type Garment } from "../../wardrobe/types/garment.ts";

export const occasions = ["Đi làm", "Đi chơi", "Hẹn hò", "Dự tiệc"] as const;
export type Occasion = (typeof occasions)[number];
export const directions = [
  "Tự do",
  "Ưu tiên váy liền",
  "Thêm áo khoác",
  "Không dùng túi",
  "Chỉ áo và quần / váy",
] as const;
export type Direction = (typeof directions)[number];
export type Outfit = Garment[];
type Candidate = Garment & {
  preferredStyles?: string[];
  signals?: Record<string, number>;
};
function preference(item: Candidate, occasion: string) {
  const score = item.signals?.[occasion + "/" + item.id] ?? 0;
  const bonus = item.preferredStyles?.some((s) =>
    normalize(item.style).includes(normalize(s)),
  )
    ? 0.25
    : 0;
  return Math.max(-1, Math.min(1, score / 2 + bonus));
}
export const eligible = (g: Garment) =>
  g.status === "Sẵn sàng" &&
  !g.archived &&
  !g.deletedAt &&
  !g.blocked &&
  !!g.name.trim() &&
  !!g.color.trim();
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

export function generate(
  items: Candidate[],
  occasion: Occasion,
  direction: Direction,
  round = 0,
  signalId: string = occasion,
) {
  const pool = items.filter(eligible);
  // Bound candidate search in the browser demo. Ties keep the wardrobe order.
  const group = (type: Garment["category"]) =>
    pool
      .filter((i) => i.category === type)
      .sort(
        (a, b) =>
          Number(matchesStyle(b, occasion)) -
          Number(matchesStyle(a, occasion)) +
          preference(b, signalId) -
          preference(a, signalId),
      )
      .slice(0, 12);
  const bases: Outfit[] = [];
  if (direction !== "Chỉ áo và quần / váy")
    for (const dress of group("Váy liền")) bases.push([dress]);
  if (direction !== "Ưu tiên váy liền")
    for (const top of group("Áo"))
      for (const bottom of group("Quần / váy")) bases.push([top, bottom]);
  const coats = group("Áo khoác"),
    shoes = group("Giày"),
    bags = group("Túi");
  if (!bases.length)
    return {
      looks: [],
      reason:
        "Cần một váy liền hoặc một áo và một quần / váy phù hợp với bộ lọc.",
    };
  if (direction === "Thêm áo khoác" && !coats.length)
    return {
      looks: [],
      reason: "Chưa có áo khoác sẵn sàng. Hãy đổi yêu cầu hoặc cập nhật tủ đồ.",
    };
  const candidates = bases.map((base, index) => {
    const dress = base.length === 1;
    const parts = [...base];
    const pick = (choices: Garment[]) => {
      if (choices.length) parts.push(choices[(index + round) % choices.length]);
    };
    if (direction !== "Chỉ áo và quần / váy") {
      if (
        direction === "Thêm áo khoác" ||
        (direction === "Tự do" &&
          (occasion === "Đi làm" || occasion === "Dự tiệc") &&
          (index + round) % 3 === 0)
      )
        pick(coats);
      pick(shoes);
      if (
        direction !== "Không dùng túi" &&
        parts.length < 4 &&
        (occasion !== "Đi chơi") !== (round % 2 === 1)
      )
        pick(bags);
    }
    const score =
      parts.reduce((sum, g) => sum + preference(g, signalId), 0) /
        parts.length +
      base.filter((i) => matchesStyle(i, occasion)).length / base.length +
      Number(dress === (occasion === "Hẹn hò" || occasion === "Dự tiệc"));
    return { parts, score };
  });
  const ranked = candidates
    .sort((a, b) => b.score - a.score)

    .map((c) => c.parts);
  const start = round % ranked.length;
  const looks = [...ranked.slice(start), ...ranked.slice(0, start)].slice(0, 3);
  return { looks, reason: "" };
}

export function replacements(items: Garment[], look: Outfit, target: Garment) {
  return items.filter(
    (i) =>
      eligible(i) &&
      i.category === target.category &&
      !look.some((g) => g.id === i.id),
  );
}

export function explain(
  look: Outfit,
  occasion: Occasion,
  title: string = occasion,
) {
  const match = look.find((g) => matchesStyle(g, occasion));
  if (match)
    return (
      match.name +
      " có phong cách " +
      match.style.toLowerCase() +
      ", phù hợp khi " +
      title.toLowerCase() +
      "."
    );
  return (
    "Bộ này kết hợp " +
    look.map((g) => g.color.toLowerCase()).join(", ") +
    ". Các món đều đang sẵn sàng trong tủ."
  );
}
