import type { HonorRecord } from "@/types/electron";

export type RankRow = { name: string; count: number };

function countByName(records: HonorRecord[]): RankRow[] {
  const m = new Map<string, number>();
  for (const r of records) {
    m.set(r.playerName, (m.get(r.playerName) ?? 0) + 1);
  }
  return [...m.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort(
      (a, b) =>
        b.count - a.count || a.name.localeCompare(b.name, "zh-CN"),
    );
}

export function totalHonorRanking(records: HonorRecord[]): RankRow[] {
  return countByName(records);
}

export function monthlyHonorRanking(
  records: HonorRecord[],
  now = new Date(),
): RankRow[] {
  const y = now.getFullYear();
  const mo = now.getMonth() + 1;
  const prefix = `${y}-${String(mo).padStart(2, "0")}`;
  const filtered = records.filter((r) => r.date.startsWith(prefix));
  return countByName(filtered);
}

/** 指定称号下的总排行 */
export function totalHonorRankingForTitle(
  records: HonorRecord[],
  title: string,
): RankRow[] {
  return countByName(records.filter((r) => r.title === title));
}

/** 指定称号下的当月排行 */
export function monthlyHonorRankingForTitle(
  records: HonorRecord[],
  title: string,
  now = new Date(),
): RankRow[] {
  const y = now.getFullYear();
  const mo = now.getMonth() + 1;
  const prefix = `${y}-${String(mo).padStart(2, "0")}`;
  return monthlyHonorRankingForTitleInMonth(records, title, prefix);
}

/** 指定年-月前缀的排行，如 2026-05（与分组月份一致） */
export function monthlyHonorRankingForTitleInMonth(
  records: HonorRecord[],
  title: string,
  ymPrefix: string,
): RankRow[] {
  const filtered = records.filter(
    (r) => r.title === title && r.date.startsWith(ymPrefix),
  );
  return countByName(filtered);
}

export function todayYmd(now = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 用于界面展示的「XXXX年XX月」 */
export function formatYearMonthLabel(now = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return `${y}年${String(m).padStart(2, "0")}月`;
}

/** ym 前缀如 2026-05 → 「2026年05月」 */
export function formatYmPrefixLabel(ymPrefix: string): string {
  const [y, m] = ymPrefix.split("-");
  if (!y || !m) return ymPrefix;
  return `${y}年${m}月`;
}

/** 将某称号下某玩家的记录条数调整为指定值（总榜，不按月份过滤） */
export function adjustHonorCountForPlayerTotal(
  records: HonorRecord[],
  playerName: string,
  title: string,
  newCount: number,
  now = new Date(),
): HonorRecord[] {
  const matching = records.filter(
    (r) => r.playerName === playerName && r.title === title,
  );
  const current = matching.length;
  if (newCount === current) return records;
  const removeIds = new Set(matching.map((r) => r.id));
  const base = records.filter((r) => !removeIds.has(r.id));
  if (newCount <= 0) return base;
  const added: HonorRecord[] = [];
  const day = todayYmd(now);
  for (let i = 0; i < newCount; i++) {
    added.push({
      id: crypto.randomUUID(),
      playerName,
      title,
      date: day,
    });
  }
  return [...base, ...added];
}

/** 当月榜：只调整当前自然月内的记录条数 */
export function adjustHonorCountForPlayerMonth(
  records: HonorRecord[],
  playerName: string,
  title: string,
  newCount: number,
  now = new Date(),
): HonorRecord[] {
  const y = now.getFullYear();
  const mo = now.getMonth() + 1;
  const prefix = `${y}-${String(mo).padStart(2, "0")}`;
  const inMonth = records.filter(
    (r) =>
      r.playerName === playerName &&
      r.title === title &&
      r.date.startsWith(prefix),
  );
  const current = inMonth.length;
  if (newCount === current) return records;
  const removeIds = new Set(inMonth.map((r) => r.id));
  let next = records.filter((r) => !removeIds.has(r.id));
  if (newCount <= 0) return next;
  const midDay = `${prefix}-15`;
  for (let i = 0; i < newCount; i++) {
    next = [
      ...next,
      {
        id: crypto.randomUUID(),
        playerName,
        title,
        date: midDay,
      },
    ];
  }
  return next;
}

/** 从总榜中移除该称号下某玩家的全部记录 */
export function removePlayerFromTitleTotal(
  records: HonorRecord[],
  playerName: string,
  title: string,
): HonorRecord[] {
  return records.filter(
    (r) => !(r.playerName === playerName && r.title === title),
  );
}

/** 从当月榜中移除该称号下某玩家在本月的记录 */
export function removePlayerFromTitleMonth(
  records: HonorRecord[],
  playerName: string,
  title: string,
  now = new Date(),
): HonorRecord[] {
  const y = now.getFullYear();
  const mo = now.getMonth() + 1;
  const prefix = `${y}-${String(mo).padStart(2, "0")}`;
  return removePlayerFromTitleMonthPrefix(records, playerName, title, prefix);
}

/** 按指定 ym 前缀（如 2026-05）移除当月记录 */
export function removePlayerFromTitleMonthPrefix(
  records: HonorRecord[],
  playerName: string,
  title: string,
  ymPrefix: string,
): HonorRecord[] {
  return records.filter(
    (r) =>
      !(
        r.playerName === playerName &&
        r.title === title &&
        r.date.startsWith(ymPrefix)
      ),
  );
}

/** 在指定 ym 前缀下调整次数 */
export function adjustHonorCountForPlayerMonthPrefix(
  records: HonorRecord[],
  playerName: string,
  title: string,
  newCount: number,
  ymPrefix: string,
): HonorRecord[] {
  const inMonth = records.filter(
    (r) =>
      r.playerName === playerName &&
      r.title === title &&
      r.date.startsWith(ymPrefix),
  );
  const current = inMonth.length;
  if (newCount === current) return records;
  const removeIds = new Set(inMonth.map((r) => r.id));
  let next = records.filter((r) => !removeIds.has(r.id));
  if (newCount <= 0) return next;
  const midDay = `${ymPrefix}-15`;
  for (let i = 0; i < newCount; i++) {
    next = [
      ...next,
      {
        id: crypto.randomUUID(),
        playerName,
        title,
        date: midDay,
      },
    ];
  }
  return next;
}
