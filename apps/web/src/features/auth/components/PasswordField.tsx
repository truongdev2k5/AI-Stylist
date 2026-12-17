import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
export function PasswordField({ creating }: { creating: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor="password">
        Mật khẩu{creating ? " (tối thiểu 8 ký tự)" : ""}
      </label>
      <div className="password-box">
        <input
          id="password"
          name="password"
          autoComplete={creating ? "new-password" : "current-password"}
          type={visible ? "text" : "password"}
          required
          minLength={creating ? 8 : undefined}
          maxLength={128}
          placeholder="Nhập mật khẩu"
        />
        <button
          type="button"
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
