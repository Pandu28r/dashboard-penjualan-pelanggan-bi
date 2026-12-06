// Status is always glyph + word + tinted background, never color alone.
const GLYPH = {
  ok: <path d="M3 8.5l3.2 3.2L13 4.8" />,
  near: <path d="M8 3.5v5.5M8 12v.01" />,
  bad: <path d="M4 4l8 8M12 4l-8 8" />,
};
const STYLE = {
  ok: "bg-ok-tint text-ok-ink",
  near: "bg-near-tint text-near-ink",
  bad: "bg-bad-tint text-bad-ink",
};

export default function StatusMark({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-small font-semibold ${STYLE[status.key]}`}>
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"
           strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GLYPH[status.key]}</svg>
      {status.label}
    </span>
  );
}
