import { cn } from "@/lib/utils";

/** 职业名 → 柔和浅色圆角标签（仅底色区分，无渐变阴影） */
const PROFESSION_CLASS: Record<string, string> = {
  碎梦: "bg-[#d9f2f0] text-[#2d6d66]",
  龙吟: "bg-[#dff5e2] text-[#2d6d3a]",
  血河: "bg-[#fde2e4] text-[#9a3540]",
  铁衣: "bg-[#ffe8d6] text-[#a85a20]",
  神相: "bg-[#dfeaf9] text-[#3a6ea8]",
  玄机: "bg-[#fdf6d4] text-[#8a7618]",
  素问: "bg-[#fce6f2] text-[#a84878]",
  九灵: "bg-[#ece6fc] text-[#6b48a8]",
  鸿音: "bg-[#fff0d6] text-[#b8860b]",
  潮光: "bg-[#e8f4fc] text-[#4a8ab0]",
  沧澜: "bg-[#e4e8fc] text-[#4a5a9a]",
};

export function professionBadgeClass(professionRaw: string): string {
  const name = professionRaw.trim();
  const base =
    PROFESSION_CLASS[name] ??
    "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]";
  return cn(
    "inline-block max-w-full rounded-xl px-2 py-0.5 text-center text-[12px] leading-snug",
    base,
  );
}
