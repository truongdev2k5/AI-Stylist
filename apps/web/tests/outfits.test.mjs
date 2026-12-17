import test from "node:test";
import assert from "node:assert/strict";
import {
  generate,
  replacements,
  occasions,
  directions,
  keyOf,
} from "../src/features/recommendation/services/outfits.ts";
const make = (id, category, extra = {}) => ({
  id,
  name: id,
  category,
  color: "Be",
  style: "công sở",
  status: "Sẵn sàng",
  ...extra,
});
const top = make("A", "Áo"),
  bottom = make("B", "Quần / váy"),
  alternate = make("C", "Áo");
const closet = [
  top,
  bottom,
  alternate,
  make("D", "Váy liền"),
  make("E", "Túi"),
  make("F", "Áo khoác"),
];
test("Reject unavailable, archived, deleted or blocked garments", () => {
  for (const flags of [
    { status: "Đang giặt" },
    { archived: true },
    { deletedAt: "2026-12-16" },
    { blocked: true },
  ]) {
    const item = make("X", "Áo", flags);
    assert.ok(generate([item, bottom], "Đi làm", "Tự do").reason);
    assert.deepEqual(
      replacements([item, top, bottom, alternate], [top, bottom], top),
      [alternate],
    );
  }
});
test("Stable unique results, up to three complete looks per request", () => {
  for (const occasion of occasions)
    for (const direction of directions) {
      const result = generate(closet, occasion, direction);
      assert.deepEqual(result, generate(closet, occasion, direction));
      assert.ok(result.looks.length > 0 && result.looks.length <= 3);
      assert.equal(new Set(result.looks.map(keyOf)).size, result.looks.length);
      for (const look of result.looks) {
        const has = (type) => look.some((g) => g.category === type);
        assert.ok(has("Váy liền") || (has("Áo") && has("Quần / váy")));
        if (direction === "Thêm áo khoác") assert.ok(has("Áo khoác"));
        if (direction === "Không dùng túi") assert.ok(!has("Túi"));
        if (direction === "Ưu tiên váy liền") assert.ok(has("Váy liền"));
      }
    }
});
test("Empty and incomplete wardrobes explain missing items", () => {
  assert.ok(generate([], "Đi làm", "Tự do").reason);
  assert.ok(generate([top, bottom], "Đi làm", "Thêm áo khoác").reason);
});
