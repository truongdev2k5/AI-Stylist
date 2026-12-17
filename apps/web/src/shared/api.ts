import type { Session } from "./session";
import type { Garment } from "../features/wardrobe/types/garment";
import type { Action } from "../features/feedback/services/feedback";
import type { Account } from "../features/profile/services/account";
export const online = import.meta.env.MODE === "api";
let currentAccount = "";
export function bindAccount(id: string) {
  currentAccount = id;
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(currentAccount && !path.startsWith("auth/") && path !== "session"
        ? { "X-Stylist-Account": currentAccount }
        : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 401) window.dispatchEvent(new Event("session-ended"));
  const result = await response.json();
  if (!response.ok) throw Error(result.error ?? "Không thể kết nối API.");
  return result;
}
export type WorkspaceData = {
  items: Garment[];
  events: Action[];
  profile: Account;
};
export async function readWorkspace(
  session: Session,
): Promise<WorkspaceData | undefined> {
  if (session.role === "admin") return;
  const [items, events, profile] = await Promise.all([
    api<Garment[]>("items"),
    api<Action[]>("events"),
    api<Account>("profile"),
  ]);
  return { items, events, profile };
}
