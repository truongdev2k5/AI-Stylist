import { online, api } from "../../../../../web/src/shared/api";
import {
  adminDemo,
  memberPrefix,
  historyFor,
  historyKey,
} from "../../../../../web/src/shared/access";
import {
  restoreSession,
  scopedKey,
} from "../../../../../web/src/shared/session";
import {
  key as profileKey,
  load,
  defaults,
} from "../../../../../web/src/features/profile/services/account";

const examples = [
  { id: "sample-1", name: "Nguyễn Mai Anh", email: "maianh@example.test" },
  { id: "sample-2", name: "Trần Minh Quân", email: "quan@example.test" },
  { id: "sample-3", name: "Lê Thảo Vy", email: "vy@example.test" },
  { id: "sample-4", name: "Phạm Gia Huy", email: "huy@example.test" },
  { id: "sample-5", name: "Vũ Khánh Linh", email: "linh@example.test" },
];
function requireAdmin() {
  if (restoreSession()?.id !== adminDemo.id)
    throw new Error("Bạn cần đăng nhập lại bằng tài khoản quản trị.");
}
function describe(person: (typeof examples)[number], sample: boolean) {
  const history = historyFor(person.id);
  return {
    ...person,
    sample,
    history,
    locked: history.at(-1)?.locked ?? false,
  };
}
export type User = ReturnType<typeof describe>;
export async function listUsers() {
  if (online) return api<User[]>("users");
  requireAdmin();
  const registered: User[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(memberPrefix)) continue;
    const email = key.slice(memberPrefix.length);
    const { id, name } = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (
      typeof id !== "string" ||
      typeof name !== "string" ||
      id === adminDemo.id
    )
      continue;
    const profile = load(scopedKey(profileKey, id), {
      ...defaults,
      details: { ...defaults.details, name },
    });
    registered.push(describe({ id, name: profile.details.name, email }, false));
  }
  registered.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return [
    ...registered,
    ...examples
      .filter((e) => !registered.some((r) => r.email === e.email))
      .map((e) => describe(e, true)),
  ];
}
export async function changeStatus(target: User) {
  if (online)
    return api("users", {
      id: target.id,
      locked: !target.locked,
      revision: target.history.length,
    });
  const current = (await listUsers()).find((u) => u.id === target.id);
  if (
    !current ||
    current.history.length !== target.history.length ||
    current.locked !== target.locked
  )
    throw new Error(
      "Trạng thái đã thay đổi. Hãy kiểm tra lại trước khi xác nhận.",
    );
  const entry = {
    at: Date.now(),
    locked: !current.locked,
    by: adminDemo.email,
  };
  localStorage.setItem(
    historyKey(current.id),
    JSON.stringify([...current.history, entry]),
  );
}
export const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d");
