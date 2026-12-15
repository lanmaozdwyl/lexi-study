# 0.15.0 · B 周报按词书回看

本任务 weekly-books，聊天 01a27932-3a06-7c80-b526-b2c69f2154da，目录 /Users/lanmao/.codex/worktrees/weekly-books/lexi-study，分支 codex/weekly-books，基线 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a。任务全文见 /Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study/docs/parallel/v0.15-prompts.md 的窗口 B。

2026-12-15 开工。全新独立工作树，主目录原始两 CSV 和未跟踪浏览器测试哈希只读保存在 /tmp/lexi-weekly-books.NIoIiQ/main.sha。临时根 /tmp/lexi-weekly-books.NIoIiQ，测试库 /tmp/lexi-weekly-books.NIoIiQ/database，预留 127.0.0.1:42112。旧版 public 从 e51d8eb 独立归档至 /tmp/lexi-weekly-books.NIoIiQ/v4/public。验收环境见 /tmp/lexi-weekly-books.NIoIiQ/env。未启动服务。轮数本地估计暂不可用。

仅改周报相关组件，新增周报按词书汇总工具、单元测试和浏览器脚本。沿用已有日期、可见性与当前词书归属，隐藏不再可见的历史内容，页面只读。先核对原逻辑和指南，再独立实现与检查，串行复验六套浏览器流程。当前未验收。中断后核对停写并复用本树、分支与临时根。

## 日期与归属汇总

依赖按锁文件离线安装通过（357 个包，既有 ESLint peer 提示）。已读 Next.js 16.5.1 本地客户端边界、Link 预取与 CSS Modules 文档。汇总函数直接沿用 reportHistory 的实际日历行，只处理计数非空的日期。按词条 ID、当前书名和在用目录分组，无命中的词书不列出。全周总计与原周报一致，不能根据各书小计相加推算。不可见历史仅返回合计。没有存储或网络。

node --experimental-default-type=module --experimental-strip-types --test tests/{weekly-books,study-reports,report-overlap}.test.ts 共 19 项通过，其中新增 5 项。见 logs/domain-final.log。覆盖空与无日期、跨月跨年、闰日、无效日期、换时区、夏令时首尾、同形独立与跨书共用、重命名、归档恢复、不可见项合计及不改进度。下步实现周报展开和浏览器验收，未启动服务。

## 周报页面接入

在两周对照下增加“按词书回看”。总数、统计日期、当前词书归属说明、隐藏与缺日期合计分开呈现。按书展开，每本首批 4 个词，再按 8 个追加。提取原有两周对照的列表复用，保留键盘焦点和禁用预取。随原周报订阅进度，换周、跨日或时区变化时重建展开状态，换号和授权失效沿用父页面的访问检查。

独立工作树执行 npm test 270/270，npm run lint、npm run build、node node_modules/typescript/bin/tsc --noEmit、npm run test:api、npm run test:wordbooks、npm run test:content、npm run test:quality 与 npm run test:ai 通过。API 自带临时服务选 57887，AI 仅本地模拟。日志在 logs/。下一步启动 42112 临时服务并逐项核对浏览器和截图。仍未完成浏览器验收。
