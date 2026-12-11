# 实验室设备台账 (Lab Device Ledger)

面向实验室硬件与传输/数通设备管理的轻量级本地 Web 应用，兼顾 **PC 桌面端** 与 **手机移动端** 体验。所有数据仅保存在当前设备浏览器的本地存储（`localStorage`）中，无需网络服务器或云端数据库。

## 核心功能

- **多维设备台账管理**：记录设备别名（允许重复）、设备 IP、登录用户名、登录密码（支持显隐与一键复制）、槽位 ID、单板类型（`module-type`）及备注。
- **预置槽位一键点选**：内置 `1-1` ～ `1-8`、`1-21` ～ `1-22`、`1-31` ～ `1-33`、`1-40` ～ `1-42`、`1-50` 共 17 个常见槽位，同时支持自定义输入与同 IP 槽位占用提示。
- **智能输入记忆**：自动记忆历史输入过的各字段值与「IP + 别名 + 凭据」设备组合；下次录入时支持历史下拉提示、直接修改及一键带入，并可在「输入记忆库」中随时管理或清理。
- **多维筛选与机框槽位视图**：支持关键词检索，以及按设备别名、设备 IP、单板类型、槽位 ID 组合筛选；支持在数据表格/卡片视图与按 IP 分组的「机框槽位视图」间切换。
- **Excel 模板下载、导入与导出**：内置 `.xlsx` 标准模板下载（含填写说明与预置槽位表）、Excel 上传校验预览（支持「按 IP+槽位覆盖更新」或「全部追加」）、筛选/全量导出，以及本地 JSON 备份与恢复。

## 本地开发

需要 **Node.js 20+**（推荐 Node.js 22）：

```bash
npm install
npm run dev
```

常用校验与构建命令：

```bash
npm run typecheck   # TypeScript 类型检查
npm run build       # 生产构建（输出至 dist/）
```

## GitHub Actions 自动化说明

仓库 `.github/workflows/` 已预置两条工作流，从 AI Studio 同步推送到 `main` 或 `master` 分支后会自动触发：

1. **CI Build & Typecheck (`.github/workflows/ci.yml`)**
   - 自动兼容无 `package-lock.json` 的场景（回退至 `npm install`），执行 TypeScript 类型检查与 Vite 生产构建，并上传 `dist/` 构建产物。
2. **Deploy to GitHub Pages (`.github/workflows/deploy-pages.yml`)**
   - 自动将构建产物发布到 GitHub Pages（项目已配置 `base: './'` 与 `.nojekyll` 兼容仓库子路径）。
   - 若为 **Private 私有仓库且为 GitHub Free 账号**，GitHub 不支持私有仓库 Pages，可直接在仓库 `Actions` 页面禁用 `Deploy to GitHub Pages` 工作流，仅保留 `CI Build & Typecheck`。
