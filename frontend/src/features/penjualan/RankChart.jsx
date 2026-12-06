import ChartFrame from "@/components/charts/ChartFrame.jsx";
import RankBars from "@/components/charts/RankBars.jsx";
import { jt } from "@/lib/format.js";
import { rankTable } from "@/lib/tables.js";

// Top-10 list (products or countries) as labeled bars, with its table twin.
export default function RankChart({ title, sub, rows }) {
  return (
    <ChartFrame title={title} sub={sub} table={rankTable(rows)}>
      <RankBars items={rows.map((r) => ({ name: r.name, value: r.rev, label: jt(r.rev) }))} />
    </ChartFrame>
  );
}
