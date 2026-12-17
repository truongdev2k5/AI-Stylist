import { ArrowUpRight } from "lucide-react";
import { GarmentImage } from "../../wardrobe/components/GarmentImage";
import type { Outfit } from "../services/outfits";

type Props = { look: Outfit; index: number; open: () => void; chosen: boolean };
export function LookCard({ look, index, open, chosen }: Props) {
  const name =
    look[0].category === "Váy liền"
      ? look[0].name
      : look[0].name + " & " + look[1].name.toLowerCase();
  return (
    <button className="look" onClick={open}>
      <span className={"mosaic pieces-" + look.length}>
        {look.map((item) => (
          <GarmentImage key={item.id} item={item} />
        ))}
      </span>
      <span className="caption">
        <span className="number">
          BỘ 0{index + 1} · {look.length} MÓN {chosen ? " · ĐÃ CHỌN" : ""}
        </span>
        <strong>{name}</strong>
        <span className="detail-link">
          Xem chi tiết <ArrowUpRight />
        </span>
      </span>
    </button>
  );
}
