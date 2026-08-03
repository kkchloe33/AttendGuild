import { Minus, Palette, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/ThemeProvider";

export function TitleBar() {
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);
  const { theme, setTheme, themes } = useTheme();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    if (themeOpen) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [themeOpen]);

  return (
    <div
      className="flex h-[48px] shrink-0 select-none items-center bg-white"
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
    >
      <div className="flex-1 pl-5">
        <span
          className="text-2xl"
          style={{
            display: "inline-block",
            letterSpacing: "-0.05em",
            transform: "skewX(-2deg)",
            color: "#404045"
          }}
        >
          𝒜𝓉𝓉ℯ𝓃𝒹𝒢𝓊𝒾𝓁𝒹
        </span>
      </div>

      <div
        className="flex h-full items-center"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        <div className="relative h-full" ref={themeRef}>
          <button
            type="button"
            className="flex h-full w-[46px] items-center justify-center text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] active:scale-90"
            onClick={() => setThemeOpen((v) => !v)}
            aria-label="切换主题"
          >
            <Palette className="size-4" />
          </button>
          {themeOpen && (
            <div
              className="absolute right-0 top-full z-[300] mt-1 w-[200px] overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-xl"
              style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
            >
              <div className="px-3 py-2">
                <p className="text-[11px] font-medium text-[hsl(var(--muted-foreground))]">
                  选择主题
                </p>
              </div>
              <div className="space-y-0.5 px-2 pb-2">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition-all duration-150 hover:bg-[hsl(var(--accent))] active:scale-[0.97] ${theme === t.id ? "bg-[hsl(var(--accent))] font-medium" : ""}`}
                    onClick={() => {
                      setTheme(t.id);
                      setThemeOpen(false);
                    }}
                  >
                    <span className="text-base">{t.icon}</span>
                    <span>{t.label}</span>
                    {theme === t.id && (
                      <span className="ml-auto text-[10px] text-[hsl(var(--muted-foreground))]">
                        ✓
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="flex h-full w-[46px] items-center justify-center text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(var(--accent))] active:scale-90"
          onClick={() => window.api.minimizeWindow()}
          aria-label="最小化"
        >
          <Minus className="size-4" />
        </button>
        <button
          type="button"
          className="flex h-full w-[46px] items-center justify-center text-[hsl(var(--muted-foreground))] transition-all duration-150 hover:bg-[hsl(0_60%_88%)] hover:text-[hsl(0_70%_45%)] active:scale-90"
          onClick={() => window.api.closeWindow()}
          aria-label="关闭"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
