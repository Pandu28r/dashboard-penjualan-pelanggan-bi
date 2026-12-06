// Target status: target = previous year +10% (or -10% when lower is better).
// Tercapai: target met. Hampir: reached 90% of the target. Belum: below that.
// `progress` is the same measure the meter draws, so the bar and the label can never disagree:
//   higher is better -> current / target ; lower is better -> target / current.
export const TARGET_RATE = 0.1;
export const NEAR = 0.9;

export function targetStatus(cur, prev, lowerBetter = false) {
  const target = lowerBetter ? prev * (1 - TARGET_RATE) : prev * (1 + TARGET_RATE);
  const progress = lowerBetter ? target / cur : cur / target;
  const key = progress >= 1 ? "ok" : progress >= NEAR ? "near" : "bad";
  const label = { ok: "Tercapai", near: "Hampir", bad: "Belum" }[key];
  return { key, label, target, progress };
}
