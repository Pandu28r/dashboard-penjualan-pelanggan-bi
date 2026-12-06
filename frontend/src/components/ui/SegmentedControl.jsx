// A row of mutually exclusive buttons (aria-pressed) under one visible legend.
export default function SegmentedControl({ legend, options, value, onChange }) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1 p-0 text-small text-muted">{legend}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}
                  className={`min-h-9 cursor-pointer rounded-control border px-3 text-small ${value === o
                    ? "border-base bg-base font-semibold text-ground"
                    : "border-rule bg-ground text-ink hover:border-muted"}`}>
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
