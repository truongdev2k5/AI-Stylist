import { online, api } from "../../../shared/api";
import { scopedKey, type Session } from "../../../shared/session";
import { useRef, useState } from "react";
import {
  defaults,
  key,
  load,
  allowed,
  recent,
  type Account,
  type Details,
  type Purpose,
  type RequestKind,
} from "../services/account";
export function useAccount(session: Session, remote?: Account) {
  const storageKey = scopedKey(key, session.id);
  const initial = {
    ...defaults,
    details: { ...defaults.details, name: session.name },
  };
  const [data, setData] = useState(() => remote ?? load(storageKey, initial));
  const [warning, setWarning] = useState("");
  const verified = useRef<number | null>(null);
  function save(next: Account) {
    setData(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setWarning("");
    } catch {
      setWarning(
        "Không thể lưu hồ sơ và quyền dữ liệu. Thay đổi chỉ có hiệu lực trong phiên này.",
      );
    }
  }
  async function post(input: unknown) {
    try {
      setData(await api<Account>("profile", input));
      setWarning("");
      return true;
    } catch (e) {
      setWarning(e instanceof Error ? e.message : "Chưa lưu hồ sơ.");
      return false;
    }
  }
  function toggle(purpose: Purpose) {
    const record = {
      purpose,
      granted: !allowed(data, purpose),
      at: Date.now(),
      version: "demo-1",
    };
    if (online) return post(record);
    save({ ...data, consents: [record, ...data.consents] });
  }
  async function request(kind: RequestKind) {
    if (online) return post({ kind });
    const at = Date.now();
    if (!recent(verified.current, at)) return false;
    if (!data.requests.some((r) => r.kind === kind))
      save({ ...data, requests: [{ kind, at }, ...data.requests] });
    return true;
  }
  return {
    data,
    warning,
    toggle,
    request,
    update: (details: Details) =>
      online ? post(details) : save({ ...data, details }),
    verifyDemo: () => {
      verified.current = Date.now();
    },
    isRecent: () => online || recent(verified.current, Date.now()),
    reset: () => {
      verified.current = null;
      save(initial);
    },
  };
}
export type AccountController = ReturnType<typeof useAccount>;
