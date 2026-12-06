import { pct } from "../lib/format.js";
import { T } from "../lib/tokens.js";

// Two 100% bars on one scale: share of customers vs share of sales. Segments follow the group order
// (best -> longest inactive) on the one-hue ordinal ramp. A 2px surface gap separates segments (no stroke).
// A share label is printed only where the segment is wide enough; every value is in the table below.
const INK_ON = ["#fff", "#fff", "#fff", T.ink, T.ink]; // white or near-black, chosen by fill luminance

function Row({ name, parts, total }) {
  return (
    <div className="grid grid-cols-1 gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-3">
      <span className="text-small font-semibold">{name}</span>
      <div className="flex h-7 gap-0.5" role="img"
           aria-label={`${name}: ` + parts.map((p) => `${p.name} ${pct(p.v / total, 0)}`).join(", ")}>
        {parts.map((p, i) => {
          const share = p.v / total;
          return (
            <div key={p.name} title={`${p.name}: ${pct(share, 1)}`}
                 className="flex min-w-px items-center justify-start overflow-hidden rounded-[4px] pl-1.5 text-small font-semibold"
                 style={{ flexGrow: p.v, flexBasis: 0, background: T.ord[i], color: INK_ON[i] }}>
              {share >= 0.1 ? pct(share, 0) : ""}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ShareBars({ groups }) {
  const nTot = groups.reduce((s, g) => s + g.n, 0);
  const rTot = groups.reduce((s, g) => s + g.rev, 0);
  return (
    <div className="space-y-4">
      <Row name="Jumlah pelanggan" parts={groups.map((g) => ({ name: g.grp, v: g.n }))} total={nTot} />
      <Row name="Total belanja" parts={groups.map((g) => ({ name: g.grp, v: g.rev }))} total={rTot} />
    </div>
  );
}
