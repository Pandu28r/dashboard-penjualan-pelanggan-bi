import { useState } from "react";
import data from "../data.json";
import TenBoxes from "../components/TenBoxes.jsx";
import { fmt } from "../lib/format.js";

const ALL = data.bundles;
const top = ALL[0];
const SHOW = 10;

export default function Paket() {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const [all, setAll] = useState(false);
  const found = term ? ALL.filter((b) => (b.a + " " + b.b).toLowerCase().includes(term)) : ALL;
  const rows = term || all ? found : found.slice(0, SHOW);

  return (
    <article>
      <h2 className="m-0 max-w-[36ch] text-balance conclusion font-bold">
        {top.of10} dari 10 pembeli {top.a} juga membeli {top.b}: pasangan seperti ini siap dijual sebagai paket.
      </h2>
      <p className="mb-0 mt-4 max-w-[70ch] text-muted">
        Dihitung dari {fmt(data.basketOrders)} pesanan pelanggan Inggris tahun 2011. Pasangan terkuat hampir selalu berada
        dalam satu seri produk, jadi cocok untuk paket hemat, penempatan berdampingan di katalog, atau saran
        "pelanggan juga membeli" saat pesanan dibuat.
      </p>

      <section aria-labelledby="pasangan" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 id="pasangan" className="m-0 text-title font-bold">{ALL.length} pasangan produk yang paling sering dibeli bersama</h3>
          <label className="flex flex-col">
            <span className="mb-1 text-small text-muted">Cari produk</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Contoh: Regency"
                   className="min-h-10 w-64 max-w-full rounded-control border border-rule bg-ground px-3 text-body text-ink placeholder:text-muted hover:border-muted" />
          </label>
        </div>
        <p className="m-0 mt-2 text-small text-muted" aria-live="polite">
          {term ? `Menampilkan ${found.length} dari ${ALL.length} pasangan yang memuat "${q.trim()}".` : "Urutan dari pasangan yang paling sering dibeli bersama."}
        </p>

        {rows.length === 0 ? (
          <p className="mt-6 max-w-[60ch]">Tidak ada pasangan yang memuat "{q.trim()}". Coba sebagian nama produk, misalnya "Regency" atau "Jumbo Bag".</p>
        ) : (
          <>
            <table className="mt-4 hidden w-full border-collapse text-body md:table">
              <thead>
                <tr className="border-b-2 border-ink text-left text-small text-muted">
                  <th scope="col" className="py-2 pr-4 font-semibold">Jika pelanggan membeli</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Tawarkan juga</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Dari 10 pembeli</th>
                  <th scope="col" className="py-2 pr-4 text-right font-semibold">Pesanan berisi keduanya</th>
                  <th scope="col" className="py-2 font-semibold">Kekuatan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.a + b.b} className="border-b border-rule align-top">
                    <th scope="row" className="py-3 pr-4 text-left font-semibold">{b.a}</th>
                    <td className="py-3 pr-4">{b.b}</td>
                    <td className="py-3 pr-4">
                      <span className="flex items-center gap-2.5"><TenBoxes filled={b.of10} /><span className="tabular-nums">{b.of10} dari 10</span></span>
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{fmt(b.orders)}</td>
                    <td className="py-3">{b.strength}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="m-0 mt-4 list-none border-t-2 border-ink p-0 md:hidden">
              {rows.map((b) => (
                <li key={b.a + b.b} className="border-b border-rule py-3">
                  <p className="m-0 text-small text-muted">Jika pelanggan membeli</p>
                  <p className="m-0 font-semibold">{b.a}</p>
                  <p className="m-0 mt-2 text-small text-muted">Tawarkan juga</p>
                  <p className="m-0">{b.b}</p>
                  <p className="m-0 mt-2 flex items-center gap-2.5"><TenBoxes filled={b.of10} /><span>{b.of10} dari 10 pembeli juga membelinya</span></p>
                  <p className="m-0 mt-1 text-small text-muted">{fmt(b.orders)} pesanan berisi keduanya. Kekuatan: {b.strength}.</p>
                </li>
              ))}
            </ul>
          </>
        )}

        {!term && ALL.length > SHOW && (
          <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all}
                  className="mt-3 min-h-10 cursor-pointer border-0 bg-transparent px-0 text-body font-semibold text-base underline underline-offset-2">
            {all ? "Tampilkan 10 teratas saja" : `Tampilkan semua ${ALL.length} pasangan`}
          </button>
        )}

        <details className="mt-4 max-w-[70ch] text-small text-muted">
          <summary className="cursor-pointer text-ink">Cara membaca tabel ini</summary>
          <p className="mb-0 mt-2">
            "8 dari 10" berarti dari setiap 10 pesanan yang berisi produk pertama, sekitar 8 juga berisi produk kedua.
            Kekuatan membandingkan dengan kalau dua produk dibeli secara acak: <b>Sangat kuat</b> berarti lebih dari 20 kali
            lebih sering dibeli bersama, <b>Kuat</b> berarti 5 sampai 20 kali lebih sering. Pasangan dengan produk yang
            sama-sama laris (misalnya Jumbo Bag Red Retrospot) cenderung "Kuat" saja, karena produk itu memang dibeli banyak orang.
          </p>
        </details>
      </section>
    </article>
  );
}
