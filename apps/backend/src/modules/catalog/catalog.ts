import { z } from "zod";
import { one, fail, uuid, type Query } from "../../shared/core.ts";
import {
  categories,
  normalize,
} from "../../../../web/src/features/wardrobe/types/garment.ts";
import { occasions } from "../../../../web/src/features/recommendation/services/outfits.ts";
export const bases = { category: categories, occasion: occasions };
type Kind = keyof typeof bases;
const table = {
  category: ["garment_types", "type_id"],
  occasion: ["occasions", "occasion_id"],
};
const entry = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(40),
  active: z.boolean(),
  base: z.string(),
});
export async function catalog(q: Query, kind: Kind) {
  const [name, id] = table[kind];
  return (
    await q(
      "SELECT " +
        id +
        " id,name,active,description FROM " +
        name +
        " ORDER BY name," +
        id,
    )
  ).map((r) => {
    const marker = r.description?.match(/^\[stylist-base:(.+?)\]$/m)?.[1];
    const base = marker ?? r.name;
    return entry.parse({ id: r.id, name: r.name, active: r.active, base });
  });
}
export async function saveCatalog(q: Query, input: unknown) {
  const { kind, original, draft } = z
    .object({
      kind: z.enum(["category", "occasion"]),
      original: entry.optional(),
      draft: entry,
    })
    .parse(input);
  const [name, id] = table[kind];
  if (
    !bases[kind].some((x) => x === draft.base) ||
    normalize(draft.name) === "tat ca"
  )
    fail(400, "Nhóm hoặc tên không hợp lệ.");
  await q("SELECT pg_advisory_xact_lock(684200, $1::int)", [kind === "category" ? 1 : 2]);
  const rows = await catalog(q, kind);
  if (
    rows.some(
      (r) =>
        r.id !== original?.id && normalize(r.name) === normalize(draft.name),
    )
  )
    fail(409, "Tên đã tồn tại.");
  const tag = "[stylist-base:" + draft.base + "]";
  if (!original)
    return one(
      await q(
        "INSERT INTO " +
          name +
          "(name,active,description) VALUES($1,$2,$3) RETURNING " +
          id +
          " id",
        [draft.name, draft.active, tag],
      ),
    );
  const current = rows.find((r) => r.id === uuid.parse(original.id));
  if (!current || JSON.stringify(current) !== JSON.stringify(original))
    fail(409, "Danh mục đã thay đổi.");
  if (JSON.stringify(current) === JSON.stringify(draft))
    return { id: current.id };
  const sql =
    "UPDATE " +
    name +
    ` SET name=$1,active=$2,description=concat_ws(chr(10),nullif(rtrim(regexp_replace(coalesce(description,''),'^\\[stylist-base:[^]]+\\]$','','gn'),chr(10)),''),$3::text) WHERE ` +
    id +
    "=$4 RETURNING " +
    id +
    " id";
  return one(await q(sql, [draft.name, draft.active, tag, current.id]));
}
