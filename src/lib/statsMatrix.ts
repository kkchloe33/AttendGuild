import {
  aggregateNameCounts,
  findNameColumnIndex,
  isGuildSummaryRow,
  isValidPlayerRow,
  type ParsedGrid,
} from "@/lib/csvUtils";

export type StatsMatrixResult = {
  items: { name: string; count: number }[];
  presenceByPlayer: Map<string, Set<string>>;
  afkByPlayer: Map<string, Set<string>>;
  fileColumns: string[];
};

function parseNum(val: string): number {
  const n = parseFloat(val);
  return Number.isNaN(n) ? 0 : n;
}

function findColIdx(headers: string[], keywords: string[]): number {
  for (const kw of keywords) {
    const idx = headers.findIndex((h) => h.includes(kw));
    if (idx >= 0) return idx;
  }
  return -1;
}

function isAfkInGrid(
  row: string[],
  dmgPlayerIdx: number,
  dmgBuildIdx: number,
  healIdx: number,
): boolean {
  const dmgP = dmgPlayerIdx >= 0 ? parseNum(String(row[dmgPlayerIdx] ?? "")) : 0;
  const dmgB = dmgBuildIdx >= 0 ? parseNum(String(row[dmgBuildIdx] ?? "")) : 0;
  const heal = healIdx >= 0 ? parseNum(String(row[healIdx] ?? "")) : 0;
  return dmgP < 100000 && dmgB < 100000 && heal < 100000;
}

export function buildStatsMatrix(
  grids: ParsedGrid[],
  fileNames: string[],
): StatsMatrixResult {
  const items = aggregateNameCounts(grids);
  const presenceByPlayer = new Map<string, Set<string>>();
  const afkByPlayer = new Map<string, Set<string>>();

  grids.forEach((g, fi) => {
    const fname = fileNames[fi] ?? `file${fi}`;
    const ni = findNameColumnIndex(g.headers);
    const dmgPlayerIdx = findColIdx(g.headers, ["对玩家伤害"]);
    const dmgBuildIdx = findColIdx(g.headers, ["对建筑伤害"]);
    const healIdx = findColIdx(g.headers, ["治疗值", "治疗量"]);

    for (const row of g.rows) {
      const name = String(row[ni] ?? "").trim();
      if (!name) continue;
      if (isGuildSummaryRow(g.headers, row)) continue;
      if (!isValidPlayerRow(g.headers, row)) continue;

      let set = presenceByPlayer.get(name);
      if (!set) {
        set = new Set<string>();
        presenceByPlayer.set(name, set);
      }
      set.add(fname);

      if (isAfkInGrid(row, dmgPlayerIdx, dmgBuildIdx, healIdx)) {
        let afkSet = afkByPlayer.get(name);
        if (!afkSet) {
          afkSet = new Set<string>();
          afkByPlayer.set(name, afkSet);
        }
        afkSet.add(fname);
      }
    }
  });

  const fileColumns =
    fileNames.length > 0 ? [...fileNames] : grids.map((_, i) => `文件${i + 1}`);

  return { items, presenceByPlayer, afkByPlayer, fileColumns };
}
