# 窗口 A · 单词详情、发音与听写

2026-12-13（洛杉矶），任务 `word-audio`，原聊天 `01a26eed-5b57-7bb3-b864-e45fb7abd541`。阶段结果按时间追加，最新状态见文末。

- 独立目录 `/Users/lanmao/.codex/worktrees/word-audio/lexi-study`，分支 `codex/word-audio`，起点 `eb807bfc03f4e55b628eebdfedbae180add282a8`（已验收 0.8.0）。任务原文在 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study/docs/parallel/v0.9-prompts.md`。
- 已核对附件、所有 worktree、分支、暂存区与未提交文件。此前无同名任务，从固定提交创建并挂接，初始工作区干净。主目录 e40dab0 的两份 CSV 和未跟踪 tests/integration-browser.mjs 原样保留，参考目录 ddeda05 干净。保留 3000、3847、41932。Git 未能自动推断作者，每次提交临时沿用基线作者，不改变配置。
- 隔离根目录 `/tmp/lexi-word-audio.DP5YFH`（mktemp），LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均用 `http://127.0.0.1:41941`，仅绑定 IPv4 回环。浏览器另开独立上下文，用临时账号、本目录构建。无正式数据库操作或备份。
- 恢复时按 [恢复文档](../RECOVERY.md) 核对附件、`git worktree list --porcelain`、`git status -sb -uall`、`git diff`、`git diff --cached`、`git log -6 --oneline`、本报告和 HANDOFF。复查端口和临时目录，确认旧窗口停写后复用现场。轮数约每 10 次复查，本地估计到 80 先保存 WIP 与交接，再按技能检查真实压缩条件。

## 初始化 · 进行中

- 目前只新增本报告和更新 HANDOFF，开工本地轮数估计 2。41941 空闲，没有本任务进程、功能改动或测试结果。
- 下一步安装锁定依赖，阅读 Next.js 本版指南。依次完成可见词条详情与返回练习、可复用本地发音组件、独立听写、生产回归与浏览器验收。每步保存两份记录和本地提交。
- 边界为 app/(workspace)/words/、components/word-audio/、独立工具、CSS Module 与专项测试。为从原书进入详情并能准确返回，唯一既有组件改动限定为 components/wordbook-detail.tsx 的入口。复用 recall 规则，不写进度、排期和拼写记录。收藏、学习室联合入口、主导航、版本、依赖调整和公共文件留给协调或对应窗口。

## 一、独立详情 · 逻辑检查通过

- 初始化保存点 `663a447`。npm ci 安装锁定依赖，出现既有 ESLint 同级依赖警告，未改锁文件。已读 Next 16.5.1 动态路由、loading、客户端、导航、查询参数、CSS Module 与 Activity 状态保留指南。
- 新增 words/[wordId] 页面与 loading、word-audio/word-detail 及样式、lib/word-audio-detail.ts、tests/word-audio-detail.test.ts。词书详情仅增加入口，归档书隐藏。只在客户端读当前空间，按可见词条 ID 查原句、复习与错题状态。来源参数只匹配实际包含它的书。访问标记失效或切换时清除词卡。
- 协调建议在统一导航时将 app-shell.tsx 的 /words/ 面包屑改为“单词详情”，当前未匹配路由默认显示“账号与同步”。本窗口不改主导航。专项 2/2、next typegen、tsc --noEmit、npm run lint 和 diff 检查通过。尚未运行服务。下一步做发音与语音缺失反馈，浏览器留到完整流程验收。轮数本地估计 14。
