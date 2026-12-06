import ChartFrame from "@/components/charts/ChartFrame.jsx";
import LineYoY from "@/components/charts/LineYoY.jsx";
import YearLegend from "@/components/charts/YearLegend.jsx";
import { BULAN, jt } from "@/lib/format.js";
import { trendTable } from "@/lib/tables.js";

export default function SeasonTrend({ trend }) {
  const { cur, rows, best } = trend;
  return (
    <ChartFrame
      title="Penjualan selalu memuncak September–November"
      sub={`Penjualan per bulan, Januari–November. Puncak 2011 di ${BULAN[best]}: ${jt(cur[best], 2)}.`}
      legend={<YearLegend />}
      table={trendTable(rows)}
    >
      <LineYoY data={rows} band={["Sep", "Nov", "Musim ramai"]} />
    </ChartFrame>
  );
}
