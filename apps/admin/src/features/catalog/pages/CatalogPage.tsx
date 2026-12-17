import * as React from "react";
import { useState } from "react";
import {
  Plus,
  Shirt,
  CalendarDays,
  Search,
  Pencil,
  Pause,
  Play,
} from "lucide-react";
import { Dialog } from "../../../../../web/src/shared/components/Dialog";
import {
  bases,
  saveEntry,
  useCatalog,
  type Entry,
  type Kind,
} from "../../../../../web/src/shared/catalog";
import { normalize } from "../../../../../web/src/features/wardrobe/types/garment";
import "./catalog.css";

const titles = { category: "Loại trang phục", occasion: "Hoàn cảnh phối đồ" };
type Edit = { original?: Entry; toggle?: boolean };
function Editor({
  kind,
  edit,
  close,
  done,
}: {
  kind: Kind;
  edit: Edit;
  close: () => void;
  done: (message: string) => void;
}) {
  const { original, toggle } = edit;
  const [error, setError] = useState("");
  const action = toggle
    ? original?.active
      ? "Ngừng sử dụng"
      : "Kích hoạt lại"
    : original
      ? "Chỉnh sửa"
      : "Thêm mới";
  const fixed = bases[kind].some((b) => b === original?.id);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const draft =
      toggle && original
        ? { ...original, active: !original.active }
        : {
            id: original?.id ?? "",
            name: String(fields.get("name")),
            base: String(fields.get("base") ?? original?.base),
            active: original?.active ?? true,
          };
    try {
      await saveEntry(kind, original, draft);
      done("Đã lưu “" + draft.name.trim() + "”.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa lưu được thay đổi.");
    }
  }
  return (
    <Dialog
      title={
        toggle ? action + "?" : action + " · " + titles[kind].toLowerCase()
      }
      close={close}
    >
      <form onSubmit={submit}>
        {toggle ? (
          <p>
            “{original?.name}”{" "}
            {original?.active
              ? "sẽ không còn trong các lựa chọn mới. Dữ liệu đã lưu vẫn được giữ."
              : "sẽ xuất hiện lại trong các lựa chọn mới."}
          </p>
        ) : (
          <>
            <label>
              Tên {titles[kind].toLowerCase()}
              <input
                name="name"
                required
                maxLength={40}
                defaultValue={original?.name}
                placeholder={
                  kind === "category" ? "Ví dụ: Áo sơ mi" : "Ví dụ: Đi học"
                }
              />
            </label>
            <label>
              {kind === "category"
                ? "Nhóm dùng khi phối đồ"
                : "Quy tắc gợi ý tương tự"}
              <select
                name="base"
                disabled={fixed}
                defaultValue={original?.base ?? ""}
                required
              >
                <option value="" disabled>
                  Chọn nhóm
                </option>
                {bases[kind].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
            <small>
              {fixed
                ? "Mục gốc giữ nguyên quy tắc phối đồ khi đổi tên."
                : "Hệ thống dùng quy tắc của nhóm này để tạo gợi ý."}
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button className="primary">{toggle ? action : "Lưu"}</button>
        </footer>
      </form>
    </Dialog>
  );
}
export function CatalogPage() {
  const catalog = useCatalog();
  const [kind, setKind] = useState<Kind>("category");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [edit, setEdit] = useState<Edit>();
  const [message, setMessage] = useState("");
  function clear() {
    setQuery("");
    setStatus("all");
  }
  const list = catalog[kind];
  const visible = list.filter(
    (e) =>
      (status === "all" || e.active === (status === "active")) &&
      normalize(e.name).includes(normalize(query)),
  );
  return (
    <main className="catalog-page">
      <small className="admin-label">QUẢN TRỊ VIÊN</small>
      <h1>Danh mục phối đồ</h1>
      <p>Quản lý lựa chọn trong tủ đồ và khi tạo gợi ý.</p>
      <div className="catalog-tabs">
        {(["category", "occasion"] as const).map((k) => {
          const Icon = k === "category" ? Shirt : CalendarDays;
          return (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                clear();
                setMessage("");
              }}
            >
              <Icon />
              {titles[k]}
              <b>{catalog[k].length}</b>
            </button>
          );
        })}
      </div>
      <div className="user-list">
        <div className="catalog-tools">
          <label>
            <Search />
            <input
              aria-label="Tìm theo tên"
              type="search"
              placeholder="Tìm theo tên"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Lọc trạng thái"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang dùng</option>
            <option value="off">Ngừng dùng</option>
          </select>
          <button className="primary" onClick={() => setEdit({})}>
            <Plus />
            Thêm mới
          </button>
        </div>
        {message && <p role="status">{message}</p>}
        <div className="catalog-row catalog-head">
          <span>{titles[kind]}</span>
          <span>Quy tắc phối đồ</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </div>
        {visible.map((item) => (
          <div key={item.id} className="catalog-row">
            <strong>{item.name}</strong>
            <span className="catalog-base">{item.base}</span>
            <span className={"state-pill" + (item.active ? "" : " locked")}>
              {item.active ? "Đang dùng" : "Ngừng dùng"}
            </span>
            <div>
              <button
                aria-label={"Sửa " + item.name}
                onClick={() => setEdit({ original: item })}
              >
                <Pencil />
                Sửa
              </button>
              <button
                aria-label={
                  (item.active ? "Ngừng dùng " : "Kích hoạt ") + item.name
                }
                onClick={() => setEdit({ original: item, toggle: true })}
              >
                {item.active ? (
                  <>
                    <Pause />
                    Ngừng dùng
                  </>
                ) : (
                  <>
                    <Play />
                    Kích hoạt
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
        {!visible.length && (
          <p>
            Không tìm thấy mục phù hợp.{" "}
            <button onClick={clear}>Xóa bộ lọc</button>
          </p>
        )}
      </div>
      {edit && (
        <Editor
          kind={kind}
          edit={edit}
          close={() => setEdit(undefined)}
          done={(msg) => {
            setEdit(undefined);
            setMessage(msg);
            clear();
          }}
        />
      )}
    </main>
  );
}
