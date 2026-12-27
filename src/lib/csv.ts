type Cell = string | number | null | undefined;

function cell(value: Cell): string {
  let text = value == null ? "" : String(value);
  // A spreadsheet would run a cell that starts like a formula; phone numbers such as +92… stay as they are.
  if (/^[=@]/.test(text) || (/^[+-]/.test(text) && !/^[+-]?[\d\s.]+$/.test(text))) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: Cell[][]): string {
  return [headers, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

export function downloadCsv(filename: string, headers: string[], rows: Cell[][]): void {
  const blob = new Blob(["\ufeff", toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
