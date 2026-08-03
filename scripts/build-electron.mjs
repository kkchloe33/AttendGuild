import * as esbuild from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

await esbuild.build({
  entryPoints: [
    path.join(root, "electron/main.ts"),
    path.join(root, "electron/preload.ts"),
  ],
  bundle: true,
  platform: "node",
  target: "node20",
  outdir: path.join(root, "dist-electron"),
  format: "cjs",
  external: ["electron"],
  sourcemap: true,
});

console.log("electron bundle ok -> dist-electron/");
