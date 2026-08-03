import Papa from "papaparse";
import {
  DATA_CLEANUP_CONFIG,
  DEFAULT_SORT_COLUMN_GROUPS,
} from "@/config/cleanupConfig";

export type ParsedGrid = {
  /** 第一行：帮会名、参与人数等（游戏导出格式） */
  guildMetaRow?: string[];
  headers: string[];
  rows: string[][];
};

function normalizeCell(v: unknown): string {
  if (v == null) return "";
  return String(v).trim();
}

export function isEmptyRow(row: unknown[]): boolean {
  if (!row.length) return true;
  return row.every((c) => normalizeCell(c) === "");
}

/** 第一行疑似帮会信息行：首列非空、第二列为参与人数（纯数字） */
function isLikelyGuildMetaLine(row: string[]): boolean {
  const c0 = normalizeCell(row[0] ?? "");
  const c1 = normalizeCell(row[1] ?? "");
  if (!c0 || !c1) return false;
  return /^\d+$/.test(c1);
}

/** 第二行疑似表头：含常见列名关键词 */
function isLikelyHeaderLine(row: string[]): boolean {
  if (!row.length) return false;
  return row.some((c) => {
    const t = normalizeCell(c);
    return /角色名|玩家|名字|名称|职业|击败|击杀|帮会|死亡|助攻|伤害|治疗|承伤/.test(
      t,
    );
  });
}

/**
 * 将原始行数组拆成 ParsedGrid：
 * - 逆水寒格式：第 1 行帮会信息、第 2 行表头、第 3 行起为成员数据；
 * - 否则：第 1 行表头、其后为数据（兼容旧文件）。
 */
export function splitRawRowsToGrid(raw: string[][]): ParsedGrid {
  if (raw.length === 0) return { headers: [], rows: [] };
  const r0 = raw[0] ?? [];
  const r1 = raw[1] ?? [];
  if (
    raw.length >= 2 &&
    isLikelyGuildMetaLine(r0) &&
    isLikelyHeaderLine(r1)
  ) {
    return {
      guildMetaRow: [...r0],
      headers: [...r1],
      rows: raw.slice(2).map((r) => [...r]),
    };
  }
  return {
    headers: [...r0],
    rows: raw.slice(1).map((r) => [...r]),
  };
}

/** 解析为二维表（含帮会首行识别） */
export function parseCsvToGrid(text: string): ParsedGrid {
  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: false,
  });
  const raw = (parsed.data as unknown[][]).map((r) =>
    (r as unknown[]).map((c) => normalizeCell(c)),
  );
  return splitRawRowsToGrid(raw);
}

export function gridToCsvString(grid: ParsedGrid): string {
  const all = grid.guildMetaRow
    ? [grid.guildMetaRow, grid.headers, ...grid.rows]
    : [grid.headers, ...grid.rows];
  return Papa.unparse(all);
}

/** 查找第一个「连续两行空行」的起始下标（从 0 开始的行号，含表头） */
export function findDoubleEmptySeparatorIndex(
  allRows: string[][],
): number | null {
  for (let i = 0; i < allRows.length - 1; i++) {
    if (isEmptyRow(allRows[i]) && isEmptyRow(allRows[i + 1])) {
      return i;
    }
  }
  return null;
}

/**
 * 只保留本方帮战数据：以「连续两行空行」为界，保留其上方（含表头、玩家行、底部帮会统计行），
 * 自动去除其后两个空行及敌方数据。
 */
export function keepOwnSideOnly(text: string): ParsedGrid {
  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: false,
  });
  const raw = (parsed.data as unknown[][]).map((r) =>
    (r as unknown[]).map((c) => normalizeCell(c)),
  );
  const splitAt = findDoubleEmptySeparatorIndex(raw);
  const kept = splitAt === null ? raw : raw.slice(0, splitAt);
  if (kept.length === 0) return { headers: [], rows: [] };
  return splitRawRowsToGrid(kept);
}

function resolveNameHeaderIndex(headers: string[]): number {
  const idx = headers.findIndex(
    (h) => h === "角色名" || h === "玩家" || h === "名字" || h === "名称",
  );
  return idx >= 0 ? idx : 0;
}

/**
 * 底部帮会统计行：第一列为帮会名、第二列为纯数字（帮战参与人数等），
 * 用于从有效玩家人数中排除，但保留在表格中展示。
 */
export function isGuildSummaryRow(
  _headers: string[],
  cells: string[],
): boolean {
  const c0 = normalizeCell(cells[0] ?? "");
  const c1 = normalizeCell(cells[1] ?? "");
  if (!c0 || !c1) return false;
  if (!/^\d+$/.test(c1)) return false;
  const n = parseInt(c1, 10);
  if (Number.isNaN(n) || n < 0 || n > 100000) return false;
  return true;
}

