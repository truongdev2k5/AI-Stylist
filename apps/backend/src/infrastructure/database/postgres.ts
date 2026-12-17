import postgres from "postgres";
import type { Database } from "../../shared/core.ts";
export function connect(url: string) {
  if (!url) throw Error("Thiếu DATABASE_URL");
  const sql = postgres(url, { max: 5, connect_timeout: 5, idle_timeout: 20 });
  const db: Database = {
    async tx<T>(fn: Parameters<Database["tx"]>[0]) {
      const result = await sql.begin(async (t) => {
        await t.unsafe("SET LOCAL search_path TO ai_stylist,pg_catalog");
        return await fn(async (s, p = []) =>
          Array.from(await t.unsafe(s, p as postgres.ParameterOrJSON<never>[])),
        );
      });
      return result as T;
    },
  };
  return { db, close: () => sql.end() };
}
