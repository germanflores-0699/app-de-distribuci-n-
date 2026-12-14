import ExcelJS from "exceljs";

export type Sheet = {
  name: string;
  columns: { header: string; key: string; width?: number }[];
  rows: Record<string, string | number | boolean | Date | null | undefined>[];
};

/** Arma un Excel (.xlsx) con una hoja por tabla: encabezado en negritas, fijo y con filtros. */
export async function workbook(sheets: Sheet[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Mu9";
  wb.created = new Date();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = s.columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
    ws.getRow(1).font = { bold: true };
    for (const r of s.rows) {
      // Excel no guarda zona horaria: las fechas se escriben ya en hora de CDMX (UTC-6, sin horario de verano desde 2022).
      const local = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? new Date(v.getTime() - 6 * 3600_000) : v]));
      const row = ws.addRow(local);
      row.eachCell((cell) => { if (cell.value instanceof Date) cell.numFmt = "dd/mm/yyyy hh:mm"; });
    }
    if (s.rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.columns.length } };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
