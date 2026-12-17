import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { connect } from "../src/infrastructure/database/postgres.ts";
import { localPrivate } from "../src/infrastructure/storage/private.ts";
import { r2 } from "../src/infrastructure/storage/r2.ts";
import { fileLibrary } from "../src/modules/wardrobe/library.ts";

// Dry run by default. Only exact, unique image matches can be marked.
const apply = process.argv.includes("--apply");
const env = process.env;
if (!["local", "r2"].includes(env.STORAGE_DRIVER ?? "local")) throw Error("Invalid storage driver");
const storage = env.STORAGE_DRIVER === "r2"
  ? r2(env.R2_ACCOUNT_ID ?? "", env.R2_BUCKET ?? "", env.R2_API_TOKEN ?? "")
  : localPrivate(join(homedir(), ".ai-stylist-private", "photos"));
const { db, close } = connect(env.DATABASE_URL ?? "");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
try {
  const library = fileLibrary();
  const matches = new Map();
  for (const entry of await library.list()) {
    const digest = hash(await library.photo(entry.id));
    matches.set(digest, matches.has(digest) ? null : entry.id);
  }
  const rows = await db.tx((q) => q(`
    SELECT g.garment_id, g.version, i.storage_key
    FROM garments g
    JOIN LATERAL (
      SELECT storage_key FROM garment_images
      WHERE garment_id=g.garment_id AND purpose='wardrobe'
      ORDER BY uploaded_at DESC, image_id DESC LIMIT 1
    ) i ON true
    WHERE NOT (g.attributes ? 'libraryId') AND g.deleted_at IS NULL
  `));
  const found = [];
  for (const row of rows) {
    const id = matches.get(hash(await storage.get(row.storage_key)));
    if (id) found.push({ ...row, id });
  }
  let updated = 0;
  if (apply) {
    await db.tx(async (q) => {
      for (const row of found) {
        const result = await q(`
          UPDATE garments SET attributes=attributes || jsonb_build_object('libraryId', $1::text)
          WHERE garment_id=$2 AND version=$3 AND NOT (attributes ? 'libraryId')
          RETURNING garment_id
        `, [row.id, row.garment_id, row.version]);
        updated += result.length;
      }
    });
  }
  console.log(JSON.stringify({ checked: rows.length, exactMatches: found.length, updated, mode: apply ? "apply" : "dry-run" }));
} finally {
  await close();
}
