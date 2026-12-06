import SectionTitle from "@/components/ui/SectionTitle.jsx";
import data from "@/data/data.json";
import { rankingKey } from "@/data/sales.js";
import RankChart from "@/features/penjualan/RankChart.jsx";

export function TopProducts({ area, cat, scope }) {
  const rows = data.topProducts[rankingKey(area, cat)] || [];
  return (
    <RankChart rows={rows}
               title={rows.length ? `Produk terlaris: ${rows[0].name}` : "Belum ada produk terjual"}
               sub={`10 produk dengan penjualan tertinggi, ${scope}, Jan–Nov 2011.`} />
  );
}

// The UK region has no other countries in it, so the country list is replaced by a short explanation.
export function TopCountries({ area, cat, scope }) {
  if (area === "Inggris") {
    return (
      <section>
        <SectionTitle>Negara pembeli di luar Inggris</SectionTitle>
        <p className="m-0 mt-2 max-w-[60ch] text-muted">
          Wilayah Inggris hanya berisi Inggris dan Kepulauan Channel. Pilih wilayah lain untuk melihat negara pembeli terbesar.
        </p>
      </section>
    );
  }
  const rows = data.topCountries[rankingKey(area, cat)] || [];
  return (
    <RankChart rows={rows}
               title={rows.length ? `Pasar terbesar di luar Inggris: ${rows[0].name}` : "Belum ada penjualan di luar Inggris"}
               sub={`10 negara dengan penjualan tertinggi di luar Inggris, ${scope}, Jan–Nov 2011.`} />
  );
}
