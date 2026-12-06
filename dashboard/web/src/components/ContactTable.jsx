import { useState } from "react";
import { downloadCsv } from "../lib/csv.js";
import { fmt, gbp, tanggal } from "../lib/format.js";

// Customers worth calling: sorted by lifetime spend. "Very late" = 3x or more past their own usual gap; shown in bold,
// not in a colored chip. Phone shows the same facts as stacked rows.
const SHOW = 10;

export default function ContactTable({ rows }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, SHOW);
  const very = (r) => r.status === "Sangat terlambat";

  const download = () =>
    downloadCsv("pelanggan-perlu-dihubungi.csv",
      ["ID pelanggan", "Negara", "Terakhir belanja", "Hari sejak belanja terakhir", "Biasanya belanja tiap (hari)", "Jumlah pesanan", "Total belanja (GBP)"],
      rows.map((r) => [r.customer_id, r.country, r.last_iso, r.recency, r.interval, r.frequency, Math.round(r.monetary)]));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={download}
                className="min-h-10 cursor-pointer rounded-control border border-base bg-base px-4 text-small font-semibold text-ground hover:bg-ord-1">
          Unduh daftar {fmt(rows.length)} pelanggan (CSV)
        </button>
        <p className="m-0 text-small text-muted">Bisa dibuka di Excel atau Google Sheets, lengkap dengan negara untuk disaring.</p>
      </div>

      <table className="mt-4 hidden w-full border-collapse text-body md:table">
        <thead>
          <tr className="border-b-2 border-ink text-left text-small text-muted">
            <th scope="col" className="py-2 pr-4 font-semibold">Pelanggan</th>
            <th scope="col" className="py-2 pr-4 font-semibold">Negara</th>
            <th scope="col" className="py-2 pr-4 font-semibold">Terakhir belanja</th>
            <th scope="col" className="py-2 pr-4 font-semibold">Sudah tidak belanja</th>
            <th scope="col" className="py-2 pr-4 text-right font-semibold">Jumlah pesanan</th>
            <th scope="col" className="py-2 text-right font-semibold">Total belanja</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.customer_id} className="border-b border-rule align-top">
              <th scope="row" className="py-2.5 pr-4 text-left font-semibold tabular-nums">{r.customer_id}</th>
              <td className="py-2.5 pr-4">{r.country}</td>
              <td className="py-2.5 pr-4 tabular-nums">{tanggal(r.last_iso)}</td>
              <td className="py-2.5 pr-4">
                <span className={`tabular-nums ${very(r) ? "font-bold" : ""}`}>{fmt(r.recency)} hari</span>
                <span className="block text-small text-muted">biasanya tiap {fmt(r.interval)} hari</span>
              </td>
              <td className="py-2.5 pr-4 text-right tabular-nums">{fmt(r.frequency)}</td>
              <td className="py-2.5 text-right tabular-nums">{gbp(r.monetary)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="m-0 mt-4 list-none border-t-2 border-ink p-0 md:hidden">
        {shown.map((r) => (
          <li key={r.customer_id} className="border-b border-rule py-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="m-0 font-semibold tabular-nums">Pelanggan {r.customer_id}</p>
              <p className="m-0 font-semibold tabular-nums">{gbp(r.monetary)}</p>
            </div>
            <p className="m-0 text-small text-muted">{r.country}. {fmt(r.frequency)} pesanan. Terakhir belanja {tanggal(r.last_iso)}.</p>
            <p className="m-0 mt-1 text-small">
              <span className={very(r) ? "font-bold" : ""}>Sudah {fmt(r.recency)} hari tidak belanja</span>, biasanya tiap {fmt(r.interval)} hari.
            </p>
          </li>
        ))}
      </ul>

      {rows.length > SHOW && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all}
                className="mt-3 min-h-10 cursor-pointer border-0 bg-transparent px-0 text-body font-semibold text-base underline underline-offset-2">
          {all ? `Tampilkan 10 teratas saja` : `Tampilkan semua ${fmt(rows.length)} pelanggan`}
        </button>
      )}
    </div>
  );
}
