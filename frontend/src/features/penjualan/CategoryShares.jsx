import ChartFrame from "@/components/charts/ChartFrame.jsx";
import RankBars from "@/components/charts/RankBars.jsx";
import data from "@/data/data.json";
import { ALL, categoryShares } from "@/data/sales.js";
import { gbp, pct } from "@/lib/format.js";

// Share of each category within the chosen region. The chosen category is highlighted, "Lainnya" stays gray at the bottom.
export default function CategoryShares({ area, cat }) {
  const { rows, top } = categoryShares(data.cube, area);
  const items = rows.map((r) => ({
    name: r.name, value: r.rev, label: pct(r.share, 0),
    role: r.name === cat ? "emphasis" : r.isOther ? "context" : "base",
  }));
  return (
    <ChartFrame
      title={`${top.name} adalah kategori terbesar (${pct(top.share, 0)} penjualan)`}
      sub={`Porsi tiap kategori, ${area === ALL ? "semua wilayah" : area}, Jan–Nov 2011.${cat !== ALL ? ` Kategori pilihan diberi warna oranye.` : ""} "Lainnya" = produk yang tidak masuk kategori mana pun.`}
      table={{ head: ["Kategori", "Penjualan 2011", "Porsi"], numeric: [false, true, true],
               rows: rows.map((r) => [r.name, gbp(r.rev), pct(r.share)]) }}
    >
      <RankBars items={items} />
    </ChartFrame>
  );
}
