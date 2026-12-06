// Table twins for charts ("Lihat sebagai tabel"): same values as the chart, read exactly.
import { change, gbp } from "@/lib/format.js";

// Monthly 2010 vs 2011.
export const trendTable = (rows) => ({
  head: ["Bulan", "2010", "2011", "Perubahan"],
  numeric: [false, true, true, true],
  rows: rows.map((r) => [r.m, gbp(r.prev), gbp(r.cur), change(r.cur, r.prev)]),
});

// Ranked items (products, countries) Jan-Nov 2010 vs 2011.
export const rankTable = (rows) => ({
  head: ["Nama", "Jan–Nov 2010", "Jan–Nov 2011", "Perubahan"],
  numeric: [false, true, true, true],
  rows: rows.map((r) => [r.name, gbp(r.prev), gbp(r.rev), change(r.rev, r.prev)]),
});
