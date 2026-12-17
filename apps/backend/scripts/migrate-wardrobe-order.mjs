import { readFile } from "node:fs/promises";
import postgres from "postgres";

if (!process.env.DATABASE_URL) throw Error("Thiếu DATABASE_URL.");
const sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 5 });
try {
  const migration = await readFile(
    new URL("../../../database/migrations/002-wardrobe-order.sql", import.meta.url),
    "utf8",
  );
  await sql.unsafe(migration).simple();
  console.log("Đã áp dụng migration 002 cho thứ tự tủ đồ.");
} finally {
  await sql.end();
}
