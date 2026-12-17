import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

test("imports and rejects duplicate library images", async () => {
  const root = await mkdtemp(join(tmpdir(), "stylist-import-test-"));
  const source = join(root, "source"), dest = join(root, "dest");
  const group = join(source, "ao"), assets = join(dest, "assets");
  await mkdir(group, { recursive: true });
  await mkdir(dest);
  const input = join(group, "ao-001.png"), manifest = join(dest, "manifest.json");
  const output = join(assets, "female-ao-001.webp"), maleOutput = join(assets, "male-ao-001.webp");
  try {
    await writeFile(input, await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } }).png().toBuffer());
    await writeFile(manifest, "[]");
    const script = fileURLToPath(new URL("../scripts/import-library.mjs", import.meta.url));
    const run = (gender) => spawnSync(process.execPath, [script, source, dest, ...(gender ? ["--gender", gender] : [])], { encoding: "utf8" });
    assert.notEqual(run().status, 0);
    const first = run("female");
    assert.equal(first.status, 0, first.stderr);
    const saved = JSON.parse(await readFile(manifest, "utf8"));
    assert.equal(saved[0].id, "female-ao-001");
    assert.equal(saved[0].gender, "female");
    assert.equal((await sharp(output).metadata()).format, "webp");
    assert.notEqual(run("female").status, 0);
    assert.deepEqual(JSON.parse(await readFile(manifest, "utf8")), saved);
    const male = run("male");
    assert.equal(male.status, 0, male.stderr);
    assert.equal(JSON.parse(await readFile(manifest, "utf8"))[1].id, "male-ao-001");
    assert.equal((await sharp(maleOutput).metadata()).format, "webp");
  } finally {
    for (const file of [input, output, maleOutput, manifest]) await unlink(file).catch(() => {});
    for (const dir of [group, source, assets, dest, root]) await rmdir(dir).catch(() => {});
  }
});
