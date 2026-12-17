import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { requirementOptions, toggleRequirement, type Requirements } from "../services/outfits";

export function RequirementPicker({ value, apply, personalizationAvailable }: {
  value: Requirements;
  apply: (value: Requirements) => void;
  personalizationAvailable: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Requirements>(value);
  const count = Object.values(value).filter(Boolean).length;
  return <div className="requirement-picker">
    <button type="button" aria-expanded={open} aria-controls="requirement-options"
      onClick={() => { if (!open) setDraft(value); setOpen(!open); }}>
      {count ? "Đã chọn " + count + " yêu cầu" : "Tự do"} <ChevronDown />
    </button>
    {open && <fieldset id="requirement-options">
      <legend>Chọn nhiều yêu cầu</legend>
      <div className="requirement-options">
        {requirementOptions.map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={!!draft[key]} disabled={key === "personal" && !personalizationAvailable}
            onChange={() => setDraft((previous) => toggleRequirement(previous, key))} />
          {label}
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
