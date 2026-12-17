import { useState } from "react";
import { Ban, SlidersHorizontal, Plus, X } from "lucide-react";
import { Dialog } from "../../../shared/components/Dialog";
import { useCatalog, label } from "../../../shared/catalog";
import { type Garment } from "../../wardrobe/types/garment";
import {
  blockKey,
  type Action,
  type Block,
  type Profile,
} from "../services/feedback";

export function Preferences({
  profile,
  items,
  dispatch,
}: {
  profile: Profile;
  items: Garment[];
  dispatch: (a: Action) => void;
}) {
  const { category } = useCatalog();
  const [didReset, setDidReset] = useState(false);
  const [panel, setPanel] = useState<"block" | "reset" | null>(null);
  const [kind, setKind] = useState<Block["kind"]>("item");
  const [id, setId] = useState("");
  const close = () => {
    setPanel(null);
    setId("");
  };
  const options: Block[] =
    kind === "item"
      ? items
          .filter((i) => !i.deletedAt && !i.archived)
          .map((i) => ({ kind, value: i.id, label: i.name }))
      : category
          .filter((e) => e.active)
          .map((e) => ({ kind, value: e.id, label: e.name }));
  const available = options.filter(
    (o) => !profile.blocks.some((b) => blockKey(o) === blockKey(b)),
  );
  const selected = available.find((o) => o.value === id) ?? available[0];
  return (
    <div className="preferences">
      <section>
        <h2>
          <Ban />
          Lựa chọn bị chặn
        </h2>
        <p>
          Ẩn món hoặc nhóm đồ khỏi các gợi ý tiếp theo. Tủ đồ vẫn giữ những món
          này.
        </p>
        {profile.blocks.map((b) => (
          <div className="block-row" key={blockKey(b)}>
            <span>
              {b.kind === "item"
                ? (items.find((g) => g.id === b.value)?.name ?? b.label)
                : "Nhóm " + label(category, b.value)}
            </span>
            <button
              aria-label={"Bỏ chặn " + b.label}
              onClick={() => dispatch({ type: "unblock", block: b })}
            >
              <X />
              Bỏ chặn
            </button>
          </div>
        ))}
        <button className="outline" onClick={() => setPanel("block")}>
          <Plus />
          Thêm lựa chọn chặn
        </button>
      </section>
      <section>
        <h2>
          <SlidersHorizontal />
          Cá nhân hóa
        </h2>
        <p>
          Khi bạn bật Cá nhân hóa gợi ý trong Hồ sơ, phản hồi và những lần xác
          nhận đã mặc giúp xếp hạng bộ phối cho cùng hoàn cảnh.
        </p>
        <button
          className="outline"
          onClick={() => {
            setDidReset(false);
            setPanel("reset");
          }}
        >
          Đặt lại cá nhân hóa
        </button>
        {didReset && (
          <p role="status">
            Đã đặt lại sở thích. Danh sách chặn được giữ nguyên.
          </p>
        )}
      </section>
      {panel === "reset" && (
        <Dialog close={close} title="Đặt lại cá nhân hóa?">
          <p>
            Các phản hồi và lần mặc trước đây sẽ ngừng ảnh hưởng đến gợi ý. Lịch
            sử và danh sách chặn vẫn được giữ.
          </p>
          <footer>
            <button onClick={close}>Hủy</button>
            <button
              className="primary"
              onClick={() => {
                dispatch({ type: "reset" });
                setDidReset(true);
                close();
              }}
            >
              Xác nhận đặt lại
            </button>
          </footer>
        </Dialog>
      )}
      {panel === "block" && (
        <Dialog close={close} title="Chặn trong gợi ý">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (selected) {
                dispatch({ type: "block", block: selected });
                close();
              }
            }}
          >
            <label>
              Phạm vi
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as Block["kind"]);
                  setId("");
                }}
              >
                <option value="item">Một món đồ</option>
                <option value="category">Cả nhóm đồ</option>
              </select>
            </label>
            {selected ? (
              <label>
                Lựa chọn
                <select
                  value={selected.value}
                  onChange={(e) => setId(e.target.value)}
                >
                  {available.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>Không còn lựa chọn nào trong phạm vi này.</p>
            )}
            <footer>
              <button type="button" onClick={close}>
                Hủy
              </button>
              <button className="primary" disabled={!selected}>
                Chặn
              </button>
            </footer>
          </form>
        </Dialog>
      )}
    </div>
  );
}
