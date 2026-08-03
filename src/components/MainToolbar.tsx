import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

export function MainToolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: Props) {
  return (
    <div className="flex shrink-0 items-center gap-2 bg-[hsl(var(--background))]/90 px-3 py-2 backdrop-blur">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="rounded-xl transition-all duration-150 active:scale-90"
        disabled={!canUndo}
        onClick={onUndo}
      >
        <Undo2 className="size-4" />
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="rounded-xl transition-all duration-150 active:scale-90"
        disabled={!canRedo}
        onClick={onRedo}
      >
        <Redo2 className="size-4" />
      </Button>
    </div>
  );
}
