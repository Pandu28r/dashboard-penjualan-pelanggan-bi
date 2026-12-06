import PageHeader from "@/components/layout/PageHeader.jsx";
import data from "@/data/data.json";
import BundleFinder from "@/features/paket/BundleFinder.jsx";
import { fmt } from "@/lib/format.js";

const top = data.bundles[0];

export default function Paket() {
  return (
    <article>
      <PageHeader title={`${top.of10} dari 10 pembeli ${top.a} juga membeli ${top.b}: pasangan seperti ini siap dijual sebagai paket.`}>
        Dihitung dari {fmt(data.basketOrders)} pesanan pelanggan Inggris tahun 2011. Pasangan terkuat hampir selalu berada
        dalam satu seri produk, jadi cocok untuk paket hemat, penempatan berdampingan di katalog, atau saran
        "pelanggan juga membeli" saat pesanan dibuat.
      </PageHeader>

      <BundleFinder bundles={data.bundles} />
    </article>
  );
}
