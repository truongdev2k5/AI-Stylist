import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { fixture } from "./fixture.mjs";

test("wardrobe and camera images persist separately and remain private", async () => {
  const origin = "http://127.0.0.1:3210";
  const { api, pg, photos } = await fixture(origin);
  const request = (path, body, cookie) => api.request("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  try {
    const login = async email => {
      const response = await request("auth/login", { email, password: "example-test" });
      return response.headers.getSetCookie()[0].split(";")[0];
    };
    const cookie = await login("camera@example.test");
    const other = await login("other-camera@example.test");
    const [category] = (await (await request("catalog", null, cookie)).json()).category;
    const original = await sharp({ create: { width: 100, height: 100, channels: 3, background: "white" } }).png().toBuffer();
    const cutout = await sharp({ create: { width: 100, height: 100, channels: 4, background: "#2288cc80" } }).png().toBuffer();
    const url = bytes => "data:image/png;base64," + bytes.toString("base64");
    const draft = { id: crypto.randomUUID(), category: category.id, name: "Áo thử",
      color: "Xanh", style: "", status: "Sẵn sàng", image: url(original), tryOnImage: url(cutout) };
    const saved = await request("items", draft, cookie);
    assert.equal(saved.status, 200, await saved.clone().text());
    const [item] = await saved.json();
    assert.ok(item.image && item.tryOnImage && item.image !== item.tryOnImage);
    assert.equal(photos.size, 2);
    const [reloaded] = await (await request("items", null, cookie)).json();
    assert.equal(reloaded.tryOnImage, item.tryOnImage);
    for (const path of [item.image, item.tryOnImage]) {
      assert.equal((await request(path.slice(5), null, cookie)).status, 200);
      assert.equal((await request(path.slice(5), null, other)).status, 404);
    }
    const replacement = await request("items", { ...item, image: url(original) }, cookie);
    assert.equal(replacement.status, 200);
    const [changed] = await replacement.json();
    assert.equal(changed.tryOnImage, undefined);
    assert.equal((await request(item.tryOnImage.slice(5), null, cookie)).status, 404);
  } finally { await pg.close(); }
});
