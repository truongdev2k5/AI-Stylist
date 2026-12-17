import { online } from "../../../shared/api";
import { useState } from "react";
import { ShieldCheck, Check, Clock3 } from "lucide-react";
import {
  allowed,
  initial,
  purposes,
  styles,
  type Purpose,
} from "../services/account";
import type { AccountController } from "../hooks/useAccount";
import { RequestCenter } from "../components/RequestCenter";
import "./profile.css";
export function ProfilePage({
  account,
  sample,
}: {
  account: AccountController;
  sample: boolean;
}) {
  const { data } = account;
  const [draft, edit] = useState(data.details);
  const [saved, setSaved] = useState(false);
  function change(next: typeof draft) {
    edit(next);
    setSaved(false);
  }
  return (
    <div className="account-page">
      <h1>Hồ sơ và quyền dữ liệu</h1>
      <p>
        Chỉnh sửa thông tin cá nhân và chọn cách AI Stylist sử dụng dữ liệu của
        bạn.
      </p>
      <div className="account-grid">
        <section>
          <div className="identity">
            <b>{initial(data.details.name)}</b>
            <div>
              <h2>{data.details.name}</h2>
              <p>
                {online
                  ? "Tài khoản cá nhân"
                  : sample
                    ? "Tài khoản demo"
                    : "Tài khoản cục bộ"}
              </p>
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const name = draft.name.trim();
              if (!name) return;
              const next = { ...draft, name };
              if ((await account.update(next)) === false) return;
              edit(next);
              setSaved(true);
            }}
          >
            <label>
              Tên hiển thị
              <input
                maxLength={50}
                required
                value={draft.name}
                onChange={(e) => change({ ...draft, name: e.target.value })}
              />
            </label>
            {!draft.name.trim() && (
              <p role="alert">Nhập tên hiển thị để lưu hồ sơ.</p>
            )}
            <fieldset>
              <legend>Phong cách yêu thích</legend>
              <p>Bạn có thể chọn nhiều phong cách.</p>
              <div className="style-options">
                {styles.map((s) => {
                  const active = draft.styles.includes(s);
                  return (
                    <button
                      type="button"
                      key={s}
                      aria-pressed={active}
                      onClick={() =>
                        change({
                          ...draft,
                          styles: active
                            ? draft.styles.filter((v) => v !== s)
                            : [...draft.styles, s],
                        })
                      }
                    >
                      {active && <Check aria-hidden />}
                      {s}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="zone">
              <Clock3 />
              Giờ Việt Nam (UTC+7)
            </div>
            <div className="save-line">
              <button className="primary" disabled={!draft.name.trim()}>
                Lưu hồ sơ
              </button>
              <span role="status">
                {saved && !account.warning ? "Đã lưu hồ sơ" : ""}
              </span>
            </div>
          </form>
        </section>
        <div>
          <section>
            <h2>
              <ShieldCheck />
              Quyền xử lý dữ liệu
            </h2>
            <p>Thay đổi có hiệu lực ngay. Bạn có thể rút lại bất cứ lúc nào.</p>
            {(Object.keys(purposes) as Purpose[]).map((k) => (
              <div className="permission" key={k}>
                <div>
                  <strong>{purposes[k][0]}</strong>
                  <p id={k}>{purposes[k][1]}</p>
                </div>
                <button
                  role="switch"
                  aria-checked={allowed(data, k)}
                  aria-label={purposes[k][0]}
                  aria-describedby={k}
                  onClick={() => account.toggle(k)}
                >
                  <span />
                </button>
              </div>
            ))}
          </section>
          <RequestCenter account={account} />
        </div>
      </div>
    </div>
  );
}
