import PageHeader from "@/components/layout/PageHeader.jsx";
import data from "@/data/data.json";
import ContactSection from "@/features/pelanggan/ContactSection.jsx";
import CustomerGroups from "@/features/pelanggan/CustomerGroups.jsx";
import RetentionSection from "@/features/pelanggan/RetentionSection.jsx";
import { fmt, jt } from "@/lib/format.js";

const total = data.contactTotal.Semua;

export default function Pelanggan() {
  return (
    <article>
      <PageHeader title={`${fmt(total.n)} pelanggan bernilai perlu dihubungi minggu ini: mereka sudah lebih lama tidak belanja dibanding kebiasaannya sendiri.`}>
        Total belanja mereka selama ini {jt(total.rev, 2)}. Setiap pelanggan di daftar punya jeda belanja
        sedikitnya 1,5 kali lebih lama dari biasanya, dan terakhir belanja 1 sampai 6 bulan lalu.
      </PageHeader>

      <ContactSection rows={data.contactsAll} />
      <CustomerGroups groups={data.groups.Semua} info={data.groupInfo} />
      <RetentionSection retention={data.retention} headline={data.headline} />
    </article>
  );
}
