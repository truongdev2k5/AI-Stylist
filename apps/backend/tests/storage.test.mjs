import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localPrivate } from "../src/infrastructure/storage/private.ts";
import { r2 } from "../src/infrastructure/storage/r2.ts";
const key = crypto.randomUUID();
const bytes = Buffer.from("private test");
test("local storage private directory and key validation", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stylist-"));
  const store = localPrivate(dir);
  await store.put(key, bytes);
  assert.deepEqual(await store.get(key), bytes);
  assert.throws(() => store.get("../bad"));
  await store.remove(key);
  await rmdir(dir);
});
test("R2 API request contract and errors with simulated transport", async () => {
  const requests = [];
  const store = r2(
    "a".repeat(32),
    "test-bucket",
    "test-only",
    async (url, options) => {
      assert.equal(options.headers.Authorization, "Bearer test-only");
      assert.equal(url.endsWith("/objects/" + key + ".webp"), true);
      requests.push(options.method);
      return new Response(bytes, { status: requests.length === 4 ? 403 : 200 });
    },
  );
  await store.put(key, bytes);
  assert.deepEqual(await store.get(key), bytes);
  await store.remove(key);
  await assert.rejects(store.get(key));
  assert.deepEqual(requests, ["PUT", "GET", "DELETE", "GET"]);
});
