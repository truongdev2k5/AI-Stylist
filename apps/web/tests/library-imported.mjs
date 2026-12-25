import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const server = await createServer({ root: resolve("apps/web"), server: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  let matting = 0;
  page.on("request", req => { if (req.url().includes("127.0.0.1:8765/matting")) matting++; });
  await page.goto(process.argv.includes("--html")
    ? pathToFileURL(resolve("AI-Stylist-Demo.html")).href
    : `http://127.0.0.1:${server.httpServer.address().port}`);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await page.getByRole("button", { name: "Chọn từ thư viện" }).click();
  const dialog = page.getByRole("dialog", { name: "Chọn từ thư viện" });
  await dialog.getByLabel("Tìm mẫu").fill("Áo dài nam tím hoa văn");
  const card = dialog.locator("article").first();
  await card.waitFor();
  await card.locator("img").evaluate(img => img.decode());
  await card.getByRole("button", { name: "Thêm vào tủ" }).click();
  await card.getByRole("button", { name: "Đã thêm" }).waitFor();
  await dialog.getByLabel("Tìm mẫu").fill("Sơ mi sọc");
  const shirt = dialog.locator("article").first();
  await shirt.getByRole("button", { name: "Thêm vào tủ" }).click();
  await shirt.getByRole("button", { name: "Đã thêm" }).waitFor();
  await dialog.getByLabel("Tìm mẫu").fill("Loafer đế dày");
  const shoe = dialog.locator("article").first();
  await shoe.getByRole("button", { name: "Thêm vào tủ" }).click();
  await shoe.getByRole("button", { name: "Đã thêm" }).waitFor();
  const saved = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("ai-stylist-wardrobe", 1);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction("workspaces").objectStore("workspaces").getAll();
      read.onsuccess = () => { resolve(read.result.flat()); db.close(); };
      read.onerror = () => reject(read.error);
    };
    request.onerror = () => reject(request.error);
  }));
  assert.ok(saved.find(item => item.name === "Sơ mi sọc")?.tryOnImage?.startsWith("data:image/"));
  assert.equal(saved.find(item => item.name === "Loafer đế dày")?.tryOnImage, undefined);
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  await page.getByRole("button", { name: "Áo dài nam tím hoa văn" }).click();
  assert.equal(matting, 0);
  await page.reload();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  await page.getByRole("button", { name: "Áo dài nam tím hoa văn" }).click();
  assert.equal(matting, 0);
  await page.getByRole("button", { name: "Tủ đồ", exact: false }).first().click();
  let processedBytes = 0;
  await page.route("http://127.0.0.1:8765/matting**", async route => {
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    processedBytes = route.request().postDataBuffer()?.length ?? 0;
    return route.fulfill({ status: 200, headers, contentType: "image/webp",
      body: await readFile("database/library/assets/male-ao-041.cutout.webp") });
  });
  await page.getByRole("button", { name: "Thêm món đồ" }).click();
  const form = page.getByRole("dialog", { name: "Thêm món đồ" });
  const large = await sharp(randomBytes(2800 * 2800 * 3), {
    raw: { width: 2800, height: 2800, channels: 3 },
  }).png().toBuffer();
  assert.ok(large.length > 20 * 1024 * 1024);
  await form.locator('input[name="photo"]').setInputFiles({ name: "large.png", mimeType: "image/png", buffer: large });
  await form.getByLabel("Tên món đồ").fill("Áo tải lên kiểm thử");
  await form.getByLabel("Màu sắc").fill("Xanh");
  await form.getByRole("button", { name: "Lưu món đồ" }).click();
  await page.getByText("Áo tải lên kiểm thử", { exact: true }).waitFor();
  assert.ok(matting > 0);
  assert.ok(processedBytes > 0 && processedBytes < large.length);
  console.log("PASS — library image, saved cutout and camera selection after reload");
} finally {
  await browser?.close();
  await server.close();
}
