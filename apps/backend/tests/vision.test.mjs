import test from "node:test";
import assert from "node:assert/strict";
import { geminiVision } from "../src/infrastructure/ai/gemini/vision.ts";

test("Gemini sends normalized bytes and active labels, without persistence or account data", async () => {
  const expected = { recognized: true, name: "Áo sơ mi", categoryName: "Áo", color: "Trắng", style: "Công sở" };
  const vision = geminiVision("test-key", "test-model", async (url, options) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/interactions");
    assert.equal(options.headers["x-goog-api-key"], "test-key");
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.model, "test-model");
    assert.deepEqual(body.input[1], { type: "image", data: "YWJj", mime_type: "image/webp" });
    assert.deepEqual(body.response_format.schema.properties.categoryName.enum, ["Áo", ""]);
    return Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(expected) }] }] });
  });
  assert.deepEqual(await vision(Buffer.from("abc"), ["Áo"]), expected);
});

test("Gemini errors and invalid output are safe to display", async () => {
  for (const [provider, status] of [
    [async () => Response.json({}, { status: 429 }), 429],
    [async () => Response.json({ error: "secret" }, { status: 403 }), 503],
    [async () => Response.json({ steps: [] }), 503],
    [async () => { throw Error("secret"); }, 503],
  ]) {
    const vision = geminiVision("test-key", "test-model", provider);
    await assert.rejects(vision(Buffer.from("abc"), ["Áo"]), (e) => e.status === status && !e.message.includes("secret"));
  }
});
