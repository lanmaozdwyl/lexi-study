# 窗口 D · 学习计划、拼写记录与复习策略

2026-12-13（洛杉矶）开工，进行中。聊天 `01a26eed-dc3b-7491-90d3-8d3951f57896`。当前轮数本地记录估计开工为 1，约每 10 次复查，80 时先保存再按 [恢复约定](../RECOVERY.md) 处理。

- 本聊天初始无附件，原无同名分支或目录。从 0.8.0 固定基线 `eb807bfc03f4e55b628eebdfedbae180add282a8` 新建并挂接 `/Users/lanmao/.codex/worktrees/study-planner/lexi-study`，分支 `codex/study-planner`，核实 HEAD、工作区和暂存区干净。参考目录 study-framework 的 ddeda05 仅供读取提示词，41932 原进程保留。主目录 e40dab0 的两份 CSV 和 tests/integration-browser.mjs 保留，未暂存。
- 临时根 `/tmp/lexi-study-planner.W3wuqY`，LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41944，开工时端口空闲，尚无本任务服务或测试。只用本目录构建、独立浏览器上下文、临时账号和库。无正式数据变更、迁移或备份。版本、依赖、全局样式、README、PLAN、主导航留给协调窗口。
- 接替先确认旧窗口停止写入，核对附件、git worktree list --porcelain、git status -sb -uall、git log -8 --oneline、git diff、git diff --cached、端口、临时目录和交接。复用本分支和目录，保留未提交文件，不合 main、不推送、不发布。

## 事先划定的公共改动

- 计划设置与拼写结果须通过本地恢复、服务端校验和正常导出。仅在 lib/study-engine.ts 等进度类型及标准化路径接入可选 studyPlan 和 spelling，在 lib/study-progress.ts、sync-types.ts、sync-engine.ts 及必要的 account-sync.ts / server/validation.ts 中增加 study-plan、spelling-attempt 的入队、合并和校验。沿用原账号、操作 ID、重传和权限。若数据库或导出已有通用逻辑直接复用，仅在必要时接入新的白名单字段。无表结构变更，不接触 B 的收藏与自评。
- 首页预测、结果页与实际学习队列需共用同一套组题规则。限于 dashboard、study-room、study-insights、recall-practice 相关入口与新模块、局部样式及专项测试。拼写原文仅作当场核对。
- 初始化仅本报告和 HANDOFF，未验收功能。下一步安装锁定依赖、查 Next 指南，再逐段完成学习计划、优先调度、可选拼写、同步和浏览器回归。
