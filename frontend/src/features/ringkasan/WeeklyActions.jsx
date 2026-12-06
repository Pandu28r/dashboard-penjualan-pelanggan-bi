import data from "@/data/data.json";
import { seasonShare } from "@/data/sales.js";
import { ActionItem, ActionPanel } from "@/features/ringkasan/ActionPanel.jsx";
import { fmt, jt, pct } from "@/lib/format.js";

// The three actions that follow from the numbers, each linked to the page with the details.
export default function WeeklyActions({ monthly, className }) {
  const contact = data.contactTotal.Semua;
  const b0 = data.bundles[0];
  return (
    <ActionPanel title="Kerjakan minggu ini" className={className}>
      <ActionItem lead={`Hubungi ${fmt(contact.n)} pelanggan bernilai`} href="#/pelanggan" linkLabel="Buka daftar pelanggan">
        yang sudah lebih lama tidak belanja dibanding kebiasaannya. Total belanja mereka selama ini {jt(contact.rev, 2)}.
      </ActionItem>
      <ActionItem lead={`Jual ${b0.a} dan ${b0.b} sebagai satu paket.`} href="#/paket" linkLabel="Lihat semua pasangan produk">
        {b0.of10} dari 10 pembeli yang satu juga membeli yang lain.
      </ActionItem>
      <ActionItem lead="Siapkan stok dan promosi mulai Agustus." href="#/penjualan" linkLabel="Lihat rincian penjualan">
        September sampai November menyumbang {pct(seasonShare(monthly), 0)} penjualan Jan–Nov 2011.
      </ActionItem>
    </ActionPanel>
  );
}
