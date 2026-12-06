import { fmt, gbp, pct } from "../lib/format.js";
import { T } from "../lib/tokens.js";

// The five customer groups: swatch (doubles as the legend for ShareBars), what they are, and what to do.
export default function GroupTable({ groups, info }) {
  const nTot = groups.reduce((s, g) => s + g.n, 0);
  const rTot = groups.reduce((s, g) => s + g.rev, 0);
  const Swatch = ({ i }) => <span aria-hidden="true" className="mt-1.5 inline-block h-3 w-3 shrink-0 rounded-[3px]" style={{ background: T.ord[i] }} />;
  return (
    <>
      <table className="hidden w-full border-collapse text-body md:table">
        <thead>
          <tr className="border-b-2 border-ink text-left text-small text-muted">
            <th scope="col" className="py-2 pr-4 font-semibold">Kelompok</th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">Pelanggan</th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">Porsi penjualan</th>
            <th scope="col" className="py-2 pr-6 text-right font-semibold">Rata-rata belanja</th>
            <th scope="col" className="py-2 font-semibold">Saran</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g, i) => (
            <tr key={g.grp} className="border-b border-rule align-top">
              <th scope="row" className="py-3 pr-4 text-left font-normal">
                <span className="flex gap-2.5"><Swatch i={i} />
                  <span><span className="block font-semibold">{g.grp}</span>
                    <span className="block text-small text-muted">{info[g.grp][0]}</span></span></span>
              </th>
              <td className="py-3 pr-4 text-right tabular-nums">{fmt(g.n)}<span className="block text-small text-muted">{pct(g.n / nTot, 0)}</span></td>
              <td className="py-3 pr-4 text-right tabular-nums">{pct(g.rev / rTot, 0)}</td>
              <td className="py-3 pr-6 text-right tabular-nums">{gbp(g.avg)}</td>
              <td className="max-w-[28ch] py-3 text-small">{info[g.grp][1]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="m-0 list-none border-t-2 border-ink p-0 md:hidden">
        {groups.map((g, i) => (
          <li key={g.grp} className="border-b border-rule py-3">
            <p className="m-0 flex gap-2.5 font-semibold"><Swatch i={i} />{g.grp}</p>
            <p className="m-0 ml-[22px] text-small text-muted">{info[g.grp][0]}</p>
            <p className="m-0 ml-[22px] mt-1 text-small tabular-nums">
              {fmt(g.n)} pelanggan ({pct(g.n / nTot, 0)}), {pct(g.rev / rTot, 0)} dari penjualan, rata-rata belanja {gbp(g.avg)}.
            </p>
            <p className="m-0 ml-[22px] mt-1 text-small">{info[g.grp][1]}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
