import Meter from "./Meter.jsx";
import StatusMark from "./StatusMark.jsx";

// "Rapor target": one row per indicator. Desktop = real table; phone = stacked rows (same content).
// rows: [{ name, note, prev, target, cur, change, status }] — values already formatted.
export default function Rapor({ rows }) {
  const meterLabel = (r) => `Capaian ${Math.round(r.status.progress * 100)}% dari target`;
  return (
    <>
      <table className="hidden w-full border-collapse text-body md:table">
        <thead>
          <tr className="border-b-2 border-ink text-left text-small text-muted">
            <th scope="col" className="py-2 pr-4 font-semibold">Indikator</th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">2010</th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">Target 2011</th>
            <th scope="col" className="py-2 pr-6 text-right font-semibold">2011</th>
            <th scope="col" className="w-[26%] py-2 pr-6 font-semibold">Capaian terhadap target</th>
            <th scope="col" className="py-2 font-semibold">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-rule align-middle">
              <th scope="row" className="py-3 pr-4 text-left font-semibold">
                {r.name}
                {r.note && <span className="block text-small font-normal text-muted">{r.note}</span>}
              </th>
              <td className="py-3 pr-4 text-right tabular-nums text-muted">{r.prev}</td>
              <td className="py-3 pr-4 text-right tabular-nums text-muted">{r.target}</td>
              <td className="py-3 pr-6 text-right tabular-nums">
                <span className="font-bold">{r.cur}</span>
                <span className="block text-small text-muted">{r.change} dari 2010</span>
              </td>
              <td className="py-3 pr-6"><Meter progress={r.status.progress} label={meterLabel(r)} /></td>
              <td className="py-3"><StatusMark status={r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="m-0 list-none border-t-2 border-ink p-0 md:hidden">
        {rows.map((r) => (
          <li key={r.name} className="border-b border-rule py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="m-0 font-semibold">{r.name}</p>
                {r.note && <p className="m-0 text-small text-muted">{r.note}</p>}
              </div>
              <StatusMark status={r.status} />
            </div>
            <p className="m-0 mt-1">
              <span className="font-bold">{r.cur}</span>{" "}
              <span className="text-small text-muted">{r.change} dari 2010 ({r.prev}). Target {r.target}.</span>
            </p>
            <div className="mt-2"><Meter progress={r.status.progress} label={meterLabel(r)} /></div>
          </li>
        ))}
      </ul>
    </>
  );
}
