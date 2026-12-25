import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { fixture } from "./fixture.mjs";
import { categories, states } from "../../web/src/features/wardrobe/types/garment.ts";

test("library samples become private wardrobe items", async () => {
  const image = await sharp({ create: { width: 4, height: 4, channels: 3, background: "white" } }).webp().toBuffer();
  const sample = { id: "female-ao-001", base: categories[0], name: "Sample", color: "White", style: "Simple", gender: "female" };
  const library = { list: async () => [sample], photo: async (id) => { assert.equal(id, sample.id); return image; } };
  const origin = "http://127.0.0.1:3210";
  const { api, db, pg, photos } = await fixture(origin, library);
  async function request(path, body, cookie) {
    return api.request("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  try {
    assert.equal((await request("library")).status, 401);
    const login = await request("auth/login", { email: "library@example.test", password: "example-test" });
    const cookie = login.headers.getSetCookie()[0].split(";")[0];
    const rows = await (await request("library", null, cookie)).json();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].gender, "female");
    assert.equal((await request("library/female-ao-001/photo", null, cookie)).status, 200);
    const draft = { id: crypto.randomUUID(), libraryId: sample.id, category: rows[0].category,
      name: sample.name, color: sample.color, style: sample.style, status: states[0] };
    assert.equal((await request("items", { ...draft, libraryId: "missing" }, cookie)).status, 400);
    assert.equal((await request("items", draft, cookie)).status, 400);
    const opaque = "data:image/webp;base64," + image.toString("base64");
    assert.equal((await request("items", { ...draft, tryOnImage: opaque }, cookie)).status, 400);
    sample.hasCutout = true;
    library.cutout = async () => image;
    const saved = await request("items", draft, cookie);
    assert.equal(saved.status, 200);
    const items = await saved.json();
    assert.equal(items.length, 1);
    assert.equal(items[0].fromLibrary, true);
    assert.equal(items[0].sourceLibraryId, sample.id);
    const duplicate = await request("items", { ...draft, id: crypto.randomUUID() }, cookie);
    assert.equal(duplicate.status, 409);
    assert.match((await duplicate.json()).error, /đã có trong tủ đồ/);
    const reloaded = await (await request("items", null, cookie)).json();
    assert.equal(reloaded[0].fromLibrary, true);
    assert.equal(reloaded[0].sourceLibraryId, sample.id);
    const { image: originalImage, ...edit } = items[0];
    const edited = await request("items", { ...edit, name: "Updated sample" }, cookie);
    assert.equal(edited.status, 200);
    const [updated] = await edited.json();
    assert.equal(updated.fromLibrary, true);
    assert.equal(updated.sourceLibraryId, sample.id);
    assert.equal(updated.image, originalImage);
    assert.equal(photos.size, 2);
    const [count] = await db.tx((q) => q(
      "SELECT count(*)::int AS n FROM garment_images WHERE garment_id=$1", [updated.id],
    ));
    assert.equal(count.n, 2);
    assert.ok(items[0].image.startsWith("/api/photos/"));
    const retainedPhoto = await request(updated.image.slice(5), null, cookie);
    assert.equal(retainedPhoto.status, 200);
    assert.deepEqual(Buffer.from(await retainedPhoto.arrayBuffer()), image);
    const other = await request("auth/login", { email: "other-library@example.test", password: "example-test" });
    const otherCookie = other.headers.getSetCookie()[0].split(";")[0];
    assert.equal((await request(items[0].image.slice(5), null, otherCookie)).status, 404);
    const replacement = await sharp({ create: { width: 4, height: 4, channels: 4, background: "#2288cc80" } }).png().toBuffer();
    const change = { ...updated, image: "data:image/png;base64," + replacement.toString("base64") };
    assert.equal((await request("items", change, otherCookie)).status, 409);
    const replaced = await request("items", change, cookie);
    assert.equal(replaced.status, 200);
    const [newItem] = await replaced.json();
    assert.notEqual(newItem.image, originalImage);
    assert.equal((await request(newItem.image.slice(5), null, cookie)).status, 200);
    assert.equal((await request(newItem.image.slice(5), null, otherCookie)).status, 404);
  } finally { await pg.close(); }
});
