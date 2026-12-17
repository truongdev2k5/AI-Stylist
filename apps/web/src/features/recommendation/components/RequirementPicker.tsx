import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { requirementOptions, setCategoryExclusion, toggleCatalogRequirement, type Requirements } from "../services/outfits";
import type { Entry } from "../../../shared/catalog";

export function RequirementPicker({ value, apply, personalizationAvailable, categories }: {
  value: Requirements;
  apply: (value: Requirements) => void;
  personalizationAvailable: boolean;
  categories: Entry[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Requirements>(value);
  const count = requirementOptions.filter(([key]) => value[key]).length + (value.excludedCategories?.length ?? 0);
  return <div className="requirement-picker">
    <button type="button" aria-expanded={open} aria-controls="requirement-options"
      onClick={() => { if (!open) setDraft(value); setOpen(!open); }}>
      {count ? "Đã chọn " + count + " yêu cầu" : "Tự do"} <ChevronDown />
    </button>
    {open && <fieldset id="requirement-options" aria-label="Yêu cầu thêm">
      <div className="requirement-options">
        {requirementOptions.filter(([key]) => !["noCoat", "noShoes", "noBag"].includes(key)).map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={!!draft[key]} disabled={key === "personal" && !personalizationAvailable}
            onChange={() => setDraft((previous) => toggleCatalogRequirement(previous, key, categories))} />
          {label}
        </label>)}
        {categories.filter((c) => c.active).map((category) => <label key={category.id}>
          <input type="checkbox" checked={draft.excludedCategories?.includes(category.id) ?? false}
            onChange={(e) => setDraft((previous) => setCategoryExclusion(previous, category, e.target.checked))} />
          Không dùng {category.name.toLocaleLowerCase("vi")}
        </label>)}
      </div>
      {!personalizationAvailable && <small>Bật cá nhân hóa trong Hồ sơ để ưu tiên phong cách cá nhân.</small>}
      <footer>
        <button type="button" onClick={() => setDraft({})}>Đặt lại</button>
        <button type="button" className="primary" onClick={() => { apply(draft); setOpen(false); }}>Áp dụng</button>
      </footer>
    </fieldset>}
  </div>;
}
