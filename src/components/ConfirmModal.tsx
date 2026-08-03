import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AnimatedOverlay } from "@/components/AnimatedOverlay";

type Props = {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger";
  hideCancel?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "确定",
  cancelLabel = "取消",
  variant = "default",
  hideCancel = false,
  onConfirm,
  onCancel,
}: Props) {
  const [closing, setClosing] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (open) setClosing(false);
  }, [open]);

  const handleClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    pendingAction.current = onCancel;
  }, [closing, onCancel]);

  const handleClosed = useCallback(() => {
    setClosing(false);
    pendingAction.current?.();
    pendingAction.current = null;
  }, []);

  const handleConfirm = useCallback(() => {
    if (closing) return;
    setClosing(true);
    pendingAction.current = onConfirm;
  }, [closing, onConfirm]);

  return (
    <AnimatedOverlay
      open={open && !closing}
      onClose={closing ? handleClosed : handleClose}
    >
      <div className="flex max-h-[min(85vh,720px)] w-full max-w-[380px] flex-col overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-2xl">
        {title && (
          <div className="shrink-0 border-b border-[hsl(var(--border))] px-5 py-3">
            <h2 className="text-sm font-semibold">{title}</h2>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-[hsl(var(--foreground))]/85">
            {message}
          </p>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-[hsl(var(--border))] px-4 py-3">
          {!hideCancel && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-xl transition-all duration-150 active:scale-95"
              onClick={handleClose}
            >
              {cancelLabel}
            </Button>
          )}
          <Button
            type="button"
            variant={variant === "danger" ? "default" : "default"}
            size="sm"
            className={
              variant === "danger"
                ? "rounded-xl bg-[hsl(0_65%_55%)] text-white transition-all duration-150 hover:bg-[hsl(0_65%_48%)] active:scale-95"
                : "rounded-xl transition-all duration-150 active:scale-95"
            }
            onClick={handleConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </AnimatedOverlay>
  );
}
