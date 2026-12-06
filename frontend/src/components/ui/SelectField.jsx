// Native select with a visible label. optionLabel lets the first option read differently ("Semua kategori").
export default function SelectField({ label, value, onChange, options, optionLabel = (o) => o }) {
  return (
    <label className="flex flex-col">
      <span className="mb-1 text-small text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
              className="min-h-9 cursor-pointer rounded-control border border-rule bg-ground px-2 text-small text-ink hover:border-muted">
        {options.map((o) => <option key={o} value={o}>{optionLabel(o)}</option>)}
      </select>
    </label>
  );
}
