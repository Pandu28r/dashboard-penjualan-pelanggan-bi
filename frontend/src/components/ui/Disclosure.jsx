// Collapsed "how to read this" note: native <details>, so it works with keyboard and screen readers as is.
export default function Disclosure({ summary, className = "", children }) {
  return (
    <details className={`max-w-[70ch] text-small text-muted ${className}`}>
      <summary className="cursor-pointer text-ink">{summary}</summary>
      <p className="mb-0 mt-2">{children}</p>
    </details>
  );
}
