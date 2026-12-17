import { online, api } from "../../../shared/api";
import { adminDemo } from "../../../shared/access";
import { guest, type Session } from "../../../shared/session";
import { useState, type FormEvent } from "react";
import { ArrowRight, Sparkles, Shirt } from "lucide-react";
import { PasswordField } from "../components/PasswordField";
import { AuthError, login, register } from "../services/auth";
import { RecoveryForm } from "../components/RecoveryForm";
import photos from "../../../assets/images/wardrobe.png";
import "./auth.css";

const headings = {
  login: "Đăng nhập",
  register: "Tạo tài khoản",
  recover: "Đặt lại mật khẩu",
};
type Mode = keyof typeof headings;

function Lookbook() {
  return (
    <section className="lookbook">
      <div className="auth-logo">
        <Sparkles /> AI Stylist
      </div>
      <div className="auth-outfit" aria-hidden="true">
        {["100% 0%", "33.333% 0%", "100% 100%"].map((position) => (
          <span
            key={position}
            style={{
              backgroundImage: "url(" + photos + ")",
              backgroundPosition: position,
            }}
          />
        ))}
      </div>
      <div className="auth-caption">
        <small>GỢI Ý PHỐI ĐỒ　 /　 CÔNG SỞ</small>
        <h2>
          Mặc đẹp từ những
          <br />
          gì bạn <em>đang có.</em>
        </h2>
      </div>
    </section>
  );
}

export function AuthPage({ enter }: { enter: (session: Session) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const signingIn = mode === "login";
  function change(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "");
    const password = field("password");
    setError("");
    setBusy(true);
    setNotice("");
    try {
      if (signingIn) {
        enter(await login(email, password));
        return;
      }
      if (password !== field("confirm"))
        throw new AuthError("Hai mật khẩu chưa khớp.");
      await register(email, field("name"), password);
      change("login");
      setNotice(
        online
          ? "Hãy kiểm tra email để xác nhận tài khoản trước khi đăng nhập."
          : "Đăng ký thành công. Bạn có thể đăng nhập.",
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Không thể truy cập tài khoản. Hãy mở bằng localhost hoặc HTTPS và cho phép lưu dữ liệu.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <Lookbook />
      <section className="auth-panel">
        {mode === "recover" ? (
          <RecoveryForm
            email={email}
            setEmail={setEmail}
            back={() => change("login")}
            done={() => {
              change("login");
              setNotice(
                "Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.",
              );
            }}
          />
        ) : (
          <>
            <h1>{headings[mode]}</h1>
            <p>
              {signingIn
                ? "Chào bạn, hôm nay mình mặc gì?"
                : online
                  ? "Tạo tủ đồ cá nhân."
                  : "Tạo tủ đồ riêng trên trình duyệt này."}
            </p>
            {notice && <p role="status">{notice}</p>}
            <form key={mode} onSubmit={submit}>
              <fieldset disabled={busy}>
                {mode === "register" && (
                  <label>
                    Tên hiển thị
                    <input
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={40}
                      placeholder="Tên của bạn"
                    />
                  </label>
                )}
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@example.com"
                  />
                </label>
                <PasswordField creating={!signingIn} />
                {signingIn ? (
                  <button
                    type="button"
                    className="forgot"
                    onClick={() => change("recover")}
                  >
                    Quên mật khẩu?
                  </button>
                ) : (
                  <label>
                    Xác nhận mật khẩu
                    <input
                      name="confirm"
                      type="password"
                      required
                      autoComplete="new-password"
                      placeholder="Nhập lại mật khẩu"
                    />
                  </label>
                )}
                {error && <div role="alert">{error}</div>}
                <button className="primary">
                  {busy ? "Đang xử lý…" : headings[mode]} <ArrowRight />
                </button>
              </fieldset>
            </form>
            <div className="auth-switch">
              {signingIn && "Chưa có tài khoản? "}
              <button
                disabled={busy}
                onClick={() => change(signingIn ? "register" : "login")}
              >
                {signingIn ? "Đăng ký" : "Quay lại đăng nhập"}
              </button>
            </div>
            {!online && signingIn && (
              <button
                className="try-demo"
                disabled={busy}
                onClick={() => enter(guest)}
              >
                <Shirt />
                Khám phá tủ đồ mẫu
              </button>
            )}
          </>
        )}
        {!online && signingIn && (
          <details className="admin-hint">
            <summary>Tài khoản quản trị thử nghiệm</summary>
            <p>
              {adminDemo.email} · {adminDemo.password}
            </p>
          </details>
        )}
        {!online && (
          <small>
            Bản thử lưu trên trình duyệt này. Chỉ dùng thông tin và mật khẩu thử
            nghiệm.
          </small>
        )}
      </section>
    </main>
  );
}
