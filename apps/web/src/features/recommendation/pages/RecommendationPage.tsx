import { useCatalog, type Entry } from "../../../shared/catalog";
import { decision, type Action } from "../../feedback/services/feedback";
import { useState } from "react";
import {
  BriefcaseBusiness,
  Coffee,
  Heart,
  PartyPopper,
  Sparkles,
  Undo2,
  Check,
  Shirt,
} from "lucide-react";
import type { Garment } from "../../wardrobe/types/garment";
import { LookCard } from "../components/LookCard";
import { LookDetail } from "../components/LookDetail";
import { RequirementPicker } from "../components/RequirementPicker";
import {
  eligible,
  generate,
  keyOf,
  occasions,
  requirementOptions,
  parseRequirements,
  toggleCatalogRequirement,
  setCategoryExclusion,
  type Requirements,
  type Occasion,
  type Outfit,
} from "../services/outfits";
import "./recommendation.css";

const icons = [BriefcaseBusiness, Coffee, Heart, PartyPopper];
type Result = {
  occasion: Entry;
  requirements: Requirements;
  round: number;
  looks: Outfit[];
  reason: string;
};
function request(
  items: Garment[],
  occasion: Entry,
  requirements: Requirements,
  round = 0,
): Result {
  return {
    occasion,
    requirements,
    round,
    ...generate(
      items,
      occasion.base as Occasion,
      requirements,
      round,
      occasion.id,
    ),
  };
}
export function RecommendationPage({
  items,
  onBack,
  dispatch,
  onFeedback,
  personalizationAvailable,
}: {
  items: Garment[];
  onBack: () => void;
  dispatch: (a: Action) => Promise<boolean>;
  onFeedback: () => void;
  personalizationAvailable: boolean;
}) {
  const catalog = useCatalog();
  const categories = catalog.category.filter((e) => e.active);
  const choices = catalog.occasion.filter((e) => e.active);
  const [history, setHistory] = useState(() => [
    ...(choices.length ? [request(items, choices[0], {})] : []),
  ]);
  const current = history[history.length - 1];
  const [requirements, setRequirements] = useState<Requirements>({});
  const [extraText, setExtraText] = useState("");
  const [inputError, setInputError] = useState("");
  const [detail, setDetail] = useState<number>();
  const [chosen, setChosen] = useState("");
  const [skipped, setSkipped] = useState(false);
  if (!current)
    return (
      <section>
        <h1>Gợi ý hôm nay</h1>
        <p>Chưa có hoàn cảnh phối đồ đang dùng.</p>
        <button className="primary" onClick={onBack}>
          Về tủ đồ
        </button>
      </section>
    );
  const close = () => setDetail(undefined);
  function show(next: Result) {
    setSkipped(false);
    setHistory((prev) => [...prev.slice(-9), next]);
    setRequirements(next.requirements);
    setChosen("");
  }
  function regenerate() {
    const { keys, unknown, excludedCategories = [] } = parseRequirements(extraText, categories);
    if (unknown.length) {
      setInputError("Chưa nhận diện được: " + unknown.join(", ") + ". Hãy chọn trong menu.");
      return;
    }
    if (keys.includes("personal") && !personalizationAvailable) {
      setInputError("Bật cá nhân hóa trong Hồ sơ trước khi dùng yêu cầu này.");
      return;
    }
    let nextRequirements = { ...requirements };
    for (const key of keys)
      if (!nextRequirements[key]) nextRequirements = toggleCatalogRequirement(nextRequirements, key, categories);
    for (const id of excludedCategories) {
      const category = categories.find((c) => c.id === id);
      if (category) nextRequirements = setCategoryExclusion(nextRequirements, category, true);
    }
    setInputError("");
    setExtraText("");
    const next = request(
      items,
      current.occasion,
      nextRequirements,
      JSON.stringify(nextRequirements) === JSON.stringify(current.requirements) ? current.round + 1 : 0,
    );
    show(next);
  }
  function swap(next: Outfit) {
    const updated = current.looks.map((look, i) =>
      i === detail ? next : look,
    );
    const distinct = updated.filter(
      (look, i) => i === detail || keyOf(look) !== keyOf(next),
    );
    setDetail(distinct.indexOf(next));
    show({ ...current, looks: distinct });
  }
  function undo() {
    setSkipped(false);
    setHistory(history.slice(0, -1));
    setRequirements(history[history.length - 2].requirements);
    setChosen("");
  }
  const available = items.filter(eligible).length;
  return (
    <div className="suggestions">
      <header className="heading">
        <h1>Gợi ý hôm nay</h1>
        <button className="available" onClick={onBack}>
          <Shirt />
          {available} món sẵn sàng
        </button>
      </header>
      <section className="brief" aria-label="Hoàn cảnh và yêu cầu">
        <h2>Hôm nay bạn đi đâu?</h2>
        <div className="options">
          {choices.map((occasion) => {
            const Icon =
              icons[occasions.indexOf(occasion.base as Occasion)] ?? Sparkles;
            return (
              <button
                key={occasion.id}
                aria-pressed={current.occasion === occasion}
                onClick={() => {
                  if (occasion !== current.occasion)
                    show(request(items, occasion, requirements));
                }}
              >
                <Icon />
                {occasion.name}
              </button>
            );
          })}
        </div>
        <div className="refine">
          <label htmlFor="extra-requirement">Yêu cầu thêm</label>
          <input id="extra-requirement" className="extra-requirement" value={extraText}
            onChange={(e) => { setExtraText(e.target.value); setInputError(""); }} placeholder="VD: không giày" />
          <RequirementPicker value={requirements} apply={setRequirements}
            categories={categories}
            personalizationAvailable={personalizationAvailable} />
          <button className="primary" onClick={regenerate}>
            <Sparkles />
            Gợi ý lại
          </button>
        </div>
        {inputError && <p role="alert">{inputError}</p>}
      </section>
      <header className="result-heading">
        <div>
          <h2>
            {current.looks.length} bộ phối · {current.occasion.name}
          </h2>
          <small>
            {[...requirementOptions.filter(([key]) => current.requirements[key]).map(([, label]) => label),
              ...categories.filter((c) => current.requirements.excludedCategories?.includes(c.id))
                .map((c) => "Không dùng " + c.name.toLocaleLowerCase("vi")),
            ].join(" · ") || "Từ những món có sẵn trong tủ của bạn"}
          </small>
        </div>
        {history.length > 1 && (
          <button onClick={undo}>
            <Undo2 />
            Kết quả trước
          </button>
        )}
      </header>
      {skipped && (
        <p role="status" className="selection">
          Đã bỏ qua bộ phối.<button onClick={onFeedback}>Xem lịch sử</button>
        </p>
      )}
      {chosen && (
        <p className="selection" role="status">
          <Check />
          Đã chọn bộ {current.looks.findIndex((l) => keyOf(l) === chosen) + 1}.
          Chưa ghi nhận đã mặc.{" "}
          <button onClick={onFeedback}>Xem lịch sử</button>
        </p>
      )}
      {current.reason ? (
        <div className="empty">
          <Shirt />
          <p>{current.reason}</p>
          <button onClick={onBack}>Về tủ đồ</button>
        </div>
      ) : (
        <div className="outfits">
          {current.looks.map((look, index) => (
            <LookCard
              key={index}
              index={index}
              look={look}
              chosen={chosen === keyOf(look)}
              open={() => setDetail(index)}
            />
          ))}
        </div>
      )}
      {detail !== undefined && (
        <LookDetail
          items={items}
          look={current.looks[detail]}
          requirements={current.requirements}
          occasion={current.occasion.base as Occasion}
          title={current.occasion.name}
          close={close}
          update={swap}
          skip={async () => {
            if (
              !(await dispatch(
                decision(current.looks[detail], current.occasion.id, "skipped"),
              ))
            )
              return false;
            const looks = current.looks.filter((_, i) => i !== detail);
            show({
              ...current,
              looks,
              reason: looks.length
                ? ""
                : "Bạn đã bỏ qua các bộ này. Nhấn Gợi ý lại để xem phương án khác.",
            });
            setSkipped(true);
            close();
            return true;
          }}
          choose={async () => {
            setSkipped(false);
            if (chosen !== keyOf(current.looks[detail]))
              if (
                !(await dispatch(
                  decision(
                    current.looks[detail],
                    current.occasion.id,
                    "chosen",
                  ),
                ))
              )
                return false;

            setChosen(keyOf(current.looks[detail]));
            close();
            return true;
          }}
        />
      )}
    </div>
  );
}
