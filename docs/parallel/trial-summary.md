# 词舟 0.12.0 窗口 C · trial-summary

## 现场与接手 · 2026-12-14 洛杉矶

- 本窗口 `01a2740f-bdc6-7aa2-8dd7-1beed84d3576` 独立执行。工作树 `/Users/lanmao/.codex/worktrees/trial-summary/lexi-study` 已挂接，分支 `codex/trial-summary`，固定基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。参考树 `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study` 在 6f804a7，按其 docs/parallel/v0.12-prompts.md 窗口 C 复验。
- 新建临时根 `/tmp/lexi-trial-summary.Qw6c9M`，LEXI_DATA_DIR 使用其 database，日志在 logs。旧工具单独生成到 `/tmp/lexi-content-trial.oS4hmK`。LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41993`，LEXI_ISOLATED_PREVIEW=1。41993 开工空闲，未启动服务。保留既有 3000、41932、41945、41961、41965、41985 和其他服务。
- 恢复前先确认上个窗口停写，查聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、合并状态、本报告、HANDOFF、临时目录与监听归属。沿用原树和现场。不能按历史 PID 停进程。仅本地提交，禁止操作正式库、切站、推送、发布或合 main。轮数用 compact-before-limit，开工本地估计 1 次，80 预警。

## 初始化 · WIP

查过近期聊天、附件、分支、工作树、报告历史及临时根，无同任务现场。从主树按指定基线建树，分支和 HEAD 匹配，无未提交项或待合并。主树 main 为 4695265，暂存为空，仅只读核对三项原文件的 SHA-256。

|主树路径|SHA-256|
|---|---|
|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs（未跟踪）|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

本阶段只写报告和本树 HANDOFF。下一步离线安装并核对旧盲测实际导出，再在 tools/trial-summary/、scripts/build-trial-summary.mts、docs/trial-summary.md 与 tests/trial-summary.test.ts、tests/trial-summary-browser.mjs 实现和验证。目标为本地单 HTML。防止异版、缺失或重复污染计数，严格分开 demo 和自选 review、两个版本与两次展示。无法从匿名文件推断人数、真实性或教学效果。待验专项、通用命令、三套 Chrome 与站点隔离，尚未做真人试验或改题。
