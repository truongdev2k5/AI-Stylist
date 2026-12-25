import { readFileSync, writeFileSync } from "node:fs";

const dir = "apps/web/dist/";
const get = (file) => readFileSync(dir + file, "utf8");
const asset = (name, mime) =>
  "data:" +
  mime +
  ";base64," +
  readFileSync(dir + "assets/" + name).toString("base64");
const html = get("index.html")
  .replace(/<script [^>]*src="([^"]+)"><\/script>/, (_, src) => {
    const script = get(src).replace(
      /new URL\("([^"]+\.(?:png|webp))",import.meta.url\).href/g,
      (_, name) => JSON.stringify(asset(name, name.endsWith(".webp") ? "image/webp" : "image/png")),
    );
    return (
      '<script type="module">' +
      script.replace(/<\/script/gi, "<\\/script") +
      "</script>"
    );
  })
  .replace(/<link rel="stylesheet" [^>]*href="([^"]+)">/, (_, src) => {
    const css = get(src).replace(
      /url\(\.\/([^)]+\.woff2?)\)/g,
      (_, name) => "url(" + asset(name, "font/" + name.split(".").pop()) + ")",
    );
    return "<style>" + css + "</style>";
  });
writeFileSync("AI-Stylist-Demo.html", html);
