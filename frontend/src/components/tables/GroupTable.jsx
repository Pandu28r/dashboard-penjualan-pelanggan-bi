import ResponsiveTable from "@/components/tables/ResponsiveTable.jsx";
import { groupTotals } from "@/data/customers.js";
import { fmt, gbp, pct } from "@/lib/format.js";
import { T } from "@/lib/tokens.js";

// The five customer groups: swatch (doubles as the legend for ShareBars), what they are, and what to do.
function Swatch({ i }) {
  return <span aria-hidden="true" className="mt-1.5 inline-block h-3 w-3 shrink-0 rounded-[3px]" style={{ background: T.ord[i] }} />;
}

export default function GroupTable({ groups, info }) {
  const { n: nTot, rev: rTot } = groupTotals(groups);
  const rows = groups.map((g, i) => ({ ...g, i, about: info[g.grp][0], advice: info[g.grp][1] }));
  const columns = [
    { header: "Kelompok", rowHeader: true, className: "font-normal", cell: (g) => (
      <span className="flex gap-2.5"><Swatch i={g.i} />
        <span><span className="block font-semibold">{g.grp}</span>
          <span className="block text-small text-muted">{g.about}</span></span></span>
    ) },
    { header: "Pelanggan", right: true, className: "tabular-nums", cell: (g) => (
      <>{fmt(g.n)}<span className="block text-small text-muted">{pct(g.n / nTot, 0)}</span></>
    ) },
    { header: "Porsi penjualan", right: true, className: "tabular-nums", cell: (g) => pct(g.rev / rTot, 0) },
    { header: "Rata-rata belanja", right: true, pad: "pr-6", className: "tabular-nums", cell: (g) => gbp(g.avg) },
    { header: "Saran", pad: "", className: "max-w-[28ch] text-small", cell: (g) => g.advice },
  ];
  return (
    <ResponsiveTable rows={rows} rowKey={(g) => g.grp} columns={columns} item={(g) => (
      <>
        <p className="m-0 flex gap-2.5 font-semibold"><Swatch i={g.i} />{g.grp}</p>
        <p className="m-0 ml-[22px] text-small text-muted">{g.about}</p>
        <p className="m-0 ml-[22px] mt-1 text-small tabular-nums">
          {fmt(g.n)} pelanggan ({pct(g.n / nTot, 0)}), {pct(g.rev / rTot, 0)} dari penjualan, rata-rata belanja {gbp(g.avg)}.
        </p>
        <p className="m-0 ml-[22px] mt-1 text-small">{g.advice}</p>
      </>
    )} />
  );
}
