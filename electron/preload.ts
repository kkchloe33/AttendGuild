import { contextBridge, ipcRenderer } from "electron";

export type SidebarMonthGroup = {
  id: string;
  label: string;
  year: number;
  month: number;
};

export type AppSettings = {
  lastFolderPath?: string;
  csvRemoveColumnHeaders?: string[];
  csvSortPriority?: string[];
  sidebarGroups?: SidebarMonthGroup[];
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

contextBridge.exposeInMainWorld("api", {
  selectFolder: (): Promise<string | null> =>
    ipcRenderer.invoke("dialog:selectFolder"),
  openFileDialog: (opts: {
    filters?: { name: string; extensions: string[] }[];
  }): Promise<string | null> => ipcRenderer.invoke("dialog:openFile", opts),
  saveFileDialog: (opts: {
    defaultPath?: string;
    filters?: { name: string; extensions: string[] }[];
  }): Promise<string | null> => ipcRenderer.invoke("dialog:saveFile", opts),
  listCsv: (dirPath: string): Promise<string[]> =>
    ipcRenderer.invoke("fs:listCsv", dirPath),
  readTextFile: (filePath: string): Promise<string> =>
    ipcRenderer.invoke("fs:readText", filePath),
  readBinaryFile: (filePath: string): Promise<number[]> =>
    ipcRenderer.invoke("fs:readBinary", filePath),
  writeTextFile: (filePath: string, content: string): Promise<void> =>
    ipcRenderer.invoke("fs:writeText", filePath, content),
  writeBinaryFile: (filePath: string, bytes: number[]): Promise<void> =>
    ipcRenderer.invoke("fs:writeBinary", filePath, bytes),
  watchGuildMemberXlsx: (dirPath: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("guild-members:watch", dirPath),
  unwatchGuildMemberXlsx: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("guild-members:unwatch"),
  writeGuildMemberXlsx: (
    filePath: string,
    bytes: number[],
  ): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("guild-members:writeXlsx", filePath, bytes),
  onGuildMemberXlsxChanged: (
    cb: (filePath: string) => void,
  ): (() => void) => {
    const handler = (_e: Electron.IpcRendererEvent, filePath: string) =>
      cb(filePath);
    ipcRenderer.on("guild-members:fileChanged", handler);
    return () => {
      ipcRenderer.removeListener("guild-members:fileChanged", handler);
    };
  },
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke("settings:get"),
  setSettings: (partial: Partial<AppSettings>): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("settings:set", partial),
  getHonorData: (): Promise<{ records: HonorRecord[]; titleIds?: string[] }> =>
    ipcRenderer.invoke("honor:get"),
  saveHonorData: (
    data: { records: HonorRecord[]; titleIds?: string[] },
  ): Promise<{ ok: boolean }> => ipcRenderer.invoke("honor:save", data),
  getGuildMembers: (): Promise<GuildMemberData> =>
    ipcRenderer.invoke("guild-members:get"),
  saveGuildMembers: (data: GuildMemberData): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("guild-members:save", data),
  userDataPath: (): Promise<string> => ipcRenderer.invoke("paths:userData"),
  renameFile: (oldPath: string, newName: string): Promise<{ ok: boolean; newPath: string }> =>
    ipcRenderer.invoke("fs:rename", oldPath, newName),
  minimizeWindow: (): void => {
    ipcRenderer.invoke("window:minimize");
  },
  closeWindow: (): void => {
    ipcRenderer.invoke("window:close");
  },
});
