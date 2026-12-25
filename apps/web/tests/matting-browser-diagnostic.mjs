// Run manually with Chrome and network access to the MODNet model repository.
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { resolve } from "node:path";
const server = await createServer({root:resolve("apps/web"),server:{host:"127.0.0.1",port:0}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({channel:"chrome",headless:true});
  const page = await browser.newPage();
  page.on("console", msg => { if (["error","warning"].includes(msg.type())) console.log(msg.type(), msg.text().slice(0,700)); });
  page.on("pageerror", e => console.log("pageerror",e.message));
  await page.route("**/sample-test.webp", route => route.fulfill({
    path:resolve("database/library/assets/ao-001.webp"), contentType:"image/webp"
  }));
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port);
  const result = await page.evaluate(async () => {
    const {removeBackground} = await import("/src/features/wardrobe/services/removeBackground.ts");
    const blob = await (await fetch("/sample-test.webp")).blob();
    try {
      for (let i = 0; i < 2; i++) {
        const image = await removeBackground(new File([blob],"sample.webp",{type:blob.type}));
        const bitmap = await createImageBitmap(await (await fetch(image)).blob());
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width; canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d"); ctx.drawImage(bitmap,0,0); bitmap.close();
        const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let clear = 0, solid = 0;
        for (let p = 3; p < data.length; p += 4) {
          if (data[p] < 16) clear++;
          if (data[p] > 220) solid++;
        }
        if (!clear || !solid) return {ok:false,error:"Invalid alpha mask"};
      }
      return {ok:true};
    } catch(e) { return {ok:false,error:String(e)}; }
  });
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
} finally { await browser?.close(); await server.close(); }
