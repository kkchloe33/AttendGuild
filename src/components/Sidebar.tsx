import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  GripVertical,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { UNGROUPED_ID } from "@/lib/statsColumnLayout";
import type { SidebarMonthGroup } from "@/types/electron";
import { cn } from "@/lib/utils";

type Props = {
  folderPath: string | null;
  files: string[];
  previewFile: string | null;
  selectedForStats: Set<string>;
  groups: SidebarMonthGroup[];
  fileToGroup: Record<string, string>;
  onPersistSidebar: (
    nextGroups: SidebarMonthGroup[],
    nextMap: Record<string, string>,
  ) => void;
  onPickFolder: () => void;
  onPreviewFile: (name: string, honorMonthYm: string | null) => void;
  onToggleStatSelect: (name: string, checked: boolean) => void;
  onRequestConfirm: (message: string, title?: string, variant?: "default" | "danger") => Promise<boolean>;
  onRenameFile: (oldName: string, newName: string) => void;
};

function ymPrefixFromGroup(g: SidebarMonthGroup): string {
  return `${g.year}-${String(g.month).padStart(2, "0")}`;
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export function Sidebar({
  folderPath,
  files,
  previewFile,
  selectedForStats,
  groups,
  fileToGroup,
  onPersistSidebar,
  onPickFolder,
  onPreviewFile,
  onToggleStatSelect,
  onRequestConfirm,
  onRenameFile,
}: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [newYear, setNewYear] = useState(2026);
  const [newMonth, setNewMonth] = useState(1);
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editYear, setEditYear] = useState(2026);
  const [editMonth, setEditMonth] = useState(1);
  const dragNameRef = useRef<string | null>(null);
  const dragGhostRef = useRef<HTMLDivElement | null>(null);
  const [editingFileName, setEditingFileName] = useState<string | null>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);

  const assignFile = useCallback(
    (fileName: string, groupId: string) => {
      const next = { ...fileToGroup, [fileName]: groupId };
      onPersistSidebar(groups, next);
    },
    [fileToGroup, groups, onPersistSidebar],
  );

  const honorYmForFile = useCallback(
    (name: string): string | null => {
      const gid = fileToGroup[name] ?? UNGROUPED_ID;
      if (gid === UNGROUPED_ID) return null;
      const g = groups.find((x) => x.id === gid);
      return g ? ymPrefixFromGroup(g) : null;
    },
    [fileToGroup, groups],
  );

  const handlePreviewClick = useCallback(
    (name: string) => {
      onPreviewFile(name, honorYmForFile(name));
    },
    [honorYmForFile, onPreviewFile],
  );

  const addGroup = () => {
    const id = crypto.randomUUID();
    const label = `${newYear}年${String(newMonth).padStart(2, "0")}月`;
    const nextGroups = [
      ...groups,
      { id, label, year: newYear, month: newMonth },
    ];
    onPersistSidebar(nextGroups, fileToGroup);
  };

  const deleteGroup = (groupId: string) => {
    const nextGroups = groups.filter((g) => g.id !== groupId);
    const nextMap = { ...fileToGroup };
    for (const [f, gid] of Object.entries(nextMap)) {
      if (gid === groupId) delete nextMap[f];
    }
    onPersistSidebar(nextGroups, nextMap);
  };

  const startEditGroup = (g: SidebarMonthGroup) => {
    setEditingGroupId(g.id);
    setEditYear(g.year);
    setEditMonth(g.month);
  };

  const saveEditGroup = () => {
    if (!editingGroupId) return;
    const label = `${editYear}年${String(editMonth).padStart(2, "0")}月`;
    const nextGroups = groups.map((g) =>
      g.id === editingGroupId
        ? { ...g, label, year: editYear, month: editMonth }
        : g,
    );
    onPersistSidebar(nextGroups, fileToGroup);
    setEditingGroupId(null);
  };

  const toggleCollapsed = (id: string) => {
    setCollapsed((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const filesInGroup = (gid: string) =>
    files.filter((f) => (fileToGroup[f] ?? UNGROUPED_ID) === gid);

  const toggleSelectAll = (checked: boolean) => {
    for (const f of files) onToggleStatSelect(f, checked);
  };

  const toggleSelectGroup = (gid: string, checked: boolean) => {
    for (const f of filesInGroup(gid)) onToggleStatSelect(f, checked);
  };

  const applyRangeSelect = () => {
    const sorted = [...groups].sort(
      (a, b) => a.year - b.year || a.month - b.month,
    );
    const ia = sorted.findIndex((g) => g.id === rangeFrom);
    const ib = sorted.findIndex((g) => g.id === rangeTo);
    if (ia < 0 || ib < 0) return;
    const lo = Math.min(ia, ib);
    const hi = Math.max(ia, ib);
    const pick = new Set<string>();
    for (let i = lo; i <= hi; i++) {
      const g = sorted[i];
      if (!g) continue;
      for (const f of filesInGroup(g.id)) pick.add(f);
    }
    for (const f of files) onToggleStatSelect(f, pick.has(f));
  };

  const onDragStart = (e: React.DragEvent, fileName: string) => {
    e.dataTransfer.setData("text/file", fileName);
    e.dataTransfer.effectAllowed = "move";
    dragNameRef.current = fileName;

    const ghost = document.createElement("div");
    ghost.style.cssText =
      "display:flex;align-items:center;gap:4px;border-radius:8px;border:1px solid #d4d4d8;background:#ffffff;padding:2px 6px;font-size:11px;box-shadow:0 2px 8px rgba(0,0,0,0.15);color:#18181b;position:fixed;top:-9999px;left:-9999px;";
    ghost.textContent = fileName;
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 10, 10);
    dragGhostRef.current = ghost;
  };

  const onDragEnd = () => {
    dragNameRef.current = null;
    if (dragGhostRef.current) {
      document.body.removeChild(dragGhostRef.current);
      dragGhostRef.current = null;
    }
  };

  const startRename = useCallback((fileName: string) => {
    setEditingFileName(fileName);
    requestAnimationFrame(() => {
      const el = editInputRef.current;
      if (!el) return;
      el.focus();
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    });
  }, []);

  const commitRename = useCallback(() => {
    if (!editingFileName) return;
    const input = editInputRef.current;
    if (!input) return;
    const newNameRaw = input.value.trim();
    setEditingFileName(null);
    if (newNameRaw && newNameRaw !== editingFileName) {
      onRenameFile(editingFileName, newNameRaw);
    }
  }, [editingFileName, onRenameFile]);

  const cancelRename = useCallback(() => {
    setEditingFileName(null);
  }, []);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const onDropToGroup = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    const fileName = e.dataTransfer.getData("text/file");
    if (fileName) assignFile(fileName, groupId);
  };

  const orderedGroups = useMemo(
    () => [...groups].sort((a, b) => b.year - a.year || b.month - a.month),
    [groups],
  );

  // 默认折叠超过最近两个月的分组（仅首次加载时生效，之后尊重用户手动展开/折叠）
  const defaultCollapseInitialized = useRef(false);
  useEffect(() => {
    if (defaultCollapseInitialized.current || groups.length === 0) return;
    defaultCollapseInitialized.current = true;
    const sorted = [...groups].sort(
      (a, b) => b.year - a.year || b.month - a.month,
    );
    const recentIds = new Set(sorted.slice(0, 2).map((g) => g.id));
    setCollapsed(
      new Set(groups.filter((g) => !recentIds.has(g.id)).map((g) => g.id)),
    );
  }, [groups]);

  const ungroupedFiles = filesInGroup(UNGROUPED_ID);

  const allSelected =
    files.length > 0 && files.every((f) => selectedForStats.has(f));

  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-[hsl(var(--card))]">
      <div className="space-y-3 p-4">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="inline-flex gap-1.5 rounded-xl px-3 transition-all duration-150 active:scale-95"
          onClick={onPickFolder}
        >
          <FolderOpen className="size-3.5 opacity-80" />
          选择
        </Button>
        <p className="break-all text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
          {folderPath ? (
            <span>{folderPath}</span>
          ) : (
            "尚未选择文件夹"
          )}
        </p>
      </div>
      <div className="border-b border-[hsl(var(--border))]" />

<div className="flex flex-col gap-2 px-2 pb-2 pt-3">
  {/* 选中区间：按钮 紧跟在文字旁边 */}
  <div className="flex items-center gap-2 px-2">
    <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">
      选中区间
    </p>
    <Button
      type="button"
      size="icon"
      variant="secondary"
      className="h-6 w-6 shrink-0 rounded-lg transition-all duration-150 active:scale-90"
      disabled={!rangeFrom || !rangeTo}
      onClick={applyRangeSelect}
    >
      <Check className="size-3" />
    </Button>
  </div>
  <div
    className="grid items-center gap-1.5 px-2"
    style={{ gridTemplateColumns: "85px 12px 85px 12px" }}
  >
    <Select
      className="w-full"
      value={rangeFrom}
      onChange={setRangeFrom}
      placeholder="起"
      options={[
        { value: "", label: "起" },
        ...orderedGroups.map((g) => ({ value: g.id, label: g.label })),
      ]}
    />
    <span className="text-center text-[10px] text-[hsl(var(--muted-foreground))]">
      —
    </span>
    <Select
      className="w-full"
      value={rangeTo}
      onChange={setRangeTo}
      placeholder="止"
      options={[
        { value: "", label: "止" },
        ...orderedGroups.map((g) => ({ value: g.id, label: g.label })),
      ]}
    />
    <span />
  </div>

  {/* 新建分组：加号按钮 紧跟在文字旁边 */}
  <div className="flex items-center gap-2 px-2 mt-2">
    <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">
      新建分组
    </p>
    <Button
      type="button"
      size="icon"
      variant="secondary"
      className="h-6 w-6 shrink-0 rounded-lg transition-all duration-150 active:scale-90"
      onClick={addGroup}
    >
      <Plus className="size-3" />
    </Button>
  </div>
  <div
    className="grid items-center gap-1.5 px-2"
    style={{ gridTemplateColumns: "85px 12px 85px 12px" }}
  >
    <Select
      className="w-full"
      value={String(newYear)}
      onChange={(v) => setNewYear(Number(v))}
      options={Array.from({ length: 10 }, (_, i) => 2023 + i).map((y) => ({
        value: String(y),
        label: String(y),
      }))}
    />
    <span className="text-center text-[10px] text-[hsl(var(--muted-foreground))]">
      年
    </span>
    <Select
      className="w-full"
      value={String(newMonth)}
      onChange={(v) => setNewMonth(Number(v))}
      options={MONTHS.map((m) => ({
        value: String(m),
        label: String(m).padStart(2, "0"),
      }))}
    />
    <span className="text-center text-[10px] text-[hsl(var(--muted-foreground))]">
      月
    </span>
  </div>
</div>

      <div className="flex items-center gap-1 px-4 pb-1">
        <p className="flex-1 text-xs font-semibold text-[hsl(var(--muted-foreground))]">
          CSV 文件
        </p>
        <input
          type="checkbox"
          className="size-3.5 accent-[hsl(var(--primary))] relative right-1"
          checked={allSelected}
          onChange={(e) => toggleSelectAll(e.target.checked)}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-2 pr-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="flex flex-col gap-3 pb-4">
          {orderedGroups.map((g) => {
            const list = filesInGroup(g.id);
            const isCollapsed = collapsed.has(g.id);
            const allOn =
              list.length > 0 && list.every((f) => selectedForStats.has(f));
            const isEditingThis = editingGroupId === g.id;
            return (
              <div
                key={g.id}
                className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))]/40 transition-all duration-200"
                onDragOver={onDragOver}
                onDrop={(e) => onDropToGroup(e, g.id)}
              >
                <div className="flex items-center gap-1 border-b border-[hsl(var(--border))]/60 px-2 py-1.5">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1 text-left text-xs font-medium"
                    onClick={() => toggleCollapsed(g.id)}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                    ) : (
                      <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                    )}
                    <Layers className="size-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{g.label}</span>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-0.5 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                    onClick={() => startEditGroup(g)}
                  >
                    <Pencil className="size-3" />
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-0.5 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--destructive))]/15 hover:text-[hsl(var(--destructive))] active:scale-90"
                    onClick={async () => {
                      const ok = await onRequestConfirm(
                        `确定删除分组「${g.label}」？分组内文件将移至未分组。`,
                        "删除分组",
                        "danger",
                      );
                      if (ok) deleteGroup(g.id);
                    }}
                  >
                    <Trash2 className="size-3" />
                  </button>
                  <input
                    type="checkbox"
                    className="size-3.5 shrink-0 accent-[hsl(var(--primary))]"
                    checked={allOn && list.length > 0}
                    onChange={(e) =>
                      toggleSelectGroup(g.id, e.target.checked)
                    }
                  />
                </div>
                {isEditingThis && (
                  <div className="flex items-center gap-1 border-b border-[hsl(var(--border))]/60 px-2 py-1">
                    <Select
                      className="w-14"
                      value={String(editYear)}
                      onChange={(v) => setEditYear(Number(v))}
                      options={Array.from({ length: 10 }, (_, i) => 2023 + i).map(
                        (y) => ({
                          value: String(y),
                          label: String(y),
                        }),
                      )}
                    />
                    <span className="text-[10px] text-[hsl(var(--muted-foreground))]">
                      年
                    </span>
                    <Select
                      className="w-12"
                      value={String(editMonth)}
                      onChange={(v) => setEditMonth(Number(v))}
                      options={MONTHS.map((m) => ({
                        value: String(m),
                        label: String(m).padStart(2, "0"),
                      }))}
                    />
                    <span className="text-[10px] text-[hsl(var(--muted-foreground))]">
                      月
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="ml-auto h-6 w-6 shrink-0 rounded-lg transition-all duration-150 active:scale-90"
                      onClick={saveEditGroup}
                    >
                      <Check className="size-3" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 shrink-0 rounded-lg transition-all duration-150 active:scale-90"
                      onClick={() => setEditingGroupId(null)}
                    >
                      <span className="text-[12px] font-bold">✕</span>
                    </Button>
                  </div>
                )}
                <div
                  className={cn(
                    "grid transition-all duration-250 ease-out",
                    isCollapsed
                      ? "grid-rows-[0fr] opacity-0"
                      : "grid-rows-[1fr] opacity-100",
                  )}
                >
                  <div className="overflow-hidden">
                    <ul className="space-y-0.5 p-1.5">
                      {list.length === 0 && (
                        <li className="px-2 py-2 text-[10px] text-[hsl(var(--muted-foreground))]">
                          拖拽文件到此处
                        </li>
                      )}
                      {list.map((name) => (
                        <li key={name}>
                          <div
                            className={cn(
                              "flex items-start gap-1 rounded-lg px-1.5 py-1 transition-colors duration-200",
                              previewFile === name &&
                                "bg-[hsl(var(--accent))]",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5 size-3.5 shrink-0 accent-[hsl(var(--primary))]"
                              checked={selectedForStats.has(name)}
                              onChange={(e) =>
                                onToggleStatSelect(name, e.target.checked)
                              }
                            />
                            <span
                              draggable
                              onDragStart={(e) => onDragStart(e, name)}
                              onDragEnd={onDragEnd}
                              className="mt-0.5 shrink-0 cursor-grab text-[hsl(var(--muted-foreground))] active:cursor-grabbing"
                            >
                              <GripVertical className="size-3.5" />
                            </span>
                            {editingFileName === name ? (
                               <textarea
                                 ref={editInputRef}
                                 rows={1}
                                 defaultValue={name.replace(/\.csv$/i, "")}
                                 className="min-w-0 flex-1 resize-none overflow-hidden rounded border border-[hsl(var(--primary))] bg-[hsl(var(--background))] px-1 text-xs leading-snug text-[hsl(var(--foreground))] outline-none"
                                 onKeyDown={(e) => {
                                   if (e.key === "Enter" && !e.shiftKey) {
                                     e.preventDefault();
                                     commitRename();
                                   }
                                   if (e.key === "Escape") cancelRename();
                                 }}
                                 onInput={(e) => {
                                   const el = e.currentTarget;
                                   el.style.height = "auto";
                                   el.style.height = el.scrollHeight + "px";
                                 }}
                                 onBlur={commitRename}
                               />
                             ) : (
                              <button
                                type="button"
                                className={cn(
                                  "min-w-0 flex-1 break-words text-left text-xs leading-snug",
                                  previewFile === name
                                    ? "font-medium text-[hsl(var(--foreground))]"
                                    : "text-[hsl(var(--foreground))]/85 hover:text-[hsl(var(--foreground))]",
                                )}
                                onClick={() => handlePreviewClick(name)}
                                onDoubleClick={() => startRename(name)}
                              >
                                {name}
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}

          <div
            className="order-first rounded-xl border border-dashed border-[hsl(var(--border))] bg-[hsl(var(--muted))]/20 transition-all duration-200"
            onDragOver={onDragOver}
            onDrop={(e) => onDropToGroup(e, UNGROUPED_ID)}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[hsl(var(--border))]/60 px-2 py-1.5">
              <span className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
                未分组
              </span>
              <input
                type="checkbox"
                className="size-3.5 accent-[hsl(var(--primary))]"
                checked={
                  ungroupedFiles.length > 0 &&
                  ungroupedFiles.every((f) => selectedForStats.has(f))
                }
                onChange={(e) =>
                  toggleSelectGroup(UNGROUPED_ID, e.target.checked)
                }
              />
            </div>
            <ul className="space-y-0.5 p-1.5">
              {ungroupedFiles.length === 0 && files.length > 0 && (
                <li className="px-2 py-2 text-[10px] text-[hsl(var(--muted-foreground))]">
                  全部文件已归入下方分组
                </li>
              )}
              {ungroupedFiles.map((name) => (
                <li key={name}>
                  <div
                    className={cn(
                      "flex items-start gap-1 rounded-lg px-1.5 py-1 transition-colors duration-200",
                      previewFile === name && "bg-[hsl(var(--accent))]",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 size-3.5 shrink-0 accent-[hsl(var(--primary))]"
                      checked={selectedForStats.has(name)}
                      onChange={(e) =>
                        onToggleStatSelect(name, e.target.checked)
                      }
                    />
                    <span
                      draggable
                      onDragStart={(e) => onDragStart(e, name)}
                      onDragEnd={onDragEnd}
                      className="mt-0.5 shrink-0 cursor-grab text-[hsl(var(--muted-foreground))] active:cursor-grabbing"
                    >
                      <GripVertical className="size-3.5" />
                    </span>
                    {editingFileName === name ? (
                      <textarea
                        ref={editInputRef}
                        rows={1}
                        defaultValue={name.replace(/\.csv$/i, "")}
                        className="min-w-0 flex-1 resize-none overflow-hidden rounded border border-[hsl(var(--primary))] bg-[hsl(var(--background))] px-1 text-xs leading-snug text-[hsl(var(--foreground))] outline-none"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            commitRename();
                          }
                          if (e.key === "Escape") cancelRename();
                        }}
                        onInput={(e) => {
                          const el = e.currentTarget;
                          el.style.height = "auto";
                          el.style.height = el.scrollHeight + "px";
                        }}
                        onBlur={commitRename}
                      />
                    ) : (
                      <button
                        type="button"
                        className={cn(
                          "min-w-0 flex-1 break-words text-left text-xs leading-snug",
                          previewFile === name
                            ? "font-medium text-[hsl(var(--foreground))]"
                            : "text-[hsl(var(--foreground))]/85",
                        )}
                        onClick={() => handlePreviewClick(name)}
                        onDoubleClick={() => startRename(name)}
                      >
                        {name}
                      </button>
                    )}
                  </div>
                </li>
              ))}
              {files.length === 0 && (
                <li className="px-2 py-6 text-center text-[11px] text-[hsl(var(--muted-foreground))]">
                  该文件夹下暂无 CSV 文件
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </aside>
  );
}
