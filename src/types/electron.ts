export type SidebarMonthGroup = {
  id: string;
  label: string;
  year: number;
  month: number;
};

export type AppSettings = {
  lastFolderPath?: string;
  /** 存在且可为空数组：表示用户已保存过删列配置 */
  csvRemoveColumnHeaders?: string[];
  csvSortPriority?: string[];
  sidebarGroups?: SidebarMonthGroup[];
  /** 文件名 -> 分组 id，未出现视为未分组 */
  sidebarFileToGroup?: Record<string, string>;
};

export type HonorRecord = {
  id: string;
  playerName: string;
  title: string;
  date: string;
};

export type GuildMemberData = {
  members: string[];
  apprentices: string[];
};

export type ElectronApi = {
  selectFolder: () => Promise<string | null>;
  openFileDialog: (opts: {
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<string | null>;
  saveFileDialog: (opts: {
    defaultPath?: string;
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<string | null>;
  listCsv: (dirPath: string) => Promise<string[]>;
  readTextFile: (filePath: string) => Promise<string>;
  readBinaryFile: (filePath: string) => Promise<number[]>;
  writeTextFile: (filePath: string, content: string) => Promise<void>;
  writeBinaryFile: (filePath: string, bytes: number[]) => Promise<void>;
  watchGuildMemberXlsx: (dirPath: string) => Promise<{ ok: boolean }>;
  unwatchGuildMemberXlsx: () => Promise<{ ok: boolean }>;
  writeGuildMemberXlsx: (
    filePath: string,
    bytes: number[],
  ) => Promise<{ ok: boolean }>;
  onGuildMemberXlsxChanged: (cb: (filePath: string) => void) => () => void;  getSettings: () => Promise<AppSettings>;
  setSettings: (partial: Partial<AppSettings>) => Promise<{ ok: boolean }>;
  getHonorData: () => Promise<{ records: HonorRecord[]; titleIds?: string[] }>;
  saveHonorData: (data: {
    records: HonorRecord[];
    titleIds?: string[];
  }) => Promise<{ ok: boolean }>;
  getGuildMembers: () => Promise<GuildMemberData>;
  saveGuildMembers: (data: GuildMemberData) => Promise<{ ok: boolean }>;
  userDataPath: () => Promise<string>;
  renameFile: (oldPath: string, newName: string) => Promise<{ ok: boolean; newPath: string }>;
  minimizeWindow: () => void;
  closeWindow: () => void;
};
