// One filter row that scopes every chart on the page. Sticky on wide screens only (on phones it would eat the screen).
export default function FilterBar({ area, setArea, areas, cat, setCat, cats, onReset, summary }) {
  const dirty = area !== areas[0] || cat !== cats[0];
  return (
    <div className="z-[5] -mx-4 border-y border-rule bg-panel px-4 py-3 md:sticky md:top-0 md:-mx-6 md:px-6">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1 p-0 text-small text-muted">Wilayah</legend>
          <div className="flex flex-wrap gap-1">
            {areas.map((a) => (
              <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(a)}
                      className={`min-h-9 cursor-pointer rounded-control border px-3 text-small ${area === a
                        ? "border-base bg-base font-semibold text-ground"
                        : "border-rule bg-ground text-ink hover:border-muted"}`}>
                {a}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col">
          <span className="mb-1 text-small text-muted">Kategori produk</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}
                  className="min-h-9 cursor-pointer rounded-control border border-rule bg-ground px-2 text-small text-ink hover:border-muted">
            {cats.map((c) => <option key={c} value={c}>{c === cats[0] ? "Semua kategori" : c}</option>)}
          </select>
        </label>
        {dirty && (
          <button type="button" onClick={onReset}
                  className="min-h-9 cursor-pointer border-0 bg-transparent px-0 text-small font-semibold text-base underline underline-offset-2">
            Tampilkan semua lagi
          </button>
        )}
      </div>
      <p className="m-0 mt-2 text-small text-muted" aria-live="polite">{summary}</p>
    </div>
  );
}
