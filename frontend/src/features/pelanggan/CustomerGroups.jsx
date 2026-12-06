import ChartFrame from "@/components/charts/ChartFrame.jsx";
import ShareBars from "@/components/charts/ShareBars.jsx";
import GroupTable from "@/components/tables/GroupTable.jsx";
import { findGroup, groupTotals } from "@/data/customers.js";
import { fmt, jt, pct } from "@/lib/format.js";

// Five customer groups: share of customers vs share of spend, then what each group is and what to do.
export default function CustomerGroups({ groups, info }) {
  const best = findGroup(groups, "Pelanggan Terbaik");
  const atRisk = findGroup(groups, "Berisiko Hilang");
  const { n: nTot, rev: rTot } = groupTotals(groups);
  return (
    <section className="mt-16">
      <ChartFrame
        title={`${pct(best.n / nTot, 0)} pelanggan terbaik menghasilkan ${pct(best.rev / rTot, 0)} penjualan`}
        sub={`Porsi jumlah pelanggan dibanding porsi total belanja, per kelompok. Pelanggan dikelompokkan dari kapan terakhir belanja, seberapa sering, dan berapa total belanjanya. ${fmt(atRisk.n)} pelanggan berisiko hilang; belanja mereka selama ini ${jt(atRisk.rev, 2)}.`}
      >
        <ShareBars groups={groups} />
      </ChartFrame>
      <div className="mt-6"><GroupTable groups={groups} info={info} /></div>
    </section>
  );
}
