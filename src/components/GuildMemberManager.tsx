import { Download, Users } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import type { GuildMemberData } from "@/types/electron";
import { GuildMemberModal } from "@/components/GuildMemberModal";

type Props = {
  guildMembers: GuildMemberData;
  onImportGuildMembers: () => void;
  onSaveGuildMembers: (data: GuildMemberData) => void;
};

export function GuildMemberManager({
  guildMembers,
  onImportGuildMembers,
  onSaveGuildMembers,
}: Props) {
  const [modalOpen, setModalOpen] = useState(false);

  const totalCount = guildMembers.members.length + guildMembers.apprentices.length;

  const handleSave = useCallback(
    (data: GuildMemberData) => {
      onSaveGuildMembers(data);
    },
    [onSaveGuildMembers],
  );

  return (
    <>
      <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))]/40 p-3">
        <div className="flex items-center gap-1.5">
          <Users className="size-3.5 text-[hsl(var(--muted-foreground))]" />
          <span className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
            帮会成员
          </span>
          <span className="ml-auto text-[10px] tabular-nums text-[hsl(var(--muted-foreground))]">
            {totalCount > 0 ? `${totalCount} 人` : "未导入"}
          </span>
        </div>
        <div className="mt-2 flex gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 gap-1 rounded-lg text-[11px] transition-all duration-150 active:scale-95"
            onClick={onImportGuildMembers}
          >
            <Download className="size-3" />
            导入
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-7 flex-1 gap-1 rounded-lg bg-[#2B2B31] text-[11px] text-white transition-all duration-150 hover:bg-[#3B3B42] active:scale-95"
            onClick={() => setModalOpen(true)}
          >
            <Users className="size-3" />
            成员管理
          </Button>
        </div>
      </div>

      {modalOpen && (
        <GuildMemberModal
          guildMembers={guildMembers}
          onSave={handleSave}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}
