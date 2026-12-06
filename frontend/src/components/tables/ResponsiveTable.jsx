// One table, two layouts: a real <table> from md up, a stacked list on phones (same facts, read top to bottom).
// columns: [{ header, cell: (row) => node, right?, rowHeader?, pad? = "pr-4", headClass?, className? }]
//   right      numeric column: right-aligned header and cell
//   rowHeader  the cell is a <th scope="row"> (the row's name)
//   pad        right padding; the last column usually passes "" (no gap needed at the table edge)
// item: (row) => node, the phone version of one row.
export default function ResponsiveTable({ rows, rowKey, columns, item, cellPad = "py-3", align = "align-top", className = "" }) {
  const side = (c) => (c.right ? "text-right" : "");
  const pad = (c) => c.pad ?? "pr-4";
  return (
    <>
      <table className={`hidden w-full border-collapse text-body md:table ${className}`}>
        <thead>
          <tr className="border-b-2 border-ink text-left text-small text-muted">
            {columns.map((c, i) => (
              <th key={i} scope="col" className={`py-2 font-semibold ${pad(c)} ${side(c)} ${c.headClass ?? ""}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} className={`border-b border-rule ${align}`}>
              {columns.map((c, i) => c.rowHeader
                ? <th key={i} scope="row" className={`text-left ${cellPad} ${pad(c)} ${c.className ?? ""}`}>{c.cell(r)}</th>
                : <td key={i} className={`${cellPad} ${pad(c)} ${side(c)} ${c.className ?? ""}`}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className={`m-0 list-none border-t-2 border-ink p-0 md:hidden ${className}`}>
        {rows.map((r) => <li key={rowKey(r)} className="border-b border-rule py-3">{item(r)}</li>)}
      </ul>
    </>
  );
}
