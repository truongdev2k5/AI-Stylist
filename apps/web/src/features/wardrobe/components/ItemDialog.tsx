import { useState, type FormEvent } from "react";
import { useCatalog, label } from "../../../shared/catalog";
import { states, type Garment } from "../types/garment";
import { GarmentImage } from "./GarmentImage";
import { Dialog } from "../../../shared/components/Dialog";
import { online } from "../../../shared/api";
import { preparePhoto } from "../services/preparePhoto";

const styles = [
  "Công sở", "Tối giản", "Thanh lịch", "Cổ điển", "Nữ tính",
  "Trẻ trung", "Năng động", "Cá tính", "Đường phố", "Thể thao",
];

type Props = {
  initial?: Garment;
  close: () => void;
  save: (item: Garment) => Promise<boolean>;
};

export function ItemDialog({ initial, close, save }: Props) {
  const { category } = useCatalog();
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(!initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const photo = data.get("photo");
    if (!field("name") || !field("color"))
      return setError("Hãy nhập tên và màu của món đồ.");
    if (
      photo instanceof File &&
      (photo.size > 20 * 1024 * 1024 ||
        (photo.size &&
          !["image/jpeg", "image/png", "image/webp"].includes(photo.type)))
    ) {
      return setError("Chọn ảnh JPG, PNG hoặc WebP tối đa 20 MB.");
    }
    setBusy(true);
    try {
      if (
        !(await save({
          ...initial,
          id: initial?.id ?? crypto.randomUUID(),
          name: field("name"),
          color: field("color"),
          style: field("style"),
          status: field("status") as Garment["status"],
          category: field("category") as Garment["category"],
          image:
            !initial && photo instanceof File && photo.size
              ? await preparePhoto(photo)
              : online ? undefined : initial?.image,
        }))
      ) {
        setError("Chưa lưu được. Kiểm tra dữ liệu và thử lại.");
        return;
      }
      if (initial) setEditing(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Không đọc được ảnh. Hãy chọn ảnh khác.");
    } finally {
      setBusy(false);
    }
  }

  if (initial && deleting)
    return (
      <Dialog title="Xóa khỏi tủ đồ?" close={() => setDeleting(false)}>
        <p>
          {initial.name} sẽ không xuất hiện trong tủ hoặc gợi ý. Chọn Lưu trữ
          nếu muốn khôi phục sau.
        </p>
        <footer>
          <button onClick={() => setDeleting(false)}>Hủy</button>
          <button
            className="primary"
            onClick={() =>
              save({ ...initial, deletedAt: new Date().toISOString() })
            }
          >
            Xác nhận xóa
          </button>
        </footer>
      </Dialog>
    );
  if (initial && !editing)
    return (
      <Dialog title={initial.name} close={close}>
        <GarmentImage item={initial} />
        <p>
          {label(category, initial.category)} · {initial.color} ·{" "}
          {initial.status}
        </p>
        <p>{initial.style}</p>
        {initial.fromLibrary && <p className="source-badge">Từ thư viện</p>}
        <button className="remove-item" onClick={() => setDeleting(true)}>
          Xóa khỏi tủ
        </button>
        <footer>
          <button
            onClick={() => save({ ...initial, archived: !initial.archived })}
          >
            {initial.archived ? "Khôi phục vào tủ" : "Lưu trữ"}
          </button>
          <button className="primary" onClick={() => setEditing(true)}>
            Sửa
          </button>
        </footer>
      </Dialog>
    );

  return (
    <Dialog
      title={initial ? "Sửa thông tin trang phục" : "Thêm món đồ"}
      close={close}
    >
      <form onSubmit={submit}>
        <label>
          Tên món đồ
          <input
            name="name"
            defaultValue={initial?.name}
            required
            maxLength={65}
            placeholder="Ví dụ: Sơ mi trắng"
          />
        </label>
        <label>
          Nhóm đồ
          <select required name="category" defaultValue={initial?.category}>
            {category
              .filter((e) => e.active || e.id === initial?.category)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.active ? "" : " (ngừng dùng)"}
                </option>
              ))}
          </select>
        </label>
        <label>
          Màu sắc
          <input
            name="color"
            required
            maxLength={32}
            defaultValue={initial?.color}
          />
        </label>
        <label>
          Trạng thái
          <select name="status" defaultValue={initial?.status}>
            {states.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Phong cách (tùy chọn)
          <select name="style" defaultValue={initial?.style ?? ""}>
            <option value="">Chọn phong cách</option>
            {initial?.style && !styles.includes(initial.style) && (
              <option value={initial.style}>{initial.style}</option>
            )}
            {styles.map((style) => <option key={style} value={style}>{style}</option>)}
          </select>
        </label>
        {!initial && (
          <>
            <label>
              Ảnh (tùy chọn, tối đa 20 MB)
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
            <small>
              Ảnh lớn được tự động nén xuống tối đa 1 MB trước khi lưu. {online
                ? "Ảnh chưa được phân tích bằng AI."
                : "Chỉ lưu trên trình duyệt này. Ảnh chưa được phân tích bằng AI."}
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button className="primary" disabled={busy}>
            Lưu món đồ
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
