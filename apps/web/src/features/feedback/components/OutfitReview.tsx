import { useCatalog, label } from "../../../shared/catalog";
import { Check, ThumbsUp, ThumbsDown } from "lucide-react";
import { GarmentImage } from "../../wardrobe/components/GarmentImage";
import type { Garment } from "../../wardrobe/types/garment";
import type { Entry, Action } from "../services/feedback";
const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export function OutfitReview({
  entry,
  items,
  dispatch,
}: {
  entry: Entry;
  items: Garment[];
  dispatch: (action: Action) => void;
}) {
  const { occasion } = useCatalog();
  return (
    <section className="review">
      <header>
        <strong>{label(occasion, entry.occasion)}</strong>
        <span className={entry.worn ? "worn" : "pending"}>
          {entry.worn
            ? "Đã mặc"
            : entry.kind === "chosen"
              ? "Đã chọn"
              : "Đã bỏ qua"}
        </span>
      </header>
      <small>
        {dateFormat.format(new Date(entry.date))} · {entry.outfit.length} món
      </small>
      <div className="strip">
        {entry.outfit.map((g) => {
          const current = items.find((i) => i.id === g.id && !i.deletedAt);
          return (
            <figure key={g.id}>
              <GarmentImage item={{ ...g, image: current?.image }} />
              <figcaption>{g.name}</figcaption>
            </figure>
          );
        })}
      </div>
      <div className="respond">
        {(["like", "dislike"] as const).map((r) => {
          const Icon = r === "like" ? ThumbsUp : ThumbsDown;
          return (
            <button
              key={r}
              aria-pressed={r === entry.rating}
              onClick={() => {
                if (r !== entry.rating)
                  dispatch({ type: "rate", id: entry.id, rating: r });
              }}
            >
              <Icon />
              {r === "like" ? "Thích" : "Không thích"}
            </button>
          );
        })}
        {entry.worn ? (
          <small>
            <Check /> Đã mặc lúc {dateFormat.format(new Date(entry.worn))}
          </small>
        ) : (
          entry.kind === "chosen" && (
            <button
              className="primary"
              onClick={() =>
                dispatch({
                  type: "wear",
                  id: entry.id,
                  date: new Date().toISOString(),
                })
              }
            >
              <Check />
              Xác nhận đã mặc
            </button>
          )
        )}
      </div>
    </section>
  );
}
