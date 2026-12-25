import {
  api,
  online,
  bindAccount,
  readWorkspace,
  type WorkspaceData,
} from "./shared/api";
import { refreshCatalog } from "./shared/catalog";
import { useCatalog } from "./shared/catalog";
import { ProfilePage } from "./features/profile/pages/ProfilePage";
import { useAccount } from "./features/profile/hooks/useAccount";
import { allowed, initial } from "./features/profile/services/account";
import { FeedbackPage } from "./features/feedback/pages/FeedbackPage";
import { useFeedback } from "./features/feedback/hooks/useFeedback";
import { isBlocked } from "./features/feedback/services/feedback";
import { AuthPage } from "./features/auth/pages/AuthPage";
import {
  restoreSession,
  saveSession,
  guest,
  type Session,
} from "./shared/session";
import { AdminApp } from "../../admin/src/AdminApp";
import { adminDemo, isLocked } from "./shared/access";
import { useEffect, useRef, useState } from "react";
import {
  MessageSquareHeart,
  UserRound,
  LogOut,
  Heart,
  Archive,
  Sparkles,
  LayoutGrid,
  RotateCcw,
  Camera,
} from "lucide-react";
import {
  inView,
  type Garment,
  type View,
} from "./features/wardrobe/types/garment";
import { wardrobe } from "./features/wardrobe/services/wardrobe";
import { WardrobePage } from "./features/wardrobe/pages/WardrobePage";
import { RecommendationPage } from "./features/recommendation/pages/RecommendationPage";
import { Dialog } from "./shared/components/Dialog";
import { TryOnPage } from "./features/tryon/TryOnPage";

const views = {
  "Tủ đồ": LayoutGrid,
  "Yêu thích": Heart,
  "Kho lưu trữ": Archive,
};
type Page = "Hồ sơ" | View | "Phản hồi" | "Gợi ý hôm nay" | "Phòng thử đồ";
type SidebarProps = {
  name: string;
  items: Garment[];
  view: Page;
  navigate: (page: Page) => void;
  logout: () => void;
  sample: boolean;
  onReset: () => void;
};
function Sidebar({
  name,
  items,
  view,
  navigate,
  onReset,
  logout,
  sample,
}: SidebarProps) {
  return (
    <aside>
      <div className="brand">
        <span>
          <Sparkles />
        </span>{" "}
        AI Stylist
      </div>
      <nav aria-label="Bộ sưu tập">
        {(Object.keys(views) as View[]).map((key) => {
          const Icon = views[key];
          return (
            <button
              key={key}
              aria-pressed={key === view}
              onClick={() => navigate(key)}
            >
              <Icon />
              {key}
              <small>{items.filter((i) => inView(i, key)).length}</small>
            </button>
          );
        })}
        <button aria-pressed={view === "Phòng thử đồ"} onClick={() => navigate("Phòng thử đồ")}>
          <Camera />
          Phòng thử đồ
        </button>
        <button
          aria-pressed={view === "Gợi ý hôm nay"}
          onClick={() => navigate("Gợi ý hôm nay")}
        >
          <Sparkles />
          Gợi ý hôm nay
        </button>
        <button
          aria-pressed={view === "Phản hồi"}
          onClick={() => navigate("Phản hồi")}
        >
          <MessageSquareHeart />
          Phản hồi
        </button>
        <button
          aria-pressed={view === "Hồ sơ"}
          onClick={() => navigate("Hồ sơ")}
        >
          <UserRound />
          Hồ sơ
        </button>
      </nav>
      {!online && (
        <button className="reset" onClick={() => onReset()}>
          <RotateCcw />
          Khôi phục demo
        </button>
      )}
      <button onClick={logout}>
        <LogOut />
        Đăng xuất
      </button>
      <div className="profile">
        <span>{initial(name)}</span>
        <div>
          {name}
          <small>
            {online
              ? "Tài khoản cá nhân"
              : sample
                ? "Tài khoản demo"
                : "Tài khoản cục bộ"}
          </small>
        </div>
      </div>
    </aside>
  );
}

