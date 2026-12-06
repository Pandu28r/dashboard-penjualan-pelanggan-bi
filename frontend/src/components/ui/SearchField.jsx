// Search box with a visible label (the placeholder is only an example, never the label).
export default function SearchField({ label, value, onChange, placeholder }) {
  return (
    <label className="flex flex-col">
      <span className="mb-1 text-small text-muted">{label}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
             className="min-h-10 w-64 max-w-full rounded-control border border-rule bg-ground px-3 text-body text-ink placeholder:text-muted hover:border-muted" />
    </label>
  );
}
