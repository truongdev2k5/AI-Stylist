import assert from "node:assert/strict";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const png = readFileSync(resolve("apps/web/src/features/tryon/assets/41.png"));
const server = await createServer({ root: resolve("apps/web"), server: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  await page.route("http://127.0.0.1:8765/**", async (route) => {
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (route.request().url().includes("/matting?"))
      return route.fulfill({ status: 200, headers, contentType: "image/png", body: png });
    return route.fulfill({ status: 200, headers, contentType: "application/json",
      body: JSON.stringify({ name: "Áo dài tay trắng", category: "Áo", color: "Trắng", style: "" }) });
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await page.getByRole("button", { name: "Thêm món đồ" }).click();
  const dialog = page.getByRole("dialog");
  assert.equal(await dialog.locator("details").evaluate((el) => el.open), false);
  await dialog.locator('input[type="file"]').setInputFiles({ name: "shirt.png", mimeType: "image/png", buffer: png });
  await dialog.getByRole("button", { name: "Tách nền và xử lý ảnh" }).click();
  try {
    await dialog.getByText(/Đã tách nền và điền gợi ý/).waitFor({ timeout: 12000 });
  } catch (error) {
    console.error(await dialog.innerText());
    throw error;
  }
  assert.equal(await dialog.getByLabel("Tên món đồ").inputValue(), "Áo dài tay trắng");
  assert.equal(await dialog.getByLabel("Màu sắc").inputValue(), "Trắng");
  await dialog.getByText(/Ảnh gốc sẽ lưu trong tủ/).waitFor();
  await dialog.getByRole("button", { name: "Lưu món đồ" }).click();
  await dialog.waitFor({ state: "hidden" });
  const saved = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("ai-stylist-wardrobe");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, request = db.transaction("workspaces").objectStore("workspaces").getAll();
      request.onsuccess = () => { resolve(request.result.flat().find(item => item.name === "Áo dài tay trắng")); db.close(); };
      request.onerror = () => reject(request.error);
    };
  }));
  assert.ok(saved?.image?.startsWith("data:image/"));
  assert.ok(saved?.tryOnImage?.startsWith("data:image/"));
  console.log("PASS — local autofill and collapsed image settings");
} finally {
  await browser?.close();
  await server.close();
}
