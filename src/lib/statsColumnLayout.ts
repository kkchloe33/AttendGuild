import type { SidebarMonthGroup } from "@/types/electron";

export const UNGROUPED_ID = "__ungrouped__";

export type StatsColumnGroup = { label: string; files: string[] };

/** 将选中文件按月份分组列排布；未分组文件归在「未分组」 */
export function buildStatsColumnLayout(
  selectedFiles: string[],
  groups: SidebarMonthGroup[],
  fileToGroup: Record<string, string>,
): StatsColumnGroup[] {
  if (selectedFiles.length === 0) return [];
  const by = new Map<string, string[]>();
  for (const f of selectedFiles) {
    const gid = fileToGroup[f] ?? UNGROUPED_ID;
    if (!by.has(gid)) by.set(gid, []);
    by.get(gid)!.push(f);
  }
  const sortedGroups = [...groups].sort(
    (a, b) => a.year - b.year || a.month - b.month,
  );
  const out: StatsColumnGroup[] = [];
  for (const g of sortedGroups) {
    const files = by.get(g.id);
    if (files?.length)
      out.push({ label: g.label, files: [...files].sort(compareZh) });
  }
  const ung = by.get(UNGROUPED_ID);
  if (ung?.length)
    out.push({ label: "未分组", files: [...ung].sort(compareZh) });
  return out;
}

function compareZh(a: string, b: string): number {
  return a.localeCompare(b, "zh-CN");
}

/** 连续月份标题：「1月-3月」或单月「3月」 */
export function statsTitleFromGroups(
  columnGroups: StatsColumnGroup[],
): string {
  const months: { y: number; m: number }[] = [];
  for (const cg of columnGroups) {
    const m = /(\d{4})年(\d{1,2})月/.exec(cg.label);
    if (m) {
      months.push({ y: Number(m[1]), m: Number(m[2]) });
    }
  }
  if (months.length === 0) return "帮战出勤次数";
  months.sort((a, b) => a.y - b.y || a.m - b.m);
  const first = months[0]!;
  const last = months[months.length - 1]!;
  if (months.length === 1 || (first.y === last.y && first.m === last.m)) {
    return `${first.m}月帮战出勤次数`;
  }
  if (first.y === last.y) {
    return `${first.m}月-${last.m}月帮战出勤次数`;
  }
  return `${first.y}年${first.m}月-${last.y}年${last.m}月帮战出勤次数`;
}
