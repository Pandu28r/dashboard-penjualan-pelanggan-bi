// Indonesian number formats: dot thousands, comma decimals. One set of helpers for text AND chart axes.
export const fmt = (v, d = 0) =>
  v.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });

export const gbp = (v) => "£" + fmt(Math.round(v));

// Compact money: £8,6 jt / £500 rb / £487. d = decimals for millions (2 -> £8,57 jt).
export function jt(v, d = 1) {
  const a = Math.abs(v);
  if (a >= 1e6) return "£" + fmt(v / 1e6, d) + " jt";
  if (a >= 1e3) return "£" + fmt(v / 1e3, 0) + " rb";
  return gbp(v);
}

export const pct = (v, d = 1) => fmt(v * 100, d) + "%";

export const sum = (arr, f) => arr.reduce((s, r) => s + f(r), 0);

export const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const WILAYAH = ["Semua", "Inggris", "Eropa (luar Inggris)", "Luar Eropa"];

// Axis ticks: shortest honest form (£0, £500 rb, £1 jt, £1,5 jt).
export function axisMoney(v) {
  if (v === 0) return "£0";
  if (Math.abs(v) >= 1e6) return "£" + fmt(v / 1e6, v % 1e6 === 0 ? 0 : 1) + " jt";
  return "£" + fmt(v / 1e3, 0) + " rb";
}

// "naik 1,4%" / "turun 4,6%" — words, not arrows.
export const change = (cur, prev, d = 1) =>
  prev > 0 ? `${cur >= prev ? "naik" : "turun"} ${pct(Math.abs(cur / prev - 1), d)}` : "belum ada di 2010";

// "2011-11-01" -> "1 Nov 2011"
export const tanggal = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};
