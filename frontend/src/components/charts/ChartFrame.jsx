import { useId, useState } from "react";
import Button from "@/components/ui/Button.jsx";
import SectionTitle from "@/components/ui/SectionTitle.jsx";

// Every chart: conclusion title, one-line explanation, and a table twin (values never live only in a tooltip).
// table: { head: [..], rows: [[..], ..], numeric: [bool per column] }. Omit it only when a table sits right beside the chart.
export default function ChartFrame({ title, sub, legend, table, children }) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <SectionTitle id={id}>{title}</SectionTitle>
      {sub && <p className="m-0 mt-1 max-w-[70ch] text-small text-muted">{sub}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>{!asTable && legend}</div>
        {table && (
          <Button variant="secondary" onClick={() => setAsTable((v) => !v)}>
            {asTable ? "Lihat sebagai grafik" : "Lihat sebagai tabel"}
          </Button>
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