/** 无效行：名字列为空；或疑似重复表头 */
export function isValidPlayerRow(
  headers: string[],
  cells: string[],
): boolean {
  if (!headers.length || !cells.length) return false;
  const ni = resolveNameHeaderIndex(headers);
  const name = normalizeCell(cells[ni] ?? "");
  if (!name) return false;
  const lower = name.toLowerCase();
  if (
    name === "角色名" ||
    name === "玩家" ||
    name === "名称" ||
    lower === "name"
  ) {
    return false;
  }
  return true;
}

/** 有效人数：不含底部帮会统计行 */
export function countValidPlayers(grid: ParsedGrid): number {
  let n = 0;
  for (const row of grid.rows) {
    if (isGuildSummaryRow(grid.headers, row)) continue;
    if (isValidPlayerRow(grid.headers, row)) n++;
  }
  return n;
}

function headerAliasSet(): Set<string> {
  const set = new Set<string>();
  for (const h of DATA_CLEANUP_CONFIG.columnsToRemove) set.add(h);
  return set;
}

/** 默认多列降序：每组取首个存在的表头列下标 */
export function resolveDefaultSortColumnIndices(headers: string[]): number[] {
  const cols: number[] = [];
  for (const group of DEFAULT_SORT_COLUMN_GROUPS) {
    for (const name of group) {
      const i = headers.indexOf(name);
      if (i >= 0) {
        cols.push(i);
        break;
      }
    }
  }
  return cols;
}

/**
 * 【整理】仅删除勾选列：不删行、不重排剩余列顺序、不过滤；玩家名列不可删除。
 */
export function removeColumnsOnly(
  grid: ParsedGrid,
  columnsToRemove: ReadonlySet<string>,
): ParsedGrid {
  const nameIdx = resolveNameHeaderIndex(grid.headers);
  const nameHeader = grid.headers[nameIdx] ?? "";
  const safeRemove = new Set(
    [...columnsToRemove].filter((h) => h !== nameHeader),
  );
  const keepIndices = grid.headers
    .map((h, i) => (safeRemove.has(h) ? -1 : i))
    .filter((i): i is number => i >= 0);
  if (keepIndices.length === grid.headers.length) return grid;

  const newHeaders = keepIndices.map((i) => grid.headers[i]!);
  const newRows = grid.rows.map((row) =>
    keepIndices.map((i) => normalizeCell(row[i] ?? "")),
  );
  return { ...grid, headers: newHeaders, rows: newRows };
}

/** 一键整理：删列 + 按配置列顺序重排；extraRemove 为界面多选的额外删除列 */
export function organizeGrid(
  grid: ParsedGrid,
  extraRemove: ReadonlySet<string> = new Set(),
): ParsedGrid {
  const baseRemove = headerAliasSet();
  const keepHeaders = grid.headers.filter(
    (h) => !baseRemove.has(h) && !extraRemove.has(h),
  );

  const orderList = (DATA_CLEANUP_CONFIG.columnOrder as readonly string[]).filter((h) =>
    keepHeaders.includes(h),
  );
  const rest = keepHeaders.filter((h) => !orderList.includes(h));
  const finalHeaders = [...orderList, ...rest];

  const oldIndex = (h: string) => grid.headers.indexOf(h);

  const newRows = grid.rows.map((row) =>
    finalHeaders.map((h) => normalizeCell(row[oldIndex(h)] ?? "")),
  );

  return { ...grid, headers: finalHeaders, rows: newRows };
}

export function findNameColumnIndex(headers: string[]): number {
  return resolveNameHeaderIndex(headers);
}

/**
 * 根据当前列排序状态得到行显示顺序（返回原始行下标）。
 * sortCol / sortDir 为 null 时按玩家名列（首字母 / 拼音序）排序。
 */
export function getSortedRowIndices(
  grid: ParsedGrid,
  nameCol: number,
  sortCol: number | null,
  sortDir: "asc" | "desc" | null,
): number[] {
  const n = grid.rows.length;
  const idx = Array.from({ length: n }, (_, i) => i);

  const cmpName = (a: number, b: number) => {
    const na = normalizeCell(grid.rows[a]?.[nameCol] ?? "");
    const nb = normalizeCell(grid.rows[b]?.[nameCol] ?? "");
    return na.localeCompare(nb, "zh-CN");
  };

  const parseVal = (row: string[], c: number) => {
    const t = normalizeCell(row[c] ?? "");
    if (t === "") return { type: "empty" as const };
    const cleaned = t.replace(/,/g, "");
    const num = Number(cleaned);
    if (!Number.isNaN(num) && /^-?\d+(\.\d+)?$/.test(cleaned))
      return { type: "num" as const, v: num };
    return { type: "str" as const, v: t };
  };

  const cmpCol = (col: number, a: number, b: number) => {
    const va = parseVal(grid.rows[a] ?? [], col);
    const vb = parseVal(grid.rows[b] ?? [], col);
    if (va.type === "num" && vb.type === "num") return va.v - vb.v;
    if (va.type === "num" && vb.type !== "num") return -1;
    if (va.type !== "num" && vb.type === "num") return 1;
    if (va.type === "str" && vb.type === "str")
      return va.v.localeCompare(vb.v, "zh-CN");
    if (va.type === "empty" && vb.type === "empty") return 0;
    if (va.type === "empty") return 1;
    if (vb.type === "empty") return -1;
    return 0;
  };

  if (sortCol == null || sortDir == null) {
    idx.sort(cmpName);
    return idx;
  }

  if (sortCol === nameCol) {
    if (sortDir === "asc") idx.sort(cmpName);
    else idx.sort((a, b) => -cmpName(a, b));
    return idx;
  }

  if (sortDir === "asc") {
    idx.sort((a, b) => {
      const c = cmpCol(sortCol, a, b);
      if (c !== 0) return c;
      return cmpName(a, b);
    });
  } else {
    idx.sort((a, b) => {
      const c = cmpCol(sortCol, b, a);
      if (c !== 0) return c;
      return cmpName(a, b);
    });
  }
  return idx;
}

