// The 2011 target report: six indicators, each compared with 2010 and with its +10% (or -10%) target.
import { change, fmt, gbp, jt, pct } from "@/lib/format.js";
import { targetStatus } from "@/lib/status.js";

export const of100 = (v) => `${fmt(v * 100)} dari 100`;

export const INDICATORS = [
  { key: "rev", name: "Total penjualan", f: (v) => jt(v, 2) },
  { key: "orders", name: "Jumlah pesanan", f: (v) => fmt(v) },
  { key: "aov", name: "Nilai rata-rata per pesanan", f: gbp },
  { key: "customers", name: "Pelanggan aktif", note: "Pelanggan terdaftar yang belanja minimal sekali", f: (v) => fmt(v) },
  { key: "back", name: "Pelanggan yang kembali belanja", note: "Dari 100 pelanggan kuartal lalu, rata-rata per kuartal", f: of100 },
  { key: "cancel", name: "Pesanan dibatalkan", note: "Makin kecil makin baik", f: (v) => pct(v), lower: true },
];

// headline: { key: [2011, 2010] } -> rows ready for <Rapor>.
export function reportRows(headline) {
  return INDICATORS.map((it) => {
    const [c, p] = headline[it.key];
    const status = targetStatus(c, p, it.lower);
    let ch = change(c, p);
    if (it.key === "back") ch = `${c >= p ? "naik" : "turun"} dari ${fmt(p * 100)}`;
    if (it.lower) ch += c < p ? ", lebih baik" : ", lebih buruk";
    return { name: it.name, note: it.note, prev: it.f(p), target: it.f(status.target), cur: it.f(c), change: ch, status };
  });
}

export const countStatus = (rows) => ({
  ok: rows.filter((r) => r.status.key === "ok").length,
  near: rows.filter((r) => r.status.key === "near").length,
  bad: rows.filter((r) => r.status.key === "bad").length,
});
