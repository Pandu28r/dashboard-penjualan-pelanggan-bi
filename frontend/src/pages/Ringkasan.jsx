import PageHeader from "@/components/layout/PageHeader.jsx";
import data from "@/data/data.json";
import { monthlyTrend } from "@/data/sales.js";
import ReportSection from "@/features/ringkasan/ReportSection.jsx";
import SeasonTrend from "@/features/ringkasan/SeasonTrend.jsx";
import WeeklyActions from "@/features/ringkasan/WeeklyActions.jsx";
import { change, fmt, jt } from "@/lib/format.js";
import { targetStatus } from "@/lib/status.js";

const H = data.headline;
const trend = monthlyTrend(data.cube);
const met = targetStatus(H.rev[0], H.rev[1]).key === "ok";
const growth = H.rev[0] / H.rev[1] - 1;

export default function Ringkasan() {
  return (
    <article>
      <PageHeader title={<>Target naik 10% {met ? "tercapai" : "belum tercapai"}: penjualan Jan–Nov 2011 {jt(H.rev[0], 2)}, {growth < 0.1 ? "hanya " : ""}{change(H.rev[0], H.rev[1])} dari 2010.</>}>
        Kenaikan datang dari nilai belanja per pesanan yang lebih besar ({change(H.aov[0], H.aov[1])}),
        bukan dari pesanan yang lebih banyak: jumlah pesanan {change(H.orders[0], H.orders[1])}, dan pelanggan
        yang kembali belanja turun dari {fmt(H.back[1] * 100)} menjadi {fmt(H.back[0] * 100)} dari 100.
      </PageHeader>

      <ReportSection />

      <div className="mt-14 grid gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-12">
        <WeeklyActions monthly={trend.cur} className="md:order-2" />
        <div className="md:order-1"><SeasonTrend trend={trend} /></div>
      </div>
    </article>
  );
}
