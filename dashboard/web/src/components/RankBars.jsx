// Ranked horizontal bars as an HTML list (long product names wrap instead of being cut off).
// One color per bar role: base, emphasis (the selected item), context (catch-all like "Lainnya").
// Each bar carries exactly one end label. Bars <= 16px thick, 4px rounded data end, square at the baseline.
const FILL = { base: "bg-base", emphasis: "bg-emphasis", context: "bg-context" };

export default function RankBars({ items, max }) {
  const top = max ?? Math.max(...items.map((i) => i.value), 1);
  return (
    <ol className="m-0 list-none space-y-2.5 p-0">
      {items.map((it) => (
        <li key={it.name} className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-center">
          <span className={`text-small leading-snug ${it.role === "emphasis" ? "font-bold" : ""}`}>{it.name}</span>
          <span className="flex items-center gap-2">
            {/* Bar length = share of (row width minus room for the label), so lengths stay proportional. */}
            <span className={`block h-4 shrink-0 rounded-r-[4px] ${FILL[it.role || "base"]}`}
                  style={{ flexBasis: `max(2px, calc((100% - 4.5rem) * ${Math.max(it.value, 0) / top}))` }} />
            <span className="shrink-0 text-small tabular-nums">{it.label}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
