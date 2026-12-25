import { readdir, readFile, writeFile, mkdir, unlink, rename, stat } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { categories } from "../../web/src/features/wardrobe/types/garment.ts";
import { libraryEntry } from "../src/modules/wardrobe/library.ts";

const { positionals, values } = parseArgs({ args: process.argv.slice(2), allowPositionals: true,
  options: { gender: { type: "string" } } });
const source = positionals[0];
if (!source) throw Error("Usage: npm run import:library -- <image-folder> --gender male|female");
if (values.gender && !["male", "female", "unspecified"].includes(values.gender)) throw Error("Invalid --gender; use male, female or unspecified");
const root = resolve(source);
const destination = positionals[1]
  ? pathToFileURL(resolve(positionals[1]) + sep)
  : new URL("../../../database/library/", import.meta.url);
const manifest = new URL("manifest.json", destination);
const assets = new URL("assets/", destination);
const groups = ["ao", "quan-vay", "vay-lien", "ao-khoac", "giay", "tui"];
const existing = (await readFile(manifest, "utf8"));
const entries = JSON.parse(existing).map((e) => libraryEntry.parse(e));
let metadata = {};
try { metadata = JSON.parse(await readFile(join(root, "metadata.json"), "utf8")); }
catch (e) { if (e.code !== "ENOENT") throw e; }
await mkdir(assets, { recursive: true });
const created = [];
const temporary = new URL("manifest.importing.json", destination);
let temporaryCreated = false;
try {
  for (const [index, group] of groups.entries()) {
    let files;
    try { files = await readdir(join(root, group), { withFileTypes: true }); }
    catch (e) { if (e.code === "ENOENT") continue; throw e; }
    for (const file of files.filter((f) => f.isFile() && /\.(png|jpe?g|webp)$/i.test(f.name))) {
      const match = new RegExp(`^${group}-(\\d{3})\\.(png|jpe?g|webp)$`, "i").exec(file.name);
      if (!match || Number(match[1]) < 1 || Number(match[1]) > 100)
        throw Error(`Invalid filename in ${group}: ${file.name}`);
      const sourceId = `${group}-${match[1]}`;
      const meta = metadata[sourceId] ?? {};
      const gender = meta.gender ?? values.gender;
      if (!["male", "female", "unspecified"].includes(gender)) throw Error(`Specify gender for ${sourceId}`);
      const id = gender === "unspecified" ? sourceId : `${gender}-${sourceId}`;
      if (entries.some((e) => e.id === id)) throw Error(`Duplicate ID: ${id}`);
      const input = join(root, group, file.name);
      if ((await stat(input)).size > 100 * 1024 * 1024) throw Error(`Image exceeds 100 MB: ${id}`);
      const entry = libraryEntry.parse({ id, base: categories[index],
        name: meta.name ?? `${categories[index]} ${match[1]}`,
        color: meta.color ?? "Chưa xác định", style: meta.style ?? "", gender });
      const image = sharp(input, { limitInputPixels: 100000000, failOn: "warning" });
      const info = await image.metadata();
      if (!["png", "jpeg", "webp"].includes(info.format) || (info.pages ?? 1) > 1)
        throw Error(`Unsupported image: ${id}`);
      const bytes = await image.rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 }).toBuffer();
      const output = new URL(`${id}.webp`, assets);
      await writeFile(output, bytes, { flag: "wx" });
      created.push(output);
      entries.push(entry);
    }
  }
  if (!created.length) throw Error("No images found in supported folders");
  await writeFile(temporary, JSON.stringify(entries, null, 2) + "\n", { flag: "wx" });
  temporaryCreated = true;
  await rename(temporary, manifest);
  console.log(`Imported ${created.length} images; ${entries.length} total.`);
} catch (error) {
  for (const file of created) await unlink(file).catch(() => {});
  if (temporaryCreated) await unlink(temporary).catch(() => {});
  throw error;
}
