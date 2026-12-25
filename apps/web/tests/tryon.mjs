import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const url = process.env.STYLIST_TEST_URL ?? "http://127.0.0.1:5198/";
const server = process.env.STYLIST_TEST_URL ? null : spawn(process.execPath, [
  "node_modules/vite/bin/vite.js", "apps/web", "--host", "127.0.0.1", "--port", "5198", "--strictPort",
], { stdio: "ignore" });
let ready = false;
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(url)).ok) { ready = true; break; } } catch {}
  await delay(200);
}
if (!ready) { server?.kill(); throw Error("Không khởi động được Vite kiểm thử."); }

const browser = await chromium.launch({
  channel: "chrome", headless: true,
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--no-proxy-server"],
});
try {
  const context = await browser.newContext({ permissions: ["camera"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await page.getByRole("button", { name: "Thêm món đồ" }).click();
  await page.getByLabel("Tên món đồ").fill("Áo thử Camera");
  await page.getByLabel("Màu sắc").fill("Xanh");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320; canvas.height = 300;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#2468ad";
    ctx.fillRect(90, 30, 140, 240);
    ctx.fillRect(20, 40, 70, 105);
    ctx.fillRect(230, 40, 70, 105);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator('input[name="photo"]').setInputFiles({
    name: "shirt.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  await page.getByRole("button", { name: "Lưu món đồ" }).click();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  for (let id = 41; id <= 55; id++) {
    await page.getByLabel("Áo", { exact: true }).selectOption("sample:" + id);
    await page.waitForTimeout(150);
    await page.getByText("Đang chuẩn bị áo…").waitFor({ state: "hidden", timeout: 20000 });
    assert.equal(await page.getByRole("alert").count(), 0, "Áo mẫu " + id);
  }
  await page.getByLabel("Quần", { exact: true }).selectOption("sample:pants");
  await page.waitForTimeout(150);
  await page.getByText("Đang chuẩn bị quần…").waitFor({ state: "hidden" });
  await page.getByLabel("Áo", { exact: true }).selectOption({ label: "Áo thử Camera" });
  await page.getByRole("button", { name: "Bật camera" }).click();
  await page.getByText("Đang nhận diện · CPU", { exact: true }).waitFor({ timeout: 60000 });
  assert.equal(await page.locator('video').evaluate(v => v.videoWidth > 0), true);
  assert.equal(await page.getByRole("alert").count(), 0);
  await page.getByRole("button", { name: "Tắt camera" }).click();
  assert.equal(await page.locator('video').evaluate(v => v.srcObject === null), true);
  assert.deepEqual(errors, []);
  console.log("PASS — tủ đồ, ảnh alpha, khởi tạo MediaPipe và vòng đời camera giả lập");
} finally {
  await browser.close();
  server?.kill();
}
