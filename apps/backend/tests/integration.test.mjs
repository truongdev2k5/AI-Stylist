import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { fixture } from "./fixture.mjs";
import { record, history } from "../src/modules/feedback/events.ts";
const origin = "http://127.0.0.1:3210";
let visionCalls = 0;
let recognized = true;
const { api, db, pg, sent, photos } = await fixture(origin, undefined, undefined, async (bytes, categories) => {
  visionCalls++;
  assert.equal((await sharp(bytes).metadata()).format, "webp");
  assert.ok(categories.includes("Áo"));
  return { recognized, name: "Áo sơ mi", color: "Trắng", categoryName: "Áo", style: "Công sở" };
});
function client() {
  const cookies = new Map();
  return async (path, data, status = 200) => {
    const headers = {
      origin,
      "content-type": "application/json",
      cookie: [...cookies].map(([k, v]) => k + "=" + v).join("; "),
    };
    const r = await api.request("/api/" + path, {
      method: data ? "POST" : "GET",
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });
    for (const h of r.headers.getSetCookie()) {
      const [k, v] = h.split(";")[0].split("=");
      cookies.set(k, v);
    }
    const body = r.headers.get("content-type")?.includes("image")
      ? await r.arrayBuffer()
      : await r.json();
    assert.equal(
      r.status,
      status,
      path + " " + JSON.stringify(body).slice(0, 120),
    );
    return body;
  };
}
const user = client(),
  other = client(),
  admin = client(),
  password = "example-test",
  email = "user@example.test";
