import test from "node:test";
import assert from "node:assert/strict";
import {
  decision,
  project,
  isBlocked,
} from "../src/features/feedback/services/feedback.ts";
import { generate } from "../src/features/recommendation/services/outfits.ts";
const item = (id) => ({
  id,
  category: "Váy liền",
  name: id,
  color: "Trắng",
  style: "",
  status: "Sẵn sàng",
});
const first = item("A"),
  other = item("B");
const choose = decision([other], "Đi làm", "chosen");
const id = choose.entry.id;
const wear = { type: "wear", id, date: "2026-12-16" };
const like = { type: "rate", id, rating: "like" };
test("Choosing is not wearing. Repeated events do not inflate scores.", () => {
  assert.equal(project([choose]).entries[0].worn, undefined);
  const p = project([choose, choose, wear, wear, like, like]);
  assert.equal(p.entries.length, 1);
  assert.equal(p.signals["Đi làm/B"], 2);
  const list = [first, other].map((g) => ({ ...g, signals: p.signals }));
  const shoes = { ...item("shoes"), category: "Giày" };
  assert.equal(generate([...list, shoes], "Đi làm", "Tự do").looks[0][0].id, "B");
  assert.equal(generate([...list, shoes], "Hẹn hò", "Tự do").looks[0][0].id, "A");
});
test("Reset keeps the timeline and blocked choices. Old evidence stays inactive.", () => {
  const block = { kind: "item", value: "B", label: "B" };
  const p = project([
    choose,
    like,
    { type: "block", block },
    { type: "reset" },
  ]);
  assert.deepEqual(p.signals, {});
  assert.equal(p.entries[0].rating, "like");
  assert.equal(isBlocked(other, p.blocks), true);
  assert.equal(isBlocked(first, p.blocks), false);
});
