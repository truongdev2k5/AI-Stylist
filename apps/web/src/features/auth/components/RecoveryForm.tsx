import { online, api } from "../../../shared/api";
import { useEffect, useState, type FormEvent } from "react";
import {
  AuthError,
  requestOtp,
  verifyOtp,
  resetPassword,
} from "../services/auth";
import { PasswordField } from "./PasswordField";

type Props = {
  email: string;
  setEmail: (value: string) => void;
  back: () => void;
  done: () => void;
};
const actions = {
  email: "Gửi mã xác thực",
  otp: "Xác nhận",
  password: "Đặt lại mật khẩu",
};
export function RecoveryForm({ email, setEmail, back, done }: Props) {
  const [step, setStep] = useState<keyof typeof actions>("email");
  const [challenge, setChallenge] =
    useState<Awaited<ReturnType<typeof requestOtp>>>();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);
  const elapsed = challenge ? Math.floor((now - challenge.sent) / 1000) : 0;
  const expired = elapsed >= 300;
  async function send() {
    setBusy(true);
    try {
      const next = await requestOtp(email);
      setChallenge(next);
      setNow(Date.now());
      setError("");
      setStep(next.verified ? "password" : "otp");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tạo mã thử nghiệm.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step === "email") return send();
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      if (step === "otp") {
        setBusy(true);
        await verifyOtp(email, String(data.get("otp")));
        setStep("password");
        return;
      }
      const password = String(data.get("password"));
      if (password !== data.get("confirm"))
        throw new AuthError("Hai mật khẩu chưa khớp.");
      setBusy(true);
      await resetPassword(email, password);
      done();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể lưu mật khẩu mới.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>
        {step === "email"
          ? "Quên mật khẩu"
          : step === "otp"
            ? "Xác thực email"
            : "Đặt lại mật khẩu"}
      </h1>
      <p>
        {step === "email"
          ? "Nhập email đã đăng ký để nhận mã xác thực."
          : step === "otp"
            ? "Nhập mã gồm 6 chữ số cho " + email + ". Mã có hiệu lực 5 phút."
            : "Tạo mật khẩu mới cho " + email + "."}
      </p>
      <form key={step + challenge?.sent} onSubmit={submit}>
        <fieldset disabled={busy}>
          {step === "email" && (
            <label>
              Email
              <input
                type="email"
                required
                autoComplete="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
              />
            </label>
          )}
          {expired && step !== "email" ? (
            <>
              <div role="alert">Mã đã hết hạn.</div>
              <button type="button" className="primary" onClick={send}>
                Gửi lại mã
              </button>
            </>
          ) : (
            <>
              {step === "otp" && (
                <>
                  {!online && (
                    <div className="demo-otp" role="status">
                      OTP thử nghiệm · Chưa gửi email thật
                      <strong>{challenge?.code}</strong>
                    </div>
                  )}
                  <label>
                    Mã xác thực
                    <input
                      name="otp"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      required
                      maxLength={6}
                      placeholder="Nhập 6 chữ số"
                    />
                  </label>
                  <button
                    className="forgot"
                    type="button"
                    disabled={elapsed < 60}
                    onClick={send}
                  >
                    Gửi lại mã{elapsed < 60 ? " (" + (60 - elapsed) + "s)" : ""}
                  </button>
                </>
              )}
              {step === "password" && (
                <>
                  <PasswordField creating />
                  <label>
                    Xác nhận mật khẩu mới
                    <input
                      name="confirm"
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="Nhập lại mật khẩu mới"
                    />
                  </label>
                </>
              )}
              {error && <div role="alert">{error}</div>}
              <button className="primary">
                {busy ? "Đang lưu…" : actions[step]}
              </button>
            </>
          )}
        </fieldset>
      </form>
      <div className="auth-switch">
        {step !== "email" && (
          <button
            disabled={busy}
            onClick={() => {
              setChallenge(undefined);
              setStep("email");
              setError("");
            }}
          >
            Đổi email
          </button>
        )}{" "}
        <button disabled={busy} onClick={back}>
          Quay lại đăng nhập
        </button>
      </div>
    </>
  );
}
