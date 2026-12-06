import Meter from "@/components/charts/Meter.jsx";
import ResponsiveTable from "@/components/tables/ResponsiveTable.jsx";
import StatusMark from "@/components/ui/StatusMark.jsx";

// "Rapor target": one row per indicator.
// rows: [{ name, note, prev, target, cur, change, status }] — values already formatted.
const meterLabel = (r) => `Capaian ${Math.round(r.status.progress * 100)}% dari target`;

const COLUMNS = [
  { header: "Indikator", rowHeader: true, className: "font-semibold", cell: (r) => (
    <>
      {r.name}
      {r.note && <span className="block text-small font-normal text-muted">{r.note}</span>}
    </>
  ) },
  { header: "2010", right: true, className: "tabular-nums text-muted", cell: (r) => r.prev },
  { header: "Target 2011", right: true, className: "tabular-nums text-muted", cell: (r) => r.target },
  { header: "2011", right: true, pad: "pr-6", className: "tabular-nums", cell: (r) => (
    <>
      <span className="font-bold">{r.cur}</span>
      <span className="block text-small text-muted">{r.change} dari 2010</span>
    </>
  ) },
  { header: "Capaian terhadap target", pad: "pr-6", headClass: "w-[26%]", cell: (r) => <Meter progress={r.status.progress} label={meterLabel(r)} /> },
  { header: "Keterangan", pad: "", cell: (r) => <StatusMark status={r.status} /> },
];

function RaporItem({ r }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="m-0 font-semibold">{r.name}</p>
          {r.note && <p className="m-0 text-small text-muted">{r.note}</p>}
        </div>
        <StatusMark status={r.status} />
      </div>
      <p className="m-0 mt-1">
        <span className="font-bold">{r.cur}</span>{" "}
        <span className="text-small text-muted">{r.change} dari 2010 ({r.prev}). Target {r.target}.</span>
      </p>
      <div className="mt-2"><Meter progress={r.status.progress} label={meterLabel(r)} /></div>
    </>
  );
}

export default function Rapor({ rows }) {
  return <ResponsiveTable rows={rows} rowKey={(r) => r.name} columns={COLUMNS} align="align-middle" item={(r) => <RaporItem r={r} />} />;
}
