/** 在渲染进程拼接目录与文件名（不依赖 Node path） */
export function joinPath(dir: string, file: string): string {
  const base = dir.replace(/[/\\]+$/, "");
  const sep = base.includes("\\") ? "\\" : "/";
  const name = file.replace(/^[/\\]+/, "");
  return `${base}${sep}${name}`;
}
