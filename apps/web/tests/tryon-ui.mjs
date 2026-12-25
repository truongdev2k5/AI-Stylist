import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const browser = await chromium.launch({channel:"chrome", args:[
  "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"
]});
try {
  const page = await browser.newPage({permissions:["camera"]});
  await page.goto(pathToFileURL(resolve("AI-Stylist-Demo.html")).href);
  await page.getByRole("button", {name:"Khám phá tủ đồ mẫu"}).click();
  await page.getByRole("button", {name:"Phòng thử đồ", exact:true}).click();
  assert.equal(await page.getByRole("button", {name:"Không chọn", exact:true}).count(), 0);
  const box = await page.getByRole("checkbox", {name:"Gương"}).boundingBox();
  assert.ok(box && box.width <= 20 && box.height <= 20);
  await page.getByRole("button", {name:"Bật camera"}).click();
  await page.getByRole("button", {name:"Tắt camera"}).waitFor();
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  await page.getByRole("button", {name:"Tắt camera"}).click();
  assert.equal(await page.locator("video").evaluate(v => v.srcObject), null);
  console.log("PASS • camera giả lập, nút chọn, ô gương và tắt camera");
} finally { await browser.close(); }
