import { useState } from "react";
import { useCatalog, label } from "../../../shared/catalog";
import { Heart, Plus, Search, Shirt, SlidersHorizontal } from "lucide-react";
import {
  inView,
  normalize,
  states,
  type Garment,
  type View,
} from "../types/garment";

import { Summary } from "../components/Summary";

import { ItemDialog } from "../components/ItemDialog";
import { LibraryDialog } from "../components/LibraryDialog";
import { GarmentImage } from "../components/GarmentImage";
import "./wardrobe.css";

type Props = {
  items: Garment[];
  view: View;
  navigate: (view: View) => void;
  commit: (items: Garment[], onError?: (message: string) => void) => Promise<boolean>;
};
export function WardrobePage({ items, view, navigate, commit }: Props) {
  const { category: types } = useCatalog();
  const categories = types
    .filter(
      (t) => t.active || items.some((i) => i.category === t.id && !i.deletedAt),
    )
    .map((t) => t.id);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [category, setCategory] = useState("Tất cả");
  const [panel, setPanel] = useState<"add" | "library" | Garment | null>(null);
  const [favoritePending, setFavoritePending] = useState(false);
  async function toggleFavorite(item: Garment) {
    if (favoritePending) return;
    setFavoritePending(true);
    try {
      const favorite = !item.favorite;
      await commit(
        items.map((i) => (i.id === item.id ? { ...i, favorite } : i)),
      );
    } finally {
      setFavoritePending(false);
    }
  }
  async function save(item: Garment) {
    const previous = items.find((i) => i.id === item.id);
    const isNew = !previous;
    if (
      !(await commit(
        isNew
          ? [item, ...items]
          : items.map((i) => (i.id === item.id ? item : i)),
      ))
    )
      return false;
    const edited =
      previous && !item.deletedAt && previous.archived === item.archived;
    setPanel(edited ? item : null);
    if (isNew) {
      setQuery("");
      setCategory("Tất cả");
      setState("");
      navigate("Tủ đồ");
    }
    return true;
  }

  const collection = items.filter((i) => inView(i, view));
  const matching = collection.filter(
    (i) =>
      (!state || state === i.status) &&
      normalize(
        [i.name, i.color, i.style, label(types, i.category)].join(" "),
      ).includes(normalize(query)),
  );
  const shown = matching.filter(
    (i) => !categories.includes(category) || category === i.category,
  );
  const close = () => setPanel(null);
  const addFromLibrary = async (item: Garment) => {
    let error: string | undefined;
    const ok = await commit([item, ...items], (message) => { error = message; });
    if (error) throw new Error(error);
    return ok;
  };

  return (
    <>
      {" "}
      <header className="heading">
        <button onClick={() => setPanel("library")}>Chọn từ thư viện</button>
        <h1>{view === "Tủ đồ" ? "Tủ đồ của bạn" : view}</h1>
        <button
          className="primary"
          disabled={!types.some((t) => t.active)}
          onClick={() => setPanel("add")}
        >
          <Plus />
          Thêm món đồ
        </button>
      </header>
      {view === "Tủ đồ" && <Summary items={collection} />}
      <section className="tools" aria-label="Tìm kiếm và lọc">
        <div>
          <Search />
          <input
            type="search"
            aria-label="Tìm trang phục"
            placeholder="Tìm theo tên, màu hoặc phong cách"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div>
          <SlidersHorizontal />
          <select
            aria-label="Trạng thái"
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="">Mọi trạng thái</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </section>
      {!types.some((t) => t.active) && (
        <p>Chưa có loại trang phục đang dùng để thêm món mới.</p>
      )}
      <div className="chips">
        {["Tất cả", ...categories].map((c) => (
          <button
            key={c}
            aria-pressed={
              (categories.includes(category) ? category : "Tất cả") === c
            }
            onClick={() => setCategory(c)}
          >
            {label(types, c)}
            <small>
              {c === "Tất cả"
                ? matching.length
                : matching.filter((i) => i.category === c).length}
            </small>
          </button>
        ))}
      </div>
      <span className="sr" role="status">
        {shown.length} món đồ
      </span>
      <section className="grid wardrobe-grid" aria-label="Danh sách trang phục">
        {shown.map((i) => (
          <article key={i.id}>
            <button className="card" onClick={() => setPanel(i)}>
              <GarmentImage item={i} />
              <strong>{i.name}</strong>
              <span className="meta">
                {i.color}
                <small className={i.status === "Sẵn sàng" ? "ready" : ""}>
                  {i.status}
                </small>
              </span>
              {i.fromLibrary && <span className="source-badge">Từ thư viện</span>}
            </button>
            <button
              className="favorite"
              aria-label={"Yêu thích " + i.name}
              aria-pressed={!!i.favorite}
              disabled={favoritePending}
              onClick={() => void toggleFavorite(i)}
            >
              <Heart />
            </button>
          </article>
        ))}
      </section>
      {!shown.length && (
        <div className="empty">
          <Shirt />
          <p>
            {collection.length
              ? "Không tìm thấy món đồ phù hợp."
              : "Chưa có món đồ nào ở đây."}
          </p>
          <button
            onClick={() => {
              setQuery("");
              setCategory("Tất cả");
              setState("");
              if (!collection.length) navigate("Tủ đồ");
            }}
          >
            {collection.length ? "Xóa bộ lọc" : "Về tủ đồ"}
          </button>
        </div>
      )}
      {panel === "library" && <LibraryDialog close={close} add={addFromLibrary} items={items} />}
      {panel && panel !== "library" && (
        <ItemDialog
          initial={
            panel === "add"
              ? undefined
              : (items.find((i) => i.id === panel.id) ?? panel)
          }
          close={close}
          save={save}
        />
      )}
    </>
  );
}
