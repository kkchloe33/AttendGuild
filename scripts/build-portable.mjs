// scripts/build-portable.mjs
// 一键打包「绿色纯净版」：单文件便携 exe，免安装，输出到 release/。
// electron-builder 的输出指到临时目录，再移动进 release/，
// 这样不会动到 release/ 里你自己放的数据文件（帮战数据、名单等）。
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const releaseDir = path.join(root, "release");
// 临时构建输出目录。放在项目根目录下（路径不含空格，避免 shell 引号问题）
const tmpDir = path.join(root, ".portable-build");

// 直接调用 node 执行各工具脚本，不走 shell，跨平台且无弃用警告
function run(args, label) {
  const r = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    console.error(`\n[build-portable] ${label} 失败`);
    process.exit(r.status ?? 1);
  }
}

console.log("\n[build-portable] ① 构建渲染进程 (vite)…");
run(
  [path.join(root, "node_modules", "vite", "bin", "vite.js"), "build"],
  "构建渲染进程",
);

console.log("\n[build-portable] ② 构建 Electron 主进程 (esbuild)…");
run([path.join(root, "scripts", "build-electron.mjs")], "构建主进程");

console.log("\n[build-portable] ③ 打包绿色便携版 (electron-builder)…");
rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });
run(
  [
    path.join(root, "node_modules", "electron-builder", "cli.js"),
    "--win",
    "portable",
    "--publish",
    "never",
    `--config.directories.output=${tmpDir}`,
  ],
  "打包便携版",
);

// ④ 把生成的 exe 移动到 release/
const exes = readdirSync(tmpDir).filter((f) => f.toLowerCase().endsWith(".exe"));
if (exes.length === 0) {
  console.error("[build-portable] 未找到生成的 exe，构建可能失败");
  process.exit(1);
}
mkdirSync(releaseDir, { recursive: true });
for (const name of exes) {
  const dest = path.join(releaseDir, name);
  renameSync(path.join(tmpDir, name), dest);
  const sizeMB = (statSync(dest).size / 1024 / 1024).toFixed(1);
  console.log(`\n✅ 已生成: ${dest}`);
  console.log(`   大小: ${sizeMB} MB，双击即用，免安装。`);
}
rmSync(tmpDir, { recursive: true, force: true });
