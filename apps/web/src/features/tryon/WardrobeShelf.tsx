import type { Garment } from "../wardrobe/types/garment";
import { GarmentImage } from "../wardrobe/components/GarmentImage";

export type CutoutState = "checking" | "ready" | "needs-cutout" | "unavailable";

export function WardrobeShelf({ title, items, selected, states, onSelect }: {
  title: string; items: Garment[]; selected: string;
  states: Record<string, CutoutState>;
  onSelect: (id: string) => void;
}) {
  return <fieldset className="tryon-shelf">
    <legend>{title}</legend>
    <button type="button" className="tryon-none" aria-pressed={!selected} onClick={() => onSelect("")}>Không chọn</button>
    {items.length ? <div className="tryon-shelf-grid">
      {items.map(item => <div key={item.id} className="tryon-item-card">
        <button type="button" className="tryon-item" disabled={states[item.id] !== "ready"}
          aria-pressed={selected === item.id} onClick={() => onSelect(item.id)}>
          <GarmentImage item={item} />
          <strong>{item.name}</strong>
        </button>
      </div>)}
    </div> : <p>Chưa có món phù hợp trong tủ đồ.</p>}
  </fieldset>;
}
