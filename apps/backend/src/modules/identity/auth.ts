import { Hono } from "hono";
import { setCookie, getCookie, deleteCookie } from "hono/cookie";
import { z } from "zod";
import {
  fail,
  one,
  uuid,
  type Database,
  type Query,
  type Actor,
} from "../../shared/core.ts";
import type { AuthPort } from "../../infrastructure/auth/supabase.ts";
const email = z.string().trim().email().max(254).toLowerCase(),
  password = z.string().min(8).max(256);
const credentials = z.object({ email, password });
export async function actor(q: Query, sid?: string): Promise<Actor> {
  if (!uuid.safeParse(sid).success) fail(401, "Cần đăng nhập lại.");
  const [user] = await q(
    `SELECT a.account_id id, a.role,coalesce(p.display_name,a.login_name) name,s.session_id sid
 FROM auth_sessions s JOIN accounts a USING(account_id) LEFT JOIN user_profiles p USING(account_id)
 WHERE session_id=$1 AND revoked_at IS NULL AND expires_at>clock_timestamp() AND a.status='active' FOR SHARE OF a,s`,
    [sid],
  );
  if (!user) fail(401, "Phiên đã hết hạn hoặc tài khoản bị khóa.");
  return user as Actor;
}
export function identity(db: Database, auth: AuthPort, secure: boolean) {
  const api = new Hono();
  const cookie = {
    httpOnly: true,
    sameSite: "Strict" as const,
    path: "/api",
    secure,
  };
  const pending = new Map<
    string,
    {
      email: string;
      until: number;
      tries: number;
      grant?: { subject: string; token: string };
    }
  >();
  const last = new Map<string, number>();
  api.post("/register", async (c) => {
    const data = credentials
      .extend({ name: z.string().trim().min(1).max(80) })
      .parse(await c.req.json());
    await auth.register(data.email, data.password, data.name);
    return c.json({ ok: true });
  });
  api.post("/login", async (c) => {
    const data = credentials.parse(await c.req.json());
    const verified = await auth.login(data.email, data.password);
    const ttl = Math.min(verified.ttl, 3600);
    const user = await db.tx(async (q) => {
      const account = one(
        await q(
          `INSERT INTO accounts(auth_issuer,auth_subject,login_name) VALUES($1,$2,$3)
 ON CONFLICT(auth_issuer,auth_subject) DO UPDATE SET login_name=excluded.login_name RETURNING account_id id,status,role`,
          [auth.issuer, verified.subject, data.email],
        ),
      );
      if (account.status !== "active") fail(403, "Tài khoản đã bị khóa.");
      if (account.role === "user") {
        await q(
          "INSERT INTO user_profiles(account_id,display_name) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [account.id, verified.name],
        );
        await q(
          "INSERT INTO wardrobes(account_id) VALUES($1) ON CONFLICT DO NOTHING",
          [account.id],
        );
      }
      const session = one(
        await q(
          "INSERT INTO auth_sessions(account_id,expires_at) VALUES($1,now()+$2::int*interval '1 second') RETURNING session_id",
          [account.id, ttl],
        ),
      );
      return actor(q, session.session_id);
    });
    setCookie(c, "stylist", user.sid, { ...cookie, maxAge: ttl });
    return c.json({ id: user.id, name: user.name, role: user.role });
  });
  api.post("/logout", async (c) => {
    const sid = getCookie(c, "stylist");
    if (uuid.safeParse(sid).success)
      await db.tx((q) =>
        q(
          "UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE session_id=$1 AND revoked_at IS NULL",
          [sid],
        ),
      );
    deleteCookie(c, "stylist", cookie);
    return c.json({ ok: true });
  });
  api.post("/recover", async (c) => {
    const data = z.object({ email }).parse(await c.req.json());
    const now = Date.now();
    for (const [key, v] of pending)
      if (v.until <= now || (v.email === data.email && v.until - now <= 240000))
        pending.delete(key);
    for (const [key, v] of last) if (v <= now) last.delete(key);
    if (last.has(data.email) || pending.size >= 1000)
      fail(429, "Vui lòng chờ trước khi gửi lại mã.");
    last.set(data.email, now + 60000);
    await auth.send(data.email);
    const id = crypto.randomUUID();
    pending.set(id, {
      email: data.email,
      until: Date.now() + 300000,
      tries: 0,
    });
    setCookie(c, "recovery", id, { ...cookie, maxAge: 300 });
    return c.json({ ok: true });
  });
  api.post("/verify", async (c) => {
    const data = z
      .object({ email, code: z.string().regex(/^\d{6}$/) })
      .parse(await c.req.json());
    const id = getCookie(c, "recovery") ?? "",
      v = pending.get(id);
    if (
      !v ||
      v.email !== data.email ||
      v.until <= Date.now() ||
      v.tries >= 5 ||
      v.grant
    )
      fail(400, "Mã xác thực không còn hợp lệ.");
    v.tries++;
    const grant = await auth.verify(data.email, data.code);
    if (pending.get(id) !== v || v.grant || v.until <= Date.now())
      fail(400, "Mã không còn hợp lệ.");
    v.grant = grant;
    return c.json({ ok: true });
  });
  api.post("/reset", async (c) => {
    const data = credentials.parse(await c.req.json());
    const id = getCookie(c, "recovery") ?? "",
      v = pending.get(id);
    if (!v?.grant || v.email !== data.email || v.until <= Date.now())
      fail(400, "Hãy xác thực lại email.");
    pending.delete(id);
    deleteCookie(c, "recovery", cookie);
    const { token, subject } = v.grant;
    await db.tx(async (q) => {
      await q(
        `UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE revoked_at IS NULL AND account_id IN
 (SELECT account_id FROM accounts WHERE auth_issuer=$1 AND auth_subject=$2)`,
        [auth.issuer, subject],
      );
    });
    await auth.reset(token, data.password);
    return c.json({ ok: true });
  });
  return api;
}
