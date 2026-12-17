import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(4000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(pathToFileURL(resolve("AI-Stylist-Demo.html")).href);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await click("Hồ sơ");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "AI-Stylist-Ho-so-V6.png", fullPage: true });
  const name = page.getByLabel("Tên hiển thị");
  await name.fill("  ");
  assert.ok(await page.getByRole("button", { name: "Lưu hồ sơ" }).isDisabled());
  await name.fill("Minh Anh");
  await click("Tối giản");
  await click("Lưu hồ sơ");
  const toggle = page.getByRole("switch", { name: "Cá nhân hóa gợi ý" });
  assert.equal(await toggle.getAttribute("aria-checked"), "false");
  await toggle.click();
  await page.reload();
  await click("Hồ sơ");
  assert.equal(await name.inputValue(), "Minh Anh");
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-checked"), "false");
  await click("Yêu cầu xuất dữ liệu");
  await click("Xác thực demo");
  await click("Xác nhận gửi");
  await click("Yêu cầu xóa dữ liệu");
  await click("Hủy");
  assert.equal(await page.getByText("Đã tiếp nhận").count(), 1);
  await click("Yêu cầu xóa dữ liệu");
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now + 601000;
  });
  await click("Xác nhận gửi");
  await click("Xác thực demo");
  await click("Xác nhận gửi");
  await page.reload();
  await click("Hồ sơ");
  assert.equal(await page.getByText("Đã tiếp nhận").count(), 2);
  assert.equal(await name.inputValue(), "Minh Anh");
  for (const width of [1200, 980, 760, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
  }
  console.log("Profile UI OK");
} finally {
  await browser.close();
}
