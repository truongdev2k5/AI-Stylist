import type { Garment } from "../../wardrobe/types/garment";
import type { Outfit } from "../../recommendation/services/outfits";

export type Rating = "like" | "dislike";
type Snapshot = Omit<Garment, "image">;
export type Decision = {
  id: string;
  kind: "chosen" | "skipped";
  occasion: string;
  date: string;
  outfit: Snapshot[];
};
export type Block = { kind: "item" | "category"; value: string; label: string };
export type Action =
  | { type: "decision"; entry: Decision }
  | { type: "wear"; id: string; date: string }
  | { type: "rate"; id: string; rating: Rating }
  | { type: "block" | "unblock"; block: Block }
  | { type: "reset" };
export type Entry = Decision & { rating?: Rating; worn?: string };
export type Profile = {
  entries: Entry[];
  blocks: Block[];
  signals: Record<string, number>;
};
export function decision(
  look: Outfit,
  occasion: string,
  kind: Decision["kind"],
): Action {
  return {
    type: "decision",
    entry: {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      kind,
      occasion,
      outfit: look.map(
        ({ id, name, color, style, status, category, tile, version }) => ({
          id,
          name,
          color,
          style,
          status,
          category,
          tile,
          version,
        }),
      ),
    },
  };
}
export function blockKey(b: Block) {
  return b.kind + ":" + b.value;
}
export function isBlocked(item: Garment, blocks: Block[]) {
  return blocks.some((b) =>
    b.kind === "item" ? b.value === item.id : b.value === item.category,
  );
}

// Rebuild the demo profile from local events. Reset preserves history and exclusions.
export function project(events: Action[]): Profile {
  const entries = new Map<string, Entry>();
  const blocks = new Map<string, Block>();
  const signals: Record<string, number> = {};
  let evidence = new Map<string, { rating?: Rating; worn?: boolean }>();
  for (const event of events) {
    switch (event.type) {
      case "decision":
        if (!entries.has(event.entry.id))
          entries.set(event.entry.id, { ...event.entry });
        break;
      case "block":
        blocks.set(blockKey(event.block), event.block);
        break;
      case "unblock":
        blocks.delete(blockKey(event.block));
        break;
      case "reset":
        evidence = new Map();
        break;
      case "wear":
      case "rate": {
        const entry = entries.get(event.id);
        if (!entry) break;
        const part = evidence.get(event.id) ?? {};
        if (event.type === "wear") {
          if (entry.kind !== "chosen" || entry.worn) break;
          entry.worn = event.date;
          part.worn = true;
        } else {
          entry.rating = event.rating;
          part.rating = event.rating;
        }
        evidence.set(entry.id, part);
      }
    }
  }
  for (const [id, part] of evidence) {
    const entry = entries.get(id)!;
    const weight =
      part.rating === "dislike" ? -2 : part.rating === "like" ? 2 : 1;
    for (const item of entry.outfit) {
      const key = entry.occasion + "/" + item.id;
      signals[key] = (signals[key] ?? 0) + weight;
    }
  }
  return {
    entries: [...entries.values()].reverse(),
    blocks: [...blocks.values()],
    signals,
  };
}
