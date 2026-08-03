import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Panel, PanelGroup } from "react-resizable-panels";
import { ConfirmModal } from "@/components/ConfirmModal";
import { CsvPreview } from "@/components/CsvPreview";
import { MainToolbar } from "@/components/MainToolbar";
import { ResizeHandle } from "@/components/ResizeHandle";
import { RightSidebar } from "@/components/RightSidebar";
import { Sidebar } from "@/components/Sidebar";
import { StatsPanel } from "@/components/StatsPanel";
import { TitleBar } from "@/components/TitleBar";
import { Toast, type ToastItem } from "@/components/Toast";
import { ThemeProvider } from "@/components/ThemeProvider";
import { HONOR_TITLE_IDS } from "@/config/cleanupConfig";
import type { GuildMemberData, HonorRecord } from "@/types/electron";
import {
  countValidPlayers,
  findNameColumnIndex,
  gridToCsvString,
  keepOwnSideOnly,
  parseCsvToGrid,
  removeColumnsOnly,
  type ParsedGrid,
} from "@/lib/csvUtils";
import { gridToXlsxBytes } from "@/lib/exportXlsx";
import { buildRenameMap } from "@/lib/guildMemberRename";
import {
  GUILD_MEMBER_XLSX_NAME,
  guildMemberRowsToData,
  guildMemberRowsToXlsxBytes,
  mergeGuildMemberRows,
  parseGuildMemberXlsx,
  type GuildMemberRow,
} from "@/lib/guildMemberXlsx";
import {
  adjustHonorCountForPlayerMonth,
  adjustHonorCountForPlayerMonthPrefix,
  adjustHonorCountForPlayerTotal,
  formatYmPrefixLabel,
  formatYearMonthLabel,
  monthlyHonorRankingForTitle,
  monthlyHonorRankingForTitleInMonth,
  removePlayerFromTitleMonth,
  removePlayerFromTitleMonthPrefix,
  removePlayerFromTitleTotal,
  todayYmd,
  totalHonorRankingForTitle,
} from "@/lib/honorUtils";
import { buildStatsMatrix } from "@/lib/statsMatrix";
import {
  buildStatsColumnLayout,
  statsTitleFromGroups,
  type StatsColumnGroup,
} from "@/lib/statsColumnLayout";
import type { SidebarMonthGroup } from "@/types/electron";
import { joinPath } from "@/lib/pathUtils";

const MAX_HISTORY = 80;

function cloneGrid(g: ParsedGrid): ParsedGrid {
  return {
    ...(g.guildMetaRow ? { guildMetaRow: [...g.guildMetaRow] } : {}),
    headers: [...g.headers],
    rows: g.rows.map((r) => [...r]),
  };
}

function snapshotHonor(records: HonorRecord[]): HonorRecord[] {
  return records.map((r) => ({ ...r }));
}

