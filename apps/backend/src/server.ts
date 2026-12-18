import { r2 } from "./infrastructure/storage/r2.ts";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { homedir } from "node:os";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApi } from "./api.ts";
import { connect } from "./infrastructure/database/postgres.ts";
import { supabase } from "./infrastructure/auth/supabase.ts";
import { localPrivate } from "./infrastructure/storage/private.ts";
import { Hono } from "hono";
import { geminiVision } from "./infrastructure/ai/gemini/vision.ts";
const env = process.env;
const { db, close } = connect(env.DATABASE_URL ?? "");
const auth = supabase(
  env.SUPABASE_URL ?? "",
  env.SUPABASE_PUBLISHABLE_KEY ?? "",
);
const origin = env.APP_ORIGIN || "http://127.0.0.1:3210";
if (!["local", "r2"].includes(env.STORAGE_DRIVER ?? "local"))
  throw Error("STORAGE_DRIVER phải là local hoặc r2");
const store =
  env.STORAGE_DRIVER === "r2"
    ? r2(env.R2_ACCOUNT_ID ?? "", env.R2_BUCKET ?? "", env.R2_API_TOKEN ?? "")
    : localPrivate(join(homedir(), ".ai-stylist-private", "photos"));
const vision = env.GEMINI_API_KEY && env.GEMINI_MODEL ? geminiVision(env.GEMINI_API_KEY, env.GEMINI_MODEL) : undefined;
const api = createApi(db, auth, store, origin, undefined, vision);
const root = fileURLToPath(new URL("../../web/dist-api/", import.meta.url));
const app = new Hono().route("/", api);
app.use("/*", serveStatic({ root }));
const server = serve(
  { fetch: app.fetch, hostname: "127.0.0.1", port: 3210 },
  () => {
    console.log(origin);
    if (process.platform === "win32" && env.OPEN_BROWSER === "1") {
      execFile(
        "rundll32.exe",
        ["url.dll,FileProtocolHandler", "http://127.0.0.1:3210/"],
        { windowsHide: true },
        (error) => {
          if (error) console.error("Open http://127.0.0.1:3210/ in your browser.");
        },
      );
    }
  },
);
process.on("SIGINT", () => server.close(() => void close()));
