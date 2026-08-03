import * as XLSX from "xlsx";
import type { ParsedGrid } from "@/lib/csvUtils";

export function gridToXlsxBytes(grid: ParsedGrid): number[] {
  const aoa = grid.guildMetaRow
    ? [grid.guildMetaRow, grid.headers, ...grid.rows]
    : [grid.headers, ...grid.rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "帮战数据");
  const out = XLSX.write(wb, {
    bookType: "xlsx",
    type: "array",
  }) as ArrayBuffer | Uint8Array;
  const u8 = out instanceof Uint8Array ? out : new Uint8Array(out);
  return Array.from(u8);
}
