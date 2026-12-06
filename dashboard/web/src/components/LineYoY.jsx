import { CartesianGrid, LabelList, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_TICK, T } from "../lib/tokens.js";
import { axisMoney, change, jt } from "../lib/format.js";

// Emphasis form: current year in base blue, previous year in context gray. Both solid 2px.
// Only the current year's last point gets a value label (the two November values sit too close to label both).
function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-control border border-rule bg-ground px-3 py-2 text-small shadow-none">
      <p className="m-0 font-semibold">{label}</p>
      <p className="m-0">2011: {jt(p.cur, 2)}</p>
      <p className="m-0 text-muted">2010: {jt(p.prev, 2)}</p>
      {p.prev > 0 && <p className="m-0 text-muted">{change(p.cur, p.prev)}</p>}
    </div>
  );
}

export default function LineYoY({ data, band, height = 300 }) {
  const last = data.length - 1;
  const endLabel = ({ x, y, index, value }) =>
    index === last ? (
      <text x={x + 10} y={y} dy={4} fill={T.ink} fontSize={13} fontWeight={700}>{jt(value, 2)}</text>
    ) : null;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 24, right: 76, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={T.rule} />
        {band && (
          <ReferenceArea x1={band[0]} x2={band[1]} fill={T.panel} fillOpacity={1} ifOverflow="extendDomain"
                         label={{ value: band[2], position: "insideTop", fill: T.muted, fontSize: 13, dy: -20 }} />
        )}
        <XAxis dataKey="m" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: T.rule }} interval="preserveStartEnd" minTickGap={6} />
        <YAxis tick={AXIS_TICK} tickFormatter={axisMoney} tickLine={false} axisLine={false} width={64} />
        <Tooltip content={<Tip />} cursor={{ stroke: T.muted, strokeWidth: 1 }} isAnimationActive={false} />
        <Line dataKey="prev" stroke={T.context} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
        <Line dataKey="cur" stroke={T.base} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false}>
          <LabelList dataKey="cur" content={endLabel} />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}
