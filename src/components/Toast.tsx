import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type ToastItem = {
  id: number;
  message: string;
};

type Props = {
  toast: ToastItem | null;
};

export function Toast({ toast }: Props) {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState<ToastItem | null>(null);

  useEffect(() => {
    if (!toast) return;
    setCurrent(toast);
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!current) return null;

  return (
    <div
      className={cn(
        "pointer-events-none fixed bottom-6 left-1/2 z-[200] -translate-x-1/2 rounded-xl bg-[#2B2B31] px-5 py-2.5 text-sm text-white shadow-lg transition-all duration-300",
        visible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
      )}
    >
      {current.message}
    </div>
  );
}
