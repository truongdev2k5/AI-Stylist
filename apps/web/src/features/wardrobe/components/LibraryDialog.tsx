import { useEffect, useState } from "react";
import { api, online } from "../../../shared/api";
import { Dialog } from "../../../shared/components/Dialog";
import { label, useCatalog } from "../../../shared/catalog";
import { normalize, states, type Garment } from "../types/garment";
import { demoLibrary, libraryPhotoData, type LibrarySample } from "../services/demoLibrary";
import { removeBackgroundAuto, type MattingTarget } from "../services/removeBackground";

type Gender = "male" | "female" | "unspecified";
type Sample = LibrarySample;
const genderLabels: Record<Gender, string> = { male: "Đồ nam", female: "Đồ nữ", unspecified: "Chưa phân loại" };

export function LibraryDialog({ close, add, items }: {
  close: () => void;
  add: (item: Garment) => Promise<boolean>;
  items: Garment[];
}) {
  const { category } = useCatalog();
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [gender, setGender] = useState("");
  const [limit, setLimit] = useState(24);
  const [busy, setBusy] = useState(false);
  const [processingId, setProcessingId] = useState("");
  const [added, setAdded] = useState<Set<string>>(() => new Set());
  const [duplicateNotice, setDuplicateNotice] = useState<string>();
  const isAdded = (id: string) => added.has(id) || items.some((item) =>
    !item.deletedAt && (item.sourceLibraryId === id || item.libraryId === id)
  );
  useEffect(() => {
    let active = true;
    if (!online) {
      setSamples(demoLibrary(category));
      setLoading(false);
      return;
    }
    api<Sample[]>("library").then((rows) => { if (active) setSamples(rows); })
      .catch(() => { if (active) setError("Không tải được thư viện. Vui lòng thử lại."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [category]);
  const filtered = samples.filter((s) => (!group || s.category === group) && (!gender || s.gender === gender) &&
    normalize([s.name, s.color, s.style, label(category, s.category)].join(" ")).includes(normalize(query)));
  async function choose(s: Sample) {
    if (busy) return;
    if (isAdded(s.id)) {
      setDuplicateNotice(s.id);
      return;
    }
    setDuplicateNotice(undefined);
    setError("");
    setBusy(true);
    setProcessingId(s.id);
    try {
      const base = category.find(c => c.id === s.category)?.base;
      const needsCutout = base !== "Giày" && base !== "Túi";
      let processed: string | undefined;
      if (needsCutout && !s.cutoutImage) {
        const response = await fetch(s.image);
        if (!response.ok) throw Error("Không đọc được ảnh thư viện.");
        const blob = await response.blob();
        const target: MattingTarget = base === "Váy liền" ? "dress" : base === "Áo khoác" ? "blazer" : base === "Quần / váy" ? "auto" : "upper";
        processed = await removeBackgroundAuto(new File([blob], "library.webp", { type: blob.type }), target);
      }
      const images = online ? { tryOnImage: processed } : {
        image: await libraryPhotoData(s.image),
        tryOnImage: processed ?? (needsCutout && s.cutoutImage ? await libraryPhotoData(s.cutoutImage) : undefined),
        sourceLibraryId: s.id, fromLibrary: true,
      };
      const ok = await add({ id: crypto.randomUUID(), ...(online ? { libraryId: s.id } : {}),
        category: s.category, name: s.name, color: s.color, style: s.style, status: states[0], ...images });
      if (ok) setAdded((previous) => new Set(previous).add(s.id));
      else setError("Chưa thêm được món đồ. Vui lòng kiểm tra và thử lại.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa thêm được món đồ.");
    } finally { setBusy(false); setProcessingId(""); }
  }
  return <Dialog title="Chọn từ thư viện" close={close} className="library-modal">
    <div className="library-dialog">
      <p>Chọn một mẫu để thêm bản riêng vào tủ đồ của bạn.</p>
      <div className="library-filters">
        <input type="search" aria-label="Tìm mẫu" placeholder="Tìm tên, màu hoặc phong cách"
          value={query} onChange={(e) => { setQuery(e.target.value); setLimit(24); }} />
        <select aria-label="Danh mục mẫu" value={group} onChange={(e) => { setGroup(e.target.value); setLimit(24); }}>
          <option value="">Tất cả danh mục</option>
          {category.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Phân loại nam nữ" value={gender} onChange={(e) => { setGender(e.target.value); setLimit(24); }}>
          <option value="">Tất cả nam / nữ</option>
          {(Object.keys(genderLabels) as Gender[]).map((g) => <option key={g} value={g}>{genderLabels[g]}</option>)}
        </select>
      </div>
      {loading && <p role="status">Đang tải thư viện…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !filtered.length && <p>Chưa có mẫu phù hợp. Thư viện sẽ hiển thị khi ảnh và danh mục được nhập.</p>}
      <div className="library-grid">
        {filtered.slice(0, limit).map((s) => <article key={s.id}>
          <img src={s.image} alt={s.name} loading="lazy" />
          <strong>{s.name}</strong><small>{label(category, s.category)} · {s.color} · {genderLabels[s.gender]}</small>
          <small>{["Giày", "Túi"].includes(category.find(c => c.id === s.category)?.base ?? "")
            ? "Giữ ảnh gốc" : s.cutoutImage ? "Đã tách nền và xử lý ảnh" : "Sẽ tách nền trước khi lưu"}</small>
          <button disabled={busy} onClick={() => void choose(s)}>
            {isAdded(s.id) ? "Đã thêm" : processingId === s.id ? "Đang xử lý…" : "Thêm vào tủ"}
          </button>
          {duplicateNotice === s.id && <small role="status">Mẫu này đã có trong tủ đồ của bạn.</small>}
        </article>)}
      </div>
      {filtered.length > limit && <button onClick={() => setLimit(limit + 24)}>Xem thêm</button>}
    </div>
  </Dialog>;
}
