import data from "../data.json";
import ChartFrame, { LegendKey } from "../components/ChartFrame.jsx";
import LineYoY from "../components/LineYoY.jsx";
import Rapor from "../components/Rapor.jsx";
import { BULAN, change, fmt, gbp, jt, pct, sum } from "../lib/format.js";
import { targetStatus } from "../lib/status.js";
import { T } from "../lib/tokens.js";

const H = data.headline;
const of100 = (v) => `${fmt(v * 100)} dari 100`;

// Comparison is always Jan-Nov: December 2011 only runs to the 9th.
const monthly = (y) => BULAN.slice(0, 11).map((_, i) => sum(data.cube.filter((r) => r.year === y && r.month === i + 1), (r) => r.rev));
const cur = monthly(2011), prev = monthly(2010);
const trend = BULAN.slice(0, 11).map((m, i) => ({ m, cur: cur[i], prev: prev[i] }));

const INDICATORS = [
  { key: "rev", name: "Total penjualan", f: (v) => jt(v, 2) },
  { key: "orders", name: "Jumlah pesanan", f: (v) => fmt(v) },
  { key: "aov", name: "Nilai rata-rata per pesanan", f: gbp },
  { key: "customers", name: "Pelanggan aktif", note: "Pelanggan terdaftar yang belanja minimal sekali", f: (v) => fmt(v) },
  { key: "back", name: "Pelanggan yang kembali belanja", note: "Dari 100 pelanggan kuartal lalu, rata-rata per kuartal", f: of100 },
  { key: "cancel", name: "Pesanan dibatalkan", note: "Makin kecil makin baik", f: (v) => pct(v), lower: true },
];

export default function Ringkasan() {
  const rows = INDICATORS.map((it) => {
    const [c, p] = H[it.key];
    const status = targetStatus(c, p, it.lower);
    let ch = change(c, p);
    if (it.key === "back") ch = `${c >= p ? "naik" : "turun"} dari ${fmt(p * 100)}`;
    if (it.lower) ch += c < p ? ", lebih baik" : ", lebih buruk";
    return { name: it.name, note: it.note, prev: it.f(p), target: it.f(status.target), cur: it.f(c), change: ch, status };
  });
  const count = (k) => rows.filter((r) => r.status.key === k).length;

  const rev = targetStatus(H.rev[0], H.rev[1]);
  const g = H.rev[0] / H.rev[1] - 1;
  const peak = cur.indexOf(Math.max(...cur));
  const season = (cur[8] + cur[9] + cur[10]) / sum(cur, (v) => v);
  const contact = data.contactTotal.Semua;
  const b0 = data.bundles[0];

  return (
    <article>
      <h2 className="m-0 max-w-[36ch] text-balance conclusion font-bold">
        Target naik 10% {rev.key === "ok" ? "tercapai" : "belum tercapai"}: penjualan Jan–Nov 2011 {jt(H.rev[0], 2)}, {g < 0.1 ? "hanya " : ""}{change(H.rev[0], H.rev[1])} dari 2010.
      </h2>
      <p className="mb-0 mt-4 max-w-[70ch] text-body text-muted">
        Kenaikan datang dari nilai belanja per pesanan yang lebih besar ({change(H.aov[0], H.aov[1])}),
        bukan dari pesanan yang lebih banyak: jumlah pesanan {change(H.orders[0], H.orders[1])}, dan pelanggan
        yang kembali belanja turun dari {fmt(H.back[1] * 100)} menjadi {fmt(H.back[0] * 100)} dari 100.
      </p>

      <section aria-labelledby="rapor" className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 id="rapor" className="m-0 text-title font-bold">Rapor target 2011</h3>
          <p className="m-0 text-small text-muted">
            {count("ok")} tercapai, {count("near")} hampir, {count("bad")} belum dari {rows.length} indikator. Perbandingan Januari–November.
          </p>
        </div>
        <div className="mt-4"><Rapor rows={rows} /></div>
        <details className="mt-3 max-w-[70ch] text-small text-muted">
          <summary className="cursor-pointer text-ink">Cara membaca rapor</summary>
          <p className="mb-0 mt-2">
            Target setiap indikator adalah naik 10% dari 2010 (untuk pesanan dibatalkan: turun 10%). Kolom capaian
            membandingkan nilai 2011 dengan target: garis hitam tebal adalah target (100%), garis tipis adalah batas 90%.
            <b> Tercapai</b> berarti target terpenuhi, <b>Hampir</b> berarti sudah mencapai 90% dari target,
            <b> Belum</b> berarti di bawah 90%.
          </p>
        </details>
      </section>

      <div className="mt-14 grid gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-12">
        <aside aria-labelledby="todo" className="self-start rounded-panel bg-panel p-5 md:order-2">
          <h3 id="todo" className="m-0 text-title font-bold">Kerjakan minggu ini</h3>
          <ul className="m-0 mt-4 list-none space-y-5 p-0">
            <li>
              <p className="m-0">
                <b>Hubungi {fmt(contact.n)} pelanggan bernilai</b> yang sudah lebih lama tidak belanja dibanding
                kebiasaannya. Total belanja mereka selama ini {jt(contact.rev, 2)}.
              </p>
              <a href="#/pelanggan" className="mt-1 inline-block font-semibold text-base underline underline-offset-2">Buka daftar pelanggan</a>
            </li>
            <li>
              <p className="m-0">
                <b>Jual {b0.a} dan {b0.b} sebagai satu paket.</b> {b0.of10} dari 10 pembeli yang satu juga membeli yang lain.
              </p>
              <a href="#/paket" className="mt-1 inline-block font-semibold text-base underline underline-offset-2">Lihat semua pasangan produk</a>
            </li>
            <li>
              <p className="m-0">
                <b>Siapkan stok dan promosi mulai Agustus.</b> September sampai November menyumbang {pct(season, 0)} penjualan Jan–Nov 2011.
              </p>
              <a href="#/penjualan" className="mt-1 inline-block font-semibold text-base underline underline-offset-2">Lihat rincian penjualan</a>
            </li>
          </ul>
        </aside>

        <div className="md:order-1">
          <ChartFrame
            title="Penjualan selalu memuncak September–November"
            sub={`Penjualan per bulan, Januari–November. Puncak 2011 di ${BULAN[peak]}: ${jt(cur[peak], 2)}.`}
            legend={<LegendKey items={[{ label: "2011", color: T.base }, { label: "2010", color: T.context }]} />}
            table={{
              head: ["Bulan", "2010", "2011", "Perubahan"],
              numeric: [false, true, true, true],
              rows: trend.map((r) => [r.m, gbp(r.prev), gbp(r.cur), change(r.cur, r.prev)]),
            }}
          >
            <LineYoY data={trend} band={["Sep", "Nov", "Musim ramai"]} />
          </ChartFrame>
        </div>
      </div>
    </article>
  );
}
