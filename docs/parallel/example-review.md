# 词舟 0.14.0 · 窗口 C · example-review

## 开工 · 2026-12-14（America/Los_Angeles）· WIP

- 目标为三册 150 题的独立离线审校工作表，按 D/S/W 与书内序号核对原语境、释义和第二句。打印人工记录，不判断教学质量，不改原题或接入站点。
- 当前聊天 `01a27805-d117-7811-bfef-56646fb1dcd0`。查最近聊天、附件、worktree、分支、提交、报告和临时根，未发现同任务现场。主目录 main 4695265 有三项原文件，暂存为空。参考树 135365b 干净，已读其 0.14 提示词 C 段与 0.13 最终复验记录。
- 从 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4` 新建 `codex/example-review`，目录 `/Users/lanmao/.codex/worktrees/example-review/lexi-study` 已挂接，初始 HEAD、分支符合，暂存、未暂存、未跟踪及合并状态均为空。
- `mktemp -d /tmp/lexi-example-review.XXXXXX` 得 `/tmp/lexi-example-review.bCWSY5`。留空待首次生成。LEXI_DATA_DIR 为其 database，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42103，LEXI_ISOLATED_PREVIEW=1。42103 空闲，尚未启动进程或建库。保留所有原服务，包括 3000、41961、42035。无正式库操作或备份。
- 主目录保护文件只读 SHA-256 如下，未复制或暂存。

|路径|开工 SHA-256|
|---|---|
|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

本次只写报告与本树 HANDOFF。下一步离线安装，核对正式内容和编号，再分阶段实现、测试生成、过滤、打印分页、隔离扫描，跑通用检查及五套串行浏览器。风险包括错配、混入候选、覆盖已有文件、筛选和纸面不符。尚无功能验收。开工轮数本地记录估计 1，预警 80，非后台压缩。

中断时确认本窗口已停写，再查聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、报告、临时目录和进程归属。保留原树、暂存和证据。临时文件可能被系统清理，未随 Git 保存。
