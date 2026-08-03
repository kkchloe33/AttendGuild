import {
  BarChart3,
  Check,
  Eraser,
  FileDown,
  LayoutList,
  ListMinus,
  Table2,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ActionFeedbackButton } from "@/components/ActionFeedbackButton";
import { AnimatedOverlay } from "@/components/AnimatedOverlay";
import { DATA_CLEANUP_CONFIG } from "@/config/cleanupConfig";
import { GuildMemberManager } from "@/components/GuildMemberManager";
import { HonorSection } from "@/components/HonorSection";
import { Button } from "@/components/ui/button";
import { findNameColumnIndex, type ParsedGrid } from "@/lib/csvUtils";
import type { RankRow } from "@/lib/honorUtils";
import type { GuildMemberData } from "@/types/electron";
import { cn } from "@/lib/utils";

type Props = {
  previewFile: string | null;
  validCount: number | null;
  grid: ParsedGrid | null;
  hasFile: boolean;
  savedRemoveColumns: string[] | undefined;
  savedSortPriority: string[] | undefined;
  onApplyCsvConfig: (
    remove: Set<string>,
    sortPriority: string[],
  ) => void | Promise<void>;
  onRemoveColumnsOnly: (remove: Set<string>) => void;
  onKeepOwn: () => void;
  onExportCsv: () => void;
  onExportXlsx: () => void;
  onOpenStats: () => void;
  resetOrganizeKey: number;
  honorTitles: string[];
  honorActiveTitle: string;
  onHonorSelectTitle: (t: string) => void;
  onHonorAddTitle: (name: string) => void;
  onHonorRenameTitle: (oldName: string, newName: string) => void;
  onHonorDeleteTitle: (name: string) => void;
  honorTotalRows: RankRow[];
  honorMonthRows: RankRow[];
  honorMonthLabel: string;
  selectedPlayerName: string | null;
  onAddHonor: () => void | Promise<void>;
  canHonorUndo: boolean;
  canHonorRedo: boolean;
  onHonorUndo: () => void;
  onHonorRedo: () => void;
  onHonorAdjustMonthCount: (playerName: string, count: number) => void;
  onHonorAdjustTotalCount: (playerName: string, count: number) => void;
  onHonorRemoveMonth: (playerName: string) => void;
  onHonorRemoveTotal: (playerName: string) => void;
  onAutoAssign: () => void;
  guildMembers: GuildMemberData;
  onImportGuildMembers: () => void;
  onSaveGuildMembers: (data: GuildMemberData) => void;
};

type AfkPlayer = {
  name: string;
  damageToPlayers: number;
  damageToBuildings: number;
  healing: number;
};

