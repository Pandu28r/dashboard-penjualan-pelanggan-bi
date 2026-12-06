// Key figures checked against direct DuckDB queries on the warehouse (mart.v_sales, mart.customer_rfm).
import { describe, expect, it } from "vitest";
import data from "@/data/data.json";
import { reportRows, countStatus } from "@/data/report.js";
import {
  ALL, categoryOptions, categoryShares, isSeasonal, monthlyTrend, scopeWords, seasonShare, totalSales2011, ukShare,
} from "@/data/sales.js";
import { findGroup, groupTotals, retentionRows, retentionTarget, worstIndex } from "@/data/customers.js";
import { searchBundles, TOP_N, visibleBundles } from "@/data/bundles.js";

describe("sales", () => {
  const t = monthlyTrend(data.cube);

  it("Jan-Nov 2011 total matches the warehouse (£8.568.706) and grows 1,4% on 2010", () => {
    expect(Math.round(t.total)).toBe(8568706);
    expect(Math.round(t.totalPrev)).toBe(8452383);
    expect(t.total / t.totalPrev - 1).toBeCloseTo(0.0138, 3);
    expect(totalSales2011(data.cube)).toBeCloseTo(t.total, 2);
  });

  it("covers exactly January-November and peaks in November 2011 (£1,46 jt)", () => {
    expect(t.rows).toHaveLength(11);
    expect(t.rows[0].m).toBe("Jan");
    expect(t.rows.at(-1).m).toBe("Nov");
    expect(t.best).toBe(10);
    expect(Math.round(t.cur[10] / 1e4)).toBe(146);
  });

  it("is seasonal: September-November is 41% of the year", () => {
    expect(isSeasonal(t.cur)).toBe(true);
    expect(Math.round(seasonShare(t.cur) * 100)).toBe(41);
  });

  it("UK is 83% of Jan-Nov 2011 sales", () => {
    expect(Math.round(ukShare(data.cube) * 100)).toBe(83);
  });

  it("category shares sum to 1, largest is Dapur & Makan (25%), Lainnya is last", () => {
    const { rows, top } = categoryShares(data.cube);
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1, 10);
    expect(top.name).toBe("Dapur & Makan");
    expect(Math.round(top.share * 100)).toBe(25);
    expect(rows.at(-1).name).toBe("Lainnya");
    expect(categoryOptions(data.categories)).not.toContain("Non-produk");
  });

  it("filters narrow the slice and the slices add up", () => {
    const areas = ["Inggris", "Eropa (luar Inggris)", "Luar Eropa"].map((area) => monthlyTrend(data.cube, { area }).total);
    expect(areas.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(t.total + 1);
    expect(monthlyTrend(data.cube, { area: "Eropa (luar Inggris)", cat: "Tas" }).total).toBeLessThan(areas[1]);
    expect(scopeWords(ALL, ALL)).toBe("semua wilayah");
    expect(scopeWords("Inggris", "Tas")).toBe("wilayah Inggris, kategori Tas");
  });
});

describe("report", () => {
  const rows = reportRows(data.headline);

  it("has six indicators: 1 met, 3 near, 2 not yet", () => {
    expect(rows).toHaveLength(6);
    expect(countStatus(rows)).toEqual({ ok: 1, near: 3, bad: 2 });
  });

  it("only cancelled orders met the target", () => {
    const met = rows.filter((r) => r.status.key === "ok").map((r) => r.name);
    expect(met).toEqual(["Pesanan dibatalkan"]);
  });

  it("returning customers: 61 -> 54 out of 100, target 67", () => {
    const back = rows.find((r) => r.name === "Pelanggan yang kembali belanja");
    expect(back.prev).toBe("61 dari 100");
    expect(back.cur).toBe("54 dari 100");
    expect(back.target).toBe("67 dari 100");
    expect(retentionTarget(data.headline)).toBe(67);
  });
});

describe("customers", () => {
  const G = data.groups.Semua;

  it("5.837 customers; the best 22% bring 69% of sales", () => {
    const tot = groupTotals(G);
    const best = findGroup(G, "Pelanggan Terbaik");
    expect(tot.n).toBe(5837);
    expect(Math.round((best.n / tot.n) * 100)).toBe(22);
    expect(Math.round((best.rev / tot.rev) * 100)).toBe(69);
    expect(findGroup(G, "Berisiko Hilang").n).toBe(816);
  });

  it("284 customers to contact", () => {
    expect(data.contactTotal.Semua.n).toBe(284);
    expect(data.contactsAll).toHaveLength(284);
  });

  it("worst quarter is Jan-Mar 2011 with 42 out of 100", () => {
    const ret = retentionRows(data.retention);
    const w = ret[worstIndex(ret)];
    expect(w.label).toBe("Jan–Mar 2011");
    expect(w.tick).toBe("Jan–Mar|2011");
    expect(Math.round(w.kembali)).toBe(42);
  });
});

describe("bundles", () => {
  it("24 pairs from 16.459 orders; top 10 shown until asked", () => {
    expect(data.bundles).toHaveLength(24);
    expect(data.basketOrders).toBe(16459);
    expect(visibleBundles(data.bundles, { searching: false, showAll: false })).toHaveLength(TOP_N);
    expect(visibleBundles(data.bundles, { searching: false, showAll: true })).toHaveLength(24);
  });

  it("search ignores case and surrounding spaces", () => {
    expect(searchBundles(data.bundles, "  REGENCY ")).toHaveLength(4);
    expect(searchBundles(data.bundles, "zzz")).toHaveLength(0);
    expect(searchBundles(data.bundles, "")).toBe(data.bundles);
  });
});
