import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(6000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (name, value) =>
    page.locator('input[name="' + name + '"]').fill(value);
  const setPassword = async (value) => {
    await fill("password", value);
    await fill("confirm", value);
  };
  await page.goto(pathToFileURL(resolve("AI-Stylist-Demo.html")).href);
  await page.locator(".auth-panel").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "login.png" });
  for (const width of [1024, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await click("Đăng ký");
  await fill("name", "An Nhiên");
  await fill("email", "an@example.test");
  await setPassword("sample-123");
  await click("Tạo tài khoản");
  await page.getByRole("status").waitFor();
  await click("Quên mật khẩu?");
  await fill("email", "an@example.test");
  await click("Gửi mã xác thực");
  const code = await page.locator(".demo-otp strong").innerText();
  assert.match(code, /^[0-9]{6}$/);
  await fill("otp", code === "000000" ? "111111" : "000000");
  await click("Xác nhận");
  await page.getByRole("alert").waitFor();
  assert.equal(await page.locator("input[name=password]").count(), 0);
  await fill("otp", code);
  await click("Xác nhận");
  await setPassword("sample-456");
  await click("Đặt lại mật khẩu");
  await page.getByText(/Đặt lại mật khẩu thành công/).waitFor();
  await fill("password", "sample-123");
  await click("Đăng nhập");
  await page.getByRole("alert").waitFor();
  await fill("password", "sample-456");
  await click("Đăng nhập");
  await page.locator("article").first().waitFor();
  await page.reload();
  await click("Hồ sơ");
  await page.locator(".identity").getByText("Tài khoản cục bộ").waitFor();
  const name = page.getByLabel("Tên hiển thị");
  assert.equal(await name.inputValue(), "An Nhiên");
  await name.fill("An");
  await click("Lưu hồ sơ");
  const dialog = page.getByRole("dialog", { name: "Xác nhận đăng xuất" });
  for (const action of ["Hủy", "Đóng", "Escape"]) {
    await click("Đăng xuất");
    await dialog.waitFor();
    if (action === "Escape") await page.keyboard.press("Escape");
    else await dialog.getByRole("button", { name: action }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await name.inputValue(), "An");
  }
  await click("Đăng xuất");
  await dialog.getByRole("button", { name: "Đăng xuất" }).click();
  await page.reload();
  await click("Khám phá tủ đồ mẫu");
  await click("Hồ sơ");
  await page.locator(".identity").getByText("Tài khoản demo").waitFor();
  assert.equal(await name.inputValue(), "Linh");
  console.log("PASS auth, recovery, reload, logout, separate profile");
} finally {
  await browser.close();
}
