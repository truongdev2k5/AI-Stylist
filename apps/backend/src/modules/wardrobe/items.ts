import { z } from "zod";
import { one, uuid, fail, type Query } from "../../shared/core.ts";
import { states } from "../../../../web/src/features/wardrobe/types/garment.ts";
export const garment = z.object({
  id: uuid,
  category: uuid,
  name: z.string().trim().min(1).max(160),
  color: z.string().trim().min(1).max(100),
  style: z.string().max(80),
  status: z.enum(states),
  version: z.number().int().positive().optional(),
  favorite: z.boolean().optional(),
  archived: z.boolean().optional(),
  deletedAt: z.string().datetime().optional(),
  image: z.string().optional(),
  tryOnImage: z.string().optional(),
  libraryId: z.string().max(40).optional(),
});
export async function checkLibraryDuplicate(q: Query, owner: string, libraryId: string) {
  await q("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
    "wardrobe-library:" + owner + ":" + libraryId,
  ]);
  const [existing] = await q(
    "SELECT garment_id FROM garments WHERE account_id=$1 AND deleted_at IS NULL AND attributes->>'libraryId'=$2 LIMIT 1",
    [owner, libraryId],
  );
  if (existing) fail(409, "Mẫu này đã có trong tủ đồ của bạn.");
}
export async function items(q: Query, owner: string) {
  const data = await q(
    `SELECT g.*, (SELECT image_id FROM garment_images i WHERE i.garment_id=g.garment_id AND purpose='wardrobe' ORDER BY uploaded_at DESC, image_id DESC LIMIT 1) photo,
 (SELECT image_id FROM garment_images i WHERE i.garment_id=g.garment_id AND purpose='tryon'
  AND uploaded_at >= coalesce((SELECT max(uploaded_at) FROM garment_images w WHERE w.garment_id=g.garment_id AND w.purpose='wardrobe'), '-infinity'::timestamptz)
  ORDER BY uploaded_at DESC, image_id DESC LIMIT 1) tryon_photo
 FROM garments g WHERE g.account_id=$1 AND g.deleted_at IS NULL
 ORDER BY g.created_at DESC, g.garment_id DESC`,
    [owner],
  );
  return data.map((r) => {
    const state = r.attributes.wearState;
    return {
      id: r.garment_id,
      category: r.type_id,
      version: r.version,
      name: r.name,
      color: r.color,
      style: r.attributes.style ?? "",
      favorite: r.attributes.favorite === true,
      archived: !!r.archived_at,
      fromLibrary: typeof r.attributes.libraryId === "string",
      sourceLibraryId: typeof r.attributes.libraryId === "string" ? r.attributes.libraryId : undefined,
      status: r.available
        ? states[0]
        : states.slice(1).includes(state)
          ? state
          : states[3],
      image: r.photo ? "/api/photos/" + r.photo : undefined,
      tryOnImage: r.tryon_photo ? "/api/photos/" + r.tryon_photo : undefined,
    };
  });
}
export async function save(
  q: Query,
  owner: string,
  g: z.infer<typeof garment>,
  photo?: string,
  tryOnPhoto?: string,
) {
  const attributes = JSON.stringify({
    style: g.style,
    wearState: g.status,
    favorite: g.favorite === true,
    ...(g.libraryId ? { libraryId: g.libraryId } : {}),
  });
  const params = [
    owner,
    g.id,
    g.category,
    g.name,
    g.color,
    attributes,
    g.status === states[0],
  ];
  if (!g.version) {
    if (g.deletedAt || g.archived)
      fail(400, "Món mới phải thuộc tủ đang dùng.");
    await q(
      "INSERT INTO garments(account_id,garment_id,type_id,name,color,attributes,available) VALUES($1,$2,$3,$4,$5,$6::text::jsonb,$7)",
      params,
    );
  } else {
    one(
      await q(
        `UPDATE garments SET type_id=$3,name=$4,color=$5,attributes=attributes||$6::text::jsonb,available=$7,
 archived_at=CASE WHEN $8 THEN coalesce(archived_at,now()) END,deleted_at=CASE WHEN $9 THEN now() END
 WHERE account_id=$1 AND garment_id=$2 AND version=$10 AND deleted_at IS NULL RETURNING garment_id`,
        [...params, !!g.archived && !g.deletedAt, !!g.deletedAt, g.version],
      ),
    );
  }
  if (photo)
    await q(
      "INSERT INTO garment_images(garment_id,storage_key,purpose,analysis_status) VALUES($1,$2,'wardrobe','skipped')",
      [g.id, photo],
    );
  if (tryOnPhoto)
    await q(
      "INSERT INTO garment_images(garment_id,storage_key,purpose,analysis_status) VALUES($1,$2,'tryon','ready')",
      [g.id, tryOnPhoto],
    );
  return items(q, owner);
}
