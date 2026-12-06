// Achievement meter: bar = progress (value / target), scale 0-110%, ticks at 90% (Hampir) and 100% (target).
// Neutral blue fill on purpose: the status color lives only in the Keterangan column next to it.
const MAX = 1.1;
const at = (v) => `${(Math.min(v, MAX) / MAX) * 100}%`;

export default function Meter({ progress, label }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-2.5 min-w-24 flex-1 rounded-full bg-panel" role="img" aria-label={label}>
        <div className="absolute inset-y-0 left-0 rounded-full bg-base" style={{ width: at(progress) }} />
        <div className="absolute -inset-y-1 w-px bg-muted/50" style={{ left: at(0.9) }} />
        <div className="absolute -inset-y-1.5 w-0.5 bg-ink" style={{ left: at(1) }} />
      </div>
      <span className="w-10 text-right text-small tabular-nums">{Math.round(progress * 100)}%</span>
    </div>
  );
}
