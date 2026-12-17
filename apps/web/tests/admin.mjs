import { chromium } from "playwright-core";
import { createServer } from "vite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const server = await createServer({
  root: "apps/web",
  server: { host: "127.0.0.1" },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  await server.listen();
  for (const url of [
    server.resolvedUrls.local[0],
    pathToFileURL(resolve("AI-Stylist-Demo.html")).href,
  ]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const user = await context.newPage(),
      admin = await context.newPage();
    context.setDefaultTimeout(9000);
    for (const p of [user, admin]) {
      p.on("pageerror", console.error);
      await p.goto(url, { timeout: 60000 });
    }
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).click();
    const fill = (p, name, value) =>
      p.locator("input[name=" + name + "]").fill(value);
    const email = "test@example.test",
      pw = "test-1234";
    async function login(p, e, password) {
      await fill(p, "email", e);
      await fill(p, "password", password);
      await click(p, "Đăng nhập");
    }
    await click(user, "Đăng ký");
    await fill(user, "name", "Đỗ Xuân");
    await fill(user, "email", email);
    await fill(user, "password", pw);
    await fill(user, "confirm", pw);
    await click(user, "Tạo tài khoản");
    await user.getByRole("status").waitFor();
    await login(user, email, pw);
    await user.locator("article").first().waitFor();
    await login(admin, "admin@stylist.test", "Stylist@123");
    await admin
      .getByText(email, { exact: true })
      .waitFor({ timeout: 2500 })
      .catch(async (e) => {
        console.log(await admin.locator("body").innerText());
        throw e;
      });
    await admin.screenshot({ path: "admin8.png" });
    for (const width of [1024, 768, 390, 320]) {
      await admin.setViewportSize({ width, height: 800 });
      assert.ok(
        await admin.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        String(width),
      );
    }
    const search = admin.getByRole("searchbox");
    await search.fill("nonexistent");
    await admin.getByText(/Không tìm thấy/).waitFor();
    await search.fill("do xuan");
    const select = () => admin.getByText(email, { exact: true }).click();
    await select();
    await click(admin, "Khóa tài khoản");
    await click(admin, "Hủy");
    await click(admin, "Khóa tài khoản");
    await click(admin, "Xác nhận khóa");
    await user.getByText("Tài khoản đã bị khóa", { exact: true }).waitFor();
    await click(user, "Về đăng nhập");
    await login(user, email, pw);
    await user.getByRole("alert").filter({ hasText: "bị khóa" }).waitFor();
    await admin.reload();
    await admin.getByRole("button", { name: /Đã khóa 1/ }).click();
    await select();
    await click(admin, "Mở khóa tài khoản");
    await click(admin, "Xác nhận mở khóa");
    await login(user, email, pw);
    await user.locator("article").first().waitFor();
    await admin.setViewportSize({ width: 1440, height: 900 });
    await click(admin, "Danh mục phối đồ");
    const add = async (name, base) => {
      await click(admin, "Thêm mới");
      await fill(admin, "name", name);
      await admin.locator("select[name=base]").selectOption(base);
      await click(admin, "Lưu");
    };
    await add("Áo sơ mi", "Áo");
    await add("áo sơ mi", "Áo");
    await admin.getByRole("alert").waitFor();
    await click(admin, "Hủy");
    await click(user, "Thêm món đồ");
    await fill(user, "name", "Sơ mi lụa");
    await fill(user, "color", "Kem");
    await user
      .locator("select[name=category]")
      .selectOption({ label: "Áo sơ mi" });
    await click(user, "Lưu món đồ");
    await click(admin, "Sửa Áo sơ mi");
    await fill(admin, "name", "Áo sơ mi lụa");
    await click(admin, "Lưu");
    await user.getByRole("button", { name: /Áo sơ mi lụa 1/ }).waitFor();
    await click(admin, "Ngừng dùng Áo sơ mi lụa");
    await click(admin, "Ngừng sử dụng");
    await click(user, "Thêm món đồ");
    assert.equal(
      await user.getByRole("option", { name: "Áo sơ mi lụa" }).count(),
      0,
    );
    await user.keyboard.press("Escape");
    await click(admin, "Kích hoạt Áo sơ mi lụa");
    await click(admin, "Kích hoạt lại");
    await admin.getByRole("button", { name: /Hoàn cảnh phối đồ/ }).click();
    await add("Đi học", "Đi làm");
    await click(user, "Gợi ý hôm nay");
    await click(user, "Đi học");
    await user.locator(".look").first().waitFor();
    await click(admin, "Ngừng dùng Đi học");
    await click(admin, "Ngừng sử dụng");
    await user
      .getByRole("button", { name: "Đi học" })
      .waitFor({ state: "hidden" });
    await admin.reload();
    await click(admin, "Danh mục phối đồ");
    await admin.getByRole("button", { name: "Sửa Áo sơ mi lụa" }).waitFor();
    await admin.screenshot({ path: "catalog9.png" });
    for (const width of [1024, 768, 390, 320]) {
      await admin.setViewportSize({ width, height: 850 });
      assert.ok(
        await admin.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        String(width),
      );
    }
    console.log("PASS admin", new URL(url).protocol);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
