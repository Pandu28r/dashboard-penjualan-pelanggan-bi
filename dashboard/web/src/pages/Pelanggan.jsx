import data from "../data.json";
import ChartFrame from "../components/ChartFrame.jsx";
import ContactTable from "../components/ContactTable.jsx";
import GroupTable from "../components/GroupTable.jsx";
import RetentionBars from "../components/RetentionBars.jsx";
import ShareBars from "../components/ShareBars.jsx";
import { fmt, jt, pct } from "../lib/format.js";
import { targetStatus } from "../lib/status.js";

const QUARTER = { K1: "Jan–Mar", K2: "Apr–Jun", K3: "Jul–Sep", K4: "Okt–Des" };
const G = data.groups.Semua;
const best = G.find((g) => g.grp === "Pelanggan Terbaik");
const nTot = G.reduce((s, g) => s + g.n, 0);
const rTot = G.reduce((s, g) => s + g.rev, 0);
const atRisk = G.find((g) => g.grp === "Berisiko Hilang");

const RET = data.retention.map((r) => {
  const [y, k] = r.q.split(" ");
  return { ...r, label: `${QUARTER[k]} ${y}`, tick: `${QUARTER[k]}|${y}` };
});
const worst = RET.reduce((wi, r, i, a) => (r.kembali < a[wi].kembali ? i : wi), 0);
const retTarget = Math.round(targetStatus(data.headline.back[0], data.headline.back[1]).target * 100);

export default function Pelanggan() {
  const total = data.contactTotal.Semua;
  return (
    <article>
      <h2 className="m-0 max-w-[36ch] text-balance conclusion font-bold">
        {fmt(total.n)} pelanggan bernilai perlu dihubungi minggu ini: mereka sudah lebih lama tidak belanja dibanding kebiasaannya sendiri.
      </h2>
      <p className="mb-0 mt-4 max-w-[70ch] text-muted">
        Total belanja mereka selama ini {jt(total.rev, 2)}. Setiap pelanggan di daftar punya jeda belanja
        sedikitnya 1,5 kali lebih lama dari biasanya, dan terakhir belanja 1 sampai 6 bulan lalu.
      </p>

      <section aria-labelledby="kontak" className="mt-10">
        <h3 id="kontak" className="m-0 mb-4 text-title font-bold">Pelanggan yang perlu dihubungi</h3>
        <ContactTable rows={data.contactsAll} />
      </section>

      <section className="mt-16">
        <ChartFrame
          title={`${pct(best.n / nTot, 0)} pelanggan terbaik menghasilkan ${pct(best.rev / rTot, 0)} penjualan`}
          sub={`Porsi jumlah pelanggan dibanding porsi total belanja, per kelompok. Pelanggan dikelompokkan dari kapan terakhir belanja, seberapa sering, dan berapa total belanjanya. ${fmt(atRisk.n)} pelanggan berisiko hilang; belanja mereka selama ini ${jt(atRisk.rev, 2)}.`}
        >
          <ShareBars groups={G} />
        </ChartFrame>
        <div className="mt-6"><GroupTable groups={G} info={data.groupInfo} /></div>
      </section>

      <section className="mt-16">
        <ChartFrame
          title={`Kuartal ${RET[worst].label} paling buruk: hanya ${fmt(RET[worst].kembali)} dari 100 pelanggan kembali belanja`}
          sub={`Dari 100 pelanggan yang belanja di kuartal sebelumnya, berapa yang belanja lagi di kuartal ini. Target rata-rata 2011: ${retTarget} dari 100.`}
          table={{
            head: ["Kuartal", "Kembali belanja (dari 100)", "Pelanggan kuartal sebelumnya", "Tidak kembali"],
            numeric: [false, true, true, true],
            rows: RET.map((r) => [r.label, fmt(r.kembali), fmt(r.S), fmt(r.lost)]),
          }}
        >
          <RetentionBars data={RET} target={retTarget} worst={worst} />
        </ChartFrame>
      </section>
    </article>
  );
}
