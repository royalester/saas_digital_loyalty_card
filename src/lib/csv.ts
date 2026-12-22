export type Cell = string | number | null | undefined;

/** Spreadsheets run cells that start with these as formulas. Customers type their own names, so those are made plain text. */
const FORMULA = /^[=+\-@\t\r]/;
const cell = (v: Cell) => {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (typeof v === "string" && FORMULA.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** The leading byte-order mark makes Excel read names such as Peña correctly. */
export const toCsv = (rows: Cell[][]) => "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
