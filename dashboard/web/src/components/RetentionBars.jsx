import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt } from "../lib/format.js";
import { AXIS_TICK, T } from "../lib/tokens.js";

// How many of every 100 customers of the previous quarter bought again. Worst quarter in the emphasis color;
// only the worst and the latest bar carry a value label; the target line is labeled directly.
function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-control border border-rule bg-ground px-3 py-2 text-small">
      <p className="m-0 font-semibold">{d.label}</p>
      <p className="m-0">{fmt(d.kembali)} dari 100 pelanggan kembali belanja</p>
      <p className="m-0 text-muted">{fmt(d.S)} pelanggan kuartal sebelumnya, {fmt(d.lost)} tidak kembali</p>
    </div>
  );
}

export default function RetentionBars({ data, target, worst }) {
  const last = data.length - 1;
  const valueLabel = ({ x, y, width, index, value }) =>
    index === last || index === worst ? (
      <text x={x + width / 2} y={y - 6} textAnchor="middle" fill={T.ink} fontSize={13} fontWeight={700}
            stroke="#fff" strokeWidth={4} paintOrder="stroke">{fmt(value)}</text>
    ) : null;
  // Two-line tick (quarter, then year) so six labels fit on a phone.
  const tick = ({ x, y, payload }) => {
    const [q, yr] = payload.value.split("|");
    return (
      <text x={x} y={y + 14} textAnchor="middle" fill={T.muted} fontSize={13}>
        <tspan x={x}>{q}</tspan><tspan x={x} dy={16}>{yr}</tspan>
      </text>
    );
  };
  return (
    <ResponsiveContainer width="100%" height={290}>
      <BarChart data={data} margin={{ top: 24, right: 16, bottom: 0, left: 0 }} barCategoryGap="30%">
        <CartesianGrid vertical={false} stroke={T.rule} />
        <XAxis dataKey="tick" tick={tick} tickLine={false} axisLine={{ stroke: T.rule }} interval={0} height={44} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS_TICK} tickLine={false} axisLine={false} width={36} />
        <Tooltip content={<Tip />} cursor={{ fill: T.panel }} isAnimationActive={false} />
        <ReferenceLine y={target} stroke={T.ink} strokeWidth={1.5}
                       label={{ value: `Target ${fmt(target)}`, position: "insideTopLeft", fill: T.ink, fontSize: 13, fontWeight: 600, dy: -16 }} />
        <Bar dataKey="kembali" maxBarSize={44} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={d.q} fill={i === worst ? T.emphasis : T.base} />)}
          <LabelList dataKey="kembali" content={valueLabel} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
