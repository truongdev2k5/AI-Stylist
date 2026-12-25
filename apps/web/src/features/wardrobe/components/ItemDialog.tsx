import { useRef, useState, type FormEvent } from "react";
import { useCatalog, label } from "../../../shared/catalog";
import { states, type Garment } from "../types/garment";
import { GarmentImage } from "./GarmentImage";
import { Dialog } from "../../../shared/components/Dialog";
import { api, online } from "../../../shared/api";
import { preparePhoto } from "../services/preparePhoto";
import { removeBackground, removeBackgroundAuto, removeBackgroundV1, type MattingTarget } from "../services/removeBackground";
import { analyzeLocal } from "../services/analyzeLocal";
import { wardrobeImage } from "../services/wardrobeImage";

const styles = [
  "Công sở", "Tối giản", "Thanh lịch", "Cổ điển", "Nữ tính",
  "Trẻ trung", "Năng động", "Cá tính", "Đường phố", "Thể thao",
];

function targetFor(base?: string, name = ""): MattingTarget {
  if (base === "Váy liền") return "dress";
  if (base === "Áo khoác") return "blazer";
  if (base === "Quần / váy") return /váy|skirt/i.test(name) ? "skirt" : "pants";
  return "upper";
}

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
  const [analyzing, setAnalyzing] = useState(false);
  const [photoSelected, setPhotoSelected] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const [processing, setProcessing] = useState(false);
  const [processedPhoto, setProcessedPhoto] = useState("");
  const [useProcessed, setUseProcessed] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [sharpness, setSharpness] = useState(0);
  const [cut, setCut] = useState(10);
  const [mattingMode, setMattingMode] = useState<"auto" | "v1" | "browser">("auto");
  const [mattingTarget, setMattingTarget] = useState<MattingTarget>(() =>
    initial ? targetFor(category.find(entry => entry.id === initial.category)?.base, initial.name) : "auto");
  const form = useRef<HTMLFormElement>(null);

  async function fillLocalSuggestions(image: string) {
    const current = form.current;
    if (!current) return;
    setAnalyzing(true);
    try {
      const result = await analyzeLocal(image, mattingTarget);
      if (form.current !== current) return;
      const select = current.elements.namedItem("category") as HTMLSelectElement;
      const match = category.find((entry) => entry.active && entry.base === result.category);
      if (!initial && match && Array.from(select.options).some((option) => option.value === match.id))
        select.value = match.id;
      for (const key of ["name", "color", "style"] as const) {
        const field = current.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement;
        if (!field.value && result[key]) field.value = result[key];
      }
      setNotice("Đã tách nền và điền gợi ý trên máy. Kiểm tra thông tin trước khi lưu.");
    } catch (e) {
      setNotice("Đã tách nền. " + (e instanceof Error ? e.message : "Không phân tích được ảnh.") + " Bạn vẫn có thể nhập thông tin thủ công.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function processPhoto() {
    let photo = (form.current?.elements.namedItem("photo") as HTMLInputElement | null)?.files?.[0];
    if ((!photo && !initial) || processing) return;
    setProcessing(true);
    setError("");
    setNotice("");
    setProcessedPhoto("");
    setUseProcessed(false);
    try {
      if (!photo && initial) {
        const blob = await wardrobeImage(initial);
        photo = new File([blob], "wardrobe-image", { type: blob.type });
      }
      if (!photo) return;
      const result = mattingMode === "auto"
        ? await removeBackgroundAuto(photo, mattingTarget, brightness, sharpness)
        : mattingMode === "v1"
        ? await removeBackgroundV1(photo, mattingTarget, brightness, sharpness)
        : await removeBackground(photo, brightness, sharpness, cut);
      setProcessedPhoto(result);
      setUseProcessed(true);
      await fillLocalSuggestions(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không xử lý được ảnh. Hãy thử lại hoặc dùng ảnh gốc.");
    } finally {
      setProcessing(false);
    }
  }

  async function analyze() {
    const current = form.current;
    const photo = (current?.elements.namedItem("photo") as HTMLInputElement | null)?.files?.[0];
    if (!current || !photo || !confirmed || analyzing || busy) return;
    setAnalyzing(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ name: string; category: string; color: string; style: string }>("items/analyze-photo", {
        image: useProcessed && processedPhoto ? processedPhoto : await preparePhoto(photo), nonPersonal: true,
      });
      if (form.current !== current) return;
      const select = current.elements.namedItem("category") as HTMLSelectElement;
      if (!Array.from(select.options).some((option) => option.value === result.category))
        throw Error("Danh mục đã thay đổi. Hãy tải lại trang hoặc nhập thủ công.");
      for (const key of ["name", "category", "color", "style"] as const) {
        const field = current.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement;
        field.value = result[key];
      }
      setNotice("Đã điền gợi ý từ AI. Kiểm tra và chỉnh lại thông tin trước khi lưu.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không phân tích được ảnh. Hãy nhập thủ công.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (analyzing || busy || processing) return;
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
      let cameraPhoto = processedPhoto && useProcessed ? processedPhoto : undefined;
      const base = category.find(entry => entry.id === field("category"))?.base;
      if (photo instanceof File && photo.size && base !== "Giày" && base !== "Túi" && !cameraPhoto) {
        setNotice("Đang tách nền và xử lý ảnh trước khi lưu…");
        const target = targetFor(base, field("name"));
        cameraPhoto = mattingMode === "browser"
          ? await removeBackground(photo, brightness, sharpness, cut)
          : mattingMode === "v1"
            ? await removeBackgroundV1(photo, target, brightness, sharpness)
            : await removeBackgroundAuto(photo, target, brightness, sharpness);
      }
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
            photo instanceof File && photo.size
              ? await preparePhoto(photo)
              : online ? undefined : initial?.image,
          tryOnImage: cameraPhoto
            ? cameraPhoto
            : photo instanceof File && photo.size ? undefined : initial?.tryOnImage,
        }))
      ) {
        setError("Chưa lưu được. Kiểm tra dữ liệu và thử lại.");
        return;
      }
      if (initial) {
        setEditing(false);
        setPhotoSelected(false); setProcessedPhoto(""); setUseProcessed(false); setConfirmed(false);
      }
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
      <form ref={form} onSubmit={submit}>
        <fieldset disabled={analyzing || busy || processing} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "grid", gap: 12 }}>
        {(
          <>
            <label>
              Ảnh (tùy chọn, tối đa 20 MB)
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  setPhotoSelected(Boolean(event.target.files?.length));
                  setConfirmed(false);
                  setProcessedPhoto("");
                  setUseProcessed(false);
                  setNotice("");
                  setError("");
                }}
              />
            </label>
            <details>
              <summary>Tùy chỉnh xử lý ảnh</summary>
              <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
            <label>Độ sáng: {brightness}%
              <input type="range" min="80" max="150" step="5" value={brightness} onChange={(e) => { setBrightness(Number(e.target.value)); setUseProcessed(false); setProcessedPhoto(""); }} />
            </label>
            <label>Độ nét: {sharpness}%
              <input type="range" min="0" max="50" step="5" value={sharpness} onChange={(e) => { setSharpness(Number(e.target.value)); setUseProcessed(false); setProcessedPhoto(""); }} />
            </label>
            <label>Cách tách nền
              <select value={mattingMode} onChange={e => { setMattingMode(e.target.value as "auto" | "v1" | "browser"); setProcessedPhoto(""); setUseProcessed(false); }}>
                <option value="auto">Tự động</option>
                <option value="v1">Tách nền v1.0 trên máy</option>
                <option value="browser">BiRefNet trong trình duyệt</option>
              </select>
            </label>
            {mattingMode === "auto" && <small>Tự động dùng dịch vụ trên máy nếu có. Nếu chưa chạy, trình duyệt sẽ tải mô hình tách nền ở lần đầu.</small>}
            {mattingMode === "v1" && <label>Trang phục cần giữ
              <select value={mattingTarget} onChange={e => { setMattingTarget(e.target.value as MattingTarget); setProcessedPhoto(""); setUseProcessed(false); }}>
                <option value="auto">Tự nhận diện</option>
                <option value="upper">Áo</option><option value="blazer">Blazer</option>
                <option value="dress">Váy liền</option><option value="skirt">Chân váy</option><option value="pants">Quần</option>
              </select>
            </label>}
            {mattingMode === "browser" && <label>Mức loại bỏ nền: {cut}%
              <input type="range" min="0" max="90" step="5" value={cut} onChange={(e) => { setCut(Number(e.target.value)); setUseProcessed(false); setProcessedPhoto(""); }} />
            </label>}
              </div>
            </details>
            <button type="button" disabled={!photoSelected && !initial} onClick={processPhoto}>Tách nền và xử lý ảnh</button>
            {processedPhoto && <div>
              <img src={processedPhoto} alt="Xem trước ảnh đã tách nền" style={{ maxWidth: "100%", maxHeight: 240, objectFit: "contain", background: "#e8e8e8" }} />
              <small>Ảnh gốc sẽ lưu trong tủ. Ảnh trong suốt sẽ lưu riêng để thử trên camera.</small>
            </div>}
            {online && <>
              <small>AI dùng Gemini. Chỉ gửi ảnh mẫu hoặc ảnh sản phẩm không chứa người, thông tin cá nhân hay dữ liệu bí mật; Google có thể dùng dữ liệu gói miễn phí để cải thiện dịch vụ. Bật quyền phân tích ảnh trong Hồ sơ trước.</small>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <input type="checkbox" checked={confirmed} disabled={!photoSelected} style={{ width: "auto", minHeight: 0, marginTop: 3 }} onChange={(event) => setConfirmed(event.target.checked)} />
                <span>Tôi xác nhận ảnh đáp ứng điều kiện trên và đồng ý gửi ảnh này tới Gemini.</span>
              </label>
              <button type="button" className="primary" disabled={!photoSelected || !confirmed || analyzing || busy} onClick={analyze}>
                {analyzing ? "Đang phân tích ảnh..." : "Phân tích ảnh bằng AI"}
              </button>
            </>}
          </>
        )}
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
          <select required name="category" defaultValue={initial?.category} onChange={event => {
            const base = category.find(entry => entry.id === event.target.value)?.base;
            const name = (form.current?.elements.namedItem("name") as HTMLInputElement | null)?.value ?? "";
            setMattingTarget(targetFor(base, name));
          }}>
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
        </fieldset>
            {processing && <p role="status">{analyzing ? "Đang phân tích trang phục trên máy..." : "Đang tải mô hình và tách nền, vui lòng chờ..."}</p>}
        {notice && <p role="status">{notice}</p>}
        {busy && <p role="status">Đang xử lý và lưu món đồ, vui lòng chờ…</p>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button className="primary" disabled={busy || analyzing || processing}>
            Lưu món đồ
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
