import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 920 },
  });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).click();
  const test = async () =>
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
  await page.goto(pathToFileURL(resolve("AI-Stylist-Demo.html")).href);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await click("Gợi ý hôm nay");
  await page.locator(".look").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "AI-Stylist-Goi-y.png", fullPage: true });
  for (const width of [1366, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await test();
  }
  await page.setViewportSize({ width: 1366, height: 840 });
  assert.equal(await page.locator(".look").count(), 3);
  await page.locator(".look").first().click();
  await click(/^Đổi Sơ mi trắng/);
  await click("Sơ mi xanh nhạt");
  await click("Chọn bộ này");
  await click("Kết quả trước");
  await click("Hẹn hò");
  const onlyDresses = async () => {
    await click("Tự do");
    const options = page.getByRole("group", { name: "Yêu cầu thêm" });
    await options.getByRole("checkbox", { name: "Không dùng áo", exact: true }).check();
    await options.getByRole("checkbox", { name: "Không dùng áo khoác", exact: true }).check();
    await click("Áp dụng");
  };
  await onlyDresses();
  await click("Gợi ý lại");
  assert.equal(await page.locator(".look").count(), 1);
  await click(/món sẵn sàng/);
  await page.getByText("Váy liền xanh navy", { exact: true }).click();
  await click("Xóa khỏi tủ");
  await click("Xác nhận xóa");
  await page.reload();
  await click("Gợi ý hôm nay");
  await onlyDresses();
  await page.getByLabel("Yêu cầu thêm").fill("không giày");
  await click("Gợi ý lại");
  await page.locator(".empty").waitFor();
  assert.equal(await page.locator(".look").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS • responsive, swap, choose, undo, regenerate, soft delete, empty state",
  );
} finally {
  await browser.close();
}
