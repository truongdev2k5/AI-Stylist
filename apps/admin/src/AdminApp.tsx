import { online } from "../../web/src/shared/api";
import * as React from "react";
import {
  Sparkles,
  UsersRound,
  Layers,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { Dialog } from "../../web/src/shared/components/Dialog";
import { UsersPage } from "./features/users/pages/UsersPage";
import { CatalogPage } from "./features/catalog/pages/CatalogPage";
export function AdminApp({ logout }: { logout: () => void }) {
  const [catalog, setCatalog] = React.useState(false);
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
          <button aria-pressed={!catalog} onClick={() => setCatalog(false)}>
            <UsersRound />
            Tài khoản
          </button>
          <button aria-pressed={catalog} onClick={() => setCatalog(true)}>
            <Layers />
            Danh mục phối đồ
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
      {catalog ? <CatalogPage /> : <UsersPage />}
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
