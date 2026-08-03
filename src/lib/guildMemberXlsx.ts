import * as XLSX from "xlsx";
import type { GuildMemberData } from "@/types/electron";

export const GUILD_MEMBER_XLSX_NAME = "帮会成员名单.xlsx";

export type GuildMemberRow = {
  /** 游戏ID（即玩家名） */
  gameId: string;
  /** 职位：帮众或学徒 */
  role: "帮众" | "学徒";
  /** UID（应用不读取，仅在 Excel 中查看/保留） */
  uid: string;
};

/** 解析 xlsx 二进制数据，返回成员行列表 */
export function parseGuildMemberXlsx(bytes: number[]): GuildMemberRow[] {
  const wb = XLSX.read(new Uint8Array(bytes), { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });

  if (rows.length < 2) return [];

  const header = rows[0] as string[];
  const gameIdIdx = header.findIndex((h) => typeof h === "string" && h.includes("游戏ID"));
  const roleIdx = header.findIndex((h) => typeof h === "string" && h.includes("职位"));
  const uidIdx = header.findIndex((h) => typeof h === "string" && h.toUpperCase().includes("UID"));

  if (gameIdIdx < 0) return [];

  const result: GuildMemberRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] as string[];
    const gameId = String(row[gameIdIdx] ?? "").trim();
    if (!gameId) continue;
    const roleRaw = roleIdx >= 0 ? String(row[roleIdx] ?? "").trim() : "";
    const role: "帮众" | "学徒" = roleRaw.includes("学徒") ? "学徒" : "帮众";
    const uid = uidIdx >= 0 ? String(row[uidIdx] ?? "").trim() : "";
    result.push({ gameId, role, uid });
  }

  return result;
}

/** 将成员行列表转为 xlsx 二进制数据 */
export function guildMemberRowsToXlsxBytes(rows: GuildMemberRow[]): number[] {
  const header = ["游戏ID", "职位", "UID"];
  const data = rows.map((r) => [r.gameId, r.role, r.uid]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "帮会成员");
  const out = XLSX.write(wb, {
    bookType: "xlsx",
    type: "array",
  }) as ArrayBuffer | Uint8Array;
  const u8 = out instanceof Uint8Array ? out : new Uint8Array(out);
  return Array.from(u8);
}

/**
 * 将旧数据 + 新数据合并到现有 xlsx 行中：
 * - 保留已有行的 UID
 * - 按改名映射更新游戏ID
 * - 按新数据更新职位
 * - 删除不再存在的成员
 * - 新增未出现过的成员（UID 留空）
 */
export function mergeGuildMemberRows(
  existingRows: GuildMemberRow[],
  oldData: GuildMemberData,
  newData: GuildMemberData,
): GuildMemberRow[] {
  const oldAll = [...oldData.members, ...oldData.apprentices];
  const newAll = [...newData.members, ...newData.apprentices];
  const oldSet = new Set(oldAll);
  const newSet = new Set(newAll);

  const removed = oldAll.filter((n) => !newSet.has(n));
  const added = newAll.filter((n) => !oldSet.has(n));

  const renameMap = new Map<string, string>();
  if (removed.length === added.length) {
    for (let i = 0; i < removed.length; i++) {
      if (removed[i] !== added[i]) {
        renameMap.set(removed[i], added[i]);
      }
    }
  }

  const newMemberSet = new Set(newData.members);
  const newApprenticeSet = new Set(newData.apprentices);

  const result: GuildMemberRow[] = [];

  for (const row of existingRows) {
    let gameId = renameMap.get(row.gameId) ?? row.gameId;

    // 检查是否仍存在于新数据中
    if (!newMemberSet.has(gameId) && !newApprenticeSet.has(gameId)) {
      continue; // 已删除
    }

    const role: "帮众" | "学徒" = newMemberSet.has(gameId) ? "帮众" : "学徒";
    result.push({ gameId, role, uid: row.uid });
  }

  // 添加新成员（不在已有行中的）
  const existingNames = new Set(result.map((r) => r.gameId));
  for (const name of newData.members) {
    if (!existingNames.has(name)) {
      result.push({ gameId: name, role: "帮众", uid: "" });
    }
  }
  for (const name of newData.apprentices) {
    if (!existingNames.has(name)) {
      result.push({ gameId: name, role: "学徒", uid: "" });
    }
  }

  return result;
}

/** 将 xlsx 行转换为 GuildMemberData */
export function guildMemberRowsToData(rows: GuildMemberRow[]): GuildMemberData {
  const members: string[] = [];
  const apprentices: string[] = [];
  for (const row of rows) {
    if (row.role === "学徒") {
      apprentices.push(row.gameId);
    } else {
      members.push(row.gameId);
    }
  }
  return { members, apprentices };
}
