import postgres from "postgres";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { connect } from "../src/infrastructure/database/postgres.ts";
import { saveCatalog, bases } from "../src/modules/catalog/catalog.ts";
import { z } from "zod";
const init = process.argv[2] === "--init";
const url = init ? process.env.DATABASE_URL : process.env.TEST_DATABASE_URL;
if (
  !url ||
  (!init &&
    (!new URL(url).pathname.endsWith("_test") ||
      url === process.env.DATABASE_URL))
)
  throw Error("Cần CSDL thử riêng, tên có đuôi _test.");
const admin = init
  ? z
      .object({
        INITIAL_ADMIN_SUBJECT: z.uuid(),
        INITIAL_ADMIN_EMAIL: z.email(),
        SUPABASE_URL: z.url(),
      })
      .parse(process.env)
  : null;
const sql = postgres(url, { max: 1, connect_timeout: 5 });
const read = async (path) =>
  (
    await readFile(
      new URL("../../../database/" + path, import.meta.url),
      "utf8",
    )
  ).replace(/^\uFEFF/, "");
try {
  const [result] =
    await sql`select current_database() as db,to_regnamespace('ai_stylist') as existing,(select count(*)::int from information_schema.tables where table_schema not in ('pg_catalog','information_schema')) as tables`;
  if (
    result.existing ||
    result.tables !== 0 ||
    (!init && !result.db.endsWith("_test"))
  )
    throw Error("Chỉ khởi tạo trên CSDL trống. Không ghi vào dữ liệu hiện có.");
  const schema = await read("migrations/AI-Stylist-PostgreSQL.sql");
  await sql.unsafe(schema).simple();
  const [counts] =
    await sql`SELECT count(DISTINCT c.table_name)::int AS tables, count(*)::int AS columns,
 (SELECT count(*)::int FROM pg_constraint WHERE contype='f' AND connamespace='ai_stylist'::regnamespace) AS fks
 FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema,table_name)
 WHERE c.table_schema='ai_stylist' AND t.table_type='BASE TABLE'`;
  assert.deepEqual({ ...counts }, { tables: 20, columns: 130, fks: 23 });
  await sql.unsafe(await read("migrations/002-wardrobe-order.sql")).simple();
  if (!init) {
    const tests = await read("tests/AI-Stylist-Kiem-thu.sql");
    for (let i = 0; i < 2; i++) {
      const steps = await sql.unsafe(tests).simple();
      assert.ok(steps.some((s) => s[0]?.result === "PASS"));
      assert.equal(
        (await sql`select count(*)::int n from ai_stylist.accounts`)[0].n,
        0,
      );
    }
  }
  const { db, close } = connect(url);
  try {
    await db.tx(async (q) => {
      await q("SELECT account_id FROM accounts LIMIT 0");
      if (!admin) return;
      const issuer = new URL("/auth/v1", admin.SUPABASE_URL).href;
      const [a] = await q(
        "INSERT INTO accounts(auth_issuer,auth_subject,login_name,role) VALUES($1,$2,$3,'admin') RETURNING account_id",
        [issuer, admin.INITIAL_ADMIN_SUBJECT, admin.INITIAL_ADMIN_EMAIL],
      );
      await q("SELECT set_config('ai_stylist.admin_id',$1,true)", [
        a.account_id,
      ]);
      for (const kind of Object.keys(bases))
        for (const name of bases[kind])
          await saveCatalog(q, {
            kind,
            draft: { id: "", name, active: true, base: name },
          });
    });
  } finally {
    await close();
  }
  console.log(
    init
      ? "Đã tạo V3, quản trị viên và danh mục."
      : "PASS PostgreSQL V3, hai lượt kiểm thử và kết nối postgres.js.",
  );
} finally {
  await sql.end();
}
