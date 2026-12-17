import { z } from "zod";
import { HTTPException } from "hono/http-exception";
export type Query = (
  sql: string,
  params?: unknown[],
) => Promise<Record<string, any>[]>;
export interface Database {
  tx<T>(fn: (q: Query) => Promise<T>): Promise<T>;
}
export type Actor = {
  id: string;
  name: string;
  role: "user" | "admin";
  sid: string;
};
export const uuid = z.string().uuid();
export function fail(
  status: 400 | 401 | 403 | 404 | 409 | 429 | 503,
  message: string,
): never {
  throw new HTTPException(status, { message });
}
export function one(rows: Record<string, any>[]) {
  return (
    rows[0] ??
    fail(409, "Dữ liệu đã thay đổi hoặc không còn khả dụng. Hãy tải lại.")
  );
}
export function admin(user: Actor) {
  if (user.role !== "admin") fail(403, "Cần quyền quản trị.");
}
