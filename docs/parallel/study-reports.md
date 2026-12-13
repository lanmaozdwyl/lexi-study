# 词舟 0.10.0 窗口 B · study-reports

2026-12-13（America/Los_Angeles）。任务为每日学习回顾、学习周报与复习建议。阶段记录按时间追加，以末节为准。

## 任务现场与恢复

- 聊天 `01a26f35-ca37-7811-a577-745f36341401`，独立工作树 `/Users/lanmao/.codex/worktrees/study-reports/lexi-study`，分支 `codex/study-reports`。固定基线 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。执行依据为 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 B。
- 本机临时根 `/tmp/lexi-study-reports.j1mIld`，仅用其 database 子目录，测试日志存 logs，截图存 shots。仅绑定 127.0.0.1:41962，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41962，LEXI_ISOLATED_PREVIEW=1。测试用独立 Chrome 上下文和临时账号。无正式数据操作、迁移、备份、真实 AI、外发、推送或发布。
- 中断时先按参考目录 docs/RECOVERY.md 确认旧窗口停止写入，复用本工作树、分支和临时库。核对聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -6 --oneline、合并现场、本报告、HANDOFF.md 和 lsof 监听。保留原文件及未提交工作。预览运行时禁止原地重建和改写 SW。失败或交接时标明 WIP。每阶段先记录、检查差异、只暂存任务文件并本机提交。
- 开工和约每 10 次响应及收尾用 compact-before-limit 检查本地估计。80 次预警先保存交接，缺少真实压缩接口时按技能提醒并等待。

## 初始化 · 进行中

- 已通读指定提示词、项目约定、并行与恢复说明及 0.9 验收。当前聊天初始无附件，无同代号旧分支、报告、工作树、临时根或写入进程。已创建并挂接工作树，基线、分支、空暂存及工作区验证通过。当前仅新增本报告和更新本树 HANDOFF.md。本地响应估计 9。
- main e40dab0 的两份 CSV 未暂存、tests/integration-browser.mjs 未跟踪，三者 SHA-256 与 0.9 验收报告一致，暂存区空。参考树 b22f2aa 干净。保留 3000、41932、41941、41945 的原进程。41962 空闲，尚未启动测试或预览。
- 下一步先离线安装锁定依赖并阅读随包 Next 指南。分阶段实现只读聚合与单测、/reports 与 /stats 最小入口、隔离 Chrome 浏览器专项和回归。公共导航、首页、版本及跨任务联动交协调窗口。保持原历史、日历、拼写和同步行为。
- 待验收 npm test、lint、生产 build、test:api、test:wordbooks、test:content、报告专项及 320/390/1280px 键盘触控、账号切换、归档恢复、前后进度与待传队列对照。统计只采信真实日期和词条 ID，当前状态与历史分开。
