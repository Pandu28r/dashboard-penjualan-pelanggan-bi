// CSV download that works on file:// (Blob + temporary link). Semicolon-separated with a BOM,
// because Excel with Indonesian regional settings (decimal comma) expects ';'. Numbers are written as integers.
export function downloadCsv(filename, head, rows) {
  const cell = (v) => {
    const t = String(v ?? "");
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const text = "﻿" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
