const sessionKey = "ai-stylist.session.v1";
export type Session = { id: string; name: string; role?: "admin" | "user" };
export const guest: Session = { id: "demo", name: "Linh" };
export function restoreSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(sessionKey) ?? "null");
  } catch {
    return null;
  }
}
export function saveSession(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
  } catch {
    /* Allow the sample wardrobe without browser storage. */
  }
}
// Preserve V6 storage keys for the sample wardrobe.
export const scopedKey = (key: string, id: string) =>
  id === guest.id ? key : key + "." + id;
