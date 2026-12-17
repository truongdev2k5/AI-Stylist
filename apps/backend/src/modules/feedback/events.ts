import { z } from "zod";
import { one, fail, uuid, type Query } from "../../shared/core.ts";
import { catalog, bases } from "../catalog/catalog.ts";
const action = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("decision"),
    entry: z.object({
      id: uuid,
      occasion: uuid,
      kind: z.enum(["chosen", "skipped"]),
      outfit: z
        .array(z.object({ id: uuid, version: z.number().int().positive() }))
        .min(1)
        .max(5),
    }),
  }),
  z.object({ type: z.literal("wear"), id: uuid }),
  z.object({
    type: z.literal("rate"),
    id: uuid,
    rating: z.enum(["like", "dislike"]),
  }),
  z.object({
    type: z.enum(["block", "unblock"]),
    block: z.object({ kind: z.enum(["item", "category"]), value: uuid }),
  }),
  z.object({ type: z.literal("reset") }),
]);
export async function record(q: Query, id: string, input: unknown) {
  const e = action.parse(input);
  await q(
    "SELECT account_id FROM user_profiles WHERE account_id=$1 FOR UPDATE",
    [id],
  );
  if (e.type === "decision") {
    const d = e.entry;
    const occasion = (await catalog(q, "occasion")).find(
      (r) => r.id === d.occasion && r.active,
    );
    if (!occasion) fail(409, "Hoàn cảnh không còn hoạt động.");
    const types = await catalog(q, "category");
    // Lock the underlying rows: the application role can read the view
    // but deliberately has no UPDATE privilege on it.
    await q("SELECT garment_id FROM garments WHERE account_id=$1 FOR SHARE", [id]);
    const pool = await q(
      "SELECT garment_id,type_id,version,name,color,attributes FROM eligible_garments WHERE account_id=$1",
      [id],
    );
    const parts = d.outfit.map((i) => {
      const g = pool.find(
        (g) => g.garment_id === i.id && g.version === i.version,
      );
      const type = types.find((t) => t.id === g?.type_id && t.active);
      if (!g || !type || !bases.category.some((b) => b === type.base))
        fail(409, "Bộ phối đã thay đổi. Vui lòng tạo lại.");
      return { id: g.garment_id, slot: type.base, name: g.name };
    });
    const slots = new Set(parts.map((p) => p.slot));
    if (
      slots.size !== parts.length ||
      !(slots.has("Váy liền")
        ? !slots.has("Áo") && !slots.has("Quần / váy")
        : slots.has("Áo") && slots.has("Quần / váy"))
    )
      fail(400, "Bộ phối không hợp lệ.");
    const run = one(
      await q(
        "INSERT INTO recommendations(account_id,occasion_id,request_key) VALUES($1,$2,$3) RETURNING recommendation_id",
        [id, d.occasion, d.id],
      ),
    ).recommendation_id;
    await q(
      `INSERT INTO context_snapshots(recommendation_id,context,candidate_data,wardrobe_version,policy_version)
 SELECT $1,$2::text::jsonb,$3::text::jsonb,version,'v9.1-decision' FROM wardrobes WHERE account_id=$4`,
      [
        run,
        JSON.stringify({ occasion: occasion.name }),
        JSON.stringify(pool),
        id,
      ],
    );
    await q(
      "INSERT INTO outfits(outfit_id,account_id,recommendation_id,rank,score,explanation) VALUES($1,$2,$3,1,0,$4)",
      [
        d.id,
        id,
        run,
        parts.map((p) => p.name).join(" + ") + " · " + occasion.name,
      ],
    );
    for (const p of parts)
      await q(
        "INSERT INTO outfit_items(outfit_id,slot,account_id,garment_id) VALUES($1,$2,$3,$4)",
        [d.id, p.slot, id, p.id],
      );
    await q(
      "UPDATE recommendations SET status='ready' WHERE recommendation_id=$1",
      [run],
    );
    await q(
      "INSERT INTO outfit_decisions(account_id,outfit_id,action,request_key) VALUES($1,$2,$3,$2)",
      [id, d.id, d.kind === "chosen" ? "selected" : "skipped"],
    );
  } else if (e.type === "wear") {
    one(
      await q(
        `INSERT INTO wear_logs(account_id,outfit_id,worn_at,request_key) SELECT account_id,outfit_id,now(),outfit_id FROM outfit_decisions WHERE account_id=$1 AND outfit_id=$2 AND action='selected' ON CONFLICT DO NOTHING RETURNING wear_id`,
        [id, e.id],
      ),
    );
  } else if (e.type === "rate") {
    await q(
      "INSERT INTO feedback(account_id,outfit_id,feedback_type,request_key) VALUES($1,$2,$3,gen_random_uuid())",
      [id, e.id, e.rating],
    );
  } else if (e.type === "reset") {
    await q(
      "UPDATE preference_profiles SET is_current=false WHERE account_id=$1 AND is_current",
      [id],
    );
    await q(
      "INSERT INTO preference_profiles(account_id,version,learn_from) SELECT $1,coalesce(max(version),0)+1,now() FROM preference_profiles WHERE account_id=$1",
      [id],
    );
  } else {
    const col = e.block.kind === "item" ? "garment_id" : "type_id";
    if (e.type === "block")
      await q(
        "INSERT INTO blocked_choices(account_id," +
          col +
          ") VALUES($1,$2) ON CONFLICT DO NOTHING",
        [id, e.block.value],
      );
    else
      await q(
        "UPDATE blocked_choices SET unblocked_at=now() WHERE account_id=$1 AND " +
          col +
          "=$2 AND unblocked_at IS NULL",
        [id, e.block.value],
      );
  }
}
export async function history(q: Query, id: string) {
  const rows = await q(
    `SELECT d.outfit_id id,d.action,d.decided_at date,r.occasion_id occasion,
 jsonb_agg(jsonb_build_object('id',i.garment_id,'name',i.garment_snapshot->>'name','color',i.garment_snapshot->>'color','style',i.garment_snapshot#>>'{attributes,style}','category',i.garment_snapshot->>'type_id','status','Sẵn sàng') ORDER BY slot) outfit
 FROM outfit_decisions d JOIN outfits o USING(outfit_id) JOIN recommendations r USING(recommendation_id) JOIN outfit_items i ON i.outfit_id=d.outfit_id
 WHERE d.account_id=$1 GROUP BY d.decision_id,r.occasion_id ORDER BY d.decided_at`,
    [id],
  );
  const events = await q(
    `SELECT 'wear' AS type,outfit_id id,worn_at date,NULL rating FROM wear_logs WHERE account_id=$1
 UNION ALL SELECT 'rate',outfit_id,submitted_at,feedback_type FROM feedback WHERE account_id=$1
 UNION ALL SELECT 'reset',NULL,learn_from,NULL FROM preference_profiles WHERE account_id=$1 AND is_current ORDER BY date`,
    [id],
  );
  const blocks = await q(
    `SELECT coalesce(b.garment_id,b.type_id) value,coalesce(g.name,t.name) label,CASE WHEN b.garment_id IS NULL THEN 'category' ELSE 'item' END kind FROM blocked_choices b LEFT JOIN garments g USING(garment_id) LEFT JOIN garment_types t ON t.type_id=b.type_id WHERE b.account_id=$1 AND unblocked_at IS NULL`,
    [id],
  );
  return [
    ...rows.map((r) => ({
      type: "decision",
      entry: { ...r, kind: r.action === "selected" ? "chosen" : "skipped" },
    })),
    ...events,
    ...blocks.map((block) => ({ type: "block", block })),
  ];
}
