# 0.12.0 窗口 A · practice-recap

2026-12-14（洛杉矶）。本轮在专项结果按词条和结果选词，换题型再练。只动 components/focus-practice/、专项组题逻辑、两份新增专项测试及本报告与 HANDOFF。公共入口、版本、原测试、协议及 SW 保持原样。

## 现场及恢复

- 聊天 01a2740f-3607-7010-9ab2-b85538e9c720，已挂接 `/Users/lanmao/.codex/worktrees/practice-recap/lexi-study`，分支 `codex/practice-recap`，固定基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。参考树 integration-v0.11 的后续文档 6f804a7 提供本轮提示词。
- 全新任务。核对聊天、附件、工作树、分支、报告、暂存、未暂存、历史、临时根和进程，无同代号旧现场。建树后分支和 HEAD 符合，干净，无合并。开工轮数本地估计 1，80 预警，无自动压缩接口。
- 临时根 `/tmp/lexi-practice-recap.Vl7b9f`，LEXI_DATA_DIR 为 `/tmp/lexi-practice-recap.Vl7b9f/database`，日志在 logs，截图在 shots。LEXI_ISOLATED_PREVIEW=1，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41991。开工端口空闲，未启动服务。保留 3000、41932、41945、41961、41965、41985 和其余服务。
- 恢复前先确认原聊天停写，核对附件与 git worktree list --porcelain。复用上述目录、临时根和暂存，查 git status -sb -uall、git diff、git diff --cached、git log -3 --oneline、报告末尾与本树 HANDOFF。核对监听、工作目录、子进程、数据和构建后再续，不覆盖在用构建。临时根可能回收，禁止退回默认库。不涉及正式数据或备份。
- 主树 main 4695265 暂存空。下列三项只读核对，保持原状。

|文件|状态|SHA-256|
|---|---|---|
|public/wordbooks/daily-life-50.csv|未暂存|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|未暂存|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs|未跟踪|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

## 1 · 初始化，WIP

只建立报告与交接。待离线安装、阅读本版 Next 指南和源码、基线复测三个重练入口。重点防范同形词混选、跨账号残留、无声及干扰项不足、离线误写。后续分阶段验证逻辑、交互、双账号双标签服务端和队列对照，再跑通用九项和五套浏览器。均未验收。
