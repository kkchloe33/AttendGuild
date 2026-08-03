import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useMemo } from "react";
import type { ParsedGrid } from "@/lib/csvUtils";
import {
  findNameColumnIndex,
  getSortedRowIndices,
} from "@/lib/csvUtils";
import { professionBadgeClass } from "@/lib/professionStyle";
import { cn } from "@/lib/utils";

type Props = {
  grid: ParsedGrid | null;
  selectedOriginalRowIndex: number | null;
  onSelectOriginalRow: (originalIndex: number | null) => void;
  sortCol: number | null;
  sortDir: "asc" | "desc" | null;
  onHeaderClick: (colIndex: number) => void;
};

const IDX_W = "w-10 min-w-[2.5rem] max-w-[2.5rem]";
/** 约 6 个汉字宽度 */
const NAME_W =
  "min-w-[6rem] max-w-[6rem] w-[6rem] whitespace-normal break-words";

function findProfessionColumnIndex(headers: string[]): number {
  const i = headers.findIndex((h) => /职业/.test(String(h).trim()));
  return i >= 0 ? i : -1;
}

export function CsvPreview({
  grid,
  selectedOriginalRowIndex,
  onSelectOriginalRow,
  sortCol,
  sortDir,
  onHeaderClick,
}: Props) {
  const nameCol = useMemo(() => {
    if (!grid?.headers.length) return 0;
    return findNameColumnIndex(grid.headers);
  }, [grid]);

  const profCol = useMemo(() => {
    if (!grid?.headers.length) return -1;
    return findProfessionColumnIndex(grid.headers);
  }, [grid]);

  const sortedIndices = useMemo(() => {
    if (!grid?.rows.length) return [];
    return getSortedRowIndices(grid, nameCol, sortCol, sortDir);
  }, [grid, nameCol, sortCol, sortDir]);

  if (!grid || (!grid.headers.length && !grid.rows.length)) {
    return (
      <div className="flex h-full flex-1 items-center justify-center rounded-2xl border border-dashed border-light bg-[hsl(var(--card))]/40 text-sm text-[hsl(var(--muted-foreground))]">
        请选择左侧文件进行预览
      </div>
    );
  }

  const colCount = Math.max(
    grid.headers.length,
    ...grid.rows.map((r) => r.length),
  );

  const paddedHeaders = [
    ...grid.headers,
    ...Array(Math.max(0, colCount - grid.headers.length)).fill(""),
  ].slice(0, colCount);

  const headerSortIcon = (ci: number) => {
    const isActive = sortCol === ci && sortDir !== null;
    if (!isActive) {
      return (
        <ChevronsUpDown className="size-3.5 shrink-0 opacity-35 group-hover:opacity-70" />
      );
    }
    if (sortDir === "asc")
      return <ArrowUp className="size-3.5 shrink-0 text-[hsl(var(--primary))]" />;
    return (
      <ArrowDown className="size-3.5 shrink-0 text-[hsl(var(--primary))]" />
    );
  };

  const stickyIdxTh =
    "sticky left-0 z-[52] border-b border-light bg-white px-1.5 py-1.5 text-center text-[11px] font-semibold text-[hsl(var(--foreground))]/90";
  const stickyNameTh =
    "sticky z-[51] border-b border-r border-light bg-white";
  const stickyIdxTd =
    "sticky left-0 z-[31] bg-[hsl(var(--card))] px-1.5 py-1.5 align-middle text-[11px] tabular-nums text-[hsl(var(--muted-foreground))]";
  const stickyNameTd =
    "sticky z-30 border-r border-light bg-[hsl(var(--card))] align-top";

  return (
    <div className="h-full max-h-full overflow-auto scrollbar-custom border border-light bg-white shadow-sm">
      <div className="inline-block min-w-full align-middle">
        <table className="w-max min-w-full border-collapse text-sm">
          <thead className="sticky top-0 z-50 bg-white">
            <tr>
              <th className={cn(stickyIdxTh, IDX_W)}>序号</th>
              {paddedHeaders.map((h, i) => (
                <th
                  key={i}
                  className={cn(
                    "border-b border-light px-1.5 py-1.5 text-center align-bottom",
                    i === nameCol && `left-[2.5rem] ${stickyNameTh} ${NAME_W}`,
                  )}
                >
                  <button
                    type="button"
                    className="group flex w-full min-w-0 items-center gap-1 rounded-lg px-1 py-0.5 text-left text-[11px] font-semibold text-[hsl(var(--foreground))]/90 hover:bg-[hsl(var(--accent))]/80"
                    onClick={() => onHeaderClick(i)}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {h || `列${i + 1}`}
                    </span>
                    {headerSortIcon(i)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedIndices.map((originalRi, displayRi) => {
              const row = grid.rows[originalRi] ?? [];
              const cells = [
                ...row,
                ...Array(Math.max(0, colCount - row.length)).fill(""),
              ].slice(0, colCount);
              const selected = selectedOriginalRowIndex === originalRi;
              return (
                <tr
                  key={`${originalRi}-${displayRi}`}
                  className={cn(
                    "cursor-pointer border-b border-light transition-all duration-150 last:border-b-0",
                    displayRi % 2 === 1 && !selected && "bg-[hsl(var(--muted))]/40",
                    selected
                      ? "bg-[hsl(210_18%_90%)] shadow-[inset_3px_0_0_0_hsl(210_25%_55%)]"
                      : "hover:bg-[hsl(var(--accent))]/45",
                  )}
                  onClick={() =>
                    onSelectOriginalRow(selected ? null : originalRi)
                  }
                >
                  <td
                    className={cn(
                      stickyIdxTd,
                      IDX_W,
                      selected && "bg-[hsl(210_18%_90%)]",
                      !selected && displayRi % 2 === 1 && "bg-[#FAF9F8]",
                    )}
                  >
                    {displayRi + 1}
                  </td>
                  {cells.map((c, ci) => (
                    <td
                      key={ci}
                      className={cn(
                        "max-w-[240px] px-2 py-1.5 align-middle text-[12px]",
                        ci !== nameCol && "truncate",
                        ci === nameCol && `font-medium left-[2.5rem] ${stickyNameTd} ${NAME_W}`,
                        ci === nameCol &&
                          selected &&
                          "bg-[hsl(210_18%_90%)]",
                        ci === nameCol &&
                          !selected &&
                          displayRi % 2 === 1 &&
                          "bg-[#FAF9F8]",
                        ci === nameCol &&
                          !selected &&
                          displayRi % 2 === 0 &&
                          "bg-[hsl(var(--card))]",
                        ci === profCol &&
                          profCol >= 0 &&
                          "max-w-[10rem] px-1.5 py-1.5",
                      )}
                    >
                      {ci === profCol && profCol >= 0 ? (
                        <span className={professionBadgeClass(c)}>
                          {c || "—"}
                        </span>
                      ) : (
                        c
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
