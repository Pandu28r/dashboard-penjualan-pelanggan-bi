import ChartFrame from "@/components/charts/ChartFrame.jsx";
import LineYoY from "@/components/charts/LineYoY.jsx";
import YearLegend from "@/components/charts/YearLegend.jsx";
import { isSeasonal } from "@/data/sales.js";
import { BULAN, jt, pct } from "@/lib/format.js";
import { trendTable } from "@/lib/tables.js";

// Monthly sales of the filtered slice; the busy-season band only when this slice really peaks in Sep-Nov.
export default function SalesTrend({ trend }) {
  const { cur, rows, total: t11, totalPrev: t10, best } = trend;
  return (
    <ChartFrame
      title={t11 >= t10 ? `2011 lebih tinggi ${pct(t11 / t10 - 1)} dari 2010` : `2011 lebih rendah ${pct(1 - t11 / t10)} dari 2010`}
      sub={`Penjualan per bulan. Bulan terbaik 2011: ${BULAN[best]}, ${jt(cur[best], 2)}.`}
      legend={<YearLegend />}
      table={trendTable(rows)}
    >
      <LineYoY data={rows} band={isSeasonal(cur) ? ["Sep", "Nov", "Musim ramai"] : null} height={280} />
    </ChartFrame>
  );
}
