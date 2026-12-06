import { useState } from "react";
import BundleTable from "@/components/tables/BundleTable.jsx";
import Disclosure from "@/components/ui/Disclosure.jsx";
import SearchField from "@/components/ui/SearchField.jsx";
import SectionTitle from "@/components/ui/SectionTitle.jsx";
import ShowMoreToggle from "@/components/ui/ShowMoreToggle.jsx";
import { searchBundles, TOP_N, visibleBundles } from "@/data/bundles.js";

// All product pairs with a search box; top 10 first, everything on request or while searching.
export default function BundleFinder({ bundles }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const term = q.trim();
  const found = searchBundles(bundles, q);
  const rows = visibleBundles(found, { searching: Boolean(term), showAll: all });

  return (
    <section aria-labelledby="pasangan" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionTitle id="pasangan">{bundles.length} pasangan produk yang paling sering dibeli bersama</SectionTitle>
        <SearchField label="Cari produk" value={q} onChange={setQ} placeholder="Contoh: Regency" />
      </div>
      <p className="m-0 mt-2 text-small text-muted" aria-live="polite">
        {term ? `Menampilkan ${found.length} dari ${bundles.length} pasangan yang memuat "${term}".` : "Urutan dari pasangan yang paling sering dibeli bersama."}
      </p>

      {rows.length === 0 ? (
        <p className="mt-6 max-w-[60ch]">Tidak ada pasangan yang memuat "{term}". Coba sebagian nama produk, misalnya "Regency" atau "Jumbo Bag".</p>
      ) : (
        <BundleTable rows={rows} />
      )}

      {!term && bundles.length > TOP_N && (
        <ShowMoreToggle expanded={all} onToggle={() => setAll((v) => !v)} total={bundles.length} top={TOP_N} noun="pasangan" />
      )}

      <Disclosure summary="Cara membaca tabel ini" className="mt-4">
          "8 dari 10" berarti dari setiap 10 pesanan yang berisi produk pertama, sekitar 8 juga berisi produk kedua.
          Kekuatan membandingkan dengan kalau dua produk dibeli secara acak: <b>Sangat kuat</b> berarti lebih dari 20 kali
          lebih sering dibeli bersama, <b>Kuat</b> berarti 5 sampai 20 kali lebih sering. Pasangan dengan produk yang
          sama-sama laris (misalnya Jumbo Bag Red Retrospot) cenderung "Kuat" saja, karena produk itu memang dibeli banyak orang.
      </Disclosure>
    </section>
  );
}
