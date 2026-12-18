import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { fixture } from "./fixture.mjs";
import { categories } from "../../web/src/features/wardrobe/types/garment.ts";
const origin = "http://127.0.0.1:32491";
const photo = await sharp({ create: { width: 4, height: 4, channels: 3, background: "white" } }).webp().toBuffer();
const samples = ["Áo mẫu một", "Áo mẫu hai"].map((name, index) => ({
  id: "sample-" + index, base: categories[0], name, color: "Kem", style: "", gender: "female",
}));
const { api, pg } = await fixture(origin, { list: async () => samples, photo: async () => photo }, undefined, async () => ({ recognized: true, name: "Đầm AI", categoryName: "Váy liền", color: "Đen", style: "Thanh lịch" }));
const app = new Hono().route("/", api);
app.use(
  "/*",
  serveStatic({
    root: fileURLToPath(new URL("../../web/dist-api/", import.meta.url)),
  }),
);
const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 32491 });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage();
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => console.log("JS", e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const fill = (k, v) => p.locator("input[name=" + k + "]").fill(v);
  await p.goto(origin);
  await p.locator(".auth-panel").waitFor();
  assert.equal(await p.locator(".admin-hint,.try-demo").count(), 0);
  await click("Quên mật khẩu?");
  await fill("email", "linh@example.test");
  await click("Gửi mã xác thực");
  await fill("otp", "123456");
  assert.equal(await p.locator(".demo-otp").count(), 0);
  await click("Xác nhận");
  await fill("password", "example-password");
  await fill("confirm", "example-password");
  await click("Đặt lại mật khẩu");
  await p.getByRole("status").waitFor();
  await fill("email", "linh@example.test");
  await fill("password", "example-password");
  await click("Đăng nhập");
  await click("Chọn từ thư viện");
  const library = p.getByRole("dialog", { name: "Chọn từ thư viện" });
  const first = library.locator("article").filter({ hasText: samples[0].name });
  const second = library.locator("article").filter({ hasText: samples[1].name });
  await first.getByRole("button", { name: "Thêm vào tủ" }).click();
  await first.getByRole("button", { name: "Đã thêm" }).waitFor();
  await first.getByRole("button", { name: "Đã thêm" }).click();
  await first.getByRole("status").getByText("Mẫu này đã có trong tủ đồ của bạn.").waitFor();
  assert.equal(await library.isVisible(), true);
  await second.getByRole("button", { name: "Thêm vào tủ" }).click();
  await second.getByRole("button", { name: "Đã thêm" }).waitFor();
  await library.getByRole("button", { name: "Đóng" }).click();
  await p.reload();
  await click("Chọn từ thư viện");
  await p.getByRole("dialog", { name: "Chọn từ thư viện" })
    .getByRole("button", { name: "Đã thêm" }).first().waitFor();
  await p.getByRole("dialog", { name: "Chọn từ thư viện" })
    .getByRole("button", { name: "Đóng" }).click();
  await p.getByRole("button", { name: "Hồ sơ", exact: true }).click();
  const permission = p.getByRole("switch", { name: "Phân tích ảnh bằng AI" });
  await permission.click();
  await p.getByRole("switch", { name: "Phân tích ảnh bằng AI", checked: true }).waitFor();
  await p.getByRole("button", { name: /^Tủ đồ\s/ }).click();
  await click("Thêm món đồ");
  await fill("name", "Váy thử");
  await fill("color", "Đen");
  await p.locator("select[name=category]").selectOption({ label: "Váy liền" });
  await p.locator("select[name=style]").selectOption({ label: "Thanh lịch" });
  const largePhoto = await sharp(randomBytes(1400 * 1400 * 3), {
    raw: { width: 1400, height: 1400, channels: 3 },
  }).png().toBuffer();
  assert.ok(largePhoto.length > 1024 * 1024);
  await p.locator("input[name=photo]").setInputFiles({
    name: "large.png", mimeType: "image/png", buffer: largePhoto,
  });
  const analyze = p.getByRole("button", { name: "Phân tích ảnh bằng AI" });
  assert.equal(await analyze.isEnabled(), false);
  await p.getByRole("checkbox", { name: /Tôi xác nhận ảnh/ }).check();
  await analyze.click();
  await p.getByRole("status").getByText(/Đã điền gợi ý từ AI/).waitFor();
  assert.equal(await p.locator("input[name=name]").inputValue(), "Đầm AI");
  assert.equal(await p.locator("input[name=color]").inputValue(), "Đen");
  assert.equal(await p.locator("select[name=category] option:checked").textContent(), "Váy liền");
  await fill("name", "Váy thử");
  await click("Lưu món đồ");
  await p.getByText("Váy thử", { exact: true }).click();
  await click("Sửa");
  await p.locator("select[name=status]").selectOption({ label: "Đang giặt" });
  await click("Lưu món đồ");
  await p
    .getByRole("dialog")
    .getByText(/Đang giặt/)
    .waitFor();
  await p.reload();
  await p.getByText("Váy thử", { exact: true }).click();
  await p
    .getByRole("dialog")
    .getByText(/Đang giặt/)
    .waitFor();
  await click("Sửa");
  await p.locator("select[name=status]").selectOption({ label: "Sẵn sàng" });
  await click("Lưu món đồ");
  await p
    .getByRole("dialog")
    .getByText(/Sẵn sàng/)
    .waitFor();
  await click("Đóng");
  await click("Gợi ý hôm nay");
  await click("Tự do");
  const picker = p.locator(".requirement-picker");
  assert.equal(await picker.locator("legend").count(), 0);
  const pickerWidth = (await picker.boundingBox()).width;
  const textBox = await p.locator(".extra-requirement").boundingBox();
  const labelBox = await p.locator(".refine > label").boundingBox();
  const pickerBox = await picker.boundingBox();
  assert.ok(pickerWidth > textBox.width);
  assert.ok(Math.abs(labelBox.y + labelBox.height / 2 - pickerBox.y - pickerBox.height / 2) < 3);
  await p.getByRole("checkbox", { name: "Thêm giày", exact: true }).check();
  await p.getByRole("checkbox", { name: "Không dùng giày", exact: true }).check();
  assert.equal(await p.getByRole("checkbox", { name: "Thêm giày", exact: true }).isChecked(), false);
  await p.getByRole("checkbox", { name: "Ưu tiên món yêu thích", exact: true }).check();
  await click("Áp dụng");
  await click("Gợi ý lại");
  await click("Đã chọn 2 yêu cầu");
  await click("Đặt lại");
  await click("Áp dụng");
  await click("Gợi ý lại");
  await p.locator("#extra-requirement").fill("không giày");
  await click("Gợi ý lại");
  await click("Đã chọn 1 yêu cầu");
  assert.equal(await p.getByRole("checkbox", { name: "Không dùng giày", exact: true }).isChecked(), true);
  await click("Áp dụng");
  await p.locator("button.look").first().click();
  await p.route("**/api/events", async (route) => {
    if (route.request().method() === "POST")
      await route.fulfill({ status: 409, json: { error: "Test conflict" } });
    else await route.continue();
  });
  await click("Chọn bộ này");
  await p.getByRole("dialog").getByRole("alert").waitFor();
  await p.unroute("**/api/events");
  await click("Chọn bộ này");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.locator("button.look").first().click();
  await click("Bỏ qua bộ này");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.reload();
  await click("Phản hồi");
  await p.locator(".review").getByText("Váy thử").first().waitFor();
  assert.deepEqual(
    await p.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  );
  await click("Đăng xuất");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng xuất" })
    .click();
  await p.locator(".auth-panel").waitFor();
  await fill("email", "admin@example.test");
  await fill("password", "example-password");
  await click("Đăng nhập");
  await click("Nhật ký quản trị");
  await p.getByRole("heading", { name: "Nhật ký quản trị" }).waitFor();
  await p.getByRole("alert").waitFor({ state: "hidden" });
  await p.locator(".audit-filters select").first().selectOption("update");
  await p.getByRole("heading", { name: "Nhật ký quản trị" }).waitFor();
  console.log(
    "PASS API browser: recovery, login, add, edit, reload, recommendation, logout, no browser storage",
  );
} finally {
  await browser?.close();
  server.close();
  await pg.close();
}
