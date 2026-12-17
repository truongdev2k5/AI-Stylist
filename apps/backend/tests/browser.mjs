import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
const origin = "http://127.0.0.1:32491";
const { api, pg } = await fixture(origin);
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
  await click("Thêm món đồ");
  await fill("name", "Váy thử");
  await fill("color", "Đen");
  await p.locator("select[name=category]").selectOption({ label: "Váy liền" });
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
  await p.locator("button.look").first().click();
  await click("Chọn bộ này");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.reload();
  await click("Phản hồi");
  await p.locator(".review").getByText("Váy thử").waitFor();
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
  console.log(
    "PASS API browser: recovery, login, add, edit, reload, recommendation, logout, no browser storage",
  );
} finally {
  await browser?.close();
  server.close();
  await pg.close();
}
