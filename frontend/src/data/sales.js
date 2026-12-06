// Sales selectors. The whole sales story compares Jan-Nov 2011 with Jan-Nov 2010 (December 2011 only runs to the 9th).
import { BULAN, sum } from "@/lib/format.js";

export const ALL = "Semua";
export const MONTHS = BULAN.slice(0, 11);
export const janNov = (r) => r.month <= 11;
const OTHER = "Lainnya";
const NON_PRODUCT = "Non-produk";

export const categoryOptions = (categories) => [ALL, ...categories.filter((c) => c !== NON_PRODUCT)];

const inArea = (area) => (r) => area === ALL || r.wil === area;
const inCat = (cat) => (r) => cat === ALL || r.category === cat;

// Monthly sales for 2011 and 2010 within a region/category slice.
export function monthlyTrend(cube, { area = ALL, cat = ALL } = {}) {
  const scoped = cube.filter((r) => janNov(r) && inArea(area)(r) && inCat(cat)(r));
  const month = (y) => MONTHS.map((_, i) => sum(scoped.filter((r) => r.year === y && r.month === i + 1), (r) => r.rev));
  const cur = month(2011), prev = month(2010);
  return {
    cur, prev,
    rows: MONTHS.map((m, i) => ({ m, cur: cur[i], prev: prev[i] })),
    total: sum(cur, (v) => v),
    totalPrev: sum(prev, (v) => v),
    best: cur.indexOf(Math.max(...cur)),
  };
}

// Share of Jan-Nov sales that falls in September-November.
export const seasonShare = (cur) => (cur[8] + cur[9] + cur[10]) / sum(cur, (v) => v);

// A slice "peaks" in Sep-Nov when that average is at least 20% above the Jan-Aug average.
export const isSeasonal = (cur) => (cur[8] + cur[9] + cur[10]) / 3 > 1.2 * (sum(cur.slice(0, 8), (v) => v) / 8);

export const totalSales2011 = (cube) => sum(cube.filter((r) => janNov(r) && r.year === 2011), (r) => r.rev);

// UK share of 2011 sales within a category.
export const ukShare = (cube, cat = ALL) =>
  sum(cube.filter((r) => janNov(r) && r.year === 2011 && r.wil === "Inggris" && inCat(cat)(r)), (r) => r.rev)
  / sum(cube.filter((r) => janNov(r) && r.year === 2011 && inCat(cat)(r)), (r) => r.rev);

// 2011 sales per category within a region, largest first, "Lainnya" last.
export function categoryShares(cube, area = ALL) {
  const byCat = {};
  cube.filter((r) => janNov(r) && r.year === 2011 && inArea(area)(r) && r.category !== NON_PRODUCT)
    .forEach((r) => { byCat[r.category] = (byCat[r.category] || 0) + r.rev; });
  const total = sum(Object.values(byCat), (v) => v);
  const rows = Object.entries(byCat)
    .sort((a, b) => (a[0] === OTHER) - (b[0] === OTHER) || b[1] - a[1])
    .map(([name, rev]) => ({ name, rev, share: rev / total, isOther: name === OTHER }));
  return { rows, total, top: rows.find((r) => !r.isOther) };
}

export const rankingKey = (area, cat) => `${area}|${cat}`;

// "semua wilayah" / "wilayah Inggris, kategori Tas"
export const scopeWords = (area, cat) =>
  [area === ALL ? "semua wilayah" : `wilayah ${area}`, cat === ALL ? null : `kategori ${cat}`].filter(Boolean).join(", ");
