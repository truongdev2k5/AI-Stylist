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
  await page.getByRole("button", { name: "Thêm món đồ" }).click();
  await page.getByLabel("Tên món đồ").fill("Quần thử Camera");
  await page.getByLabel("Màu sắc").fill("Xanh");
  await page.getByLabel("Nhóm đồ").selectOption({ label: "Quần / váy" });
  const pantsPng = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 200; canvas.height = 300;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#345678";
    ctx.fillRect(30, 20, 140, 75);
    ctx.fillRect(30, 95, 60, 190);
    ctx.fillRect(110, 95, 60, 190);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator('input[name="photo"]').setInputFiles({
    name: "pants.png", mimeType: "image/png", buffer: Buffer.from(pantsPng, "base64"),
  });
  await page.getByRole("button", { name: "Lưu món đồ" }).click();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  await page.getByRole("group", { name: "Ngăn áo trong tủ" }).waitFor();
  await page.getByRole("group", { name: "Ngăn quần trong tủ" }).waitFor();
  assert.equal(await page.getByText(/15 áo nam kiểm thử/).count(), 0);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" };
  await page.route("http://127.0.0.1:8765/matting?*", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const output = route.request().url().includes("target=pants") ? pantsPng : png;
    return route.fulfill({ status: 200, contentType: "image/png", headers: cors, body: Buffer.from(output, "base64") });
  });
  await page.getByRole("button", { name: "Tách nền Sơ mi trắng công sở" }).click();
  await page.getByText("Đã tách nền, lưu và chọn Sơ mi trắng công sở để thử trên camera.").waitFor();
  const selectedShirt = page.getByRole("button", { name: /Sơ mi trắng công sở.*Có nền trong suốt/ });
  assert.equal(await selectedShirt.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Tách nền Quần tây ống rộng" }).click();
  await page.getByText("Đã tách nền, lưu và chọn Quần tây ống rộng để thử trên camera.").waitFor();
  const selectedPants = page.getByRole("button", { name: /Quần tây ống rộng.*Có nền trong suốt/ });
  assert.equal(await selectedPants.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: /Áo thử Camera.*Có nền trong suốt/ }).click();
  await page.getByRole("button", { name: /Quần thử Camera.*Có nền trong suốt/ }).click();
  await page.getByText("Đang chuẩn bị áo…").waitFor({ state: "hidden", timeout: 20000 });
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
