import { ChevronDown, ChevronRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { AnimatedOverlay } from "@/components/AnimatedOverlay";
import type { StatsColumnGroup } from "@/lib/statsColumnLayout";
import { cn } from "@/lib/utils";

export type StatItem = { name: string; count: number };

type Props = {
  open: boolean;
  title: string;
  items: StatItem[];
  columnGroups: StatsColumnGroup[];
  presence: Map<string, Set<string>>;
  afkByPlayer: Map<string, Set<string>>;
  guildMembers: string[];
  guildApprentices: string[];
  onClose: () => void;
};

const CELL_H = 18;

export function StatsPanel({
  open,
  title,
  items,
  columnGroups,
  presence,
  afkByPlayer,
  guildMembers,
  guildApprentices,
  onClose,
}: Props) {
  const [showDetails, setShowDetails] = useState(false);

  const flatFiles = useMemo(
    () => columnGroups.flatMap((g) => g.files),
    [columnGroups],
  );
  const totalFiles = flatFiles.length;

  const guildMemberSet = useMemo(() => new Set(guildMembers), [guildMembers]);
  const guildApprenticeSet = useMemo(() => new Set(guildApprentices), [guildApprentices]);

  const memberItems = useMemo(
    () => items.filter((it) => guildMemberSet.has(it.name)),
    [items, guildMemberSet],
  );

  const apprenticeItems = useMemo(
    () => items.filter((it) => guildApprenticeSet.has(it.name)),
    [items, guildApprenticeSet],
  );

  const nonMemberItems = useMemo(
    () => items.filter((it) => !guildMemberSet.has(it.name) && !guildApprenticeSet.has(it.name)),
    [items, guildMemberSet, guildApprenticeSet],
  );

  const getAbsenceCount = (playerName: string): number => {
    const p = presence.get(playerName);
    if (!p) return totalFiles;
    let count = 0;
    for (const f of flatFiles) {
      if (!p.has(f)) count++;
    }
    return count;
  };

  const getAfkCount = (playerName: string): number => {
    const afk = afkByPlayer.get(playerName);
    if (!afk) return 0;
    let count = 0;
    for (const f of flatFiles) {
      if (afk.has(f)) count++;
    }
    return count;
  };

  const isFullAttendance = (playerName: string): boolean => {
    const p = presence.get(playerName);
    if (!p) return false;
    const afk = afkByPlayer.get(playerName);
    if (afk && afk.size > 0) return false;
    return flatFiles.every((f) => p.has(f));
  };

  const neverAttended = useMemo(() => {
    if (guildMembers.length === 0 || flatFiles.length === 0) return [];
    return guildMembers.filter((name) => !presence.has(name));
  }, [guildMembers, presence, flatFiles.length]);

  const longTermAbsent = useMemo(() => {
    if (guildMembers.length === 0 || flatFiles.length === 0) return [];
    return guildMembers
      .filter((name) => {
        const p = presence.get(name);
        if (!p) return false;
        let count = 0;
        for (const f of flatFiles) {
          if (!p.has(f)) count++;
        }
        return count > 3;
      })
      .map((name) => ({
        name,
        absence: getAbsenceCount(name),
      }))
      .sort((a, b) => b.absence - a.absence);
  }, [guildMembers, presence, flatFiles]);

  const hasDetails =
    neverAttended.length > 0 ||
    longTermAbsent.length > 0 ||
    apprenticeItems.length > 0 ||
    nonMemberItems.length > 0;

  if (!open) return null;

  return (
    <>
      <AnimatedOverlay open onClose={onClose}>
        <div
          className="flex max-h-[min(85vh,720px)] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-light bg-[hsl(var(--card))] shadow-2xl"
          role="dialog"
          aria-modal
          aria-labelledby="stats-title"
        >
        <div className="flex shrink-0 items-center justify-between border-b border-light px-5 py-2.5">
          <div className="flex items-center gap-2">
            <h2 id="stats-title" className="text-sm font-semibold">
              {title}
            </h2>
            {hasDetails && (
              <button
                type="button"
                className="flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[11px] text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] active:scale-95"
                onClick={() => setShowDetails((v) => !v)}
              >
                {showDetails ? (
                  <ChevronDown className="size-3.5" />
                ) : (
                  <ChevronRight className="size-3.5" />
                )}
                详情
              </button>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-xl transition-all duration-150 active:scale-90"
            onClick={onClose}
            aria-label="关闭"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto scrollbar-custom px-3 pt-0 pb-3">
          {items.length === 0 ? (
            <p className="py-12 text-center text-sm text-[hsl(var(--muted-foreground))]">
              没有可统计的数据：请在左侧勾选 CSV 文件
            </p>
          ) : (
            <div className="overflow-x-auto scrollbar-custom">
              <table className="border-separate border-spacing-0 text-[11px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-30 border-b border-light bg-[hsl(var(--card))] px-2 pb-1.5 pt-1 text-left text-[10px] font-medium uppercase tracking-wide text-[hsl(var(--muted-foreground))] w-[72px] min-w-[72px]">
                      玩家
                    </th>
                    <th className="sticky left-[72px] z-30 border-b border-light bg-[hsl(var(--card))] px-1 pb-1.5 pt-1 text-center text-[10px] font-medium uppercase tracking-wide text-[hsl(var(--muted-foreground))] w-[36px] min-w-[36px]">
                      次数
                    </th>
                    {columnGroups.map((cg, gi) => (
                      <th
                        key={cg.label}
                        colSpan={Math.max(1, cg.files.length)}
                        className={cn(
                          "border-b border-light bg-[hsl(var(--card))] px-1 pb-1 pt-1 text-center text-[10px] font-medium text-[hsl(var(--muted-foreground))]",
                          gi > 0 && "border-l border-light",
                        )}
                      >
                        {cg.label}
                      </th>
                    ))}
                  </tr>
                  {flatFiles.length > 0 && (
                    <tr>
                      <th className="sticky left-0 z-30 bg-[hsl(var(--card))] w-[72px] min-w-[72px]" />
                      <th className="sticky left-[72px] z-20 bg-[hsl(var(--card))] w-[36px] min-w-[36px]" />
                      {columnGroups.flatMap((cg, gi) =>
                        cg.files.map((fn, fi) => (
                          <th
                            key={fn}
                            className={cn(
                              "border-b border-light bg-[hsl(var(--card))] px-0.5 py-0.5 text-center text-[9px] font-normal text-[hsl(var(--muted-foreground))]",
                              gi > 0 && fi === 0 && "border-l border-light",
                            )}
                          >
                            <span className="line-clamp-2 block w-[50px] leading-tight">
                              {fn.replace(/\.csv$/i, "")}
                            </span>
                          </th>
                        )),
                      )}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {memberItems.map((it) => {
                    const absence = getAbsenceCount(it.name);
                    const afkCount = getAfkCount(it.name);
                    const showBlue = absence > 3;
                    const showRed = afkCount > 3;
                    const tooltipText = showBlue
                      ? `TA已经错过${absence}场帮战了……`
                      : showRed
                        ? `TA在${totalFiles}场帮战中挂了${afkCount}次机！`
                        : null;
                    const fullAtt = isFullAttendance(it.name);
                    return (
                      <tr key={it.name}>
                        <td className="sticky left-0 z-30 border-b border-light bg-[hsl(var(--card))] py-0.5 pl-2 pr-2 align-middle w-[72px] min-w-[72px]">
                          <div className="group relative flex items-center">
                            <span
                              className={cn(
                                "block max-w-[6em] truncate text-[11px] leading-tight",
                                showBlue && "font-semibold text-blue-600",
                                showRed && !showBlue && "font-semibold text-red-500",
                              )}
                            >
                              {it.name}
                            </span>
                            {tooltipText && (
                              <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-1 -translate-y-1/2 whitespace-nowrap rounded-md bg-white px-2 py-1 text-[11px] leading-snug text-gray-800 shadow-md opacity-0 transition-opacity group-hover:opacity-100">
                                {tooltipText}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="sticky left-[72px] z-20 border-b border-light bg-[hsl(var(--card))] py-0.5 pr-1 text-center align-middle text-[13px] font-bold tabular-nums text-[hsl(var(--foreground))] w-[36px] min-w-[36px]">
                          {it.count}
                        </td>
                        {flatFiles.map((fn, fni) => {
                          const isMonthStart =
                            fni > 0 &&
                            columnGroups.some(
                              (cg) => cg.files[0] === fn,
                            );
                          const on = presence.get(it.name)?.has(fn);
                          const afk = afkByPlayer.get(it.name)?.has(fn);
                          let bg = "transparent";
                          if (afk) {
                            bg = "#fcdedeff";
                          } else if (on && fullAtt) {
                            bg = "#D4A017";
                          } else if (on) {
                            bg = "#7B9E6B";
                          }
                          return (
                            <td
                              key={fn}
                              className={cn(
                                "border-b border-light py-0.5 align-middle w-[50px] min-w-[50px]",
                                isMonthStart && "border-l border-light",
                              )}
                            >
                              <div
                                className="mx-auto rounded-[3px]"
                                style={{
                                  width: 46,
                                  height: CELL_H,
                                  background: bg,
                                }}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </div>
      </AnimatedOverlay>

      {showDetails && hasDetails && (
        <AnimatedOverlay open onClose={() => setShowDetails(false)} variant="blur">
            <div
              className="flex max-h-[min(85vh,720px)] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border border-light bg-[hsl(var(--card))] p-5 shadow-2xl"
              role="dialog"
              aria-modal
            >
              <div className="mb-4 flex shrink-0 items-center justify-between">
                <h3 className="text-sm font-semibold">出勤详情</h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-xl transition-all duration-150 active:scale-90"
                  onClick={() => setShowDetails(false)}
                  aria-label="关闭"
                >
                  <X className="size-4" />
                </Button>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-auto scrollbar-custom">
                {neverAttended.length > 0 && (
                  <div className="rounded-xl border border-red-200 bg-red-50/50 p-3">
                    <h4 className="mb-2 text-xs font-semibold text-red-700">
                      ⚠ 从未参加帮战（{neverAttended.length} 人）
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {neverAttended.map((name) => (
                        <span
                          key={name}
                          className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {longTermAbsent.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                    <h4 className="mb-2 text-xs font-semibold text-amber-700">
                      ⚡ 长期缺席（缺席 &gt; 3 场，{longTermAbsent.length} 人）
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {longTermAbsent.map(({ name, absence }) => (
                        <span
                          key={name}
                          className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700"
                        >
                          {name}
                          <span className="ml-1 text-[10px] opacity-70">
                            ({absence}场)
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {apprenticeItems.length > 0 && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-sky-700">
                    🎓 学徒状态（{apprenticeItems.length} 人）
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {apprenticeItems.map(({ name, count }) => (
                      <span
                        key={name}
                        className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-700"
                      >
                        {name}
                        <span className="ml-1 text-[10px] opacity-70">
                          ({count}次)
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

                {nonMemberItems.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                    <h4 className="mb-2 text-xs font-semibold text-slate-600">
                      📋 非帮会成员（{nonMemberItems.length} 人）
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {nonMemberItems.map(({ name, count }) => (
                        <span
                          key={name}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                          {name}
                          <span className="ml-1 text-[10px] opacity-70">
                            ({count}次)
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {neverAttended.length === 0 &&
                  longTermAbsent.length === 0 &&
                  apprenticeItems.length === 0 &&
                  nonMemberItems.length === 0 && (
                    <p className="py-4 text-center text-xs text-[hsl(var(--muted-foreground))]">
                      🎉 帮会成员出勤情况良好，无人长期缺席
                    </p>
                  )}
              </div>
            </div>
          </AnimatedOverlay>
      )}
    </>
  );
}


