import { Check, Pencil, Plus, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AnimatedOverlay } from "@/components/AnimatedOverlay";
import type { GuildMemberData } from "@/types/electron";

type Props = {
  guildMembers: GuildMemberData;
  onSave: (data: GuildMemberData) => void;
  onClose: () => void;
};

type DragItem = {
  name: string;
  fromZone: "members" | "apprentices";
  fromIndex: number;
};

const CARD_CLASS =
  "flex items-center justify-center rounded-lg bg-[hsl(var(--card))] px-1.5 py-1.5 text-[11px] leading-tight shadow-sm transition-all duration-150 select-none";

const CARD_DRAG_CLASS = "cursor-grab active:cursor-grabbing hover:shadow-md";

export function GuildMemberModal({
  guildMembers,
  onSave,
  onClose,
}: Props) {
  const [members, setMembers] = useState<string[]>([...guildMembers.members]);
  const [apprentices, setApprentices] = useState<string[]>([...guildMembers.apprentices]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingCard, setEditingCard] = useState<{
    zone: "members" | "apprentices";
    index: number;
    name: string;
  } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");

  const dragItemRef = useRef<DragItem | null>(null);
  const dragOverZoneRef = useRef<"members" | "apprentices" | null>(null);
  const dragOverIndexRef = useRef<number>(-1);

  const handleDragStart = useCallback(
    (name: string, zone: "members" | "apprentices", index: number) => {
      if (isEditing) return;
      dragItemRef.current = { name, fromZone: zone, fromIndex: index };
    },
    [isEditing],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, zone: "members" | "apprentices", index: number) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      dragOverZoneRef.current = zone;
      dragOverIndexRef.current = index;
    },
    [],
  );

  const handleDrop = useCallback(
    (zone: "members" | "apprentices") => {
      const item = dragItemRef.current;
      if (!item) return;

      const targetIndex = dragOverIndexRef.current;

      setMembers((prev) => {
        const next = [...prev];
        if (item.fromZone === "members") {
          const idx = next.indexOf(item.name);
          if (idx >= 0) next.splice(idx, 1);
        }
        if (zone === "members") {
          const insertAt = targetIndex >= 0 && targetIndex <= next.length ? targetIndex : next.length;
          next.splice(insertAt, 0, item.name);
        }
        return next;
      });

      setApprentices((prev) => {
        const next = [...prev];
        if (item.fromZone === "apprentices") {
          const idx = next.indexOf(item.name);
          if (idx >= 0) next.splice(idx, 1);
        }
        if (zone === "apprentices") {
          const insertAt = targetIndex >= 0 && targetIndex <= next.length ? targetIndex : next.length;
          next.splice(insertAt, 0, item.name);
        }
        return next;
      });

      dragItemRef.current = null;
      dragOverZoneRef.current = null;
      dragOverIndexRef.current = -1;
    },
    [],
  );

  const handleDragEnd = useCallback(() => {
    dragItemRef.current = null;
    dragOverZoneRef.current = null;
    dragOverIndexRef.current = -1;
  }, []);

  const handleSave = useCallback(() => {
    onSave({ members, apprentices });
    onClose();
  }, [members, apprentices, onSave, onClose]);

  const startEditCard = useCallback(
    (zone: "members" | "apprentices", index: number, name: string) => {
      if (!isEditing) return;
      setEditingCard({ zone, index, name });
      setEditValue(name);
    },
    [isEditing],
  );

  const commitEditCard = useCallback(() => {
    if (!editingCard) return;
    const newName = editValue.trim();
    if (newName && newName !== editingCard.name) {
      if (editingCard.zone === "members") {
        setMembers((prev) => {
          const next = [...prev];
          next[editingCard.index] = newName;
          return next;
        });
      } else {
        setApprentices((prev) => {
          const next = [...prev];
          next[editingCard.index] = newName;
          return next;
        });
      }
    }
    setEditingCard(null);
    setEditValue("");
  }, [editingCard, editValue]);

  const deleteCard = useCallback(
    (zone: "members" | "apprentices", index: number) => {
      if (zone === "members") {
        setMembers((prev) => prev.filter((_, i) => i !== index));
      } else {
        setApprentices((prev) => prev.filter((_, i) => i !== index));
      }
    },
    [],
  );

  const toggleEditing = useCallback(() => {
    setIsEditing((v) => {
      if (v) {
        setEditingCard(null);
        setEditValue("");
      }
      return !v;
    });
  }, []);

  const startAddMember = useCallback(() => {
    setIsAddingMember(true);
    setNewMemberName("");
  }, []);

  const commitAddMember = useCallback(() => {
    const name = newMemberName.trim();
    if (name) {
      setMembers((prev) => [...prev, name]);
    }
    setIsAddingMember(false);
    setNewMemberName("");
  }, [newMemberName]);

  const cancelAddMember = useCallback(() => {
    setIsAddingMember(false);
    setNewMemberName("");
  }, []);

  const memberRows: string[][] = [];
  for (let i = 0; i < members.length; i += 10) {
    memberRows.push(members.slice(i, i + 10));
  }
  while (memberRows.length < 6) {
    memberRows.push([]);
  }

  const apprenticeRows: string[][] = [];
  for (let i = 0; i < apprentices.length; i += 10) {
    apprenticeRows.push(apprentices.slice(i, i + 10));
  }
  while (apprenticeRows.length < 2) {
    apprenticeRows.push([]);
  }

  const renderCard = (
    name: string | undefined,
    zone: "members" | "apprentices",
    globalIndex: number,
  ) => {
    if (!name) {
      return (
        <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[hsl(var(--border))]/40 text-[10px] text-[hsl(var(--muted-foreground))]/30">
          {globalIndex + 1}
        </div>
      );
    }

    const isThisEditing =
      editingCard?.zone === zone && editingCard?.index === globalIndex;

    if (isThisEditing) {
      return (
        <div className={CARD_CLASS}>
          <input
            autoFocus
            className="h-full w-full min-w-0 bg-transparent text-center text-[11px] outline-none"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEditCard();
              if (e.key === "Escape") {
                setEditingCard(null);
                setEditValue("");
              }
            }}
            onBlur={commitEditCard}
          />
        </div>
      );
    }

    return (
      <div className="relative group/card">
        <div
          draggable={!isEditing}
          className={`${CARD_CLASS} ${!isEditing ? CARD_DRAG_CLASS : "cursor-pointer"}`}
          onDragStart={
            !isEditing
              ? () => handleDragStart(name, zone, globalIndex)
              : undefined
          }
          onDragEnd={handleDragEnd}
          onClick={() => startEditCard(zone, globalIndex, name)}
        >
          <span className="truncate">{name}</span>
        </div>
        {isEditing && (
          <button
            type="button"
            className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-[hsl(var(--destructive))] text-white opacity-0 shadow-sm transition-all duration-150 group-hover/card:opacity-100 hover:scale-110"
            onClick={(e) => {
              e.stopPropagation();
              deleteCard(zone, globalIndex);
            }}
          >
            <X className="size-2.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <AnimatedOverlay open onClose={onClose}>
      <div
        className="flex max-h-[min(90vh,800px)] w-full max-w-[960px] flex-col overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] shadow-2xl"
        role="dialog"
        aria-modal
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[hsl(var(--border))] px-5 py-3">
          <h2 className="text-sm font-semibold">成员管理</h2>
          <div className="flex items-center gap-2">
            {isAddingMember ? (
              <>
                <input
                  autoFocus
                  className="h-7 w-28 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-2 text-xs text-[hsl(var(--foreground))] outline-none ring-1 ring-[hsl(var(--ring))]"
                  placeholder="输入名字"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitAddMember();
                    if (e.key === "Escape") cancelAddMember();
                  }}
                />
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                  onClick={commitAddMember}
                >
                  <Check className="size-4" />
                </button>
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                  onClick={cancelAddMember}
                >
                  <X className="size-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                className="rounded-lg p-1.5 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
                onClick={startAddMember}
              >
                <Plus className="size-4" />
              </button>
            )}
            <button
              type="button"
              className="rounded-lg p-1.5 text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] active:scale-90"
              onClick={toggleEditing}
            >
              {isEditing ? (
                <Check className="size-4" />
              ) : (
                <Pencil className="size-4" />
              )}
            </button>
            <Button
              type="button"
              size="sm"
              className="h-8 rounded-xl bg-[#2B2B31] px-4 text-xs text-white transition-all duration-150 hover:bg-[#3B3B42] active:scale-95"
              onClick={handleSave}
            >
              保存
            </Button>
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
        </div>

        <div className="min-h-0 flex-1 overflow-auto scrollbar-custom px-5 py-4">
          <div className="space-y-6">
            <section>
              <h3 className="mb-3 text-sm font-bold text-[hsl(var(--foreground))]">
                帮众
              </h3>
              <div className="space-y-2">
                {memberRows.map((row, ri) => (
                  <div key={ri} className="grid grid-cols-10 gap-2">
                    {Array.from({ length: 10 }).map((_, ci) => {
                      const name = row[ci];
                      const globalIndex = ri * 10 + ci;
                      return (
                        <div
                          key={ci}
                          className="min-h-[36px]"
                          onDragOver={(e) => handleDragOver(e, "members", globalIndex)}
                          onDrop={() => handleDrop("members")}
                        >
                          {renderCard(name, "members", globalIndex)}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-3 text-sm font-bold text-[hsl(var(--foreground))]">
                学徒
              </h3>
              <div className="space-y-2">
                {apprenticeRows.map((row, ri) => (
                  <div key={ri} className="grid grid-cols-10 gap-2">
                    {Array.from({ length: 10 }).map((_, ci) => {
                      const name = row[ci];
                      const globalIndex = ri * 10 + ci;
                      return (
                        <div
                          key={ci}
                          className="min-h-[36px]"
                          onDragOver={(e) => handleDragOver(e, "apprentices", globalIndex)}
                          onDrop={() => handleDrop("apprentices")}
                        >
                          {renderCard(name, "apprentices", globalIndex)}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </AnimatedOverlay>
  );
}
