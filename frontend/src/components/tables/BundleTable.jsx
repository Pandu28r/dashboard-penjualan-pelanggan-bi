import TenBoxes from "@/components/charts/TenBoxes.jsx";
import ResponsiveTable from "@/components/tables/ResponsiveTable.jsx";
import { fmt } from "@/lib/format.js";

// Product pairs bought together, read as "if a customer buys A, offer B too".
const COLUMNS = [
  { header: "Jika pelanggan membeli", rowHeader: true, className: "font-semibold", cell: (b) => b.a },
  { header: "Tawarkan juga", cell: (b) => b.b },
  { header: "Dari 10 pembeli", cell: (b) => (
    <span className="flex items-center gap-2.5"><TenBoxes filled={b.of10} /><span className="tabular-nums">{b.of10} dari 10</span></span>
  ) },
  { header: "Pesanan berisi keduanya", right: true, className: "tabular-nums", cell: (b) => fmt(b.orders) },
  { header: "Kekuatan", pad: "", cell: (b) => b.strength },
];

function BundleItem({ b }) {
  return (
    <>
      <p className="m-0 text-small text-muted">Jika pelanggan membeli</p>
      <p className="m-0 font-semibold">{b.a}</p>
      <p className="m-0 mt-2 text-small text-muted">Tawarkan juga</p>
      <p className="m-0">{b.b}</p>
      <p className="m-0 mt-2 flex items-center gap-2.5"><TenBoxes filled={b.of10} /><span>{b.of10} dari 10 pembeli juga membelinya</span></p>
      <p className="m-0 mt-1 text-small text-muted">{fmt(b.orders)} pesanan berisi keduanya. Kekuatan: {b.strength}.</p>
    </>
  );
}

export default function BundleTable({ rows }) {
  return <ResponsiveTable rows={rows} rowKey={(b) => b.a + b.b} columns={COLUMNS} className="mt-4" item={(b) => <BundleItem b={b} />} />;
}