export default function App() {
  const [folderPath, setFolderPath] = useState<string | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [previewFile, setPreviewFile] = useState<string | null>(null);
  const [selectedForStats, setSelectedForStats] = useState<Set<string>>(
    () => new Set(),
  );

  const [grid, setGrid] = useState<ParsedGrid | null>(null);
  const gridRef = useRef<ParsedGrid | null>(null);
  gridRef.current = grid;
  const [rawText, setRawText] = useState<string | null>(null);
  const [selectedOriginalRowIndex, setSelectedOriginalRowIndex] = useState<
    number | null
  >(null);

  const [undoStack, setUndoStack] = useState<ParsedGrid[]>([]);
  const [redoStack, setRedoStack] = useState<ParsedGrid[]>([]);

  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);

  const [organizeResetKey, setOrganizeResetKey] = useState(0);

  const [honorRecords, setHonorRecords] = useState<HonorRecord[]>([]);
  const honorRef = useRef<HonorRecord[]>([]);
  honorRef.current = honorRecords;
  const [honorTitleIds, setHonorTitleIds] = useState<string[]>([
    ...HONOR_TITLE_IDS,
  ]);
  const [guildMembers, setGuildMembers] = useState<GuildMemberData>({ members: [], apprentices: [] });
  const guildMemberXlsxRowsRef = useRef<GuildMemberRow[]>([]);
  const folderPathRef = useRef<string | null>(null);
  folderPathRef.current = folderPath;
  const honorTitleIdsRef = useRef(honorTitleIds);
  honorTitleIdsRef.current = honorTitleIds;
  const [honorUndo, setHonorUndo] = useState<HonorRecord[][]>([]);
  const [honorRedo, setHonorRedo] = useState<HonorRecord[][]>([]);
  const [honorActiveTitle, setHonorActiveTitle] = useState<string>(
    HONOR_TITLE_IDS[0] ?? "群龙",
  );
  /** undefined：从未保存过，用内置预设；[]：用户明确清空 */
  const [csvSavedRemove, setCsvSavedRemove] = useState<string[] | undefined>(
    undefined,
  );
  const [csvSavedSort, setCsvSavedSort] = useState<string[] | undefined>(
    undefined,
  );

  const [sidebarGroups, setSidebarGroups] = useState<SidebarMonthGroup[]>([]);
  const [sidebarFileToGroup, setSidebarFileToGroup] = useState<
    Record<string, string>
  >({});
  const [previewHonorYm, setPreviewHonorYm] = useState<string | null>(null);

  const [statsOpen, setStatsOpen] = useState(false);
  const [statsItems, setStatsItems] = useState<{ name: string; count: number }[]>(
    [],
  );
  const [statsColumnGroups, setStatsColumnGroups] = useState<
    StatsColumnGroup[]
  >([]);
  const [statsPresence, setStatsPresence] = useState<
    Map<string, Set<string>>
  >(() => new Map());
  const [statsAfk, setStatsAfk] = useState<
    Map<string, Set<string>>
  >(() => new Map());
  const [statsTitleText, setStatsTitleText] = useState("帮战出勤次数");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmResolveRef = useRef<((v: boolean) => void) | null>(null);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmTitle, setConfirmTitle] = useState<string | undefined>();
  const [confirmVariant, setConfirmVariant] = useState<"default" | "danger">("default");

  const [alertOpen, setAlertOpen] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastSeqRef = useRef(0);

  const showToast = useCallback((message: string) => {
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, message });
  }, []);

  const requestConfirm = useCallback(
    (message: string, title?: string, variant: "default" | "danger" = "default"): Promise<boolean> => {
      return new Promise((resolve) => {
        confirmResolveRef.current = resolve;
        setConfirmMessage(message);
        setConfirmTitle(title);
        setConfirmVariant(variant);
        setConfirmOpen(true);
      });
    },
    [],
  );

  const [alertTitle, setAlertTitle] = useState<string | undefined>(undefined);

  const showAlert = useCallback((message: string, title?: string) => {
    setAlertMessage(message);
    setAlertTitle(title);
    setAlertOpen(true);
  }, []);

  const handleImportGuildMembers = useCallback(async () => {
    const filePath = await window.api.openFileDialog({
      filters: [
        { name: "文本/CSV", extensions: ["txt", "csv"] },
      ],
    });
    if (!filePath) return;
    try {
      const text = await window.api.readTextFile(filePath);
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      const members: string[] = [];
      const apprentices: string[] = [];
      let currentZone: "members" | "apprentices" | null = null;

      for (const line of lines) {
        const stripped = line.replace(/^[#\-\s*•·]+|[#\-\s*•·]+$/g, "").trim();

        if (stripped === "帮众" || stripped === "成员" || stripped === "帮会成员") {
          currentZone = "members";
          continue;
        }
        if (stripped === "学徒" || stripped === "学徒成员") {
          currentZone = "apprentices";
          continue;
        }

        const cells = line.split(/[,，\t]/).map((n) => n.trim()).filter((n) => n.length > 0);

        if (cells.length === 2) {
          const role = cells[1];
          if (role.includes("帮众") || role.includes("成员")) {
            members.push(cells[0]);
            continue;
          }
          if (role.includes("学徒")) {
            apprentices.push(cells[0]);
            continue;
          }
        }

        if (currentZone) {
          for (const name of cells) {
            if (name === "帮众" || name === "学徒" || name === "成员" || name === "帮会成员" || name === "学徒成员") continue;
            if (currentZone === "members") members.push(name);
            else apprentices.push(name);
          }
        } else {
          for (const name of cells) {
            if (name === "帮众" || name === "学徒" || name === "成员" || name === "帮会成员" || name === "学徒成员") continue;
            members.push(name);
          }
        }
      }

      const uniqueMembers = [...new Set(members)];
      const uniqueApprentices = [...new Set(apprentices)];
      const total = uniqueMembers.length + uniqueApprentices.length;

      if (total === 0) {
        showAlert("未从文件中解析到任何成员名称");
        return;
      }

      const data: GuildMemberData = { members: uniqueMembers, apprentices: uniqueApprentices };
      setGuildMembers(data);
      await window.api.saveGuildMembers(data);

      const parts: string[] = [];
      if (uniqueMembers.length > 0) parts.push(`帮众 ${uniqueMembers.length} 人`);
      if (uniqueApprentices.length > 0) parts.push(`学徒 ${uniqueApprentices.length} 人`);
      showAlert(`已导入 ${parts.join("，")}`);
    } catch {
      showAlert("读取文件失败，请检查文件路径");
    }
  }, [showAlert]);

  const loadGuildMembersFromXlsx = useCallback(async (dir: string) => {
    try {
      const xlsxPath = joinPath(dir, GUILD_MEMBER_XLSX_NAME);
      const bytes = await window.api.readBinaryFile(xlsxPath);
      const rows = parseGuildMemberXlsx(bytes);
      if (rows.length > 0) {
        guildMemberXlsxRowsRef.current = rows;
        const data = guildMemberRowsToData(rows);
        setGuildMembers(data);
        await window.api.saveGuildMembers(data);
        return;
      }
    } catch {
      // xlsx 不存在或读取失败，回退到 JSON
    }
    guildMemberXlsxRowsRef.current = [];
    const gm = await window.api.getGuildMembers();
    setGuildMembers(gm);
  }, []);

  const handleSaveGuildMembers = useCallback(async (data: GuildMemberData) => {
    const oldData = guildMembers;
    const renameMap = buildRenameMap(oldData, data);

    // 批量改名：同步更新 CSV grid、荣誉数据、文件夹内所有 CSV
    if (renameMap.size > 0) {
      const g = gridRef.current;
      if (g) {
        const nameIdx = findNameColumnIndex(g.headers);
        if (nameIdx >= 0) {
          const nextGrid: ParsedGrid = {
            ...g,
            rows: g.rows.map((row) => {
              const cellName = String(row[nameIdx] ?? "").trim();
              const newName = renameMap.get(cellName);
              if (newName) {
                const nextRow = [...row];
                nextRow[nameIdx] = newName;
                return nextRow;
              }
              return row;
            }),
          };
          setGrid(nextGrid);
          setRawText(gridToCsvString(nextGrid));
        }
      }

      const nextHonor = honorRef.current.map((r) => {
        const newName = renameMap.get(r.playerName);
        return newName ? { ...r, playerName: newName } : r;
      });
      setHonorRecords(nextHonor);
      await window.api.saveHonorData({
        records: nextHonor,
        titleIds: honorTitleIdsRef.current,
      });

      if (folderPath) {
        let savedCount = 0;
        for (const f of files) {
          try {
            const path = joinPath(folderPath, f);
            const text = await window.api.readTextFile(path);
            const fg = parseCsvToGrid(text);
            const fNameIdx = findNameColumnIndex(fg.headers);
            if (fNameIdx < 0) continue;
            let changed = false;
            const nextRows = fg.rows.map((row) => {
              const cellName = String(row[fNameIdx] ?? "").trim();
              const newName = renameMap.get(cellName);
              if (newName) {
                changed = true;
                const nr = [...row];
                nr[fNameIdx] = newName;
                return nr;
              }
              return row;
            });
            if (changed) {
              await window.api.writeTextFile(path, gridToCsvString({ ...fg, rows: nextRows }));
              savedCount++;
            }
          } catch {
            // skip unreadable files
          }
        }
        if (savedCount > 0) {
          const pairs = [...renameMap.entries()].map(([o, n]) => `「${o}」→「${n}」`).join("、");
          showToast(`已改名 ${pairs}，同步更新了 ${savedCount} 个CSV文件`);
        }
      }
    }

    setGuildMembers(data);
    await window.api.saveGuildMembers(data);

    // 同步写回 xlsx
    if (folderPath) {
      try {
        const xlsxPath = joinPath(folderPath, GUILD_MEMBER_XLSX_NAME);
        const existingRows = guildMemberXlsxRowsRef.current;
        const merged = mergeGuildMemberRows(existingRows, oldData, data);
        const bytes = guildMemberRowsToXlsxBytes(merged);
        guildMemberXlsxRowsRef.current = merged;
        await window.api.writeGuildMemberXlsx(xlsxPath, bytes);
      } catch (e) {
        console.error("写入帮会成员 xlsx 失败:", e);
      }
    }
  }, [files, folderPath, guildMembers, loadGuildMembersFromXlsx, showToast]);

  const refreshFiles = useCallback(async (dir: string) => {
    const list = await window.api.listCsv(dir);
    setFiles(list);
  }, []);

  useEffect(() => {
    void (async () => {
      const s = await window.api.getSettings();
      if (s.lastFolderPath) {
        setFolderPath(s.lastFolderPath);
        await refreshFiles(s.lastFolderPath);
        await loadGuildMembersFromXlsx(s.lastFolderPath);
        await window.api.watchGuildMemberXlsx(s.lastFolderPath);
      } else {
        // 没有历史文件夹时，从 JSON 加载成员
        const gm = await window.api.getGuildMembers();
        setGuildMembers(gm);
      }
      if (s.csvRemoveColumnHeaders !== undefined)
        setCsvSavedRemove([...s.csvRemoveColumnHeaders]);
      if (s.csvSortPriority !== undefined)
        setCsvSavedSort([...s.csvSortPriority]);
      if (s.sidebarGroups?.length)
        setSidebarGroups([...s.sidebarGroups]);
      if (s.sidebarFileToGroup)
        setSidebarFileToGroup({ ...s.sidebarFileToGroup });
      const h = await window.api.getHonorData();
      setHonorRecords(h.records);
      if (h.titleIds?.length) setHonorTitleIds([...h.titleIds]);
    })();
  }, [refreshFiles, loadGuildMembersFromXlsx]);

  useEffect(() => {
    if (
      honorTitleIds.length > 0 &&
      !honorTitleIds.includes(honorActiveTitle)
    ) {
      setHonorActiveTitle(honorTitleIds[0]!);
    }
  }, [honorTitleIds, honorActiveTitle]);

  // 监听帮会成员名单.xlsx 外部修改（如用 Excel 编辑保存）
  useEffect(() => {
    const unsubscribe = window.api.onGuildMemberXlsxChanged(async (filePath) => {
      try {
        const bytes = await window.api.readBinaryFile(filePath);
        const rows = parseGuildMemberXlsx(bytes);
        if (rows.length > 0) {
          const newData = guildMemberRowsToData(rows);
          const oldData = guildMembers;
          const renameMap = buildRenameMap(oldData, newData);

          if (renameMap.size > 0) {
            const g = gridRef.current;
            if (g) {
              const nameIdx = findNameColumnIndex(g.headers);
              if (nameIdx >= 0) {
                const nextGrid: ParsedGrid = {
                  ...g,
                  rows: g.rows.map((row) => {
                    const cellName = String(row[nameIdx] ?? "").trim();
                    const newName = renameMap.get(cellName);
                    if (newName) {
                      const nextRow = [...row];
                      nextRow[nameIdx] = newName;
                      return nextRow;
                    }
                    return row;
                  }),
                };
                setGrid(nextGrid);
                setRawText(gridToCsvString(nextGrid));
              }
            }

            const nextHonor = honorRef.current.map((r) => {
              const newName = renameMap.get(r.playerName);
              return newName ? { ...r, playerName: newName } : r;
            });
            setHonorRecords(nextHonor);
            await window.api.saveHonorData({
              records: nextHonor,
              titleIds: honorTitleIdsRef.current,
            });

            if (folderPath) {
              let savedCount = 0;
              for (const f of files) {
                try {
                  const path = joinPath(folderPath, f);
                  const text = await window.api.readTextFile(path);
                  const fg = parseCsvToGrid(text);
                  const fNameIdx = findNameColumnIndex(fg.headers);
                  if (fNameIdx < 0) continue;
                  let changed = false;
                  const nextRows = fg.rows.map((row) => {
                    const cellName = String(row[fNameIdx] ?? "").trim();
                    const newName = renameMap.get(cellName);
                    if (newName) {
                      changed = true;
                      const nr = [...row];
                      nr[fNameIdx] = newName;
                      return nr;
                    }
                    return row;
                  });
                  if (changed) {
                    await window.api.writeTextFile(path, gridToCsvString({ ...fg, rows: nextRows }));
                    savedCount++;
                  }
                } catch {
                  // skip unreadable files
                }
              }
              if (savedCount > 0) {
                const pairs = [...renameMap.entries()].map(([o, n]) => `「${o}」→「${n}」`).join("、");
                showToast(`检测到改名 ${pairs}，已同步更新 ${savedCount} 个CSV文件`);
                return;
              }
            }
          }

          guildMemberXlsxRowsRef.current = rows;
          setGuildMembers(newData);
          await window.api.saveGuildMembers(newData);
          showToast("检测到帮会成员名单.xlsx 更新，已自动同步");
        }
      } catch {
        // 读取失败，忽略
      }
    });

    return () => {
      unsubscribe();
    };
  }, [files, folderPath, guildMembers, showToast]);

  const commitGrid = useCallback((next: ParsedGrid) => {
    const prev = gridRef.current;
    if (prev) {
      setUndoStack((u) => [...u, cloneGrid(prev)].slice(-MAX_HISTORY));
    }
    setRedoStack([]);
    setGrid(next);
    setRawText(gridToCsvString(next));
  }, []);

  const pickFolder = useCallback(async () => {
    const dir = await window.api.selectFolder();
    if (!dir) return;
    setFolderPath(dir);
    await window.api.setSettings({ lastFolderPath: dir });
    await refreshFiles(dir);
    await loadGuildMembersFromXlsx(dir);
    await window.api.watchGuildMemberXlsx(dir);
    setPreviewFile(null);
    setGrid(null);
    setRawText(null);
    setSelectedOriginalRowIndex(null);
    setUndoStack([]);
    setRedoStack([]);
    setSortCol(null);
    setSortDir(null);
    setSelectedForStats(new Set());
    setPreviewHonorYm(null);
  }, [refreshFiles, loadGuildMembersFromXlsx]);

  const loadPreview = useCallback(
    async (name: string, honorMonthYm: string | null) => {
      if (!folderPath) return;
      const path = joinPath(folderPath, name);
      const text = await window.api.readTextFile(path);
      const g = parseCsvToGrid(text);
      setPreviewFile(name);
      setRawText(text);
      setGrid(g);
      setPreviewHonorYm(honorMonthYm);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedOriginalRowIndex(null);
      setSortCol(null);
      setSortDir(null);
      setOrganizeResetKey((k) => k + 1);
    },
    [folderPath],
  );

  const validCount = useMemo(() => {
    if (!grid) return null;
    return countValidPlayers(grid);
  }, [grid]);

  const selectedPlayerName = useMemo(() => {
    if (!grid || selectedOriginalRowIndex === null) return null;
    const row = grid.rows[selectedOriginalRowIndex];
    if (!row) return null;
    const ni = findNameColumnIndex(grid.headers);
    const name = String(row[ni] ?? "").trim();
    return name || null;
  }, [grid, selectedOriginalRowIndex]);

  const honorTotalForTitle = useMemo(
    () => totalHonorRankingForTitle(honorRecords, honorActiveTitle),
    [honorRecords, honorActiveTitle],
  );
  const honorMonthForTitle = useMemo(() => {
    if (previewHonorYm) {
      return monthlyHonorRankingForTitleInMonth(
        honorRecords,
        honorActiveTitle,
        previewHonorYm,
      );
    }
    return monthlyHonorRankingForTitle(honorRecords, honorActiveTitle);
  }, [honorRecords, honorActiveTitle, previewHonorYm]);

  const honorMonthDisplayLabel = useMemo(
    () =>
      previewHonorYm
        ? formatYmPrefixLabel(previewHonorYm)
        : formatYearMonthLabel(),
    [previewHonorYm],
  );

  const persistSidebar = useCallback(
    async (nextGroups: SidebarMonthGroup[], nextMap: Record<string, string>) => {
      setSidebarGroups(nextGroups);
      setSidebarFileToGroup(nextMap);
      await window.api.setSettings({
        sidebarGroups: nextGroups,
        sidebarFileToGroup: nextMap,
      });
    },
    [],
  );

  const persistHonor = useCallback(async (next: HonorRecord[]) => {
    setHonorRecords(next);
    await window.api.saveHonorData({
      records: next,
      titleIds: honorTitleIdsRef.current,
    });
  }, []);

  const pushHonorUndo = useCallback((current: HonorRecord[]) => {
    setHonorUndo((u) => [...u, snapshotHonor(current)].slice(-MAX_HISTORY));
    setHonorRedo([]);
  }, []);

  const handleAddHonor = useCallback(async () => {
    if (!selectedPlayerName) return;
    pushHonorUndo(honorRecords);
    const dateStr = previewHonorYm
      ? `${previewHonorYm}-15`
      : todayYmd();
    const rec: HonorRecord = {
      id: crypto.randomUUID(),
      playerName: selectedPlayerName,
      title: honorActiveTitle,
      date: dateStr,
    };
    const next = [...honorRecords, rec];
    await persistHonor(next);
  }, [
    honorActiveTitle,
    honorRecords,
    persistHonor,
    previewHonorYm,
    pushHonorUndo,
    selectedPlayerName,
  ]);

  const handleHonorUndo = useCallback(async () => {
    if (!honorUndo.length) return;
    const prev = honorUndo[honorUndo.length - 1];
    setHonorRedo((r) => [snapshotHonor(honorRef.current), ...r]);
    setHonorRecords(prev);
    await window.api.saveHonorData({
      records: prev,
      titleIds: honorTitleIdsRef.current,
    });
    setHonorUndo((u) => u.slice(0, -1));
  }, [honorUndo]);

  const handleHonorRedo = useCallback(async () => {
    if (!honorRedo.length) return;
    const next = honorRedo[0];
    setHonorUndo((u) => [...u, snapshotHonor(honorRef.current)].slice(-MAX_HISTORY));
    setHonorRecords(next);
    await window.api.saveHonorData({
      records: next,
      titleIds: honorTitleIdsRef.current,
    });
    setHonorRedo((r) => r.slice(1));
  }, [honorRedo]);

  const handleHonorAdjustMonth = useCallback(
    async (playerName: string, count: number) => {
      pushHonorUndo(honorRef.current);
      const next = previewHonorYm
        ? adjustHonorCountForPlayerMonthPrefix(
            honorRef.current,
            playerName,
            honorActiveTitle,
            count,
            previewHonorYm,
          )
        : adjustHonorCountForPlayerMonth(
            honorRef.current,
            playerName,
            honorActiveTitle,
            count,
          );
      await persistHonor(next);
    },
    [honorActiveTitle, persistHonor, previewHonorYm, pushHonorUndo],
  );

  const handleHonorAdjustTotal = useCallback(
    async (playerName: string, count: number) => {
      pushHonorUndo(honorRef.current);
      const next = adjustHonorCountForPlayerTotal(
        honorRef.current,
        playerName,
        honorActiveTitle,
        count,
      );
      await persistHonor(next);
    },
    [honorActiveTitle, persistHonor, pushHonorUndo],
  );

  const handleHonorRemoveMonth = useCallback(
    async (playerName: string) => {
      pushHonorUndo(honorRef.current);
      const next = previewHonorYm
        ? removePlayerFromTitleMonthPrefix(
            honorRef.current,
            playerName,
            honorActiveTitle,
            previewHonorYm,
          )
        : removePlayerFromTitleMonth(
            honorRef.current,
            playerName,
            honorActiveTitle,
          );
      await persistHonor(next);
    },
    [honorActiveTitle, persistHonor, previewHonorYm, pushHonorUndo],
  );

  const handleHonorRemoveTotal = useCallback(
    async (playerName: string) => {
      pushHonorUndo(honorRef.current);
      const next = removePlayerFromTitleTotal(
        honorRef.current,
        playerName,
        honorActiveTitle,
      );
      await persistHonor(next);
    },
    [honorActiveTitle, persistHonor, pushHonorUndo],
  );

  const persistHonorTitlesAndRecords = useCallback(
    async (records: HonorRecord[], titles: string[]) => {
      setHonorTitleIds(titles);
      setHonorRecords(records);
      await window.api.saveHonorData({ records, titleIds: titles });
    },
    [],
  );

  const handleHonorAddTitle = useCallback(
    async (name: string) => {
      const t = name.trim();
      if (!t || honorTitleIdsRef.current.includes(t)) return;
      pushHonorUndo(honorRef.current);
      const nextTitles = [...honorTitleIdsRef.current, t];
      await persistHonorTitlesAndRecords(honorRef.current, nextTitles);
      setHonorActiveTitle(t);
    },
    [persistHonorTitlesAndRecords, pushHonorUndo],
  );

  const handleHonorRenameTitle = useCallback(
    async (oldName: string, newName: string) => {
      const t = newName.trim();
      if (!t || t === oldName || honorTitleIdsRef.current.includes(t)) return;
      pushHonorUndo(honorRef.current);
      const nextTitles = honorTitleIdsRef.current.map((x) =>
        x === oldName ? t : x,
      );
      const nextRec = honorRef.current.map((r) =>
        r.title === oldName ? { ...r, title: t } : r,
      );
      await persistHonorTitlesAndRecords(nextRec, nextTitles);
      if (honorActiveTitle === oldName) setHonorActiveTitle(t);
    },
    [honorActiveTitle, persistHonorTitlesAndRecords, pushHonorUndo],
  );

  const handleHonorDeleteTitle = useCallback(
    async (name: string) => {
      const ok = await requestConfirm(
        `确定删除称号「${name}」？该称号下的所有荣誉记录将一并删除（可用撤销恢复）。`,
        "删除称号",
        "danger",
      );
      if (!ok) return;
      pushHonorUndo(honorRef.current);
      let nextTitles = honorTitleIdsRef.current.filter((x) => x !== name);
      if (nextTitles.length === 0) nextTitles = ["群龙"];
      const nextRec = honorRef.current.filter((r) => r.title !== name);
      await persistHonorTitlesAndRecords(nextRec, nextTitles);
      if (honorActiveTitle === name)
        setHonorActiveTitle(nextTitles[0] ?? "群龙");
    },
    [honorActiveTitle, persistHonorTitlesAndRecords, pushHonorUndo, requestConfirm],
  );

  const handleAutoAssign = useCallback(async () => {
    const g = gridRef.current;
    if (!g || !g.headers.length) {
      showAlert("请先打开一个 CSV 文件");
      return;
    }
    const headers = g.headers;
    const nameIdx = findNameColumnIndex(headers);

    const findCol = (keywords: string[]): number => {
      for (const kw of keywords) {
        const idx = headers.findIndex((h) => h.includes(kw));
        if (idx >= 0) return idx;
      }
      return -1;
    };

    const parseNum = (val: string): number => {
      const n = parseFloat(val);
      return Number.isNaN(n) ? 0 : n;
    };

    const beatCol = findCol(["击败/清泉", "击败"]);
    const dmgPlayerCol = findCol(["对玩家伤害"]);
    const dmgBuildCol = findCol(["对建筑伤害"]);
    const healCol = findCol(["治疗值", "治疗量"]);

    const dateStr = previewHonorYm
      ? `${previewHonorYm}-15`
      : todayYmd();

    const results: { title: string; names: string[] }[] = [];
    const newRecords: HonorRecord[] = [];

    const addRecord = (playerName: string, title: string) => {
      newRecords.push({
        id: crypto.randomUUID(),
        playerName,
        title,
        date: dateStr,
      });
    };

    if (beatCol >= 0) {
      let bestName = "";
      let bestVal = -1;
      for (const row of g.rows) {
        const name = String(row[nameIdx] ?? "").trim();
        if (!name) continue;
        const raw = String(row[beatCol] ?? "");
        const slashIdx = raw.indexOf("/");
        const val = parseNum(slashIdx >= 0 ? raw.slice(0, slashIdx) : raw);
        if (val > bestVal) {
          bestVal = val;
          bestName = name;
        }
      }
      if (bestName) {
        addRecord(bestName, "击败");
        results.push({ title: "击败", names: [bestName] });
      }
    }

    if (dmgPlayerCol >= 0) {
      let bestName = "";
      let bestVal = -1;
      for (const row of g.rows) {
        const name = String(row[nameIdx] ?? "").trim();
        if (!name) continue;
        const val = parseNum(String(row[dmgPlayerCol] ?? ""));
        if (val > bestVal) {
          bestVal = val;
          bestName = name;
        }
      }
      if (bestName) {
        addRecord(bestName, "人伤");
        results.push({ title: "人伤", names: [bestName] });
      }
    }

    if (dmgBuildCol >= 0) {
      let bestName = "";
      let bestVal = -1;
      for (const row of g.rows) {
        const name = String(row[nameIdx] ?? "").trim();
        if (!name) continue;
        const val = parseNum(String(row[dmgBuildCol] ?? ""));
        if (val > bestVal) {
          bestVal = val;
          bestName = name;
        }
      }
      if (bestName) {
        addRecord(bestName, "塔伤");
        results.push({ title: "塔伤", names: [bestName] });
      }
    }

    if (healCol >= 0) {
      let bestName = "";
      let bestVal = -1;
      for (const row of g.rows) {
        const name = String(row[nameIdx] ?? "").trim();
        if (!name) continue;
        const val = parseNum(String(row[healCol] ?? ""));
        if (val > bestVal) {
          bestVal = val;
          bestName = name;
        }
      }
      if (bestName) {
        addRecord(bestName, "治疗");
        results.push({ title: "治疗", names: [bestName] });
      }
    }

    const afkNames: string[] = [];
    for (const row of g.rows) {
      const name = String(row[nameIdx] ?? "").trim();
      if (!name) continue;
      const dmgP = dmgPlayerCol >= 0 ? parseNum(String(row[dmgPlayerCol] ?? "")) : 0;
      const dmgB = dmgBuildCol >= 0 ? parseNum(String(row[dmgBuildCol] ?? "")) : 0;
      const heal = healCol >= 0 ? parseNum(String(row[healCol] ?? "")) : 0;
      if (dmgP < 100000 && dmgB < 100000 && heal < 100000) {
        afkNames.push(name);
        addRecord(name, "挂机");
      }
    }
    if (afkNames.length > 0) {
      results.push({ title: "挂机", names: afkNames });
    }

    if (newRecords.length === 0) {
      showAlert("未找到可自动分配的称号数据");
      return;
    }

    const autoTitles = [...new Set(newRecords.map((r) => r.title))];
    const missingTitles = autoTitles.filter((t) => !honorTitleIdsRef.current.includes(t));
    const nextTitleIds = [...honorTitleIdsRef.current, ...missingTitles];

    pushHonorUndo(honorRef.current);
    const next = [...honorRef.current, ...newRecords];
    setHonorRecords(next);
    setHonorTitleIds(nextTitleIds);
    await window.api.saveHonorData({
      records: next,
      titleIds: nextTitleIds,
    });

    const msg = results
      .map((r) => `【${r.title}】${r.names.join("、")}`)
      .join("\n");
    showAlert(msg, "称号添加完成！");
  }, [persistHonor, previewHonorYm, pushHonorUndo, showAlert]);

  const handleApplyCsvConfig = useCallback(
    async (remove: Set<string>, sortPriority: string[]) => {
      const removeArr = [...remove];
      const sortArr = [...sortPriority];
      setCsvSavedRemove(removeArr);
      setCsvSavedSort(sortArr);
      await window.api.setSettings({
        csvRemoveColumnHeaders: removeArr,
        csvSortPriority: sortArr,
      });
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      const cur = gridRef.current;
      if (!u.length || !cur) return u;
      const prev = u[u.length - 1];
      setRedoStack((r) => [cloneGrid(cur), ...r].slice(0, MAX_HISTORY));
      setGrid(prev);
      setRawText(gridToCsvString(prev));
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      const cur = gridRef.current;
      if (!r.length || !cur) return r;
      const next = r[0];
      setUndoStack((u) => [...u, cloneGrid(cur)].slice(-MAX_HISTORY));
      setGrid(next);
      setRawText(gridToCsvString(next));
      return r.slice(1);
    });
  }, []);

  const handleKeepOwn = useCallback(async () => {
    if (rawText == null) return;
    const g = keepOwnSideOnly(rawText);
    commitGrid(g);
    if (folderPath && previewFile) {
      const path = joinPath(folderPath, previewFile);
      try {
        await window.api.writeTextFile(path, gridToCsvString(g));
        showToast("已自动保存「只保留本方帮战数据」修改");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        showToast(`保存失败：${msg}`);
      }
    }
  }, [commitGrid, folderPath, previewFile, rawText, showToast]);

  const handleRemoveColumnsOnly = useCallback(
    async (columnsToRemove: Set<string>) => {
      if (!grid) return;
      const g = removeColumnsOnly(grid, columnsToRemove);
      commitGrid(g);
      if (folderPath && previewFile) {
        const path = joinPath(folderPath, previewFile);
        try {
          await window.api.writeTextFile(path, gridToCsvString(g));
          showToast("已自动保存「整理」修改");
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          showToast(`保存失败：${msg}`);
        }
      }
    },
    [commitGrid, folderPath, grid, previewFile, showToast],
  );

  const exportCsvPath = useCallback(async () => {
    if (!grid || !previewFile) return;
    const path = await window.api.saveFileDialog({
      defaultPath: previewFile.replace(/\.csv$/i, "_导出.csv"),
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (!path) return;
    await window.api.writeTextFile(path, gridToCsvString(grid));
  }, [grid, previewFile]);

  const exportXlsxPath = useCallback(async () => {
    if (!grid || !previewFile) return;
    const path = await window.api.saveFileDialog({
      defaultPath: previewFile.replace(/\.csv$/i, "_导出.xlsx"),
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    });
    if (!path) return;
    const bytes = gridToXlsxBytes(grid);
    await window.api.writeBinaryFile(path, bytes);
  }, [grid, previewFile]);

  const runStats = useCallback(async () => {
    if (!folderPath) return;
    const names = [...selectedForStats];
    const columnGroups = buildStatsColumnLayout(
      names,
      sidebarGroups,
      sidebarFileToGroup,
    );
    const flat = columnGroups.flatMap((c) => c.files);
    const grids: ParsedGrid[] = [];
    for (const f of flat) {
      const text = await window.api.readTextFile(joinPath(folderPath, f));
      grids.push(parseCsvToGrid(text));
    }
    const matrix = buildStatsMatrix(grids, flat);
    setStatsItems(matrix.items);
    setStatsColumnGroups(columnGroups);
    setStatsPresence(matrix.presenceByPlayer);
    setStatsAfk(matrix.afkByPlayer);
    setStatsTitleText(statsTitleFromGroups(columnGroups));
    setStatsOpen(true);
  }, [folderPath, selectedForStats, sidebarFileToGroup, sidebarGroups]);

  const toggleStat = useCallback((name: string, checked: boolean) => {
    setSelectedForStats((prev) => {
      const next = new Set(prev);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
  }, []);

  const handleRenameFile = useCallback(
    async (oldName: string, newNameRaw: string) => {
      if (!folderPath) return;
      const sep = folderPath.includes("\\") ? "\\" : "/";
      const oldPath = folderPath + sep + oldName;
      try {
        const result = await window.api.renameFile(oldPath, newNameRaw);
        if (result.ok) {
          const newFileName = result.newPath.split("\\").pop()!;
          setFiles((prev) => prev.map((f) => (f === oldName ? newFileName : f)));
          if (previewFile === oldName) setPreviewFile(newFileName);
          setSidebarFileToGroup((prev) => {
            const next = { ...prev };
            if (oldName in next) {
              next[newFileName] = next[oldName];
              delete next[oldName];
            }
            return next;
          });
          setSelectedForStats((prev) => {
            const next = new Set(prev);
            if (next.has(oldName)) {
              next.delete(oldName);
              next.add(newFileName);
            }
            return next;
          });
          showToast(`已重命名为「${newFileName}」`);
        } else {
          showToast(`重命名失败：${(result as any).error || "未知错误"}`);
        }
      } catch (err: any) {
        console.error("renameFile error", err);
        showToast(`重命名失败：${err?.message || "未知错误"}`);
      }
    },
    [folderPath, previewFile, showToast],
  );

  const headerClickStable = useCallback(
    (col: number) => {
      if (sortCol !== col) {
        setSortCol(col);
        setSortDir("desc");
        return;
      }
      if (sortDir === "desc") {
        setSortDir("asc");
        return;
      }
      if (sortDir === "asc") {
        setSortCol(null);
        setSortDir(null);
        return;
      }
      setSortDir("desc");
    },
    [sortCol, sortDir],
  );

  return (
    <ThemeProvider>
    <div className="flex h-screen flex-col overflow-hidden bg-[hsl(var(--background))] text-[hsl(var(--foreground))]">
      <TitleBar />
      <PanelGroup
        direction="horizontal"
        autoSaveId="bangzhan-layout"
        className="min-h-0 flex-1"
      >
        <Panel
          defaultSize={20}
          minSize={15}
          maxSize={30}
          className="min-w-0"
        >
          <Sidebar
            folderPath={folderPath}
            files={files}
            previewFile={previewFile}
            selectedForStats={selectedForStats}
            groups={sidebarGroups}
            fileToGroup={sidebarFileToGroup}
            onPersistSidebar={persistSidebar}
            onPickFolder={pickFolder}
            onPreviewFile={loadPreview}
            onToggleStatSelect={toggleStat}
            onRequestConfirm={requestConfirm}
            onRenameFile={handleRenameFile}
          />
        </Panel>

        <ResizeHandle />

        <Panel defaultSize={60} minSize={40} className="min-w-0">
          <div className="flex h-full min-h-0 flex-col">
            <MainToolbar
              canUndo={undoStack.length > 0 && !!grid}
              canRedo={redoStack.length > 0 && !!grid}
              onUndo={handleUndo}
              onRedo={handleRedo}
            />
            <div className="min-h-0 flex-1 px-1 pb-1 pt-0.5">
              <CsvPreview
                grid={grid}
                selectedOriginalRowIndex={selectedOriginalRowIndex}
                onSelectOriginalRow={setSelectedOriginalRowIndex}
                sortCol={sortCol}
                sortDir={sortDir}
                onHeaderClick={headerClickStable}
              />
            </div>
          </div>
        </Panel>

        <ResizeHandle />

        <Panel
          defaultSize={20}
          minSize={15}
          maxSize={35}
          className="min-w-0"
        >
          <RightSidebar
            previewFile={previewFile}
            validCount={validCount}
            grid={grid}
            hasFile={!!grid && !!previewFile}
            savedRemoveColumns={csvSavedRemove}
            savedSortPriority={csvSavedSort}
            onApplyCsvConfig={handleApplyCsvConfig}
            onRemoveColumnsOnly={handleRemoveColumnsOnly}
            onKeepOwn={handleKeepOwn}
            onExportCsv={exportCsvPath}
            onExportXlsx={exportXlsxPath}
            onOpenStats={runStats}
            resetOrganizeKey={organizeResetKey}
            honorTitles={honorTitleIds}
            honorActiveTitle={honorActiveTitle}
            onHonorSelectTitle={setHonorActiveTitle}
            onHonorAddTitle={(t) => void handleHonorAddTitle(t)}
            onHonorRenameTitle={(o, n) => void handleHonorRenameTitle(o, n)}
            onHonorDeleteTitle={(t) => void handleHonorDeleteTitle(t)}
            honorTotalRows={honorTotalForTitle}
            honorMonthRows={honorMonthForTitle}
            honorMonthLabel={honorMonthDisplayLabel}
            selectedPlayerName={selectedPlayerName}
            onAddHonor={handleAddHonor}
            canHonorUndo={honorUndo.length > 0}
            canHonorRedo={honorRedo.length > 0}
            onHonorUndo={() => void handleHonorUndo()}
            onHonorRedo={() => void handleHonorRedo()}
            onHonorAdjustMonthCount={(name, c) =>
              void handleHonorAdjustMonth(name, c)
            }
            onHonorAdjustTotalCount={(name, c) =>
              void handleHonorAdjustTotal(name, c)
            }
            onHonorRemoveMonth={(name) => void handleHonorRemoveMonth(name)}
            onHonorRemoveTotal={(name) => void handleHonorRemoveTotal(name)}
            onAutoAssign={() => void handleAutoAssign()}
            guildMembers={guildMembers}
            onImportGuildMembers={handleImportGuildMembers}
            onSaveGuildMembers={handleSaveGuildMembers}
          />
        </Panel>
      </PanelGroup>

      <StatsPanel
        open={statsOpen}
        title={statsTitleText}
        items={statsItems}
        columnGroups={statsColumnGroups}
        presence={statsPresence}
        afkByPlayer={statsAfk}
        guildMembers={guildMembers.members}
        guildApprentices={guildMembers.apprentices}
        onClose={() => setStatsOpen(false)}
      />

      <ConfirmModal
        open={confirmOpen}
        title={confirmTitle}
        message={confirmMessage}
        variant={confirmVariant}
        onConfirm={() => {
          setConfirmOpen(false);
          confirmResolveRef.current?.(true);
        }}
        onCancel={() => {
          setConfirmOpen(false);
          confirmResolveRef.current?.(false);
        }}
      />

      <ConfirmModal
        open={alertOpen}
        title={alertTitle}
        message={alertMessage}
        confirmLabel="知道了"
        hideCancel
        onConfirm={() => setAlertOpen(false)}
        onCancel={() => setAlertOpen(false)}
      />

      <Toast toast={toast} />
    </div >
    </ThemeProvider>
  );
}
