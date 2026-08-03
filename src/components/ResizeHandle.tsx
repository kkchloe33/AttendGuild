import type { ComponentProps } from "react";
import { PanelResizeHandle } from "react-resizable-panels";
import { cn } from "@/lib/utils";

export function ResizeHandle({
  className,
  ...props
}: ComponentProps<typeof PanelResizeHandle>) {
  return (
    <PanelResizeHandle
      className={cn(
        "group relative w-1 shrink-0 bg-white transition-colors hover:bg-[hsl(var(--primary))]/15",
        className,
      )}
      {...props}
    >
      <span className="absolute inset-y-2 left-1/2 w-px -translate-x-1/2 rounded-full bg-[hsl(var(--border))] opacity-0 transition-opacity group-hover:opacity-100" />
    </PanelResizeHandle>
  );
}
