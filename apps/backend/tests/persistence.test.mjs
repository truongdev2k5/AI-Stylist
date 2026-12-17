import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { fixture } from "./fixture.mjs";

test("Wardrobe and decisions survive database close and reopen", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stylist-persistence-"));
  let pg;
  try {
    const origin = "http://127.0.0.1:3210";
    pg = new PGlite(dir);
    const { api } = await fixture(origin, undefined, pg);
    let cookie = "";
    async function request(path, body) {
      const response = await api.request("/api/" + path, {
        method: body ? "POST" : "GET",
        headers: { origin, "content-type": "application/json", cookie },
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(response.status, 200, path);
      const set = response.headers.getSetCookie();
      if (set.length) cookie = set[0].split(";")[0];
      return response.json();
    }
    await request("auth/login", { email: "persist@example.test", password: "test-password" });
    const catalog = await request("catalog");
    const dress = catalog.category.find((c) => c.base === "Váy liền");
    const occasion = catalog.occasion[0].id;
    const [item] = await request("items", {
      id: crypto.randomUUID(), category: dress.id, name: "Test dress",
      color: "Be", style: "Thanh lịch", status: "Sẵn sàng",
    });
    const id = crypto.randomUUID();
    await request("events", { type: "decision", entry: { id, occasion, kind: "chosen", outfit: [item] } });
    await request("events", { type: "wear", id });
    await request("events", { type: "rate", id, rating: "like" });
    const before = { items: await request("items"), events: await request("events") };
    await pg.close();
    pg = undefined;
    const reopened = new PGlite(dir);
    pg = reopened;
    await reopened.waitReady;
    const garments = (await reopened.query("SELECT garment_id,name FROM ai_stylist.garments")).rows;
    const events = (await reopened.query("SELECT (SELECT count(*)::int FROM ai_stylist.outfit_decisions) decisions, (SELECT count(*)::int FROM ai_stylist.wear_logs) wears, (SELECT count(*)::int FROM ai_stylist.feedback) ratings")).rows[0];
    assert.equal(garments[0].garment_id, before.items[0].id);
    assert.deepEqual(events, { decisions: 1, wears: 1, ratings: 1 });
    assert.ok(before.events.length);
  } finally {
    if (pg) await pg.close();
    if (dirname(resolve(dir)) !== resolve(tmpdir()) || !dir.split(/[\\/]/).pop().startsWith("stylist-persistence-"))
      throw new Error("Unexpected temporary directory");
    await rm(dir, { recursive: true, force: true });
  }
});
