type Cell = string | number | null | undefined;

function formatCell(cell: Cell): string {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'number') return String(cell).replace('.', ',');
  // Nomes vindos da internet não podem virar fórmula ao abrir no Excel.
  const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** CSV RFC 4180 no dialeto do Excel em PT-BR: BOM, ponto e vírgula e vírgula decimal. */
export const toCsv = (header: string[], rows: Cell[][]): string =>
  `\uFEFF${[header, ...rows].map((row) => row.map(formatCell).join(';')).join('\r\n')}\r\n`;
