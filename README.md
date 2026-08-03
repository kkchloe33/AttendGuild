# 𝒜𝓉𝓉ℯ𝓃𝒹𝒢𝓊𝒾𝓁𝒹 — 帮战出勤管理工具

一个基于 Electron + React 的桌面应用，用于管理帮战出勤数据、统计帮众参战情况、记录荣誉称号。

## 功能

- **CSV 数据导入** — 支持导入帮战伤害/治疗 CSV 文件，按月份自动分组
- **出勤统计** — 可视化出勤矩阵，一目了然每个帮众每场帮战的参与情况
- **挂机检测** — 自动识别伤害和治疗均为 0 的疑似挂机玩家
- **帮会成员管理** — 支持帮众 / 学徒分类，拖拽排序，从 txt/csv 批量导入
- **荣誉称号** — 记录和管理"群龙之首""最佳助攻"等称号，支持本月/总计排行
- **数据导出** — 支持导出为 CSV 或 Excel 格式
- **主题切换** — 支持明暗主题

## 出勤色块含义

| 颜色 | 含义 |
|------|------|
| 🟢 绿色 | 正常出勤（有伤害/治疗数据） |
| 🟡 金色 | 满勤（该月所有场次都参加） |
| 🔴 红色 | 挂机（伤害和治疗均为 0） |
| ⬜ 空白 | 未参加 |

## 技术栈

- **前端**: React 18 + TypeScript + Tailwind CSS
- **桌面框架**: Electron 33
- **构建工具**: Vite 6 + electron-builder
- **UI 组件**: Radix UI + Lucide Icons

## 开发

```bash
# 安装依赖
npm install

# 启动开发模式
npm run dev

# 类型检查
npm run typecheck
```

## 构建

### 一键打包绿色纯净版（推荐）

```bash
npm run build:portable
```

产物：`release/𝒜𝓉𝓉ℯ𝓃𝒹𝒢𝓊𝒾𝓁𝒹 x.x.x.exe` — 单文件便携版，双击即用、免安装。

> ⚠️ 该命令会把构建输出先写到临时目录，再移动进 `release/`，**不会碰你放在 `release/` 里的数据文件**（帮战数据、名单等）。
> 如果之前手动跑过 `npm run build` 生成了旧的 `win-unpacked`/`Setup` 等文件，可自行删除。

### 修改版本号后再打包

打包前记得把版本号升上去，否则产物会覆盖同名旧文件：

```bash
# 方法一：直接改 package.json 里的 "version" 字段
# 方法二（推荐）：用 npm 命令自动改，会同步改 package-lock.json
# --no-git-tag-version：本项目不是 git 仓库，跳过 git 操作，避免报错
npm version 1.1.0 --no-git-tag-version
```

### 构建安装程序版（不推荐，会多出旧构建产物）

```bash
npm run build
```

构建产物在 `release/` 目录：
- `𝒜𝓉𝓉ℯ𝓃𝒹𝒢𝓊𝒾𝓁𝒹 Setup x.x.x.exe` — NSIS 安装程序
- `𝒜𝓉𝓉ℯ𝓃𝒹𝒢𝓊𝒾𝓁𝒹 x.x.x.exe` — Portable 便携版
- `win-unpacked/` — 免安装解包目录

> ⚠️ `npm run build` 会把产物直接写进 `release/`，建议先用 `npm run build:portable`。

## 项目结构

```
src/
  components/     # React 组件
  lib/            # 工具函数（CSV 解析、出勤统计、布局计算）
  types/          # TypeScript 类型定义
  config/         # 配置文件
electron/         # Electron 主进程
scripts/          # 构建脚本
```

## License

MIT