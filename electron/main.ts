import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  type SaveDialogOptions,
} from "electron";
import path from "node:path";
import fs from "node:fs/promises";
import { watch, type FSWatcher } from "node:fs";
const isDev = process.env.NODE_ENV === "development";

const GUILD_MEMBER_XLSX = "帮会成员名单.xlsx";

/**
 * 写文件前确保目标可写：
 * 游戏导出/浏览器下载的 CSV 常带 Windows 只读属性，直接 writeFile 会抛 EPERM。
 * 用 chmod 清掉只读位；文件不存在等其它异常会被忽略，真正的写入错误仍会抛出。
 */
async function ensureWritable(filePath: string): Promise<void> {
  try {
    await fs.access(filePath, fs.constants.W_OK);
  } catch {
    try {
      await fs.chmod(filePath, 0o666);
    } catch {
      // 忽略清除失败的异常
    }
  }
}

let guildMemberWatcher: FSWatcher | null = null;
let guildMemberWatchDebounce: ReturnType<typeof setTimeout> | null = null;
let guildMemberWriteSuppressUntil = 0;

type SidebarMonthGroup = {
  id: string;
  label: string;
  year: number;
  month: number;
};

type AppSettings = {
  lastFolderPath?: string;
  /** 配置面板：待删除列名 */
  csvRemoveColumnHeaders?: string[];
  /** 配置面板：排序优先级列名 */
  csvSortPriority?: string[];
  sidebarGroups?: SidebarMonthGroup[];
  sidebarFileToGroup?: Record<string, string>;
};

type HonorRecord = {
  id: string;
  playerName: string;
  title: string;
  date: string;
};

function getSettingsFilePath(): string {
  return path.join(app.getPath("userData"), "settings.json");
}

async function readSettingsFromDisk(): Promise<AppSettings> {
  const p = getSettingsFilePath();
  try {
    const raw = await fs.readFile(p, "utf-8");
    return JSON.parse(raw) as AppSettings;
  } catch {
    return {};
  }
}

async function writeSettingsToDisk(data: AppSettings): Promise<void> {
  const p = getSettingsFilePath();
  await fs.writeFile(p, JSON.stringify(data, null, 2), "utf-8");
}

function getHonorFilePath(): string {
  return path.join(app.getPath("userData"), "honor_data.json");
}

async function readHonorFile(): Promise<{
  records: HonorRecord[];
  titleIds?: string[];
}> {
  const p = getHonorFilePath();
  try {
    const raw = await fs.readFile(p, "utf-8");
    const data = JSON.parse(raw) as {
      records?: HonorRecord[];
      titleIds?: string[];
    };
    return {
      records: Array.isArray(data.records) ? data.records : [],
      titleIds: Array.isArray(data.titleIds) ? data.titleIds : undefined,
    };
  } catch {
    return { records: [] };
  }
}

async function writeHonorFile(data: {
  records: HonorRecord[];
  titleIds?: string[];
}): Promise<void> {
  const p = getHonorFilePath();
  await fs.writeFile(p, JSON.stringify(data, null, 2), "utf-8");
}

type GuildMemberData = {
  members: string[];
  apprentices: string[];
};

function getGuildMembersFilePath(): string {
  return path.join(app.getPath("userData"), "guild_members.json");
}

async function readGuildMembersFile(): Promise<GuildMemberData> {
  const p = getGuildMembersFilePath();
  try {
    const raw = await fs.readFile(p, "utf-8");
    const data = JSON.parse(raw);
    if (Array.isArray(data)) {
      return { members: data.filter((n: unknown) => typeof n === "string" && n.trim()), apprentices: [] };
    }
    return {
      members: Array.isArray(data.members) ? data.members.filter((n: unknown) => typeof n === "string" && n.trim()) : [],
      apprentices: Array.isArray(data.apprentices) ? data.apprentices.filter((n: unknown) => typeof n === "string" && n.trim()) : [],
    };
  } catch {
    return { members: [], apprentices: [] };
  }
}

async function writeGuildMembersFile(data: GuildMemberData): Promise<void> {
  const p = getGuildMembersFilePath();
  await fs.writeFile(p, JSON.stringify(data, null, 2), "utf-8");
}

function stopGuildMemberWatch(): void {
  if (guildMemberWatcher) {
    guildMemberWatcher.close();
    guildMemberWatcher = null;
  }
  if (guildMemberWatchDebounce) {
    clearTimeout(guildMemberWatchDebounce);
    guildMemberWatchDebounce = null;
  }
}

function notifyGuildMemberXlsxChanged(filePath: string): void {
  if (Date.now() < guildMemberWriteSuppressUntil) return;
  if (guildMemberWatchDebounce) clearTimeout(guildMemberWatchDebounce);
  guildMemberWatchDebounce = setTimeout(() => {
    if (Date.now() < guildMemberWriteSuppressUntil) return;
    mainWindow?.webContents.send("guild-members:fileChanged", filePath);
  }, 400);
}

