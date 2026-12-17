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
  const b = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const click = (name) => b(name).click();
  await page.goto(pathToFileURL(resolve("AI-Stylist-Demo.html")).href);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await click("Phản hồi");
  await click("Xem gợi ý");
  await page.locator(".look").nth(0).click();
  await click("Chọn bộ này");
  await click("Xem lịch sử");
  assert.equal(await b("Xác nhận đã mặc").count(), 1);
  await click("Thích");
  await click("Xác nhận đã mặc");
  await click("Gợi ý hôm nay");
  await click("Hẹn hò");
  await page.locator(".look").first().click();
  await click("Chọn bộ này");
  await click("Phản hồi");
  await click("Thêm lựa chọn chặn");
  await page.getByLabel("Phạm vi").selectOption("category");
  await page.getByRole("combobox", { name: "Lựa chọn" }).selectOption("Túi");
  await click("Chặn");
  await page.reload();
  await click("Phản hồi");
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator(".review").count(), 2);
  assert.equal(await b("Xác nhận đã mặc").count(), 1);
  await page.screenshot({ path: "AI-Stylist-Phan-hoi.png", fullPage: true });
  for (const width of [1200, 980, 760, 390, 320]) {
    await page.setViewportSize({ width, height: 860 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "width " + width,
    );
  }
  await page.setViewportSize({ width: 1300, height: 830 });
  await click("Đặt lại cá nhân hóa");
  await click("Xác nhận đặt lại");
  assert.equal(await b("Bỏ chặn Túi").count(), 1);
  await click("Gợi ý hôm nay");
  await page.locator(".look").first().click();
  assert.equal(await b("Đổi Túi xách da nâu").count(), 0);
  await click("Bỏ qua bộ này");
  await click("Xem lịch sử");
  await click("Đã bỏ qua");
  assert.equal(await page.locator(".review").count(), 1);
  assert.equal(await b("Xác nhận đã mặc").count(), 0);
  await click("Bỏ chặn Túi");
  await click("Gợi ý hôm nay");
  await page.locator(".look").first().click();
  assert.equal(await b("Đổi Túi xách da nâu").count(), 1);
  console.log("PASS • choose, wear, rate, block, reload, reset, skip, unblock");
} finally {
  await browser.close();
}
