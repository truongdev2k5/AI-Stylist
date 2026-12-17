import * as React from "react";
import { useEffect, useState } from "react";
import {
  LockKeyhole,
  LockKeyholeOpen,
  Search,
  ChevronRight,
  UsersRound,
} from "lucide-react";
import { Dialog } from "../../../../../web/src/shared/components/Dialog";
import {
  changeStatus,
  listUsers,
  normalize,
  type User,
} from "../services/users";
import "./users.css";

const filters = ["Tất cả", "Hoạt động", "Đã khóa"] as const;
const action = (user: User) => (user.locked ? "Mở khóa" : "Khóa");
function Status({ user }: { user: User }) {
  return (
    <span className={user.locked ? "state-pill locked" : "state-pill"}>
      {user.locked ? "Đã khóa" : "Hoạt động"}
    </span>
  );
}
function UserDetails({
  user,
  close,
  confirm,
}: {
  user: User;
  close: () => void;
  confirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <Dialog
      title={asking ? action(user) + " tài khoản?" : "Chi tiết tài khoản"}
      close={close}
    >
      <p>
        <strong>{user.name}</strong>
        <br />
        {user.email}
      </p>
      <Status user={user} />
      {asking ? (
        <p>
          {user.locked
            ? "Người dùng sẽ có thể đăng nhập lại bằng mật khẩu hiện tại."
            : "Người dùng sẽ bị đăng xuất và không thể đăng nhập cho đến khi được mở khóa."}
        </p>
      ) : (
        <>
          <p>Mã tài khoản · {user.id}</p>
          {user.sample && (
            <p>Dữ liệu mẫu, chỉ dùng để thử thao tác quản trị.</p>
          )}
          <strong>Lịch sử thay đổi</strong>
          <div className="audit-list">
            {user.history.length === 0 ? (
              <p>Chưa có thay đổi trạng thái.</p>
            ) : (
              user.history
                .slice()
                .reverse()
                .map((entry, i) => (
                  <p key={i}>
                    {entry.locked ? "Khóa" : "Mở khóa"} ·{" "}
                    {new Date(entry.at).toLocaleString("vi-VN")}
                    <br />
                    {entry.by}
                  </p>
                ))
            )}
          </div>
        </>
      )}
      <footer>
        <button onClick={() => (asking ? setAsking(false) : close())}>
          {asking ? "Hủy" : "Quay lại"}
        </button>
        <button
          className="primary"
          onClick={() => (asking ? confirm() : setAsking(true))}
        >
          {asking
            ? "Xác nhận " + action(user).toLowerCase()
            : action(user) + " tài khoản"}
        </button>
      </footer>
    </Dialog>
  );
}

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<number>(0);
  const [selected, setSelected] = useState<User>();

  async function refresh() {
    try {
      setUsers(await listUsers());
      setError("");
    } catch {
      setUsers([]);
      setError(
        "Không thể tải tài khoản. Kiểm tra bộ nhớ trình duyệt và quyền quản trị.",
      );
    }
  }
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  async function apply(user: User) {
    setSelected(undefined);
    setMessage("");
    refresh();
    try {
      await changeStatus(user);
      refresh();
      setMessage(
        "Đã " + action(user).toLowerCase() + " tài khoản " + user.email + ".",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể lưu thay đổi.");
    }
  }
  const query = normalize(search);
  const visible = users.filter(
    (u) =>
      (!filter || u.locked === (filter === 2)) &&
      normalize([u.name, u.email, u.id].join(" ")).includes(query),
  );
  const locked = users.filter((u) => u.locked).length;
  const counts = [users.length, users.length - locked, locked];
  return (
    <>
      {" "}
      <main>
        <small className="admin-label">QUẢN TRỊ VIÊN</small>
        <h1>Tài khoản người dùng</h1>
        <p>Tra cứu và quản lý quyền đăng nhập.</p>
        <div className="user-totals">
          {filters.map((label, i) => {
            const Icon = [UsersRound, LockKeyholeOpen, LockKeyhole][i];
            return (
              <button
                key={label}
                aria-pressed={filter === i}
                onClick={() => setFilter(i)}
              >
                <Icon />
                <span>
                  {label}
                  <b>{counts[i]}</b>
                </span>
              </button>
            );
          })}
        </div>
        <div className="user-list">
          <div className="user-search">
            <Search />
            <input
              aria-label="Tra cứu tài khoản"
              type="search"
              placeholder="Tìm tên, email hoặc mã tài khoản"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <small>{visible.length} kết quả</small>
          </div>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          <div className="user-row user-heading">
            <span>Người dùng</span>
            <span>Email</span>
            <span>Trạng thái</span>
          </div>
          {visible.map((u) => (
            <button
              className="user-row"
              key={u.id}
              onClick={() => {
                setMessage("");
                setSelected(u);
              }}
            >
              <span className="user-name">
                <b>{u.name.split(" ").at(-1)?.[0]?.toUpperCase()}</b>
                <span>
                  {u.name}
                  {u.sample && <small>Mẫu</small>}
                </span>
              </span>
              <span className="user-email">{u.email}</span>
              <Status user={u} />
              <ChevronRight />
            </button>
          ))}
          {!visible.length && !error && (
            <p>
              Không tìm thấy tài khoản.{" "}
              <button
                onClick={() => {
                  setFilter(0);
                  setSearch("");
                }}
              >
                Xóa bộ lọc
              </button>
            </p>
          )}
        </div>
      </main>
      {selected && (
        <UserDetails
          user={selected}
          close={() => setSelected(undefined)}
          confirm={() => apply(selected)}
        />
      )}
    </>
  );
}
