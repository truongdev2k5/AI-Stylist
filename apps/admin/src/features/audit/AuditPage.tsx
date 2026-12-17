import * as React from "react";
import { useEffect, useState } from "react";
import { api, online } from "../../../../web/src/shared/api";
import "./audit.css";

type Entry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  entityName: string | null;
  adminName: string;
  occurredAt: string;
};
const actions: Record<string, string> = {
  create: "Thêm", update: "Cập nhật", deactivate: "Ngừng dùng",
  lock: "Khóa", unlock: "Mở khóa",
};
const entities: Record<string, string> = {
  accounts: "Tài khoản", garment_types: "Nhóm đồ", occasions: "Hoàn cảnh",
};
export function AuditPage() {
  const [page, setPage] = useState(0);
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!online) return;
    let active = true;
    setLoading(true);
    setError("");
    setEntries([]);
    setMore(false);
    const params = new URLSearchParams({ page: String(page) });
    if (action) params.set("action", action);
    if (entity) params.set("entity", entity);
    api<{ entries: Entry[]; hasMore: boolean }>("audit?" + params.toString())
      .then((data) => { if (active) { setEntries(data.entries); setMore(data.hasMore); } })
      .catch(() => { if (active) setError("Không tải được nhật ký. Hãy thử lại."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, action, entity, reload]);
  return <main className="audit-page">
    <header><div><h1>Nhật ký quản trị</h1>
      <p>Lịch sử thao tác tài khoản và danh mục.</p></div>
      <button className="primary" onClick={() => setReload((n) => n + 1)} disabled={!online}>Làm mới</button>
    </header>
    {!online ? <p>Nhật ký đầy đủ có trong chế độ máy chủ.</p> : <>
      <section className="audit-filters">
        <label>Thao tác <select value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }}>
          <option value="">Tất cả</option>
          {Object.entries(actions).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></label>
        <label>Đối tượng <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(0); }}>
          <option value="">Tất cả</option>
          {Object.entries(entities).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></label>
      </section>
      {loading ? <p role="status">Đang tải nhật ký…</p> : error ? <p role="alert">{error}</p> :
        !entries.length ? <p>Chưa có nhật ký phù hợp.</p> :
        <div className="audit-table"><table>
          <thead><tr><th>Thời gian</th><th>Quản trị viên</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead>
          <tbody>{entries.map((entry) => <tr key={entry.id}>
            <td>{new Date(entry.occurredAt).toLocaleString("vi-VN")}</td>
            <td>{entry.adminName}</td><td>{actions[entry.action] ?? entry.action}</td>
            <td>{entities[entry.entityType] ?? entry.entityType}</td>
            <td>{entry.entityName ?? entry.entityId}</td>
          </tr>)}</tbody>
        </table></div>}
      <footer><button disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>Trang trước</button>
        <span>Trang {page + 1}</span>
        <button disabled={!more || loading} onClick={() => setPage((p) => p + 1)}>Trang sau</button></footer>
    </>}
  </main>;
}
