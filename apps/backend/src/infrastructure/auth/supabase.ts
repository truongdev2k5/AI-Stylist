import { z } from "zod";
import { fail } from "../../shared/core.ts";
export interface AuthPort {
  issuer: string;
  register(email: string, password: string, name: string): Promise<void>;
  login(
    email: string,
    password: string,
  ): Promise<{ subject: string; name: string; ttl: number }>;
  send(email: string): Promise<void>;
  verify(
    email: string,
    code: string,
  ): Promise<{ token: string; subject: string }>;
  reset(token: string, password: string): Promise<void>;
}
export function supabase(
  url: string,
  key: string,
  transport = fetch,
): AuthPort {
  const issuer = new URL("/auth/v1", url).href;
  if (!issuer.startsWith("https://") || !key)
    throw Error("Kiểm tra cấu hình Supabase");
  async function call(path: string, body: object, token?: string) {
    const res = await transport(issuer + path, {
      method: token ? "PUT" : "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 429) fail(429, "Vui lòng chờ trước khi thử lại.");
    if (!res.ok && path === "/token?grant_type=password") {
      const detail = await res.json().catch(() => null);
      if (detail?.code === "email_not_confirmed" || detail?.error_code === "email_not_confirmed")
        fail(400, "Email chưa được xác nhận. Hãy kiểm tra thư xác nhận trong Gmail.");
    }
    if (!res.ok)
      fail(
        res.status >= 500 ? 503 : 400,
        "Không thể xác thực. Kiểm tra thông tin hoặc yêu cầu mã mới.",
      );
    return await res.json();
  }
  return {
    issuer,
    async register(email, password, name) {
      await call("/signup", { email, password, data: { name } });
    },
    async login(email, password) {
      const result = await call("/token?grant_type=password", {
        email,
        password,
      });
      return {
        subject: z.string().uuid().parse(result.user.id),
        name: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .catch(email)
          .parse(result.user.user_metadata?.name),
        ttl: z.number().int().positive().parse(result.expires_in),
      };
    },
    async send(email) {
      await call("/recover", { email });
    },
    async verify(email, code) {
      const data = await call("/verify", {
        email,
        token: code,
        type: "recovery",
      });
      return {
        subject: z.string().uuid().parse(data.user.id),
        token: z.string().min(1).parse(data.access_token),
      };
    },
    async reset(token, password) {
      await call("/user", { password }, token);
    },
  };
}
