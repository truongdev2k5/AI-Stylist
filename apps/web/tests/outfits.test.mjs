import test from "node:test";
import assert from "node:assert/strict";
import {
  generate, replacements, occasions, directions, keyOf, toggleRequirement,
  parseRequirements, setCategoryExclusion, toggleCatalogRequirement,
} from "../src/features/recommendation/services/outfits.ts";

const make = (id, category, extra = {}) => ({
  id, name: id, category, color: "Be", style: "công sở", status: "Sẵn sàng", ...extra,
});
const top = make("A", "Áo"), bottom = make("B", "Quần / váy");
const dress = make("D", "Váy liền"), shoe = make("S", "Giày");
const coat = make("C", "Áo khoác"), bag = make("G", "Túi");
const closet = [top, bottom, dress, shoe, coat, bag, make("A2", "Áo"),
  make("B2", "Quần / váy"), make("S2", "Giày"), make("G2", "Túi")];

test("Every look has one main outfit, shoes, and at most one bag", () => {
  for (const occasion of occasions) for (const direction of directions)
    for (let round = 0; round < 6; round++) {
      const result = generate(closet, occasion, direction, round);
      assert.ok(result.looks.length > 0 && result.looks.length <= 3);
      assert.equal(new Set(result.looks.map(keyOf)).size, result.looks.length);
      for (const look of result.looks) {
        const count = (...categories) => look.filter(g => categories.includes(g.category)).length;
        assert.equal(count("Giày"), 1);
        assert.ok(count("Túi") <= 1);
        if (count("Váy liền")) {
          assert.equal(count("Váy liền"), 1);
          assert.equal(count("Áo", "Áo khoác", "Quần / váy"), 0);
        } else {
          assert.equal(count("Áo", "Áo khoác"), 1);
          assert.equal(count("Quần / váy"), 1);
        }
      }
    }
});

test("Missing or unavailable pieces explain why no complete look exists", () => {
  assert.match(generate([top, bottom], "Đi làm", {}).reason, /giày/);
  assert.ok(generate([shoe, top], "Đi làm", {}).reason);
  assert.ok(generate([shoe, dress], "Đi làm", {}).looks.length);
  for (const flags of [{status:"Đang giặt"}, {archived:true}, {deletedAt:"x"}, {blocked:true}])
    assert.ok(generate([top, bottom, {...shoe, ...flags}], "Đi làm", {}).reason);
  assert.match(generate(closet, "Đi làm", {noShoes:true}).reason, /giày/);
});

test("Preferences and replacements keep the requested structure", () => {
  const result = generate(closet, "Đi làm", {coat:true, bag:true});
  assert.ok(result.looks.length);
  assert.ok(result.looks.every(l => l.includes(coat) && l.some(g => g.category === "Túi")));
  assert.deepEqual(replacements(closet, [dress, shoe], dress), []);
  assert.ok(replacements(closet, [top, bottom, shoe], top).every(g => g.category === "Áo"));
  assert.equal(toggleRequirement({dress:true}, "separates").dress, undefined);
  const blue = make("blue", "Áo", {color:"Xanh dương", favorite:true});
  assert.equal(generate([top, blue, bottom, shoe], "Đi chơi", {favorite:true}).looks[0][0].id, "blue");
});

test("Catalog exclusions and typed requirements remain supported", () => {
  const categories = [
    {id:"top", name:"Áo", base:"Áo", active:true},
    {id:"shoe", name:"Giày", base:"Giày", active:true},
    {id:"dress", name:"Váy liền", base:"Váy liền", active:true},
  ];
  const parsed = parseRequirements("không áo và không váy liền", categories);
  assert.deepEqual(parsed.excludedCategories, ["top", "dress"]);
  assert.deepEqual(parseRequirements("một yêu cầu lạ").unknown, ["một yêu cầu lạ"]);
  const noShoes = setCategoryExclusion({}, categories[1], true);
  assert.ok(generate([{...shoe, categoryId:"shoe"}, top, bottom], "Đi làm", noShoes).reason);
  assert.deepEqual(toggleCatalogRequirement({excludedCategories:["dress"]}, "dress", categories).excludedCategories, []);
});
