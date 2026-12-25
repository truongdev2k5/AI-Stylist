import type { Garment } from "../wardrobe/types/garment";
import { GarmentImage } from "../wardrobe/components/GarmentImage";

export type CutoutState = "checking" | "ready" | "needs-cutout" | "unavailable";

export function WardrobeShelf({ title, items, selected, states, processingId, onSelect, onCutout }: {
  title: string; items: Garment[]; selected: string;
  states: Record<string, CutoutState>; processingId: string | null;
  onSelect: (id: string) => void; onCutout: (item: Garment) => void;
}) {
  return <fieldset className="tryon-shelf" disabled={!!processingId}>
    <legend>{title}</legend>
    <button type="button" className="tryon-none" aria-pressed={!selected} onClick={() => onSelect("")}>Không chọn</button>
    {items.length ? <div className="tryon-shelf-grid">
      {items.map(item => <div key={item.id} className="tryon-item-card">
        <button type="button" className="tryon-item"
          aria-pressed={selected === item.id} onClick={() => onSelect(item.id)}>
          <GarmentImage item={item} />
          <strong>{item.name}</strong>
          <small>{states[item.id] === "ready" ? "Có nền trong suốt" :
            states[item.id] === "needs-cutout" ? "Cần tách nền" :
            states[item.id] === "unavailable" ? "Chưa đọc được ảnh" : "Đang kiểm tra ảnh…"}</small>
        </button>
        {(states[item.id] === "needs-cutout" || processingId === item.id) &&
          <button type="button" className="tryon-cutout" aria-label={"Tách nền " + item.name}
            onClick={() => onCutout(item)}>{processingId === item.id ? "Đang tách…" : "Tách nền"}</button>}
      </div>)}
    </div> : <p>Chưa có món phù hợp trong tủ đồ.</p>}
  </fieldset>;
}
