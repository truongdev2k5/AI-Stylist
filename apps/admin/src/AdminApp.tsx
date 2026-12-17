import { online } from "../../web/src/shared/api";
import * as React from "react";
import {
  Sparkles,
  UsersRound,
  Layers,
  LogOut,
  ShieldCheck,
  ClipboardList,
} from "lucide-react";
import { Dialog } from "../../web/src/shared/components/Dialog";
import { UsersPage } from "./features/users/pages/UsersPage";
import { CatalogPage } from "./features/catalog/pages/CatalogPage";
import { AuditPage } from "./features/audit/AuditPage";
export function AdminApp({ logout }: { logout: () => void }) {
  const [page, setPage] = React.useState<"users" | "catalog" | "audit">("users");
  const [leaving, setLeaving] = React.useState(false);
  return (
    <div className="shell management">
      <aside>
        <div className="brand">
          <span>
            <Sparkles />
          </span>
          AI Stylist
        </div>
        <nav aria-label="Quản trị">
          <button aria-pressed={page === "users"} onClick={() => setPage("users")}>
            <UsersRound />
            Tài khoản
          </button>
          <button aria-pressed={page === "catalog"} onClick={() => setPage("catalog")}>
            <Layers />
            Danh mục phối đồ
          </button>
          <button aria-pressed={page === "audit"} onClick={() => setPage("audit")}>
            <ClipboardList /> Nhật ký quản trị
          </button>
        </nav>
        <button className="reset" onClick={() => setLeaving(true)}>
          <LogOut /> Đăng xuất
        </button>
        <div className="profile">
          <span>
            <ShieldCheck />
          </span>
          <div>
            Quản trị viên
            <small>{online ? "Phiên máy chủ" : "Phiên thử nghiệm"}</small>
          </div>
        </div>
      </aside>
      {page === "catalog" ? <CatalogPage /> : page === "audit" ? <AuditPage /> : <UsersPage />}
      {leaving && (
        <Dialog title="Xác nhận đăng xuất" close={() => setLeaving(false)}>
          <p>Bạn có chắc chắn muốn đăng xuất khỏi AI Stylist không?</p>
          <footer>
            <button onClick={() => setLeaving(false)}>Hủy</button>
            <button className="primary" onClick={logout}>
              Đăng xuất
            </button>
          </footer>
        </Dialog>
      )}
    </div>
  );
}
