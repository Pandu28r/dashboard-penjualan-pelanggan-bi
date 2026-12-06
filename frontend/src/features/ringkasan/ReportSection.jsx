import Rapor from "@/components/tables/Rapor.jsx";
import Disclosure from "@/components/ui/Disclosure.jsx";
import SectionTitle from "@/components/ui/SectionTitle.jsx";
import data from "@/data/data.json";
import { countStatus, reportRows } from "@/data/report.js";

const rows = reportRows(data.headline);
const counts = countStatus(rows);

// "Rapor target 2011": the six indicators, a one-line tally, and how to read the meter.
export default function ReportSection() {
  return (
    <section aria-labelledby="rapor" className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <SectionTitle id="rapor">Rapor target 2011</SectionTitle>
        <p className="m-0 text-small text-muted">
          {counts.ok} tercapai, {counts.near} hampir, {counts.bad} belum dari {rows.length} indikator. Perbandingan Januari–November.
        </p>
      </div>
      <div className="mt-4"><Rapor rows={rows} /></div>
      <Disclosure summary="Cara membaca rapor" className="mt-3">
          Target setiap indikator adalah naik 10% dari 2010 (untuk pesanan dibatalkan: turun 10%). Kolom capaian
          membandingkan nilai 2011 dengan target: garis hitam tebal adalah target (100%), garis tipis adalah batas 90%.
          <b> Tercapai</b> berarti target terpenuhi, <b>Hampir</b> berarti sudah mencapai 90% dari target,
          <b> Belum</b> berarti di bawah 90%.
      </Disclosure>
    </section>
  );
}