let id, category, occasion, item, image;
test("API V3", async (t) => {
  try {
    await t.test("session, role and origin", async () => {
      await user("session", null, 401);
      assert.equal(
        (await api.request("/api/auth/login", { method: "POST" })).status,
        403,
      );
      await user("auth/register", { email, password, name: "Linh" });
      id = (await user("auth/login", { email, password })).id;
      await other("auth/login", { email: "other@example.test", password });
      await admin("auth/login", { email: "admin@example.test", password });
      await user("users", null, 403);
      await user("audit", null, 403);
      const audit = await admin("audit");
      assert.ok(Array.isArray(audit.entries));
      assert.equal(typeof audit.hasMore, "boolean");
      await admin("audit?page=-1", null, 400);
      await user("health/db");
    });
    await t.test(
      "stable catalog ID, rename, stale edit and single audit",
      async () => {
        const draft = {
          id: "",
          name: "Váy hoa",
          active: true,
          base: "Váy liền",
        };
        const before = await db.tx((q) => q("SELECT * FROM admin_audit_logs"));
        const r = await admin("catalog", { kind: "category", draft });
        const original = r.category.find((x) => x.name === draft.name);
        const change = {
          kind: "category",
          original,
          draft: { ...original, name: "Váy hoa nhí" },
        };
        const saved = await admin("catalog", change);
        await admin("catalog", change, 409);
        category = saved.category.find((x) => x.id === original.id);
        assert.equal(category.base, "Váy liền");
        const audit = await admin("audit?action=update&entity=garment_types");
        assert.ok(audit.entries.some((entry) =>
          entry.entityId === original.id && entry.entityName === change.draft.name));
        occasion = r.occasion[0].id;
        assert.equal(
          (await db.tx((q) => q("SELECT * FROM admin_audit_logs"))).length,
          before.length + 2,
        );
      },
    );
    await t.test("image analysis requires consent, validates photos, returns editable draft and never saves", async () => {
      const tester = client();
      await tester("auth/login", { email: "vision@example.test", password });
      const bytes = await sharp({ create: { width: 5, height: 5, channels: 3, background: "white" } }).png().toBuffer();
      const input = { image: "data:image/png;base64," + bytes.toString("base64"), nonPersonal: true };
      await tester("items/analyze-photo", input, 403);
      await admin("items/analyze-photo", input, 403);
      assert.equal(visionCalls, 0);
      await tester("profile", { purpose: "images", granted: true });
      await tester("items/analyze-photo", { ...input, nonPersonal: false }, 400);
      await tester("items/analyze-photo", { ...input, image: "data:image/png;base64,YWJj" }, 400);
      const before = await tester("items");
      const storageBefore = photos.size;
      const draft = await tester("items/analyze-photo", input);
      const catalog = await tester("catalog");
      assert.deepEqual(draft, { name: "Áo sơ mi", color: "Trắng", category: catalog.category.find((entry) => entry.name === "Áo").id, style: "Công sở" });
      assert.deepEqual(await tester("items"), before);
      assert.equal(photos.size, storageBefore);
      recognized = false;
      await tester("items/analyze-photo", input, 400);
      await tester("profile", { purpose: "images", granted: false });
      await tester("items/analyze-photo", input, 403);
      assert.equal(visionCalls, 2);
    });
    await t.test(
      "four states, stale writes, cross-account access and image validation",
      async () => {
        const base = {
          id: crypto.randomUUID(),
          category: category.id,
          name: "Đầm",
          color: "Đen",
          style: "Công sở",
        };
        await user(
          "items",
          { ...base, image: "data:image/png;base64,YWJj" },
          400,
        );
        const png = await sharp({
          create: { width: 5, height: 5, channels: 3, background: "white" },
        })
          .png()
          .toBuffer();
        item = base;
        for (const status of [
          "Đang mặc",
          "Tạm không dùng",
          "Đang giặt",
          "Sẵn sàng",
        ]) {
          const [next] = await user("items", {
            ...item,
            status,
            image:
              item.image ?? "data:image/png;base64," + png.toString("base64"),
          });
          assert.equal(next.status, status);
          assert.equal(
            (await db.tx((q) => q("SELECT * FROM eligible_garments"))).length,
            Number(status === "Sẵn sàng"),
          );
          item = next;
        }
        image = item.image.slice(5);
        assert.equal(photos.size, 1);
        await user(image);
        await other(image, null, 404);
        await other("items", item, 409);
        await user("items", { ...item, version: 1 }, 409);
        assert.deepEqual(await other("items"), []);
      },
    );
    await t.test("choose and skip with restricted application privileges", async () => {
      const rollback = new Error("rollback test role and records");
      await assert.rejects(
        db.tx(async (q) => {
          await q("CREATE ROLE feedback_test_app");
          await q("GRANT USAGE ON SCHEMA ai_stylist TO feedback_test_app");
          await q("GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA ai_stylist TO feedback_test_app");
          await q("GRANT UPDATE (display_name) ON user_profiles TO feedback_test_app");
          await q("GRANT UPDATE (name) ON garments TO feedback_test_app");
          await q("GRANT UPDATE (active) ON occasions TO feedback_test_app");
          await q("GRANT UPDATE (status) ON recommendations TO feedback_test_app");
          await q("SET LOCAL ROLE feedback_test_app");
          for (const kind of ["chosen", "skipped"])
            await record(q, id, {
              type: "decision",
              entry: { id: crypto.randomUUID(), occasion, kind, outfit: [item] },
            });
          const entries = await history(q, id);
          assert.deepEqual(entries.map((e) => e.entry.kind).sort(), ["chosen", "skipped"]);
          throw rollback;
        }),
        (e) => e === rollback,
      );
    });
    await t.test(
      "history survives edit and deletion, excludes private photo",
      async () => {
        const entry = {
          id: crypto.randomUUID(),
          occasion,
          kind: "chosen",
          outfit: [item],
        };
        await user("events", { type: "decision", entry });
        await user("events", { type: "wear", id: entry.id });
        await user("events", { type: "rate", rating: "like", id: entry.id });
        await user("events", { type: "reset" });
        const [edited] = await user("items", { ...item, name: "Đã đổi" });
        await user("items", { ...edited, deletedAt: new Date().toISOString() });
        await user(image, null, 404);
        const events = await user("events");
        assert.equal(events[0].entry.outfit[0].name, "Đầm");
        assert.equal(events[0].entry.outfit[0].image, undefined);
        assert.equal(events.length, 4);
        assert.deepEqual(await other("events"), []);
      },
    );
    await t.test("profile and separate consents", async () => {
      await user("profile", { name: "Test", styles: ["Cổ điển"] });
      const data = await user("profile", { purpose: "ranking", granted: true });
      assert.equal(data.consents.length, 1);
      assert.equal(data.details.name, "Test");
      await user("profile", { purpose: "images", granted: true });
      const revoked = await user("profile", { purpose: "ranking", granted: false });
      assert.equal(revoked.consents.find((c) => c.purpose === "ranking").granted, false);
      assert.equal(revoked.consents.find((c) => c.purpose === "images").granted, true);
    });
    await t.test("data requests require recent authentication", async () => {
      const clientRequest = client();
      const account = await clientRequest("auth/login", {
        email: "request@example.test", password,
      });
      const accepted = await clientRequest("profile", { kind: "export" });
      assert.equal(accepted.requests[0].kind, "export");
      await db.tx((q) => q(
        `UPDATE auth_sessions SET created_at=now()-interval '11 minutes',
         last_auth_at=now()-interval '11 minutes' WHERE account_id=$1`,
        [account.id],
      ));
      await clientRequest("profile", { kind: "delete" }, 403);
      assert.equal((await clientRequest("profile")).requests.length, 1);
    });
    await t.test(
      "lock invalidates all sessions and unlock does not revive them",
      async () => {
        const second = client();
        await second("auth/login", { email, password });
        await admin("users", { id, locked: true, revision: 0 });
        await user("session", null, 401);
        await second("session", null, 401);
        await admin("users", { id, locked: false, revision: 1 });
        await second("session", null, 401);
        await user("auth/login", { email, password });
        assert.equal(
          (await admin("users")).find((u) => u.id === id).history.length,
          2,
        );
      },
    );
    await t.test(
      "OTP not returned, throttled, single-use, recovery revokes sessions",
      async () => {
        assert.deepEqual(await user("auth/recover", { email }), { ok: true });
        assert.deepEqual(sent, [email]);
        await user("auth/recover", { email }, 429);
        await user("auth/verify", { email, code: "000000" }, 400);
        await user("auth/verify", { email, code: "123456" });
        await user("auth/verify", { email, code: "123456" }, 400);
        await user("auth/reset", { email, password });
        await user("auth/reset", { email, password }, 400);
        await user("session", null, 401);
      },
    );
    await t.test(
      "OTP expires, five wrong attempts exhaust the challenge",
      async () => {
        const email = "expiry@example.test";
        await user("auth/recover", { email });
        for (let i = 0; i < 5; i++)
          await user("auth/verify", { email, code: "000000" }, 400);
        await user("auth/verify", { email, code: "123456" }, 400);
        const alternate = "expired@example.test";
        await user("auth/recover", { email: alternate });
        const now = Date.now;
        try {
          Date.now = () => now() + 301000;
          await user("auth/verify", { email: alternate, code: "123456" }, 400);
        } finally {
          Date.now = now;
        }
      },
    );
  } finally {
    await pg.close();
  }
});