function startGuildMemberWatch(dirPath: string): void {
  stopGuildMemberWatch();
  const filePath = path.join(dirPath, GUILD_MEMBER_XLSX);
  try {
    guildMemberWatcher = watch(dirPath, (_, filename) => {
      if (!filename || filename !== GUILD_MEMBER_XLSX) return;
      notifyGuildMemberXlsxChanged(filePath);
    });
  } catch (err) {
    console.error("guild member xlsx watch failed", err);
  }
}

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  const win = new BrowserWindow({
    width: 880,
    height: 580,
    minWidth: 820,
    minHeight: 520,
    resizable: true,
    useContentSize: true,
    title: "帮战数据管理",
    frame: false,
    transparent: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
    backgroundColor: "#00000000",
  });

  mainWindow = win;

  win.once("ready-to-show", () => {
    win.show();
    win.maximize();
  });

  if (isDev) {
    win.loadURL("http://localhost:5173").catch(console.error);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  ipcMain.handle("dialog:selectFolder", async () => {
    const r = await dialog.showOpenDialog({
      properties: ["openDirectory"],
    });
    if (r.canceled || r.filePaths.length === 0) return null;
    return r.filePaths[0];
  });

  ipcMain.handle(
    "dialog:openFile",
    async (_e, opts: { filters?: Electron.FileFilter[] }) => {
      const r = await dialog.showOpenDialog({
        properties: ["openFile"],
        filters: opts.filters,
      });
      if (r.canceled || r.filePaths.length === 0) return null;
      return r.filePaths[0];
    },
  );

  ipcMain.handle(
    "dialog:saveFile",
    async (_e, opts: { defaultPath?: string; filters?: Electron.FileFilter[] }) => {
      const options: SaveDialogOptions = {
        defaultPath: opts.defaultPath,
        filters: opts.filters ?? [{ name: "CSV", extensions: ["csv"] }],
      };
      const r = await dialog.showSaveDialog(options);
      if (r.canceled || !r.filePath) return null;
      return r.filePath;
    },
  );

  ipcMain.handle("fs:listCsv", async (_e, dirPath: string) => {
    const names = await fs.readdir(dirPath);
    return names
      .filter((n) => n.toLowerCase().endsWith(".csv"))
      .sort((a, b) => a.localeCompare(b, "zh-CN"));
  });

  ipcMain.handle("fs:readText", async (_e, filePath: string) => {
    return fs.readFile(filePath, "utf-8");
  });

  ipcMain.handle(
    "fs:writeText",
    async (_e, filePath: string, content: string) => {
      await ensureWritable(filePath);
      // 中文 Excel 默认按 GBK 解码无 BOM 的 CSV，会显示乱码；
      // 写 UTF-8 BOM 头让 Excel 正确识别为 UTF-8。
      const bom = content.charCodeAt(0) === 0xfeff ? content : "﻿" + content;
      await fs.writeFile(filePath, bom, "utf-8");
    },
  );

  ipcMain.handle(
    "fs:writeBinary",
    async (_e, filePath: string, bytes: number[]) => {
      await ensureWritable(filePath);
      await fs.writeFile(filePath, Buffer.from(bytes));
    },
  );

  ipcMain.handle("fs:readBinary", async (_e, filePath: string) => {
    const buf = await fs.readFile(filePath);
    return Array.from(buf);
  });

  ipcMain.handle("guild-members:watch", async (_e, dirPath: string) => {
    startGuildMemberWatch(dirPath);
    return { ok: true };
  });

  ipcMain.handle("guild-members:unwatch", async () => {
    stopGuildMemberWatch();
    return { ok: true };
  });

  ipcMain.handle(
    "guild-members:writeXlsx",
    async (_e, filePath: string, bytes: number[]) => {
      guildMemberWriteSuppressUntil = Date.now() + 2000;
      await fs.writeFile(filePath, Buffer.from(bytes));
      return { ok: true };
    },
  );

  ipcMain.handle("settings:get", async () => readSettingsFromDisk());

  ipcMain.handle("settings:set", async (_e, partial: Partial<AppSettings>) => {
    const cur = await readSettingsFromDisk();
    const next: AppSettings = { ...cur, ...partial };
    await writeSettingsToDisk(next);
    return { ok: true };
  });

  ipcMain.handle("honor:get", async () => readHonorFile());

  ipcMain.handle("honor:save",
    async (_e, data: { records: HonorRecord[]; titleIds?: string[] }) => {
      await writeHonorFile(data);
      return { ok: true };
    },
  );

  ipcMain.handle("guild-members:get", async () => readGuildMembersFile());

  ipcMain.handle("guild-members:save", async (_e, data: GuildMemberData) => {
    await writeGuildMembersFile(data);
    return { ok: true };
  });

  ipcMain.handle("paths:userData", async () => app.getPath("userData"));

  ipcMain.handle(
    "fs:rename",
    async (_e, oldPath: string, newName: string) => {
      try {
        const normalized = path.normalize(oldPath);
        const dir = path.dirname(normalized);
        const ext = path.extname(normalized);
        const newPath = path.join(dir, newName.endsWith(ext) ? newName : newName + ext);
        if (normalized === newPath) return { ok: true, newPath };
        await fs.rename(normalized, newPath);
        return { ok: true, newPath };
      } catch (err: any) {
        console.error("fs:rename failed", err);
        return { ok: false, newPath: "", error: err?.message ?? String(err) };
      }
    },
  );

  ipcMain.handle("window:minimize", () => {
    mainWindow?.minimize();
  });

  ipcMain.handle("window:close", () => {
    mainWindow?.close();
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  app.quit();
});
