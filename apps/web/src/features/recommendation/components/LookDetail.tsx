import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Dialog } from "../../../shared/components/Dialog";
import { GarmentImage } from "../../wardrobe/components/GarmentImage";
import type { Garment } from "../../wardrobe/types/garment";
import {
  explain,
  replacements,
  type Outfit,
  type Occasion,
} from "../services/outfits";

type Props = {
  items: Garment[];
  look: Outfit;
  title: string;
  occasion: Occasion;
  close: () => void;
  update: (next: Outfit) => void;
  choose: () => void;
  skip: () => void;
};
export function LookDetail({
  items,
  look,
  title,
  occasion,
  close,
  update,
  choose,
  skip,
}: Props) {
  const [target, setTarget] = useState<Garment>();
  const choices = target ? replacements(items, look, target) : [];
  if (target)
    return (
      <Dialog title="Đổi một món" close={close}>
        <p>Thay {target.name.toLowerCase()} và giữ nguyên các món còn lại.</p>
        {!choices.length && (
          <p role="status">
            Không còn món cùng nhóm sẵn sàng để thay. Bộ hiện tại được giữ
            nguyên.
          </p>
        )}
        {choices.map((item) => (
          <button
            className="piece"
            key={item.id}
            onClick={() => {
              update(look.map((g) => (g.id === target.id ? item : g)));
              setTarget(undefined);
            }}
          >
            <GarmentImage item={item} />
            {item.name}
          </button>
        ))}
        <footer>
          <button onClick={() => setTarget(undefined)}>Quay lại</button>
        </footer>
      </Dialog>
    );
  return (
    <Dialog title={"Bộ phối · " + title} close={close}>
      <p>{explain(look, occasion, title)}</p>
      {look.map((g) => (
        <div className="piece" key={g.id}>
          <GarmentImage item={g} />
          <span>
            {g.name}
            <small>{g.color}</small>
          </span>
          <button aria-label={"Đổi " + g.name} onClick={() => setTarget(g)}>
            <ArrowLeftRight /> Đổi
          </button>
        </div>
      ))}
      <footer>
        <button onClick={skip}>Bỏ qua bộ này</button>
        <button className="primary" onClick={choose}>
          Chọn bộ này
        </button>
      </footer>
    </Dialog>
  );
}
