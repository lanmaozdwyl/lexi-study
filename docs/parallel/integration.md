# 词舟协调与集成记录

更新时间：2026-12-12（America/Los_Angeles）。状态：协调文档已整理；开发任务待启动，尚无任务功能被集成。

## 身份与范围

- 任务代号：`integration`。
- 当前聊天 ID：`01a26d30-bb64-7891-b7b9-cfb46626b199`。
- 当前目录：`/Users/lanmao/Documents/Codex/xingchi/lexi-study`，分支 `main`。
- 本阶段基线：`f683584`（并行任务提示词）；v0.5 功能保存点 `98821a6`。
- 本阶段授权：完善所有窗口的轮数检查、阶段保存及超限后的恢复提示词，不实施四项功能，不创建开发聊天或 worktree。
- 当前目录仅本协调聊天写入；若接手时有其他写入者，先只读核对并确认交接。

## 当前任务状态

本阶段开工 `git worktree list --porcelain` 仅看到主目录；截至此项记录，未发现四个开发任务的工作目录或任务提交。未来接手必须重新查看实际情况，不能把下表当作实时监控。

| 任务 | 任务记录 | 本次核对状态 | 已审阅/合并提交 |
| --- | --- | --- | --- |
| wordbook-editor | 原 worktree 的 docs/parallel/wordbook-editor.md | 未启动或未发现 | 无 |
| starter-wordbooks | 原 worktree 的 docs/parallel/starter-wordbooks.md | 未启动或未发现 | 无 |
| ai-feedback | 原 worktree 的 docs/parallel/ai-feedback.md | 未启动或未发现 | 无 |
| pwa-foundation | 原 worktree 的 docs/parallel/pwa-foundation.md | 未启动或未发现 | 无 |

## 本阶段已完成与验证

- 新建 `docs/RECOVERY.md`，包含新任务、接替开发任务、接替协调任务、旧窗口主动交接四种提示词及记录模板。
- 更新 `AGENTS.md`、README、`docs/PARALLEL.md` 和 `HANDOFF.md`，将轮数检查与阶段保存写入长期规则及四个任务、集成任务的完整提示词。
- 初始化本协调记录，便于当前聊天中断后恢复。
- 本机 `compact-before-limit` 检查成功，本阶段开始时估计 33 次模型响应；服务端计数未验证，数值会随工作继续增加。之后的轮数以重新执行脚本为准。
- 本阶段仅文档变更，检查 Markdown 结构、引用路径与 Git diff；未重新执行应用测试，未修改数据库，无新数据备份。
- 官方文档终端抓取返回 Forbidden；没有以抓取失败的网页支持能力声明。当前环境无可调用压缩工具，按本机 skill 只提供检测与提醒。

## 保存、运行与接手

- 本阶段提交说明：`docs: define checkpoint and recovery for parallel chats`；最终提交号用 `git log -3 --oneline` 核对。本文件与上述文档一起保存。
- 代码 Git 与被忽略的实际数据分别保存。正式数据库最近已知备份记录见 `HANDOFF.md`，本阶段未执行新的备份。
- 本阶段未启动新的预览/测试服务，没有未结束的合并、冲突或应用测试。本阶段未改 .env 等被忽略的必要文件。
- 接手时先核对附件、worktree、分支、未提交/未跟踪文件与进程，保留现场；确认旧协调聊天不再写入后接管。
- 下一步：用户分别启动任务窗口并提供任务代号；各窗口按 `docs/PARALLEL.md` 和 `docs/RECOVERY.md` 独立开发，收尾后本协调窗口按任务报告逐项审阅集成。当前未授权开始功能实现。
