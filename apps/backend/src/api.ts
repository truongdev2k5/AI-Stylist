import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  admin,
  fail,
  uuid,
  type Actor,
  type Query,
  type Database,
} from "./shared/core.ts";
import { identity, actor } from "./modules/identity/auth.ts";
import type { AuthPort } from "./infrastructure/auth/supabase.ts";
import {
  type StoragePort,
  decodePhoto,
  decodeCutout,
} from "./infrastructure/storage/private.ts";
import { items, garment, save, checkLibraryDuplicate } from "./modules/wardrobe/items.ts";
import { fileLibrary, type LibraryPort } from "./modules/wardrobe/library.ts";
import { catalog, saveCatalog } from "./modules/catalog/catalog.ts";
import { users, status, auditLog } from "./modules/identity/admin.ts";
import { profile, updateProfile } from "./modules/identity/profile.ts";
import { history, record } from "./modules/feedback/events.ts";
import { suggestion, type VisionPort } from "./infrastructure/ai/gemini/vision.ts";
export function createApi(
  db: Database,
  auth: AuthPort,
  storage: StoragePort,
  origin: string,
  library: LibraryPort = fileLibrary(),
  vision?: VisionPort,
) {
  const app = new Hono().basePath("/api");
  app.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    c.header("X-Content-Type-Options", "nosniff");
    if (
      c.req.method !== "GET" &&
      (c.req.header("origin") !== origin ||
        !c.req.header("content-type")?.startsWith("application/json"))
    )
      fail(403, "Nguồn yêu cầu không hợp lệ.");
    await next();
  });
  // A wardrobe submission can contain two independently limited 1 MB images.
  app.use("*", bodyLimit({ maxSize: 3000000 }));
  app.onError((e, c) => {
    if (e instanceof HTTPException)
      return c.json({ error: e.message }, e.status);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return c.json({ error: "Dữ liệu không hợp lệ." }, 400);
    if ("code" in e && /^(23|P0001|42501)/.test(String(e.code)))
      return c.json(
        { error: "Dữ liệu thay đổi hoặc thao tác không được phép." },
        409,
      );
    console.error("API", e.name, "code" in e ? e.code : "unavailable");
    return c.json({ error: "Dịch vụ chưa sẵn sàng." }, 503);
  });
  app.get("/health", (c) => c.json({ ok: true }));
  app.get("/health/db", async (c) => {
    await db.tx((q) => q("SELECT account_id FROM accounts LIMIT 0"));
    return c.json({ ok: true });
  });
  app.route("/auth", identity(db, auth, origin.startsWith("https:")));
  function run<T>(
    c: Context,
    fn: (q: Query, a: Actor) => Promise<T>,
    role?: "admin" | "user",
  ) {
    return db.tx(async (q) => {
      const a = await actor(q, getCookie(c, "stylist"));
      const expected = c.req.header("x-stylist-account");
      if (expected && a.id !== expected)
        fail(401, "Tài khoản đã thay đổi. Hãy tải lại trang.");
      if (role === "admin") {
        admin(a);
        await q("SELECT set_config('ai_stylist.admin_id',$1,true)", [a.id]);
      }
      if (role === "user" && a.role !== "user")
        fail(403, "Cần tài khoản người dùng.");
      return fn(q, a);
    });
  }
  app.get("/session", async (c) =>
    c.json(
      await run(c, async (q, a) => ({ id: a.id, name: a.name, role: a.role })),
    ),
  );
  async function lists(q: Query) {
    return {
      category: await catalog(q, "category"),
      occasion: await catalog(q, "occasion"),
    };
  }
  app.get("/catalog", async (c) => c.json(await run(c, lists)));
  app.post("/catalog", async (c) =>
    c.json(
      await run(
        c,
        async (q) => {
          await saveCatalog(q, await c.req.json());
          return lists(q);
        },
        "admin",
      ),
    ),
  );
  app.get("/users", async (c) => c.json(await run(c, users, "admin")));
  app.get("/audit", async (c) => {
    const filters = z.object({
      page: z.coerce.number().int().min(0).max(100000).default(0),
      action: z.enum(["create", "update", "deactivate", "lock", "unlock"]).optional(),
      entity: z.enum(["accounts", "garment_types", "occasions"]).optional(),
    }).parse(c.req.query());
    return c.json(await run(c, (q) => auditLog(q, filters.page, filters.action, filters.entity), "admin"));
  });
  app.post("/users", async (c) =>
    c.json(await run(c, async (q) => status(q, await c.req.json()), "admin")),
  );
  app.get("/items", async (c) =>
    c.json(await run(c, (q, a) => items(q, a.id), "user")),
  );
  async function visionCategories(q: Query, a: Actor) {
    const [consent] = await q("SELECT granted FROM current_consents WHERE account_id=$1 AND purpose='images'", [a.id]);
    if (!consent?.granted) fail(403, "Hãy bật quyền phân tích ảnh trong Hồ sơ trước khi dùng AI.");
    return (await catalog(q, "category")).filter((entry) => entry.active);
  }
  app.post("/items/analyze-photo", async (c) => {
    const categories = await run(c, visionCategories, "user");
    const input = z.object({ image: z.string().max(1400000), nonPersonal: z.literal(true) }).parse(await c.req.json());
    if (!vision) fail(503, "Chưa cấu hình Gemini trên máy chủ. Bạn vẫn có thể nhập thủ công.");
    if (!categories.length) fail(409, "Chưa có danh mục trang phục khả dụng.");
    const bytes = await decodePhoto(input.image);
    const result = suggestion.safeParse(await vision(bytes, categories.map((entry) => entry.name)));
    if (!result.success) fail(503, "Kết quả AI không hợp lệ. Hãy nhập thủ công.");
    const current = await run(c, visionCategories, "user");
    const match = current.find((entry) => entry.name === result.data.categoryName && categories.some((old) => old.id === entry.id && old.name === entry.name));
    if (!result.data.recognized || !match || !result.data.name || !result.data.color)
      fail(400, "Không nhận diện được một món đồ thuộc danh mục hiện tại. Hãy nhập thủ công.");
    return c.json({ name: result.data.name, color: result.data.color, category: match.id, style: result.data.style });
  });
  app.get("/library", async (c) => {
    const result = await run(c, async (q) => {
      const types = await catalog(q, "category");
      return (await library.list()).flatMap((entry) => {
        const category = types.find((t) => t.active && t.base === entry.base);
        return category ? [{ ...entry, category: category.id, image: `/api/library/${entry.id}/photo`,
          cutoutImage: entry.hasCutout ? `/api/library/${entry.id}/cutout` : undefined }] : [];
      });
    }, "user");
    return c.json(result);
  });
  app.get("/library/:id/photo", async (c) => {
    await run(c, async () => true, "user");
    const bytes = await library.photo(c.req.param("id"));
    return c.body(new Uint8Array(bytes), 200, { "Content-Type": "image/webp" });
  });
  app.get("/library/:id/cutout", async (c) => {
    await run(c, async () => true, "user");
    if (!library.cutout) fail(404, "Mẫu chưa có ảnh tách nền.");
    const bytes = await library.cutout(c.req.param("id"));
    return c.body(new Uint8Array(bytes), 200, { "Content-Type": "image/webp" });
  });
  app.post("/items", async (c) => {
    const g = garment.parse(await c.req.json());
    const keys: string[] = [];
    try {
      const result = await run(
        c,
        async (q, a) => {
          if (g.libraryId) {
            if (g.version || g.image || g.deletedAt || g.archived) fail(400, "Mẫu thư viện chỉ dùng khi thêm món mới.");
            const entry = (await library.list()).find((e) => e.id === g.libraryId);
            const types = await catalog(q, "category");
            if (!entry || !types.some((t) => t.id === g.category && t.active && t.base === entry.base))
              fail(400, "Mẫu hoặc danh mục không còn khả dụng.");
            await checkLibraryDuplicate(q, a.id, g.libraryId);
            const next = crypto.randomUUID();
            await storage.put(next, await library.photo(entry.id));
            keys.push(next);
          } else if (g.image?.startsWith("data:") && !g.deletedAt) {
            const bytes = await decodePhoto(g.image);
            const next = crypto.randomUUID();
            await storage.put(next, bytes);
            keys.push(next);
          }
          const photoKey = keys[0];
          let tryOnKey: string | undefined;
          if (g.libraryId) {
            const entry = (await library.list()).find(e => e.id === g.libraryId);
            if (entry?.hasCutout && library.cutout) {
              const next = crypto.randomUUID();
              await storage.put(next, await library.cutout(entry.id));
              keys.push(next);
              tryOnKey = next;
            } else if (entry && entry.base !== "Giày" && entry.base !== "Túi") {
              if (!g.tryOnImage?.startsWith("data:")) fail(400, "Cần tách nền và xử lý ảnh trước khi thêm trang phục.");
              const bytes = await decodeCutout(g.tryOnImage);
              const next = crypto.randomUUID();
              await storage.put(next, bytes);
              keys.push(next);
              tryOnKey = next;
            }
          } else if (g.tryOnImage?.startsWith("data:") && !g.deletedAt) {
            const bytes = await decodePhoto(g.tryOnImage);
            const next = crypto.randomUUID();
            await storage.put(next, bytes);
            keys.push(next);
            tryOnKey = next;
          }
          return save(q, a.id, g, photoKey, tryOnKey);
        },
        "user",
      );
      return c.json(result);
    } catch (err) {
      for (const key of keys)
        await storage
          .remove(key)
          .catch(() => console.error("Cần rà soát ảnh bỏ dở"));
      throw err;
    }
  });
  app.get("/photos/:id", async (c) => {
    const [row] = await run(
      c,
      (q, a) =>
        q(
          `SELECT storage_key FROM garment_images i JOIN garments g USING(garment_id)
 WHERE i.image_id=$1 AND g.account_id=$2 AND g.deleted_at IS NULL AND i.purpose IN ('wardrobe','tryon')
 AND i.image_id=(SELECT image_id FROM garment_images WHERE garment_id=g.garment_id AND purpose=i.purpose ORDER BY uploaded_at DESC, image_id DESC LIMIT 1)
 AND (i.purpose='wardrobe' OR i.uploaded_at >= coalesce((SELECT max(uploaded_at) FROM garment_images WHERE garment_id=g.garment_id AND purpose='wardrobe'), '-infinity'::timestamptz))`,
          [uuid.parse(c.req.param("id")), a.id],
        ),
      "user",
    );
    if (!row) fail(404, "Không tìm thấy ảnh.");
    return c.body(new Uint8Array(await storage.get(row.storage_key)), 200, {
      "Content-Type": "image/webp",
    });
  });
  app.get("/profile", async (c) =>
    c.json(await run(c, (q, a) => profile(q, a.id), "user")),
  );
  app.post("/profile", async (c) =>
    c.json(
      await run(
        c,
        async (q, a) => updateProfile(q, a, await c.req.json()),
        "user",
      ),
    ),
  );
  app.get("/events", async (c) =>
    c.json(await run(c, (q, a) => history(q, a.id), "user")),
  );
  app.post("/events", async (c) =>
    c.json(
      await run(
        c,
        async (q, a) => {
          await record(q, a.id, await c.req.json());
          return history(q, a.id);
        },
        "user",
      ),
    ),
  );
  return app;
}
