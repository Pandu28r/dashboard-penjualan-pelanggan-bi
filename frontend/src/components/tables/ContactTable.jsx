import { useState } from "react";
import Button from "@/components/ui/Button.jsx";
import ResponsiveTable from "@/components/tables/ResponsiveTable.jsx";
import ShowMoreToggle from "@/components/ui/ShowMoreToggle.jsx";
import { downloadCsv } from "@/lib/csv.js";
import { fmt, gbp, tanggal } from "@/lib/format.js";

// Customers worth calling: sorted by lifetime spend. "Very late" = 3x or more past their own usual gap; shown in bold,
// not in a colored chip. Phone shows the same facts as stacked rows.
const SHOW = 10;
const very = (r) => r.status === "Sangat terlambat";

const COLUMNS = [
  { header: "Pelanggan", rowHeader: true, className: "font-semibold tabular-nums", cell: (r) => r.customer_id },
  { header: "Negara", cell: (r) => r.country },
  { header: "Terakhir belanja", className: "tabular-nums", cell: (r) => tanggal(r.last_iso) },
  { header: "Sudah tidak belanja", cell: (r) => (
    <>
      <span className={`tabular-nums ${very(r) ? "font-bold" : ""}`}>{fmt(r.recency)} hari</span>
      <span className="block text-small text-muted">biasanya tiap {fmt(r.interval)} hari</span>
    </>
  ) },
  { header: "Jumlah pesanan", right: true, className: "tabular-nums", cell: (r) => fmt(r.frequency) },
  { header: "Total belanja", right: true, pad: "", className: "tabular-nums", cell: (r) => gbp(r.monetary) },
];

function ContactItem({ r }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className="m-0 font-semibold tabular-nums">Pelanggan {r.customer_id}</p>
        <p className="m-0 font-semibold tabular-nums">{gbp(r.monetary)}</p>
      </div>
      <p className="m-0 text-small text-muted">{r.country}. {fmt(r.frequency)} pesanan. Terakhir belanja {tanggal(r.last_iso)}.</p>
      <p className="m-0 mt-1 text-small">
        <span className={very(r) ? "font-bold" : ""}>Sudah {fmt(r.recency)} hari tidak belanja</span>, biasanya tiap {fmt(r.interval)} hari.
      </p>
    </>
  );
}

export default function ContactTable({ rows }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, SHOW);

  const download = () =>
    downloadCsv("pelanggan-perlu-dihubungi.csv",
      ["ID pelanggan", "Negara", "Terakhir belanja", "Hari sejak belanja terakhir", "Biasanya belanja tiap (hari)", "Jumlah pesanan", "Total belanja (GBP)"],
      rows.map((r) => [r.customer_id, r.country, r.last_iso, r.recency, r.interval, r.frequency, Math.round(r.monetary)]));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={download}>
          Unduh daftar {fmt(rows.length)} pelanggan (CSV)
        </Button>
        <p className="m-0 text-small text-muted">Bisa dibuka di Excel atau Google Sheets, lengkap dengan negara untuk disaring.</p>
      </div>

      <ResponsiveTable rows={shown} rowKey={(r) => r.customer_id} columns={COLUMNS} cellPad="py-2.5" className="mt-4"
                       item={(r) => <ContactItem r={r} />} />

      {rows.length > SHOW && (
        <ShowMoreToggle expanded={all} onToggle={() => setAll((v) => !v)} total={rows.length} top={SHOW} noun="pelanggan" />
      )}
    </div>
  );
}
