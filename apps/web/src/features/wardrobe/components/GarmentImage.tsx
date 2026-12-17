import { Shirt } from "lucide-react";
import type { Garment } from "../types/garment";
import photos from "../../../assets/images/wardrobe.png";

export function GarmentImage({ item }: { item: Garment }) {
  if (item.image) return <img className="photo" alt="" src={item.image} />;
  if (item.tile === undefined)
    return (
      <div className="photo">
        <Shirt size={58} />
      </div>
    );
  const x = ((item.tile % 4) * 100) / 3;
  const y = Math.floor(item.tile / 4) * 100;
  return (
    <div
      className="photo"
      style={{
        backgroundImage: "url(" + photos + ")",
        backgroundPosition: x + "% " + y + "%",
      }}
    />
  );
}
