import pants from "./assets/pants.png";

const images = import.meta.glob<string>("./assets/[0-9][0-9].png", {
  eager: true, query: "?url", import: "default",
});
const names = [
  "Thun đen cổ tròn", "Polo xanh navy", "Sơ mi linen kem", "Sơ mi xanh lá nhạt",
  "Áo cam đất", "Sơ mi xanh da trời", "Áo dài tay xám", "Sơ mi xanh ô liu",
  "Áo dài navy", "Áo dài đỏ thêu trúc", "Áo dài kem thêu hoa", "Áo dài tím",
  "Áo dài xanh cổ chéo", "Áo dài cam", "Áo dài gấm xanh",
];
export const sampleShirts = names.map((name, index) => {
  const id = String(index + 41);
  return { id: "sample:" + id, catalogId: id, name: "Áo mẫu " + id + " · " + name, image: images["./assets/" + id + ".png"] };
});
export const samplePants = { id: "sample:pants", name: "Quần mẫu", image: pants };
