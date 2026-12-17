// Public demo credentials only. Production authorization belongs on the server.
export const adminDemo = {
  id: "admin-demo",
  email: "admin@stylist.test",
  password: "Stylist@123",
};
export const memberPrefix = "ai-stylist.member.v1.";
export type AuditEntry = { at: number; locked: boolean; by: string };
export const historyKey = (id: string) => "ai-stylist.status.v1." + id;
export function historyFor(id: string): AuditEntry[] {
  const data = JSON.parse(localStorage.getItem(historyKey(id)) ?? "[]");
  if (
    !Array.isArray(data) ||
    !data.every(
      (row) => typeof row?.locked === "boolean" && Number.isFinite(row.at),
    )
  )
    throw new Error("Không thể đọc trạng thái tài khoản.");
  return data;
}
export function isLocked(id: string) {
  try {
    return historyFor(id).at(-1)?.locked === true;
  } catch {
    return true;
  }
}
