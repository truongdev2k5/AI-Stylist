import { online } from "../../../shared/api";
import { useState } from "react";
import { Download, Trash2, Database } from "lucide-react";
import { Dialog } from "../../../shared/components/Dialog";
import type { AccountController } from "../hooks/useAccount";
import type { RequestKind } from "../services/account";
const labels = {
  export: "Yêu cầu xuất dữ liệu",
  delete: "Yêu cầu xóa dữ liệu",
};
export function RequestCenter({ account }: { account: AccountController }) {
  const [kind, select] = useState<RequestKind | null>(null);
  const [confirm, setConfirm] = useState(false);
  const close = () => select(null);
  return (
    <section>
      <h2>
        <Database />
        Dữ liệu cá nhân
      </h2>
      <p>
        {online
          ? "Máy chủ ghi nhận yêu cầu nếu bạn đăng nhập trong vòng 10 phút. Nếu quá hạn, hãy đăng nhập lại."
          : "Bản demo chỉ ghi nhận yêu cầu trên trình duyệt này."}{" "}
        Dữ liệu chưa được xuất hoặc xóa.
      </p>
      <div className="request-actions">
        {(["export", "delete"] as const).map((k) => (
          <button
            key={k}
            disabled={account.data.requests.some((r) => r.kind === k)}
            onClick={() => {
              setConfirm(account.isRecent());
              select(k);
            }}
          >
            {k === "export" ? <Download /> : <Trash2 />}
            {labels[k]}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {account.data.requests.map((r) => (
          <div className="request-row" key={r.kind}>
            <div>
              {labels[r.kind]}
              <p>
                {new Date(r.at).toLocaleString("vi-VN", {
                  timeZone: "Asia/Ho_Chi_Minh",
                })}
              </p>
            </div>
            <strong>Đã tiếp nhận</strong>
          </div>
        ))}
      </div>
      {kind && (
        <Dialog
          key={String(confirm)}
          title={confirm ? labels[kind] : "Xác thực gần đây"}
          close={close}
        >
          <p>
            {confirm
              ? "Phạm vi gồm hồ sơ, tủ đồ, ảnh và lịch sử tương tác."
              : "Hãy xác thực trước khi gửi yêu cầu. Bước mô phỏng này có hiệu lực trong 10 phút và không cần mật khẩu."}
          </p>
          <footer>
            <button onClick={close}>Hủy</button>
            <button
              className="primary"
              onClick={async () => {
                if (!confirm) {
                  account.verifyDemo();
                  setConfirm(true);
                } else if (await account.request(kind)) {
                  close();
                } else if (online) close();
                else setConfirm(false);
              }}
            >
              {confirm ? "Xác nhận gửi" : "Xác thực demo"}
            </button>
          </footer>
        </Dialog>
      )}
    </section>
  );
}
