import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

type Props = Omit<ButtonProps, "onClick" | "children"> & {
  children: ReactNode;
  pendingLabel: string;
  onAction: () => void | Promise<void>;
  /** 点击后浅色反馈最短持续时间（毫秒），默认 1400 */
  minFeedbackMs?: number;
  /** 操作完成后在剩余时间内展示的内容（如「已保存」）；不传则全程显示 pendingLabel */
  feedbackDoneContent?: ReactNode;
};

/**
 * 主色按钮：点击后变浅；执行完至少保持 minFeedbackMs；可用 feedbackDone 切换文案/图标。
 */
export function ActionFeedbackButton({
  children,
  pendingLabel,
  onAction,
  feedbackDoneContent,
  minFeedbackMs = 1400,
  className,
  disabled,
  ...rest
}: Props) {
  const [phase, setPhase] = useState<"idle" | "pending" | "done">("idle");
  const activeRef = useRef(false);

  const busy = phase !== "idle";
  const showDone = phase === "done" && feedbackDoneContent != null;

  return (
    <Button
      {...rest}
      type="button"
      variant="default"
      disabled={disabled || busy}
      className={cn(
        busy &&
          "bg-[hsl(var(--primary))]/55 text-[hsl(var(--primary-foreground))]/95",
        className,
      )}
      onClick={() => {
        if (activeRef.current) return;
        activeRef.current = true;
        const started = Date.now();
        void (async () => {
          setPhase("pending");
          try {
            await onAction();
            setPhase(feedbackDoneContent != null ? "done" : "pending");
          } finally {
            const elapsed = Date.now() - started;
            const wait = Math.max(0, minFeedbackMs - elapsed);
            await sleep(wait);
            setPhase("idle");
            activeRef.current = false;
          }
        })();
      }}
    >
      {showDone ? feedbackDoneContent : busy ? pendingLabel : children}
    </Button>
  );
}
