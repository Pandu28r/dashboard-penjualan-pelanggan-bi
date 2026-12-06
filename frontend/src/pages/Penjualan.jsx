import PageHeader from "@/components/layout/PageHeader.jsx";
import data from "@/data/data.json";
import { categoryOptions, monthlyTrend, totalSales2011, ukShare } from "@/data/sales.js";
import CategoryShares from "@/features/penjualan/CategoryShares.jsx";
import FilterBar from "@/features/penjualan/FilterBar.jsx";
import SalesTrend from "@/features/penjualan/SalesTrend.jsx";
import { TopCountries, TopProducts } from "@/features/penjualan/TopLists.jsx";
import useSalesFilter from "@/hooks/useSalesFilter.js";
import { WILAYAH, change, jt, pct } from "@/lib/format.js";

// Whole page = Jan-Nov 2011 vs Jan-Nov 2010 (December 2011 only runs to the 9th). Both filters drive every chart.
const CATS = categoryOptions(data.categories);
const allSales = totalSales2011(data.cube);

export default function Penjualan() {
  const f = useSalesFilter();
  const trend = monthlyTrend(data.cube, { area: f.area, cat: f.cat });
  const { total: t11, totalPrev: t10 } = trend;

  return (
    <article>
      <PageHeader title={`Penjualan ${f.scope}: ${jt(t11, 2)} pada Jan–Nov 2011, ${change(t11, t10)} dari 2010.`}>
        {f.filtered
          ? `Itu ${pct(t11 / allSales)} dari seluruh penjualan Jan–Nov 2011. Pilih wilayah atau kategori lain untuk membandingkan.`
          : `Inggris menyumbang ${pct(ukShare(data.cube, f.cat), 0)} penjualan. Pilih wilayah atau kategori di bawah; semua grafik di halaman ini ikut berubah.`}
      </PageHeader>

      <div className="mt-8">
        <FilterBar area={f.area} setArea={f.setArea} areas={WILAYAH} cat={f.cat} setCat={f.setCat} cats={CATS} onReset={f.reset}
                   summary={`Menampilkan ${f.scope}, Januari–November 2011 dibanding periode yang sama tahun 2010.`} />
      </div>

      <div className="mt-10"><SalesTrend trend={trend} /></div>

      <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-12">
        <CategoryShares area={f.area} cat={f.cat} />
        <TopProducts area={f.area} cat={f.cat} scope={f.scope} />
        <TopCountries area={f.area} cat={f.cat} scope={f.scope} />
      </div>
    </article>
  );
}
