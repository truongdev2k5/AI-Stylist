import test from "node:test";
import assert from "node:assert/strict";
import {
  generate,
  replacements,
  occasions,
  directions,
  keyOf,
  toggleRequirement,
  parseRequirements,
  setCategoryExclusion,
  toggleCatalogRequirement,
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

test("Váy liền chỉ ghép cardigan, kể cả khi đổi món", () => {
  const dress = make("dress", "Váy liền");
  const cardigan = make("cardigan", "Áo khoác", { name: "Áo Cardigan len" });
  const jean = make("jean", "Áo khoác", { name: "Áo khoác jean" });
  const leather = make("leather", "Áo khoác", { name: "Áo khoác da" });
  const items = [dress, cardigan, jean, leather];
  for (const occasion of occasions) for (let round = 0; round < 5; round++) {
    const result = generate(items, occasion, { coat: true }, round);
    assert.ok(result.looks.length);
    assert.ok(result.looks.every((look) => look.includes(cardigan) && !look.includes(jean) && !look.includes(leather)));
    const noCoat = generate(items, occasion, { noCoat: true }, round);
    assert.ok(noCoat.looks.every((look) => !look.some((g) => g.category === "Áo khoác")));
  }
  assert.ok(generate([dress, jean], "Đi làm", { coat: true }).reason.includes("cardigan"));
  assert.ok(generate([dress, jean], "Đi làm", {}).looks.every((look) => !look.includes(jean)));
  assert.deepEqual(replacements(items, [dress, cardigan], cardigan), []);
});

test("Typed exclusions override shoe selection and never include shoes", () => {
  const parsed = parseRequirements("không giày, không dùng túi");
  assert.deepEqual(parsed, { keys: ["noShoes", "noBag"], unknown: [] });
  let req = { shoes: true, dress: true };
  for (const key of parsed.keys) req = toggleRequirement(req, key);
  assert.equal(req.shoes, undefined);
  const result = generate([...closet, make("shoe", "Giày")], "Đi chơi", req);
  assert.ok(result.looks.length);
  assert.ok(result.looks.every((look) => look.every((g) => g.category !== "Giày")));
  assert.deepEqual(parseRequirements("một yêu cầu lạ").unknown, ["một yêu cầu lạ"]);
});

test("Category exclusions follow the active catalog and preserve distinct category IDs", () => {
  const categories = [
    { id: "top", name: "Áo", base: "Áo", active: true },
    { id: "shirt", name: "Sơ mi", base: "Áo", active: true },
    { id: "dress", name: "Váy liền", base: "Váy liền", active: true },
    { id: "bag", name: "Túi", base: "Túi", active: true },
    { id: "old", name: "Mũ", base: "Túi", active: false },
  ];
  const parsed = parseRequirements("không áo và không túi", categories);
  assert.deepEqual(parsed.excludedCategories, ["top", "shirt", "bag"]);
  assert.deepEqual(parsed.unknown, []);
  const req = { excludedCategories: parsed.excludedCategories };
  const items = [
    make("top", "Áo", { categoryId: "top" }),
    make("shirt", "Áo", { categoryId: "shirt" }),
    make("bottom", "Quần / váy"),
    make("dress", "Váy liền", { categoryId: "dress" }),
    make("bag", "Túi", { categoryId: "bag" }),
  ];
  const result = generate(items, "Đi chơi", req);
  assert.ok(result.looks.length);
  assert.ok(result.looks.every((look) => look.every((g) => !req.excludedCategories.includes(g.categoryId))));
  const noDress = setCategoryExclusion(req, categories[2], true);
  assert.ok(generate(items, "Đi chơi", noDress).reason);
  assert.deepEqual(parseRequirements("không sơ mi", categories).excludedCategories, ["shirt"]);
  assert.deepEqual(parseRequirements("không mũ", categories).unknown, ["không mũ"]);
  const withShoes = toggleCatalogRequirement({ excludedCategories: ["shoe"] }, "shoes",
    [{ id: "shoe", name: "Giày", base: "Giày", active: true }]);
  assert.deepEqual(withShoes.excludedCategories, []);
});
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
