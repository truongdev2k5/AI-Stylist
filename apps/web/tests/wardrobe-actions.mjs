import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const server = await createServer({
  root: resolve("apps/web"),
  server: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${address.port}`);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await page.getByRole("button", { name: "Yêu thích Blazer màu be" }).click();
  await page.getByRole("heading", { name: "Tủ đồ của bạn" }).waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  const heart = page.getByRole("button", { name: "Yêu thích Blazer màu be" });
  await page.waitForFunction(() =>
    document.querySelector('button[aria-label="Yêu thích Blazer màu be"]')?.getAttribute("aria-pressed") === "true",
  );
  assert.equal(await heart.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: /Yêu thích \d/ }).first().click();
  await page.getByRole("heading", { name: "Yêu thích", exact: true }).waitFor();
  await heart.click();
  await page.getByText("Blazer màu be", { exact: true }).waitFor({ state: "detached" });
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.getByText("Sơ mi trắng công sở", { exact: true }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Sửa thông tin trang phục" });
  await edit.waitFor();
  assert.equal(await edit.locator('input[type="file"]').count(), 0);
  await edit.getByLabel("Tên món đồ").fill("Sơ mi công sở");
  await edit.getByRole("button", { name: "Lưu món đồ" }).click();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Tủ đồ", exact: false }).first().click();
  await page.getByRole("button", { name: "Thêm món đồ" }).click();
  assert.equal(await page.getByRole("dialog").locator('input[type="file"]').count(), 1);
  console.log("PASS favorite stays in wardrobe, favorites list, removal, edit and add photo controls");
} finally {
  await browser?.close();
  await server.close();
}