/** 多列优先级降序排序；priorityColumnNames 为空时使用 DEFAULT_SORT_COLUMN_GROUPS */
export function sortGridRowsDescendingByConfig(
  grid: ParsedGrid,
  priorityColumnNames?: readonly string[],
): ParsedGrid {
  const headers = grid.headers;
  let cols =
    priorityColumnNames && priorityColumnNames.length > 0
      ? priorityColumnNames
          .map((name) => headers.indexOf(name))
          .filter((i) => i >= 0)
      : resolveDefaultSortColumnIndices(headers);

  /**
   * 故障原因：应用配置并整理删列后，已保存的排序列名可能已从表头消失，
   * 此时 priorityColumnNames 非空但映射结果为空，旧逻辑直接 return grid，表现为「排序无变化」。
   * 修复：映射为空时回退到默认排序列组；仍为空再回退到「除玩家名列外首个可解析为数值的列」。
   */
  if (cols.length === 0) {
    cols = resolveDefaultSortColumnIndices(headers);
  }
  if (cols.length === 0) {
    const ni = findNameColumnIndex(headers);
    for (let i = 0; i < headers.length; i++) {
      if (i === ni) continue;
      let numericRatio = 0;
      let sample = 0;
      for (const row of grid.rows.slice(0, 15)) {
        const t = normalizeCell(row[i] ?? "");
        if (!t) continue;
        sample++;
        const cleaned = t.replace(/,/g, "");
        if (/^-?\d+(\.\d+)?$/.test(cleaned)) numericRatio++;
      }
      if (sample >= 3 && numericRatio / sample >= 0.5) {
        cols.push(i);
        break;
      }
    }
  }

  if (cols.length === 0) return grid;

  const parseVal = (row: string[], c: number) => {
    const t = normalizeCell(row[c] ?? "");
    if (t === "") return { type: "empty" as const };
    const cleaned = t.replace(/,/g, "");
    const num = Number(cleaned);
    if (!Number.isNaN(num) && /^-?\d+(\.\d+)?$/.test(cleaned))
      return { type: "num" as const, v: num };
    return { type: "str" as const, v: t };
  };

  const cmpRow = (a: string[], b: string[]) => {
    for (const c of cols) {
      const va = parseVal(a, c);
      const vb = parseVal(b, c);
      if (va.type === "num" && vb.type === "num" && va.v !== vb.v)
        return vb.v - va.v;
      if (va.type === "num" && vb.type !== "num") return -1;
      if (va.type !== "num" && vb.type === "num") return 1;
      if (va.type === "str" && vb.type === "str") {
        const s = vb.v.localeCompare(va.v, "zh-CN");
        if (s !== 0) return s > 0 ? 1 : -1;
      }
      if (va.type === "empty" && vb.type === "empty") continue;
      if (va.type === "empty") return 1;
      if (vb.type === "empty") return -1;
    }
    return 0;
  };

  const nameCol = findNameColumnIndex(headers);
  const nextRows = [...grid.rows].sort((ra, rb) => {
    const c = cmpRow(ra, rb);
    if (c !== 0) return c;
    const na = normalizeCell(ra[nameCol] ?? "");
    const nb = normalizeCell(rb[nameCol] ?? "");
    return na.localeCompare(nb, "zh-CN");
  });

  return { ...grid, headers, rows: nextRows };
}

/** 从多个文件中统计名字出现次数（按文件内行计次并跨文件累加） */
export function aggregateNameCounts(
  grids: ParsedGrid[],
): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const g of grids) {
    const ni = findNameColumnIndex(g.headers);
    for (const row of g.rows) {
      const name = normalizeCell(row[ni] ?? "");
      if (!name) continue;
      if (isGuildSummaryRow(g.headers, row)) continue;
      if (!isValidPlayerRow(g.headers, row)) continue;
      map.set(name, (map.get(name) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort(
      (a, b) =>
        b.count - a.count || a.name.localeCompare(b.name, "zh-CN"),
    );
}
