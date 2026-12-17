import test from "node:test";
import assert from "node:assert/strict";
import {
  generate,
  replacements,
  occasions,
  directions,
  keyOf,
  toggleRequirement,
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
      if (direction === "Ưu tiên váy liền")
        assert.equal(result.looks[0][0].category, "Váy liền");
      for (const look of result.looks) {
        const has = (type) => look.some((g) => g.category === type);
        assert.ok(has("Váy liền") || (has("Áo") && has("Quần / váy")));
        if (direction === "Thêm áo khoác") assert.ok(has("Áo khoác"));
        if (direction === "Không dùng túi") assert.ok(!has("Túi"));
      }
    }
});
test("Empty and incomplete wardrobes explain missing items", () => {
  assert.ok(generate([], "Đi làm", "Tự do").reason);
  assert.ok(generate([top, bottom], "Đi làm", "Thêm áo khoác").reason);
});

test("Multiple requirements combine and conflicting choices turn off", () => {
  let req = {};
  for (const key of ["coat", "shoes", "bag", "favorite"]) req = toggleRequirement(req, key);
  req = toggleRequirement(req, "noShoes");
  assert.equal(req.shoes, undefined);
  assert.equal(req.noShoes, true);
  assert.equal(req.coat, true);
  assert.equal(req.bag, true);
  assert.equal(req.favorite, true);
  req = toggleRequirement(req, "shoes");
  assert.equal(req.noShoes, undefined);
  const shoes = make("G", "Giày");
  const result = generate([...closet, shoes], "Đi chơi", req);
  assert.ok(result.looks.length);
  for (const look of result.looks)
    for (const category of ["Áo khoác", "Giày", "Túi"])
      assert.ok(look.some((g) => g.category === category));
  assert.match(generate(closet, "Đi chơi", req).reason, /giày/);
});

test("Preferences rank available garments and exclusions are respected", () => {
  const red = make("red", "Áo", { color: "Đỏ" });
  const blue = make("blue", "Áo", { color: "Xanh dương", favorite: true });
  const blueBottom = make("bottom", "Quần / váy", { color: "Xanh dương" });
  const result = generate([red, blue, blueBottom, make("shoe", "Giày")], "Đi chơi",
    { favorite: true, colorMatch: true, noShoes: true, noBag: true, noCoat: true });
  assert.equal(result.looks[0][0].id, "blue");
  assert.ok(result.looks.every((look) => look.every((g) => g.category !== "Giày")));
});
