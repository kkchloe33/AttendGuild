import type { GuildMemberData } from "@/types/electron";

/** 从旧/新成员名单推断改名映射（名字唯一，按列表位置就近配对） */
export function buildRenameMap(
  oldData: GuildMemberData,
  newData: GuildMemberData,
): Map<string, string> {
  const oldAll = [...oldData.members, ...oldData.apprentices];
  const newAll = [...newData.members, ...newData.apprentices];

  const oldSet = new Set(oldAll);
  const newSet = new Set(newAll);

  const removed = oldAll.filter((n) => !newSet.has(n));
  const added = newAll.filter((n) => !oldSet.has(n));

  const map = new Map<string, string>();

  // 仅当移除/新增数量相同且大于0时才配对（避免增删与改名混合时误配对）
  if (removed.length === added.length && removed.length > 0) {
    for (let i = 0; i < removed.length; i++) {
      if (removed[i] !== added[i]) {
        map.set(removed[i], added[i]);
      }
    }
  }

  return map;
}
