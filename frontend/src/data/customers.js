// Customer selectors: the five customer groups and quarter-to-quarter return rate.
import { targetStatus } from "@/lib/status.js";

const QUARTER = { K1: "Jan–Mar", K2: "Apr–Jun", K3: "Jul–Sep", K4: "Okt–Des" };

export const groupTotals = (groups) => ({
  n: groups.reduce((s, g) => s + g.n, 0),
  rev: groups.reduce((s, g) => s + g.rev, 0),
});

export const findGroup = (groups, name) => groups.find((g) => g.grp === name);

// "2011 K1" -> label "Jan–Mar 2011", tick "Jan–Mar|2011" (two-line axis label).
export const retentionRows = (retention) => retention.map((r) => {
  const [y, k] = r.q.split(" ");
  return { ...r, label: `${QUARTER[k]} ${y}`, tick: `${QUARTER[k]}|${y}` };
});

export const worstIndex = (rows) => rows.reduce((wi, r, i, a) => (r.kembali < a[wi].kembali ? i : wi), 0);

// Target "out of 100" for the return rate, from the same +10% rule as the report.
export const retentionTarget = (headline) => Math.round(targetStatus(headline.back[0], headline.back[1]).target * 100);
