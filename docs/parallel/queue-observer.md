# 词舟 0.13.0 · 窗口 D · queue-observer

## 2026-12-14 洛杉矶 · 开工 WIP

- 聊天 `01a27541-8231-7f53-a0d4-3b8e2c15fbbd`。仅本窗口，目标为离线准备区主动展开的当前账号待同步操作分类。参考 /Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md 的窗口 D。
- 全新工作树 `/Users/lanmao/.codex/worktrees/queue-observer/lexi-study` 已挂接。分支 `codex/queue-observer`，初始 HEAD 与验收基线均为 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`。已查附件、聊天、工作树、索引、历史与服务。无同任务旧现场，无合并。参考树 HEAD d30f61c，主树 main 4695265 暂存为空。两份 CSV 和未跟踪测试只读核对，哈希见临时根 main.sha。
- 临时根 `/tmp/lexi-queue-observer.dDnMpu`，LEXI_DATA_DIR 使用根下 database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 同为 http://127.0.0.1:42034，LEXI_ISOLATED_PREVIEW=1。端口空闲，未启任务服务。保留所有既有服务和工作树。不访问正式库，不迁移或备份真实数据。
- 仅可写本报告、HANDOFF.md、components/offline-books.tsx 及其 CSS Module、components/queue-observer/、lib/queue-observer.ts、docs/queue-observer.md 和同名专项单测、浏览器脚本。保留外壳、SW、协议、版本、原测试和公共入口。风险为账号变化、回执竞态、坏键与把未知误判为空，检查必须零副作用。
- 当前仅初始化报告与交接。下一步独立离线安装并核读 Next 指南、原摘要与队列，再分阶段验证规则、界面与浏览器。通用九项、专项和七套 Chrome 均待验。只用模拟 AI，浏览器在独占归档验证，新旧外壳来源分别核实。中断时先确认本聊天停写，查本树 git status -sb -uall、git log、索引及本根 logs，核实进程和端口再复用，保留原 WIP。compact-before-limit 开工本地估计 2 次，阈值 80。