function detectAfkPlayers(grid: ParsedGrid): AfkPlayer[] {
  const headers = grid.headers;
  const nameIdx = findNameColumnIndex(headers);

  const findColIdx = (keywords: string[]): number => {
    for (const kw of keywords) {
      const idx = headers.findIndex((h) => h.includes(kw));
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const dmgPlayerIdx = findColIdx(["对玩家伤害"]);
  const dmgBuildIdx = findColIdx(["对建筑伤害"]);
  const healIdx = findColIdx(["治疗值", "治疗量"]);

  const result: AfkPlayer[] = [];

  for (const row of grid.rows) {
    const name = String(row[nameIdx] ?? "").trim();
    if (!name) continue;

    const dmgP = dmgPlayerIdx >= 0 ? parseFloat(String(row[dmgPlayerIdx] ?? "0")) || 0 : 0;
    const dmgB = dmgBuildIdx >= 0 ? parseFloat(String(row[dmgBuildIdx] ?? "0")) || 0 : 0;
    const heal = healIdx >= 0 ? parseFloat(String(row[healIdx] ?? "0")) || 0 : 0;

    if (dmgP < 100000 && dmgB < 100000 && heal < 100000) {
      result.push({
        name,
        damageToPlayers: dmgP,
        damageToBuildings: dmgB,
        healing: heal,
      });
    }
  }

  return result;
}

export function RightSidebar({
  previewFile,
  validCount,
  grid,
  hasFile,
  savedRemoveColumns,
  savedSortPriority,
  onApplyCsvConfig,
  onRemoveColumnsOnly,
  onKeepOwn,
  onExportCsv,
  onExportXlsx,
  onOpenStats,
  resetOrganizeKey,
  honorTitles,
  honorActiveTitle,
  onHonorSelectTitle,
  onHonorAddTitle,
  onHonorRenameTitle,
  onHonorDeleteTitle,
  honorTotalRows,
  honorMonthRows,
  honorMonthLabel,
  selectedPlayerName,
  onAddHonor,
  canHonorUndo,
  canHonorRedo,
  onHonorUndo,
  onHonorRedo,
  onHonorAdjustMonthCount,
  onHonorAdjustTotalCount,
  onHonorRemoveMonth,
  onHonorRemoveTotal,
  onAutoAssign,
  guildMembers,
  onImportGuildMembers,
  onSaveGuildMembers,
}: Props) {
  const [activeTab, setActiveTab] = useState<"data" | "honor">("data");
  const [removeCols, setRemoveCols] = useState<Set<string>>(new Set());
  const [sortColPriority, setSortColPriority] = useState<string[]>([]);
  const [afkOpen, setAfkOpen] = useState(false);
  const [afkPlayers, setAfkPlayers] = useState<AfkPlayer[]>([]);
  const [configOpen, setConfigOpen] = useState(false);

  const gridRef = useRef(grid);
  gridRef.current = grid;

  const headers = grid?.headers ?? [];
  const nameHeaderForRemove =
    grid?.headers?.length && grid.headers.length > 0
      ? grid.headers[findNameColumnIndex(grid.headers)] ?? ""
      : "";

  useEffect(() => {
    const g = gridRef.current;
    if (!g?.headers.length) {
      setRemoveCols(new Set());
      setSortColPriority([]);
      return;
    }
    const baseRemove =
      savedRemoveColumns !== undefined
        ? savedRemoveColumns
        : [...DATA_CLEANUP_CONFIG.columnsToRemove];
    const rm = baseRemove.filter((h) => g.headers.includes(h));
    setRemoveCols(new Set(rm));
    const sortSaved = savedSortPriority ?? [];
    setSortColPriority(sortSaved.filter((h) => g.headers.includes(h)));
  }, [resetOrganizeKey, savedRemoveColumns, savedSortPriority]);

  const toggleCol = (h: string) => {
    setRemoveCols((prev) => {
      const next = new Set(prev);
      if (next.has(h)) next.delete(h);
      else next.add(h);
      return next;
    });
  };

  const handleAfkCheck = () => {
    if (!grid) return;
    const players = detectAfkPlayers(grid);
    setAfkPlayers(players);
    setAfkOpen(true);
  };

  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-[hsl(var(--card))]">
      <section className="shrink-0 px-3 py-2.5">
        <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
          当前状态
        </p>
        <p
          className="mt-0.5 min-w-0 break-words text-[13px] font-medium leading-snug"
        >
          {previewFile ?? "未选择文件"}
        </p>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-[hsl(var(--muted-foreground))]">
          <Users className="size-3.5 shrink-0 opacity-70" />
          有效人数：
          <span className="font-semibold tabular-nums text-[hsl(var(--foreground))]">
            {validCount ?? "—"}
          </span>
        </div>
      </section>
      <div className="border-b border-[hsl(var(--border))]" />

      <div className="shrink-0 px-3 pt-2.5">
        <div className="flex gap-1">
          <button
            type="button"
            className={cn(
              "flex-1 rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95",
              activeTab === "data"
                ? "bg-[hsl(var(--background))] text-[hsl(var(--foreground))] shadow-sm"
                : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent))]/50 hover:text-[hsl(var(--foreground))]",
            )}
            onClick={() => setActiveTab("data")}
          >
            数据操作
          </button>
          <button
            type="button"
            className={cn(
              "flex-1 rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95",
              activeTab === "honor"
                ? "bg-[hsl(var(--background))] text-[hsl(var(--foreground))] shadow-sm"
                : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent))]/50 hover:text-[hsl(var(--foreground))]",
            )}
            onClick={() => setActiveTab("honor")}
          >
            帮会荣誉称号
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {activeTab === "data" ? (
          <div className="space-y-3 p-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full justify-start gap-2 rounded-xl transition-all duration-150 active:scale-[0.98]"
              disabled={!hasFile}
              onClick={onKeepOwn}
            >
              <Eraser className="size-4 shrink-0" />
              只保留本方帮战数据
            </Button>

            <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))]/40">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition-all duration-150 hover:bg-[hsl(var(--accent))]/30 active:scale-[0.99]"
                onClick={() => setConfigOpen((v) => !v)}
              >
                <LayoutList className="size-4 shrink-0 opacity-80" />
                <span className="text-[13px] font-medium">配置选项</span>
                <span className="ml-auto text-[10px] text-[hsl(var(--muted-foreground))] transition-transform duration-200" style={{ transform: configOpen ? "rotate(180deg)" : "rotate(0deg)" }}>
                  ▼
                </span>
              </button>
              {configOpen && (
              <div className="space-y-2 border-t border-[hsl(var(--border))] px-3 py-2">
                <p className="text-[12px] font-medium leading-snug text-[hsl(var(--foreground))]">
                  勾选要从表格中删除的列：
                </p>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {headers.length === 0 && (
                    <p className="col-span-2 text-xs text-[hsl(var(--muted-foreground))]">
                      无列可选
                    </p>
                  )}
                  {headers
                    .filter((h) => h !== nameHeaderForRemove)
                    .map((h) => (
                      <label
                        key={h || "__empty__"}
                        className={cn(
                          "flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-[11px] hover:bg-[hsl(var(--accent))]/50",
                          !h && "text-[hsl(var(--muted-foreground))]",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-3.5 shrink-0 accent-[hsl(var(--primary))]"
                          checked={removeCols.has(h)}
                          onChange={() => toggleCol(h)}
                        />
                        <span className="min-w-0 max-w-none w-full overflow-visible whitespace-nowrap leading-snug">
                          {h || "（空表头）"}
                        </span>
                      </label>
                    ))}
                </div>
                <ActionFeedbackButton
                  size="sm"
                  className="w-full rounded-xl"
                  disabled={!hasFile}
                  pendingLabel="应用中…"
                  minFeedbackMs={1500}
                  feedbackDoneContent={
                    <>
                      <Check className="size-4" />
                      已保存
                    </>
                  }
                  onAction={() =>
                    onApplyCsvConfig(
                      new Set(removeCols),
                      [...sortColPriority],
                    )
                  }
                >
                  应用配置
                </ActionFeedbackButton>
              </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <ActionFeedbackButton
                size="sm"
                className="rounded-xl"
                disabled={!hasFile}
                pendingLabel="整理中…"
                minFeedbackMs={1500}
                feedbackDoneContent={
                  <>
                    <Check className="size-4" />
                    已完成
                  </>
                }
                onAction={() =>
                  onRemoveColumnsOnly(new Set(removeCols))
                }
              >
                <ListMinus className="size-4 shrink-0" />
                整理
              </ActionFeedbackButton>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-xl transition-all duration-150 active:scale-95"
                disabled={!hasFile}
                onClick={handleAfkCheck}
              >
                <Zap className="size-4" />
                挂机
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-xl transition-all duration-150 active:scale-95"
                disabled={!hasFile}
                onClick={onExportCsv}
              >
                <FileDown className="size-4" />
                CSV
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-xl transition-all duration-150 active:scale-95"
                disabled={!hasFile}
                onClick={onExportXlsx}
              >
                <Table2 className="size-4" />
                Excel
              </Button>
            </div>

            <ActionFeedbackButton
              size="sm"
              className="w-full rounded-xl"
              pendingLabel="统计中…"
              minFeedbackMs={1500}
              feedbackDoneContent={
                <>
                  <Check className="size-4" />
                  已完成
                </>
              }
              onAction={onOpenStats}
            >
              <BarChart3 className="size-4" />
              统计出勤次数
            </ActionFeedbackButton>

            <GuildMemberManager
              guildMembers={guildMembers}
              onImportGuildMembers={onImportGuildMembers}
              onSaveGuildMembers={onSaveGuildMembers}
            />
          </div>
        ) : (
          <div className="p-3">
            <HonorSection
              honorTitles={honorTitles}
              activeTitle={honorActiveTitle}
              onSelectTitle={onHonorSelectTitle}
              onAddTitle={onHonorAddTitle}
              onRenameTitle={onHonorRenameTitle}
              onDeleteTitle={onHonorDeleteTitle}
              totalRows={honorTotalRows}
              monthRows={honorMonthRows}
              rankMonthLabel={honorMonthLabel}
              selectedPlayerName={selectedPlayerName}
              onAddCurrentPlayerToActiveTitle={onAddHonor}
              canHonorUndo={canHonorUndo}
              canHonorRedo={canHonorRedo}
              onHonorUndo={onHonorUndo}
              onHonorRedo={onHonorRedo}
              onAdjustMonthCount={onHonorAdjustMonthCount}
              onAdjustTotalCount={onHonorAdjustTotalCount}
              onRemoveMonth={onHonorRemoveMonth}
              onRemoveTotal={onHonorRemoveTotal}
              onAutoAssign={onAutoAssign}
            />
          </div>
        )}
      </div>

      {afkOpen && (
        <AnimatedOverlay open onClose={() => setAfkOpen(false)}>
          <div
            className="flex max-h-[min(80vh,600px)] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-2xl"
            role="dialog"
            aria-modal
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[hsl(var(--border))] px-5 py-2.5">
              <h2 className="text-sm font-semibold">挂机检测</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-xl transition-all duration-150 active:scale-90"
                onClick={() => setAfkOpen(false)}
                aria-label="关闭"
              >
                <X className="size-4" />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto scrollbar-custom p-4">
              {afkPlayers.length === 0 ? (
                <p className="py-8 text-center text-sm text-[hsl(var(--muted-foreground))]">
                  未检测到挂机玩家
                </p>
              ) : (
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[hsl(var(--border))] text-left text-[hsl(var(--muted-foreground))]">
                      <th className="px-2 py-1.5 font-medium">玩家</th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        对玩家伤害
                      </th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        对建筑伤害
                      </th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        治疗值
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {afkPlayers.map((p) => (
                      <tr
                        key={p.name}
                        className="border-b border-[hsl(var(--border))]/50"
                      >
                        <td className="px-2 py-1.5 font-medium">{p.name}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {p.damageToPlayers.toLocaleString()}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {p.damageToBuildings.toLocaleString()}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {p.healing.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </AnimatedOverlay>
      )}
    </aside>
  );
}
