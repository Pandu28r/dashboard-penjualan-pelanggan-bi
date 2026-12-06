import { useState } from "react";
import data from "../data.json";
import ChartFrame, { LegendKey } from "../components/ChartFrame.jsx";
import FilterBar from "../components/FilterBar.jsx";
import LineYoY from "../components/LineYoY.jsx";
import RankBars from "../components/RankBars.jsx";
import { BULAN, WILAYAH, change, gbp, jt, pct, sum } from "../lib/format.js";
import { T } from "../lib/tokens.js";

// Whole page = Jan-Nov 2011 vs Jan-Nov 2010 (December 2011 only runs to the 9th). Both filters drive every chart.
const ALL = "Semua";
const CATS = [ALL, ...data.categories.filter((c) => c !== "Non-produk")];
const JAN_NOV = (r) => r.month <= 11;

export default function Penjualan() {
  const [area, setArea] = useState(ALL);
  const [cat, setCat] = useState(ALL);
  const inArea = (r) => area === ALL || r.wil === area;
  const inCat = (r) => cat === ALL || r.category === cat;

  const scoped = data.cube.filter((r) => JAN_NOV(r) && inArea(r) && inCat(r));
  const month = (y) => BULAN.slice(0, 11).map((_, i) => sum(scoped.filter((r) => r.year === y && r.month === i + 1), (r) => r.rev));
  const cur = month(2011), prev = month(2010);
  const t11 = sum(cur, (v) => v), t10 = sum(prev, (v) => v);
  const trend = BULAN.slice(0, 11).map((m, i) => ({ m, cur: cur[i], prev: prev[i] }));
  const best = cur.indexOf(Math.max(...cur));
  // Shade Sep-Nov only when this slice really peaks there (average at least 20% above the other months).
  const seasonal = (cur[8] + cur[9] + cur[10]) / 3 > 1.2 * (sum(cur.slice(0, 8), (v) => v) / 8);

  const allSales = sum(data.cube.filter((r) => JAN_NOV(r) && r.year === 2011), (r) => r.rev);
  const scopeWords = [area === ALL ? "semua wilayah" : `wilayah ${area}`, cat === ALL ? null : `kategori ${cat}`].filter(Boolean).join(", ");
  const filtered = area !== ALL || cat !== ALL;

  // Categories within the chosen area, 2011. The chosen category is highlighted, "Lainnya" stays gray at the bottom.
  const byCat = {};
  data.cube.filter((r) => JAN_NOV(r) && r.year === 2011 && inArea(r) && r.category !== "Non-produk")
    .forEach((r) => { byCat[r.category] = (byCat[r.category] || 0) + r.rev; });
  const catTotal = sum(Object.values(byCat), (v) => v);
  const catRows = Object.entries(byCat).sort((a, b) => (a[0] === "Lainnya") - (b[0] === "Lainnya") || b[1] - a[1]);
  const named = catRows.filter(([k]) => k !== "Lainnya");
  const catItems = catRows.map(([k, v]) => ({
    name: k, value: v, label: pct(v / catTotal, 0),
    role: k === cat ? "emphasis" : k === "Lainnya" ? "context" : "base",
  }));

  const key = `${area}|${cat}`;
  const prods = data.topProducts[key] || [];
  const ctrs = data.topCountries[key] || [];
  const ukShare = sum(data.cube.filter((r) => JAN_NOV(r) && r.year === 2011 && r.wil === "Inggris" && inCat(r)), (r) => r.rev)
    / sum(data.cube.filter((r) => JAN_NOV(r) && r.year === 2011 && inCat(r)), (r) => r.rev);

  const rankTable = (rows) => ({
    head: ["Nama", "Jan–Nov 2010", "Jan–Nov 2011", "Perubahan"],
    numeric: [false, true, true, true],
    rows: rows.map((r) => [r.name, gbp(r.prev), gbp(r.rev), change(r.rev, r.prev)]),
  });

  return (
    <article>
      <h2 className="m-0 max-w-[36ch] text-balance conclusion font-bold">
        Penjualan {scopeWords}: {jt(t11, 2)} pada Jan–Nov 2011, {change(t11, t10)} dari 2010.
      </h2>
      <p className="mb-0 mt-4 max-w-[70ch] text-muted">
        {filtered
          ? `Itu ${pct(t11 / allSales)} dari seluruh penjualan Jan–Nov 2011. Pilih wilayah atau kategori lain untuk membandingkan.`
          : `Inggris menyumbang ${pct(ukShare, 0)} penjualan. Pilih wilayah atau kategori di bawah; semua grafik di halaman ini ikut berubah.`}
      </p>

      <div className="mt-8">
        <FilterBar area={area} setArea={setArea} areas={WILAYAH} cat={cat} setCat={setCat} cats={CATS}
                   onReset={() => { setArea(ALL); setCat(ALL); }}
                   summary={`Menampilkan ${scopeWords}, Januari–November 2011 dibanding periode yang sama tahun 2010.`} />
      </div>

      <div className="mt-10">
        <ChartFrame
          title={t11 >= t10 ? `2011 lebih tinggi ${pct(t11 / t10 - 1)} dari 2010` : `2011 lebih rendah ${pct(1 - t11 / t10)} dari 2010`}
          sub={`Penjualan per bulan. Bulan terbaik 2011: ${BULAN[best]}, ${jt(cur[best], 2)}.`}
          legend={<LegendKey items={[{ label: "2011", color: T.base }, { label: "2010", color: T.context }]} />}
          table={{ head: ["Bulan", "2010", "2011", "Perubahan"], numeric: [false, true, true, true],
                   rows: trend.map((r) => [r.m, gbp(r.prev), gbp(r.cur), change(r.cur, r.prev)]) }}
        >
          <LineYoY data={trend} band={seasonal ? ["Sep", "Nov", "Musim ramai"] : null} height={280} />
        </ChartFrame>
      </div>

      <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-12">
        <ChartFrame
          title={`${named[0][0]} adalah kategori terbesar (${pct(named[0][1] / catTotal, 0)} penjualan)`}
          sub={`Porsi tiap kategori, ${area === ALL ? "semua wilayah" : area}, Jan–Nov 2011.${cat !== ALL ? ` Kategori pilihan diberi warna oranye.` : ""} "Lainnya" = produk yang tidak masuk kategori mana pun.`}
          table={{ head: ["Kategori", "Penjualan 2011", "Porsi"], numeric: [false, true, true],
                   rows: catRows.map(([k, v]) => [k, gbp(v), pct(v / catTotal)]) }}
        >
          <RankBars items={catItems} />
        </ChartFrame>

        <ChartFrame
          title={prods.length ? `Produk terlaris: ${prods[0].name}` : "Belum ada produk terjual"}
          sub={`10 produk dengan penjualan tertinggi, ${scopeWords}, Jan–Nov 2011.`}
          table={rankTable(prods)}
        >
          <RankBars items={prods.map((p) => ({ name: p.name, value: p.rev, label: jt(p.rev) }))} />
        </ChartFrame>

        {area === "Inggris" ? (
          <section>
            <h3 className="m-0 text-title font-bold">Negara pembeli di luar Inggris</h3>
            <p className="m-0 mt-2 max-w-[60ch] text-muted">
              Wilayah Inggris hanya berisi Inggris dan Kepulauan Channel. Pilih wilayah lain untuk melihat negara pembeli terbesar.
            </p>
          </section>
        ) : (
          <ChartFrame
            title={ctrs.length ? `Pasar terbesar di luar Inggris: ${ctrs[0].name}` : "Belum ada penjualan di luar Inggris"}
            sub={`10 negara dengan penjualan tertinggi di luar Inggris, ${scopeWords}, Jan–Nov 2011.`}
            table={rankTable(ctrs)}
          >
            <RankBars items={ctrs.map((c) => ({ name: c.name, value: c.rev, label: jt(c.rev) }))} />
          </ChartFrame>
        )}
      </div>
    </article>
  );
}
