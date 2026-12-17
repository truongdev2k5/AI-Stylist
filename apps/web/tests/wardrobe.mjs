import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(4500);
  page.on("pageerror", (e) => console.error(e));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const count = async (n) =>
    assert.equal(await page.locator("article").count(), n);
  await page.goto(pathToFileURL(resolve("AI-Stylist-Demo.html")).href);
  await page.getByRole("button", { name: "Khám phá tủ đồ mẫu" }).click();
  await page.locator("article").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await count(8);
  await page.screenshot({ path: "AI-Stylist-Tu-do.png", fullPage: true });
  for (const width of [1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const search = page.getByRole("searchbox");
  await search.fill("so mi trang");
  await count(1);
  await search.fill("");
  await page.getByLabel("Trạng thái").selectOption("Đang giặt");
  await count(1);
  await page.getByLabel("Trạng thái").selectOption("");
  await button("Thêm món đồ").click();
  await page.getByLabel("Tên món đồ").fill("Áo thử");
  await page.getByLabel("Màu sắc").fill("Vàng");
  await button("Lưu món đồ").click();
  await page.getByText("Áo thử", { exact: true }).click();
  await button("Sửa").click();
  await page.getByLabel("Tên món đồ").fill("Áo mới");
  await page.locator("dialog select[name=status]").selectOption("Đang giặt");
  await button("Lưu món đồ").click();
  const updated = page.getByRole("dialog", { name: "Áo mới" });
  await updated.getByText(/Đang giặt/).waitFor();
  await updated.getByRole("button", { name: "Đóng" }).click();
  await page.reload();
  await page.getByText("Áo mới", { exact: true }).click();
  await button("Lưu trữ").click();
  await count(8);
  await page.getByRole("button", { name: /Kho lưu trữ/ }).click();
  await page.getByText("Áo mới", { exact: true }).click();
  await button("Khôi phục vào tủ").click();
  await count(0);
  await button("Khôi phục demo").click();
  await button("Khôi phục").click();
  await count(8);
  console.log(
    "PASS — responsive, filters, add, edit, reload, archive, restore, reset",
  );
} finally {
  await browser.close();
}
