import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fixture } from "./fixture.mjs";
import { states } from "../../web/src/features/wardrobe/types/garment.ts";

test("favorites and edits preserve wardrobe order across reloads and migration", async () => {
  const origin = "http://127.0.0.1:3210";
  const { api, db, pg } = await fixture(origin);
  let cookie = "";
  async function request(path, body) {
    const response = await api.request("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { origin, "content-type": "application/json", cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(response.status, 200);
    if (response.headers.getSetCookie().length)
      cookie = response.headers.getSetCookie()[0].split(";")[0];
    return response.json();
  }
  try {
    await request("auth/login", { email: "order@example.test", password: "example-test" });
    const category = (await request("catalog")).category[0].id;
    for (const name of ["First", "Second", "Third"])
      await request("items", { id: crypto.randomUUID(), category, name, color: "Blue", style: "", status: states[0] });

    // Mô phỏng CSDL V3 trước migration và giữ thứ tự đang hiển thị.
    await pg.exec("ALTER TABLE ai_stylist.garments DROP COLUMN created_at");
    const snapshot = () => db.tx((q) => q(
      "SELECT garment_id,version,updated_at FROM garments ORDER BY updated_at DESC,garment_id DESC",
    ));
    const before = await snapshot();
    const migration = await readFile(new URL("../../../database/migrations/002-wardrobe-order.sql", import.meta.url), "utf8");
    await pg.exec(migration);
    await pg.exec(migration);
    assert.deepEqual(await snapshot(), before);
    const initial = await request("items");
    const ids = initial.map((item) => item.id);
    assert.deepEqual(ids, before.map((row) => row.garment_id));
    const middle = initial[1];
    let result = await request("items", { ...middle, favorite: true });
    assert.deepEqual(result.map((item) => item.id), ids);
    assert.equal(result[1].favorite, true);
    result = await request("items");
    assert.deepEqual(result.map((item) => item.id), ids);
    result = await request("items", { ...result[1], favorite: false, name: "Edited" });
    assert.deepEqual(result.map((item) => item.id), ids);
    assert.deepEqual((await request("items")).map((item) => item.id), ids);
  } finally {
    await pg.close();
  }
});
