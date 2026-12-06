import ChartFrame from "@/components/charts/ChartFrame.jsx";
import RetentionBars from "@/components/charts/RetentionBars.jsx";
import { retentionRows, retentionTarget, worstIndex } from "@/data/customers.js";
import { fmt } from "@/lib/format.js";

// Out of 100 customers of the previous quarter, how many bought again; worst quarter highlighted, target line drawn.
export default function RetentionSection({ retention, headline }) {
  const rows = retentionRows(retention);
  const worst = worstIndex(rows);
  const target = retentionTarget(headline);
  return (
    <section className="mt-16">
      <ChartFrame
        title={`Kuartal ${rows[worst].label} paling buruk: hanya ${fmt(rows[worst].kembali)} dari 100 pelanggan kembali belanja`}
        sub={`Dari 100 pelanggan yang belanja di kuartal sebelumnya, berapa yang belanja lagi di kuartal ini. Target rata-rata 2011: ${target} dari 100.`}
        table={{
          head: ["Kuartal", "Kembali belanja (dari 100)", "Pelanggan kuartal sebelumnya", "Tidak kembali"],
          numeric: [false, true, true, true],
          rows: rows.map((r) => [r.label, fmt(r.kembali), fmt(r.S), fmt(r.lost)]),
        }}
      >
        <RetentionBars data={rows} target={target} worst={worst} />
      </ChartFrame>
    </section>
  );
}
