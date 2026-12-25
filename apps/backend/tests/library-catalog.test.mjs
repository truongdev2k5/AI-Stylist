import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { fileLibrary } from "../src/modules/wardrobe/library.ts";
import { fixture } from "./fixture.mjs";

test("all catalog photos exist and the 15 test garments include camera cutouts", async () => {
  const library = fileLibrary();
  const entries = await library.list();
  assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
  for (const entry of entries) {
    assert.equal((await sharp(await library.photo(entry.id)).metadata()).format, "webp");
    if (entry.base !== "Giày" && entry.base !== "Túi")
      assert.equal(entry.hasCutout, true, entry.id + " must have a prepared cutout");
    if (entry.hasCutout) {
      const image = sharp(await library.cutout(entry.id));
      assert.equal((await image.metadata()).hasAlpha, true);
      const alpha = (await image.stats()).channels[3];
      assert.equal(alpha.min, 0);
      assert.ok(alpha.max > 220);
    }
  }
  for (let n = 41; n <= 55; n++)
    assert.ok(entries.some(e => e.id === `male-ao-${String(n).padStart(3, "0")}` && e.hasCutout));
});

test("adding a catalog garment stores both photos", async () => {
  const origin = "http://127.0.0.1:3210";
  const { api, pg } = await fixture(origin);
  const request = (path, body, cookie) => api.request("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    const login = await request("auth/login", { email: "catalog@example.test", password: "example-test" });
    const cookie = login.headers.getSetCookie()[0].split(";")[0];
    const list = await (await request("library", null, cookie)).json();
    const sample = list.find(e => e.id === "male-ao-052");
    assert.ok(sample.cutoutImage);
    assert.equal((await request(sample.cutoutImage.slice(5))).status, 401);
    const result = await request("items", { id: crypto.randomUUID(), libraryId: sample.id,
      category: sample.category, name: sample.name, color: sample.color, style: sample.style, status: "Sẵn sàng" }, cookie);
    assert.equal(result.status, 200, await result.clone().text());
    const [item] = await result.json();
    assert.ok(item.image && item.tryOnImage && item.image !== item.tryOnImage);
    for (const url of [item.image, item.tryOnImage])
      assert.equal((await request(url.slice(5), null, cookie)).status, 200);
  } finally { await pg.close(); }
});
