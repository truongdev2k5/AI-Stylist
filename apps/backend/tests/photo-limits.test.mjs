import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { decodePhoto } from "../src/infrastructure/storage/private.ts";

test("processed photos above the old 1 MB limit can be saved", async () => {
  const input = await sharp(randomBytes(900 * 900 * 3), {
    raw: { width: 900, height: 900, channels: 3 },
  }).png().toBuffer();
  assert.ok(input.length > 1024 * 1024);
  const result = await decodePhoto("data:image/png;base64," + input.toString("base64"));
  assert.equal((await sharp(result).metadata()).format, "webp");
});

test("processed photo size is still bounded", async () => {
  const oversized = Buffer.alloc(5 * 1024 * 1024 + 1).toString("base64");
  await assert.rejects(decodePhoto("data:image/png;base64," + oversized), /5 MB/);
});
