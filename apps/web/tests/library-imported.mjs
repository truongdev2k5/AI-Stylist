import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  await page.getByRole("button", { name: "Áo dài nam tím hoa văn" }).click();
  assert.equal(matting, 0);
  await page.reload();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  await page.getByRole("button", { name: "Áo dài nam tím hoa văn" }).click();
  assert.equal(matting, 0);
  console.log("PASS — library image, saved cutout and camera selection after reload");
} finally {
  await browser?.close();
  await server.close();
}
