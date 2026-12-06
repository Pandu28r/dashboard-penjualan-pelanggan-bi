import ContactTable from "@/components/tables/ContactTable.jsx";
import SectionTitle from "@/components/ui/SectionTitle.jsx";

export default function ContactSection({ rows }) {
  return (
    <section aria-labelledby="kontak" className="mt-10">
      <SectionTitle id="kontak" className="mb-4">Pelanggan yang perlu dihubungi</SectionTitle>
      <ContactTable rows={rows} />
    </section>
  );
}
