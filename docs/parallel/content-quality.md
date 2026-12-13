# 词舟 0.10.0 · 窗口 C · content-quality

2026-12-13（洛杉矶） · 进展按时间顺序记录，当前状态见末节。

- 聊天 `01a26f35-f0e4-7f12-b4c2-0a7e72d9a0bf`，已挂接 `/Users/lanmao/.codex/worktrees/content-quality/lexi-study`，分支 `codex/content-quality`。
- 固定基线 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。执行依据为 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 C 和恢复段。参考分支另有文档提交 b22f2aa。
- 临时根 `/tmp/lexi-content-quality.YLlJTB`，LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41963`，LEXI_ISOLATED_PREVIEW=1。仅回环、独立生产构建、临时账号和独立 Chrome 上下文。日志与截图留在临时根。无正式库、正式备份、推送、发布或合并。
- 恢复前按 [RECOVERY](../RECOVERY.md) 确认旧窗口停止写入。查聊天和附件、`git worktree list --porcelain`、本目录 `git status -sb -uall`、`git diff`、`git diff --cached`、`git log --oneline e51d8eb..HEAD`、未完合并、[交接](../../HANDOFF.md)、临时根及 `lsof -nP -iTCP:41963`。复用原树和数据库，保留未提交现场及其他窗口，预览中不得原地重建或改写 SW。每阶段双文档和本地提交，失败标 WIP。
- 目标为逐题复核 150 词与原 100 句、隔离保存 11 题修订候选、另写职场 50 句并按原三项匹配接入。三份 CSV、旧补句、ID 和进度不动。验收包括两套旧内容命令、新内容脚本与单测、全测、lint、构建、临时 API、隔离 Chrome 的换句朗读、填空、版本与记录验证。审阅为自行复核，尚需专业审核。

## 0 · 已初始化，开发待开始

核过聊天列表、空附件、所有分支和工作树，无同代号记录、目录、合并现场或临时库。创建后 HEAD 等于固定基线，工作区和暂存区干净。主目录 main 为 e40dab0，暂存区空，仅核对以下 SHA-256，不采用未提交修订。3000、41932、41941、41945 在监听，41963 空闲。本窗口尚未启动服务。compact-before-limit 开工本地记录估计 2 次，80 次预警，非后台压缩。下一步安装锁定依赖，读安装版指南和内容资料后逐题复核。

| 主目录只读文件 | SHA-256 |
| --- | --- |
| public/wordbooks/daily-life-50.csv | 86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6 |
| public/wordbooks/study-campus-50.csv | a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d |
| tests/integration-browser.mjs | 4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200 |
