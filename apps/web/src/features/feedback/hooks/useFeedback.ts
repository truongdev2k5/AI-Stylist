import { api, online } from "../../../shared/api";
import { useState, useMemo } from "react";
import { project, type Action } from "../services/feedback";
import { scopedKey } from "../../../shared/session";
const baseKey = "ai-stylist.demo.feedback.v1";
function load(key: string): Action[] {
  try {
    const events = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(events)) {
      project(events);
      return events;
    }
  } catch {
    /* Storage can be disabled in a local preview. */
  }
  return [];
}
export function useFeedback(id: string, initial?: Action[]) {
  const key = scopedKey(baseKey, id);
  const [events, setEvents] = useState(() => initial ?? load(key));
  const [warning, setWarning] = useState("");
  const profile = useMemo(() => project(events), [events]);
  async function dispatch(action: Action) {
    if (online) {
      try {
        setEvents(await api<Action[]>("events", action));
        setWarning("");
        return true;
      } catch (e) {
        setWarning(e instanceof Error ? e.message : "Chưa lưu phản hồi.");
        return false;
      }
    }
    const next = [...events, action];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setWarning("");
    } catch {
      setWarning(
        "Bộ nhớ đầy hoặc bị tắt. Phản hồi mới chỉ giữ đến khi tải lại.",
      );
    }
    setEvents(next);
    return true;
  }
  // The key is separate from the wardrobe. Clearing feedback is reserved for a full demo reset.
  function clear() {
    try {
      localStorage.removeItem(key);
      setWarning("");
    } catch {
      setWarning("Không thể xóa lịch sử trên trình duyệt.");
    }
    setEvents([]);
  }
  return { profile, dispatch, warning, clear };
}
