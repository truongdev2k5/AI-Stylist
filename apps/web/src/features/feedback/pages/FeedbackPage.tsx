import { useState } from "react";
import { Sparkles, Shirt } from "lucide-react";
import type { Garment } from "../../wardrobe/types/garment";
import type { Action, Profile } from "../services/feedback";
import { Preferences } from "../components/Preferences";
import { OutfitReview } from "../components/OutfitReview";
import "./feedback.css";

const tabs = ["Tất cả", "Đã chọn", "Đã mặc", "Đã bỏ qua"] as const;
type Props = {
  profile: Profile;
  items: Garment[];
  dispatch: (a: Action) => void;
  suggest: () => void;
};
export function FeedbackPage({ profile, items, dispatch, suggest }: Props) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Tất cả");
  const entries = profile.entries.filter(
    (e) =>
      tab === "Tất cả" ||
      (tab === "Đã mặc"
        ? e.worn
        : tab === "Đã chọn"
          ? e.kind === "chosen" && !e.worn
          : e.kind === "skipped"),
  );
  return (
    <div className="feedback">
      <header className="heading">
        <h1>Phản hồi và cá nhân hóa</h1>
        <button className="primary" onClick={suggest}>
          <Sparkles />
          Gợi ý phối đồ
        </button>
      </header>
      <div className="feedback-grid">
        <section className="timeline">
          <h2>Lịch sử bộ phối</h2>
          <div className="chips">
            {tabs.map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {entries.map((entry) => (
            <OutfitReview
              key={entry.id}
              entry={entry}
              items={items}
              dispatch={dispatch}
            />
          ))}
          {!entries.length && (
            <div className="review empty">
              <Shirt />
              <h2>Chưa có bộ phối ở đây</h2>
              <p>
                Chọn hoặc bỏ qua một bộ trong Gợi ý hôm nay để xem lại và đánh
                giá.
              </p>
              <button onClick={suggest}>Xem gợi ý</button>
            </div>
          )}
        </section>
        <Preferences profile={profile} items={items} dispatch={dispatch} />
      </div>
    </div>
  );
}
