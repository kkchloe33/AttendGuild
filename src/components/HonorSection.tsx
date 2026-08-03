import {
  Check,
  Pencil,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { ActionFeedbackButton } from "@/components/ActionFeedbackButton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RankRow } from "@/lib/honorUtils";
import { cn } from "@/lib/utils";

type Props = {
  honorTitles: string[];
  activeTitle: string;
  onSelectTitle: (title: string) => void;
  onAddTitle: (name: string) => void;
  onRenameTitle: (oldName: string, newName: string) => void;
  onDeleteTitle: (name: string) => void;
  totalRows: RankRow[];
  monthRows: RankRow[];
  rankMonthLabel: string;
  selectedPlayerName: string | null;
  onAddCurrentPlayerToActiveTitle: () => void | Promise<void>;
  canHonorUndo: boolean;
  canHonorRedo: boolean;
  onHonorUndo: () => void;
  onHonorRedo: () => void;
  onAdjustMonthCount: (playerName: string, count: number) => void;
  onAdjustTotalCount: (playerName: string, count: number) => void;
  onRemoveMonth: (playerName: string) => void;
  onRemoveTotal: (playerName: string) => void;
  onAutoAssign: () => void;
};

export function HonorSection({
  honorTitles,
  activeTitle,
  onSelectTitle,
  onAddTitle,
  onRenameTitle,
  onDeleteTitle,
  totalRows,
  monthRows,
  rankMonthLabel,
  selectedPlayerName,
  onAddCurrentPlayerToActiveTitle,
  canHonorUndo,
  canHonorRedo,
  onHonorUndo,
  onHonorRedo,
  onAdjustMonthCount,
  onAdjustTotalCount,
  onRemoveMonth,
  onRemoveTotal,
  onAutoAssign,
}: Props) {
  const [newTitle, setNewTitle] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [isRankEditing, setIsRankEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("total");
  const [renamingTitle, setRenamingTitle] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleTitleClick = useCallback(
    (t: string) => {
      if (selectedTitle === t) {
        setSelectedTitle(null);
      } else {
        setSelectedTitle(t);
        onSelectTitle(t);
      }
    },
    [selectedTitle, onSelectTitle],
  );

  const commitAddTitle = useCallback(() => {
    const t = newTitle.trim();
    if (!t) return;
    onAddTitle(t);
    setNewTitle("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [newTitle, onAddTitle]);

  const startRename = useCallback((t: string) => {
    setRenamingTitle(t);
    setRenameValue(t);
  }, []);

  const commitRename = useCallback(() => {
    if (!renamingTitle) return;
    const n = renameValue.trim();
    if (n && n !== renamingTitle) {
      onRenameTitle(renamingTitle, n);
    }
    setRenamingTitle(null);
    setRenameValue("");
  }, [renamingTitle, renameValue, onRenameTitle]);

  return (
    <div className="space-y-2 pt-3">
      <div className="flex items-center gap-1">
        <span className="flex flex-1 items-center gap-1 text-left text-xs font-semibold text-[hsl(var(--muted-foreground))]">
          称号管理
        </span>
        <button
          type="button"
          className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
          onClick={onAutoAssign}
        >
          <Wand2 className="size-3.5" />
        </button>
        <button
          type="button"
          className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
          onClick={() => {
            setIsEditing((v) => !v);
            if (isEditing) {
              setNewTitle("");
              setRenamingTitle(null);
            }
          }}
        >
          <Pencil className="size-3.5" />
        </button>
        {isEditing && (
          <button
            type="button"
            className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
            onClick={() => {
              setIsEditing(false);
              setNewTitle("");
              setRenamingTitle(null);
            }}
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {isEditing && (
            <div className="flex items-center gap-1.5">
              <input
                ref={inputRef}
                autoFocus
                className="h-8 min-w-0 flex-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-2 text-xs outline-none ring-offset-[hsl(var(--background))] placeholder:text-[hsl(var(--muted-foreground))] focus:ring-2 focus:ring-[hsl(var(--ring))] focus:ring-offset-1"
                placeholder="新称号名称"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    commitAddTitle();
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8 shrink-0 rounded-lg px-2"
                onClick={commitAddTitle}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          )}

          <div
            className={cn(
              "flex flex-wrap gap-1.5",
              !isEditing && "grid grid-cols-2",
            )}
          >
            {honorTitles.map((t) => {
              const active = activeTitle === t;
              const sel = selectedTitle === t;
              const isRenaming = renamingTitle === t;
              return (
                <span key={t} className="inline-flex items-center gap-0.5">
                  {isRenaming ? (
                    <input
                      autoFocus
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-2 text-xs outline-none ring-offset-[hsl(var(--background))] focus:ring-2 focus:ring-[hsl(var(--ring))] focus:ring-offset-1"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") {
                          setRenamingTitle(null);
                          setRenameValue("");
                        }
                      }}
                      onBlur={commitRename}
                    />
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant={active || sel ? "default" : "secondary"}
                      className={cn(
                        "h-8 rounded-xl px-3 text-xs transition-all duration-150 active:scale-95",
                        (active || sel) && "shadow-sm",
                        !isEditing && "w-full justify-center",
                      )}
                      onClick={() => handleTitleClick(t)}
                    >
                      {t}
                    </Button>
                  )}
                  {isEditing && !isRenaming && (
                    <>
                      <button
                        type="button"
                        className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                        onClick={(e) => {
                          e.stopPropagation();
                          startRename(t);
                        }}
                      >
                        <Pencil className="size-3" />
                      </button>
                      <button
                        type="button"
                        className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--destructive))]/15 hover:text-[hsl(var(--destructive))] active:scale-90"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTitle(t);
                        }}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </>
                  )}
                </span>
              );
            })}
          </div>

          <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30 px-3 py-2">
            <p className="text-[11px] text-[hsl(var(--muted-foreground))]">
              当前称号：
              <span className="font-semibold text-[hsl(var(--foreground))]">
                {activeTitle}
              </span>
              {selectedPlayerName ? (
                <>
                  {" "}
                  · 已选玩家{" "}
                  <span className="font-semibold text-[hsl(var(--foreground))]">
                    {selectedPlayerName}
                  </span>
                </>
              ) : (
                <> · 请在表格中点击一行选中玩家</>
              )}
            </p>
            <ActionFeedbackButton
              size="sm"
              className="mt-2 w-full rounded-xl whitespace-normal break-words"
              disabled={!selectedPlayerName}
              pendingLabel="加入中…"
              minFeedbackMs={1500}
              feedbackDoneContent={
                <>
                  <Check className="size-4" />
                  已加入
                </>
              }
              onAction={() => onAddCurrentPlayerToActiveTitle()}
            >
              加入「{activeTitle}」排行
            </ActionFeedbackButton>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <div className="flex items-center gap-2">
              <TabsList className="h-8 shrink-0 rounded-xl">
                <TabsTrigger value="total" className="text-xs">
                  总排行
                </TabsTrigger>
                <TabsTrigger value="month" className="text-xs">
                  当月排行
                </TabsTrigger>
              </TabsList>
              <div className="ml-auto flex shrink-0 gap-0.5">
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8 shrink-0 rounded-lg transition-all duration-150 active:scale-90"
                  disabled={!canHonorUndo}
                  onClick={onHonorUndo}
                >
                  <Undo2 className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8 shrink-0 rounded-lg transition-all duration-150 active:scale-90"
                  disabled={!canHonorRedo}
                  onClick={onHonorRedo}
                >
                  <Redo2 className="size-3.5" />
                </Button>
              </div>
            </div>

            <TabsContent value="total" className="mt-1.5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex-1"></div>
                <button
                  type="button"
                  className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                  onClick={() => setIsRankEditing((v) => !v)}
                >
                  <Pencil className="size-3.5" />
                </button>
                {isRankEditing && (
                  <button
                    type="button"
                    className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                    onClick={() => setIsRankEditing(false)}
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <RankTable
                rows={totalRows}
                emptyHint={`「${activeTitle}」暂无记录`}
                variant="total"
                selectedPlayerName={selectedPlayerName}
                onCommitCount={onAdjustTotalCount}
                onRemove={onRemoveTotal}
                isEditing={isRankEditing}
              />
            </TabsContent>

            <TabsContent value="month" className="mt-1.5 space-y-2">
              <div className="flex items-center gap-2">
                <p className="flex-1 text-xs font-medium text-[hsl(var(--foreground))]">
                  {rankMonthLabel}
                  <span className="font-normal text-[hsl(var(--muted-foreground))]">
                    {" "}
                    · 本月统计范围
                  </span>
                </p>
                <button
                  type="button"
                  className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                  onClick={() => setIsRankEditing((v) => !v)}
                >
                  <Pencil className="size-3.5" />
                </button>
                {isRankEditing && (
                  <button
                    type="button"
                    className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                    onClick={() => setIsRankEditing(false)}
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <RankTable
                rows={monthRows}
                emptyHint={`「${activeTitle}」${rankMonthLabel}暂无记录`}
                variant="month"
                selectedPlayerName={selectedPlayerName}
                onCommitCount={onAdjustMonthCount}
                onRemove={onRemoveMonth}
                isEditing={isRankEditing}
              />
            </TabsContent>
          </Tabs>
      </div>
    );
  }

function RankTable({
  rows,
  emptyHint,
  variant,
  selectedPlayerName,
  onCommitCount,
  onRemove,
  isEditing,
}: {
  rows: RankRow[];
  emptyHint: string;
  variant: "total" | "month";
  selectedPlayerName: string | null;
  onCommitCount: (playerName: string, count: number) => void;
  onRemove: (playerName: string) => void;
  isEditing: boolean;
}) {
  const handleCountChange = useCallback(
    (name: string, delta: number, currentCount: number) => {
      const newVal = Math.max(0, currentCount + delta);
      onCommitCount(name, newVal);
    },
    [onCommitCount],
  );

  return (
    <div className="h-[168px] overflow-auto rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))]/60 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <table className="w-full table-fixed border-collapse text-xs">
        <colgroup>
          <col className="w-6" />
          <col className="min-w-0" />
          <col className="w-[88px]" />
          {isEditing && <col className="w-7" />}
        </colgroup>
        <thead className="sticky top-0 z-10 rounded-t-xl bg-[hsl(var(--muted))]/90 backdrop-blur [&>tr>th:first-child]:rounded-tl-xl [&>tr>th:last-child]:rounded-tr-xl">
          <tr className="text-left text-[hsl(var(--muted-foreground))]">
            <th className="px-2 py-1.5 font-medium"></th>
            <th className="px-2 py-1.5 font-medium">玩家</th>
            <th className="px-2 py-1.5 text-center font-medium">次数</th>
            {isEditing && <th className="px-0 py-1.5" aria-hidden />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            return (
              <tr
                key={`${variant}-${r.name}`}
                className={cn(
                  "border-t border-[hsl(var(--border))]/60 hover:bg-[#F7F6F4]",
                  selectedPlayerName === r.name && "bg-[#F7F6F4]",
                )}
              >
                <td className="px-2 py-1 tabular-nums text-[hsl(var(--muted-foreground))]">
                  {i + 1}
                </td>
                <td
                  className={cn(
                    "min-w-0 max-w-[1px] px-1.5 py-1 text-[12px] leading-snug [word-break:break-word]",
                    selectedPlayerName === r.name
                      ? "font-semibold text-[hsl(var(--foreground))]"
                      : "font-medium",
                  )}
                >
                  {r.name}
                </td>
                <td className="px-1 py-0.5">
                  {isEditing ? (
                    <div className="flex items-center justify-center gap-0.5">
                      <button
                        type="button"
                        className="flex h-6 w-5 shrink-0 items-center justify-center rounded border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm leading-none text-[hsl(var(--foreground))] hover:bg-[hsl(var(--accent))]"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCountChange(r.name, -1, r.count);
                        }}
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={0}
                        className="h-6 w-10 rounded border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-0.5 text-center text-xs tabular-nums outline-none [appearance:textfield] focus:ring-1 focus:ring-[hsl(var(--ring))] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        value={r.count}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (!Number.isNaN(v)) {
                            const next = Math.max(0, v);
                            onCommitCount(r.name, next);
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        type="button"
                        className="flex h-6 w-5 shrink-0 items-center justify-center rounded border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm leading-none hover:bg-[hsl(var(--accent))]"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCountChange(r.name, 1, r.count);
                        }}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <div className="flex justify-center">
                      <span className="min-w-[2.5rem] rounded px-1 py-0.5 text-center text-xs tabular-nums text-[hsl(var(--foreground))]">
                        {r.count}
                      </span>
                    </div>
                  )}
                </td>
                {isEditing && (
                  <td className="px-0 py-0.5">
                    <button
                      type="button"
                      className="rounded-lg p-1 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--destructive))]/15 hover:text-[hsl(var(--destructive))] active:scale-90"
                      onClick={() => onRemove(r.name)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td
                className="px-3 py-5 text-center text-[hsl(var(--muted-foreground))]"
                colSpan={isEditing ? 4 : 3}
              >
                {emptyHint}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
