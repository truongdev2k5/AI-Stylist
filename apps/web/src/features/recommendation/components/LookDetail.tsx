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
  type Requirements,
} from "../services/outfits";

type Props = {
  items: Garment[];
  look: Outfit;
  title: string;
  occasion: Occasion;
  requirements: Requirements;
  close: () => void;
  update: (next: Outfit) => void;
  choose: () => Promise<boolean>;
  skip: () => Promise<boolean>;
};
export function LookDetail({
  items,
  look,
  title,
  occasion,
  requirements,
  close,
  update,
  choose,
  skip,
}: Props) {
  const [target, setTarget] = useState<Garment>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function decide(action: () => Promise<boolean>) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      if (!(await action()))
        setError("Không thể lưu lựa chọn. Vui lòng thử lại hoặc tạo gợi ý mới.");
    } catch {
      setError("Không thể lưu lựa chọn. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }
  const choices = target ? replacements(items, look, target, requirements) : [];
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
    <Dialog title={"Bộ phối · " + title} close={() => { if (!pending) close(); }}>
      <p>{explain(look, occasion, title)}</p>
      {look.map((g) => (
        <div className="piece" key={g.id}>
          <GarmentImage item={g} />
          <span>
            {g.name}
            <small>{g.color}</small>
          </span>
          <button disabled={pending} aria-label={"Đổi " + g.name} onClick={() => setTarget(g)}>
            <ArrowLeftRight /> Đổi
          </button>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      {pending && <p role="status">Đang lưu lựa chọn…</p>}
      <footer>
        <button disabled={pending} onClick={() => void decide(skip)}>Bỏ qua bộ này</button>
        <button className="primary" disabled={pending} onClick={() => void decide(choose)}>
          Chọn bộ này
        </button>
      </footer>
    </Dialog>
  );
}
