import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { createApi } from "../src/api.ts";
import { supabase } from "../src/infrastructure/auth/supabase.ts";
import { saveCatalog, bases } from "../src/modules/catalog/catalog.ts";
export const schema = await readFile(
  new URL(
    "../../../database/migrations/AI-Stylist-PostgreSQL.sql",
    import.meta.url,
  ),
  "utf8",
);
export async function fixture(origin, library, pg = new PGlite(), vision) {
  await pg.exec(schema);
  await pg.exec(await readFile(new URL("../../../database/migrations/002-wardrobe-order.sql", import.meta.url), "utf8"));
  const db = {
    tx: (fn) =>
      pg.transaction(async (t) => {
        await t.query("SET LOCAL search_path TO ai_stylist,pg_catalog");
        return fn(async (sql, p) => (await t.query(sql, p)).rows);
      }),
  };
  const accounts = new Map();
  const admin = crypto.randomUUID();
  const email = "admin@example.test";
  accounts.set(email, admin);
  const sent = [];
  const auth = supabase(
    "https://example.test",
    "test-key",
    async (url, options) => {
      const data = JSON.parse(options.body);
      if (url.endsWith("/recover")) sent.push(data.email);
      if (url.endsWith("/verify") && data.token !== "123456")
        return Response.json({}, { status: 400 });
      if (!accounts.has(data.email))
        accounts.set(data.email, crypto.randomUUID());
      return Response.json({
        user: { id: accounts.get(data.email), user_metadata: { name: "Linh" } },
        access_token: "only-test",
        expires_in: 3600,
      });
    },
  );
  await db.tx(async (q) => {
    const [row] = await q(
      "INSERT INTO accounts(auth_issuer,auth_subject,login_name,role) VALUES($1,$2,$3,'admin') RETURNING account_id",
      [auth.issuer, admin, email],
    );
    await q("SELECT set_config('ai_stylist.admin_id',$1,true)", [
      row.account_id,
    ]);
    for (const kind of Object.keys(bases))
      for (const name of bases[kind])
        await saveCatalog(q, {
          kind,
          draft: { id: "", base: name, name, active: true },
        });
  });
  const photos = new Map();
  const api = createApi(
    db,
    auth,
    {
      put: async (k, v) => photos.set(k, v),
      get: async (k) => photos.get(k),
      remove: async (k) => photos.delete(k),
    },
    origin,
    library,
    vision,
  );
  return { api, db, pg, sent, photos };
}
