import Button from "@/components/ui/Button.jsx";
import SegmentedControl from "@/components/ui/SegmentedControl.jsx";
import SelectField from "@/components/ui/SelectField.jsx";

// One filter row that scopes every chart on the page. Sticky on wide screens only (on phones it would eat the screen).
export default function FilterBar({ area, setArea, areas, cat, setCat, cats, onReset, summary }) {
  const dirty = area !== areas[0] || cat !== cats[0];
  return (
    <div className="z-[5] -mx-4 border-y border-rule bg-panel px-4 py-3 md:sticky md:top-0 md:-mx-6 md:px-6">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <SegmentedControl legend="Wilayah" options={areas} value={area} onChange={setArea} />
        <SelectField label="Kategori produk" value={cat} onChange={setCat} options={cats}
                     optionLabel={(c) => (c === cats[0] ? "Semua kategori" : c)} />
        {dirty && <Button variant="linkSmall" onClick={onReset}>Tampilkan semua lagi</Button>}
      </div>
      <p className="m-0 mt-2 text-small text-muted" aria-live="polite">{summary}</p>
    </div>
  );
}
