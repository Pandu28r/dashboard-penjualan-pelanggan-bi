import { useId, useState } from "react";

// Every chart: conclusion title, one-line explanation, and a table twin (values never live only in a tooltip).
// table: { head: [..], rows: [[..], ..], numeric: [bool per column] }. Omit it only when a table sits right beside the chart.
export default function ChartFrame({ title, sub, legend, table, children }) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="m-0 text-title font-bold">{title}</h3>
      {sub && <p className="m-0 mt-1 max-w-[70ch] text-small text-muted">{sub}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>{!asTable && legend}</div>
        {table && (
          <button type="button" onClick={() => setAsTable((v) => !v)}
                  className="cursor-pointer rounded-control border border-rule bg-ground px-3 py-1 text-small text-ink hover:border-muted">
            {asTable ? "Lihat sebagai grafik" : "Lihat sebagai tabel"}
          </button>
        )}
      </div>
      <div className="mt-2">
        {asTable && table ? (
          <div className="max-h-[340px] overflow-auto">
            <table className="w-full border-collapse text-small">
              <thead>
                <tr className="border-b border-ink">
                  {table.head.map((h, i) => (
                    <th key={h} scope="col" className={`py-1.5 pr-3 font-semibold ${table.numeric[i] ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, r) => (
                  <tr key={r} className="border-b border-rule">
                    {row.map((c, i) => (
                      <td key={i} className={`py-1.5 pr-3 ${table.numeric[i] ? "text-right tabular-nums" : ""}`}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : children}
      </div>
    </section>
  );
}

// Legend key: short colored line beside ink text (text never wears the series color).
export function LegendKey({ items }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-small">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-0.5 w-5 rounded-full" style={{ background: it.color }} />
          {it.label}
        </li>
      ))}
    </ul>
  );
}
