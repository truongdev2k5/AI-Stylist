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
  const original = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 320;
    const ctx = c.getContext("2d"); ctx.fillStyle = "white"; ctx.fillRect(0, 0, 320, 320);
    ctx.fillStyle = "#2468ad"; ctx.fillRect(90, 30, 140, 240);
    return c.toDataURL("image/png").split(",")[1];
  });
  const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" };
  let mattingCalls = 0;
  await page.route("http://127.0.0.1:8765/**", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (route.request().url().includes("/matting?")) {
      mattingCalls++;
      const output = route.request().url().includes("target=pants") ? pantsPng : png;
      return route.fulfill({ status: 200, contentType: "image/png", headers: cors, body: Buffer.from(output, "base64") });
    }
    const target = new URL(route.request().url()).searchParams.get("target");
    const category = target === "dress" ? "Váy liền" : target === "pants" || target === "skirt" ? "Quần / váy" : "Áo";
    return route.fulfill({ status: 200, contentType: "application/json", headers: cors,
      body: JSON.stringify({ name: "Gợi ý", category, color: "Xanh", style: "" }) });
  });
  for (const [name, category] of [["Áo thử Camera", "Áo"], ["Quần thử Camera", "Quần / váy"],
    ["Chân váy thử", "Quần / váy"], ["Váy liền thử", "Váy liền"]]) {
    await page.getByRole("button", { name: "Thêm món đồ" }).click();
    await page.getByLabel("Tên món đồ").fill(name);
    await page.getByLabel("Màu sắc").fill("Xanh");
    await page.getByLabel("Nhóm đồ").selectOption({ label: category });
    await page.locator('input[name="photo"]').setInputFiles({
      name: "original.png", mimeType: "image/png", buffer: Buffer.from(original, "base64"),
    });
    await page.getByRole("button", { name: "Tách nền và xử lý ảnh" }).click();
    await page.getByText(/Đã tách nền và điền gợi ý/).waitFor();
    await page.getByRole("button", { name: "Lưu món đồ" }).click();
  }
  assert.equal(mattingCalls, 4);
  await page.reload();
  await page.getByRole("button", { name: "Phòng thử đồ" }).waitFor();
  await page.getByRole("button", { name: "Phòng thử đồ" }).click();
  await page.getByRole("group", { name: "Áo và váy trong tủ" }).waitFor();
  await page.getByRole("group", { name: "Quần trong tủ" }).waitFor();
  await page.getByRole("button", { name: "Áo thử Camera" }).click();
  await page.getByRole("button", { name: "Quần thử Camera" }).click();
  await page.getByRole("button", { name: "Chân váy thử" }).click();
  await page.getByRole("group", { name: "Quần trong tủ" }).waitFor({ state: "hidden" });
  assert.equal(await page.getByRole("group", { name: "Quần trong tủ" }).count(), 0);
  await page.getByRole("button", { name: "Váy liền thử" }).click();
  await page.getByRole("button", { name: "Áo thử Camera" }).click();
  assert.equal(mattingCalls, 4, "Selecting saved garments must not run matting again");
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