export function App() {
  return online ? <Connected /> : <Demo />;
}
function Connected() {
  const [session, setSession] = useState<Session | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData>();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  async function start() {
    setLoading(true);
    setMessage("");
    try {
      const user = await api<Session>("session");
      bindAccount(user.id);
      await refreshCatalog();
      const data = await readWorkspace(user);
      setWorkspace(data);
      setSession(user);
    } catch (e) {
      setSession(null);
      setWorkspace(undefined);
      if (e instanceof Error && !e.message.startsWith("Cần đăng nhập"))
        setMessage(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const expired = () => {
      setWorkspace(undefined);
      setSession(null);
    };
    window.addEventListener("session-ended", expired);
    void start();
    return () => window.removeEventListener("session-ended", expired);
  }, []);
  useEffect(() => {
    if (!session) return;
    const check = async () => {
      try {
        const current = await api<Session>("session");
        if (current.id !== session.id || current.role !== session.role)
          location.reload();
        else await refreshCatalog();
      } catch {
        setMessage("Phiên đã thay đổi hoặc mất kết nối.");
      }
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [session]);
  async function logout() {
    try {
      await api("auth/logout", {});
      setWorkspace(undefined);
      setSession(null);
      setMessage("");
    } catch {
      setMessage("Chưa đăng xuất được. Hãy thử lại.");
    }
  }
  if (loading) return <p role="status">Đang tải dữ liệu…</p>;
  return (
    <>
      {message && <p role="alert">{message}</p>}
      {!session ? (
        <AuthPage enter={start} />
      ) : session.role === "admin" ? (
        <AdminApp logout={logout} />
      ) : (
        <Workspace
          key={session.id}
          session={session}
          initialData={workspace}
          logout={logout}
        />
      )}
    </>
  );
}
function Demo() {
  const [session, setSession] = useState(restoreSession);
  function changeSession(next: Session | null) {
    saveSession(next);
    setSession(next);
  }
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (!session || session.id === adminDemo.id || session.id === guest.id)
      return;
    function check() {
      if (session && isLocked(session.id)) {
        saveSession(null);
        setSession(null);
        setLocked(true);
      }
    }
    check();
    window.addEventListener("storage", check);
    window.addEventListener("pageshow", check);
    return () => {
      window.removeEventListener("storage", check);
      window.removeEventListener("pageshow", check);
    };
  }, [session]);
  if (session?.id === adminDemo.id)
    return <AdminApp logout={() => changeSession(null)} />;
  if (locked)
    return (
      <Dialog title="Tài khoản đã bị khóa" close={() => setLocked(false)}>
        <p>Phiên đăng nhập đã kết thúc. Vui lòng liên hệ quản trị viên.</p>
        <footer>
          <button className="primary" onClick={() => setLocked(false)}>
            Về đăng nhập
          </button>
        </footer>
      </Dialog>
    );
  return session ? (
    <Workspace
      key={session.id}
      session={session}
      logout={() => changeSession(null)}
    />
  ) : (
    <AuthPage enter={changeSession} />
  );
}
function Workspace({
  initialData,
  session,
  logout,
}: {
  initialData?: WorkspaceData;
  session: Session;
  logout: () => void;
}) {
  const account = useAccount(session, initialData?.profile);
  const personalize = allowed(account.data, "ranking");
  const {
    profile,
    dispatch,
    warning: feedbackWarning,
    clear,
  } = useFeedback(session.id, initialData?.events);
  const [items, setItems] = useState(
    () => initialData?.items ?? wardrobe.load(session.id),
  );
  const [wardrobeReady, setWardrobeReady] = useState(online || !!initialData);
  useEffect(() => {
    if (online || initialData) return;
    let cancelled = false;
    wardrobe.loadStored(session.id).then(stored => {
      if (!cancelled) { setItems(stored); setWardrobeReady(true); }
    });
    return () => { cancelled = true; };
  }, [session.id, initialData]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const catalog = useCatalog();
  const [view, navigate] = useState<Page>("Tủ đồ");
  const [reset, setReset] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const cancelLogout = () => setConfirmLogout(false);
  const [warning, setWarning] = useState("");
  async function commit(next: Garment[], onError?: (message: string) => void) {
    if (online) {
      const change = next.find((n) => !itemsRef.current.includes(n));
      if (!change) return false;
      try {
        const updated = await api<Garment[]>("items", change);
        setItems(updated);
        setWarning("");
        return true;
      } catch (e) {
        const message = e instanceof Error ? e.message : "Chưa lưu được trang phục.";
        if (onError) onError(message);
        else setWarning(message);
        return false;
      }
    }
    try {
      await wardrobe.save(next, session.id);
      setItems(next);
      setWarning("");
    } catch {
      setWarning(
        "Không thể lưu trên trình duyệt. Hãy kiểm tra dung lượng lưu trữ.",
      );
      return false;
    }
    return true;
  }
  if (!wardrobeReady) return <p role="status">Đang mở tủ đồ…</p>;
  return (
    <div className="shell">
      <Sidebar
        logout={() => setConfirmLogout(true)}
        sample={session.id === guest.id}
        name={account.data.details.name}
        items={items}
        view={view}
        navigate={navigate}
        onReset={() => setReset(true)}
      />
      <main>
        {warning && <p role="alert">{warning}</p>}
        {feedbackWarning && <p role="alert">{feedbackWarning}</p>}
        {account.warning && <p role="alert">{account.warning}</p>}
        {view === "Hồ sơ" ? (
          <ProfilePage account={account} sample={session.id === guest.id} />
        ) : view === "Phản hồi" ? (
          <FeedbackPage
            profile={profile}
            items={items}
            dispatch={dispatch}
            suggest={() => navigate("Gợi ý hôm nay")}
          />
        ) : view === "Phòng thử đồ" ? (
          <TryOnPage openWardrobe={() => navigate("Tủ đồ")} items={items.map((i) => ({
            ...i,
            category: catalog.category.find((c) => c.id === i.category)?.base ?? i.category,
          }))} />
        ) : view === "Gợi ý hôm nay" ? (
          <RecommendationPage
            key={JSON.stringify(catalog)}
            dispatch={dispatch}
            personalizationAvailable={personalize}
            onFeedback={() => navigate("Phản hồi")}
            items={items
              .filter((i) =>
                catalog.category.some((c) => c.id === i.category && c.active),
              )
              .map((i) => ({
                ...i,
                  categoryId: i.category,
                category:
                  catalog.category.find((c) => c.id === i.category)?.base ??
                  i.category,
                blocked: i.blocked || isBlocked(i, profile.blocks),
                ...(personalize
                  ? {
                      signals: profile.signals,
                      preferredStyles: account.data.details.styles,
                    }
                  : {}),
              }))}
            onBack={() => navigate("Tủ đồ")}
          />
        ) : (
          <WardrobePage
            key={view}
            items={items}
            view={view}
            navigate={navigate}
            commit={commit}
          />
        )}
      </main>
      {confirmLogout && (
        <Dialog title="Xác nhận đăng xuất" close={cancelLogout}>
          <p>Bạn có chắc chắn muốn đăng xuất khỏi AI Stylist không?</p>
          <footer>
            <button onClick={cancelLogout}>Hủy</button>
            <button className="primary" onClick={logout}>
              <LogOut />
              Đăng xuất
            </button>
          </footer>
        </Dialog>
      )}
      {reset && (
        <Dialog title="Khôi phục tủ mẫu?" close={() => setReset(false)}>
          <p>
            Hồ sơ, quyền dữ liệu, yêu cầu, lịch sử, phản hồi và lựa chọn chặn sẽ
            bị xóa. 8 món mẫu sẽ thay thế các món và thay đổi đã lưu trên trình
            duyệt này.
          </p>
          <footer>
            <button onClick={() => setReset(false)}>Hủy</button>
            <button
              className="primary"
              onClick={() => {
                clear();
                account.reset();
                commit(wardrobe.defaults());
                navigate("Tủ đồ");
                setReset(false);
              }}
            >
              Khôi phục
            </button>
          </footer>
        </Dialog>
      )}
    </div>
  );
}
