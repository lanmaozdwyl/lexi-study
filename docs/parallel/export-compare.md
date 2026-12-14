# 词舟 0.12.0 窗口 B · export-compare

2026-12-14（洛杉矶）。各阶段按时间追加，最新状态见末节。本窗口独立执行，聊天 `01a2740f-8382-72b0-b3a1-2e77e615db9e`。

- 工作树 `/Users/lanmao/.codex/worktrees/export-compare/lexi-study` 已挂接本聊天。分支 `codex/export-compare`，验收基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。完整要求见 `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study/docs/parallel/v0.12-prompts.md` 窗口 B。
- 临时根 `/tmp/lexi-export-compare.rVxlWT`，`LEXI_DATA_DIR=/tmp/lexi-export-compare.rVxlWT/database`，`LEXI_ISOLATED_PREVIEW=1`，`LEXI_APP_ORIGIN` 和 `LEXI_PWA_ORIGIN` 均用 `http://127.0.0.1:41992`。只用本机回环、虚构账号、独立依赖、构建和浏览器上下文。日志、截图与临时库留在根内，不入 Git。
- 仅在 `components/export-check/` 中扩展原检查页，新增 `lib/export-compare.ts`、`tests/export-compare.test.ts`、`tests/export-compare-browser.mjs`。另记本报告与本树 HANDOFF。保留单文件行为、旧测试、同步、协议、公共入口、版本、依赖与 SW。
- 验收要点为逐份原始校验、仅当前账号两份均通过时显示限定摘要、统一右减左、旧可选字段区分缺失。防止异步迟到、会话切换或离页后残留。无自动读取、上传、持久化、合并或写回，不能推断真伪、最新程度或可恢复性。
- 接手前确认旧聊天停写，复核附件、git worktree list --porcelain、git status -sb -uall、暂存与未暂存、git log -5 --oneline、临时根和进程归属，沿用本树与现场。勿覆盖在用构建。每约 10 次响应检查本地估计，80 次预警先保存 WIP，未确认压缩不假设重计。

## 1 · 开工（WIP）

已核读主树与参考树约定、0.11 验收及本轮提示词。初始附件为空，近期仅本聊天对应此任务，无已有分支、记录、工作树或临时根。按指定基线建树，分支与 HEAD 核对通过，暂存和工作区为空，无合并中状态。参考树 6f804a7 仅比基线多文档。主树 main 4695265 的两份已改 CSV 和未跟踪 integration-browser.mjs 的 SHA-256 与 [0.11 记录](integration.md#v011-final) 相同，未复制或暂存。原监听 3000、41932、41945、41961、41965、41985 保留。41992 空闲，尚未启动本任务服务。开工轮数本地估计 1 次。

下一步离线安装，阅读已安装 Next 指南、原检查逻辑和浏览器用例，再分阶段实现、单测和验证界面。通用检查及四套浏览器验收均待执行。只用模拟 AI，不操作正式库或主站，无正式数据变更或备份。
