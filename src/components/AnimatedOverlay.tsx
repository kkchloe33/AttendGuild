import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "blur";
};

export function AnimatedOverlay({ open, onClose, children, className, variant = "default" }: Props) {
  const [phase, setPhase] = useState<"hidden" | "entering" | "visible" | "exiting">("hidden");
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setPhase("entering");
      timerRef.current = setTimeout(() => setPhase("visible"), 20);
    } else if (phase !== "hidden") {
      setPhase("exiting");
      timerRef.current = setTimeout(() => {
        setPhase("hidden");
        onCloseRef.current();
      }, 200);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [open]);

  const handleClose = useCallback(() => {
    setPhase("exiting");
    timerRef.current = setTimeout(() => {
      setPhase("hidden");
      onCloseRef.current();
    }, 200);
  }, []);

  if (phase === "hidden") return null;

  const isBlur = variant === "blur";

  return (
    <div
      className={cn(
        "pointer-events-auto fixed inset-0 z-[200] flex items-center justify-center p-4 transition-all duration-200",
        isBlur
          ? [
              phase === "entering" && "bg-transparent backdrop-blur-[0px]",
              phase === "visible" && "bg-transparent backdrop-blur-[4px]",
              phase === "exiting" && "bg-transparent backdrop-blur-[0px]",
            ]
          : [
              phase === "entering" && "bg-black/0 backdrop-blur-[0px]",
              phase === "visible" && "bg-black/35 backdrop-blur-[2px]",
              phase === "exiting" && "bg-black/0 backdrop-blur-[0px]",
            ],
        className,
      )}
      onClick={handleClose}
      role="presentation"
    >
      <div
        className={cn(
          "flex w-full justify-center transition-all duration-200",
          phase === "entering" && "scale-95 opacity-0",
          phase === "visible" && "scale-100 opacity-100",
          phase === "exiting" && "scale-95 opacity-0",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
