/**
 * 内置默认：删除列候选（配置面板打开时可预勾选）
 */
export const DATA_CLEANUP_CONFIG = {
  columnsToRemove: [
    "助攻",
    "人伤卸甲",
    "破塔卸甲",
    "對面助攻",
    "对面助攻",
  ] as const,

  columnOrder: [
    "角色名",
    "等级",
    "职业",
    "帮会",
    "击杀",
    "死亡",
    "助攻",
    "对玩家伤害",
    "对建筑伤害",
    "治疗量",
    "承伤",
    "资源",
  ] as const,

  /**
   * @deprecated 排序默认优先级请用 DEFAULT_SORT_COLUMN_GROUPS
   */
  sortPriorityDescending: [
    "击败",
    "清泉",
    "对玩家伤害",
    "对建筑伤害",
    "治疗值",
  ] as const,
} as const;

/**
 * 排序默认优先级：每组从左到右取第一个在表头中存在的列名，组成最终排序键序列。
 * 对应需求：击败/清泉、对玩家伤害、对建筑伤害、治疗值（兼容「治疗量」）
 */
export const DEFAULT_SORT_COLUMN_GROUPS: readonly (readonly string[])[] = [
  ["击败", "清泉"],
  ["对玩家伤害"],
  ["对建筑伤害"],
  ["治疗值", "治疗量"],
];

/** 帮会荣誉称号默认列表（用户可在界面增删改，持久化至 honor_data.json） */
export const HONOR_TITLE_IDS = [
  "群龙",
  "击败",
  "人伤",
  "治疗",
  "塔伤",
  "挂机",
] as const;

export type HonorTitleId = (typeof HONOR_TITLE_IDS)[number];
