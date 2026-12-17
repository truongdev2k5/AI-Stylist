import { Shirt, CircleCheck, WashingMachine, Shapes } from "lucide-react";
import type { Garment } from "../types/garment";

export function Summary({ items }: { items: Garment[] }) {
  const metrics = [
    { name: "Tổng số món", value: items.length, Icon: Shirt },
    {
      name: "Sẵn sàng mặc",
      value: items.filter((i) => i.status === "Sẵn sàng").length,
      Icon: CircleCheck,
    },
    {
      name: "Đang giặt",
      value: items.filter((i) => i.status === "Đang giặt").length,
      Icon: WashingMachine,
    },
    {
      name: "Nhóm đồ",
      value: new Set(items.map((i) => i.category)).size,
      Icon: Shapes,
    },
  ];
  return (
    <section className="metrics" aria-label="Tổng quan tủ đồ">
      {metrics.map(({ name, value, Icon }) => (
        <div key={name}>
          <span>
            <Icon />
          </span>
          <div>
            <strong>{value}</strong>
            <small>{name}</small>
          </div>
        </div>
      ))}
    </section>
  );
}
