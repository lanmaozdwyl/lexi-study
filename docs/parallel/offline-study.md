# offline-study · 已准备内容可离线继续学习

2026-12-12（洛杉矶），进行中。原聊天 `01a26e5b-4879-7580-8b7c-c8531647f602`。

- 独立目录 `/Users/lanmao/.codex/worktrees/offline-study/lexi-study`，已关联聊天。分支 `codex/offline-study`，基线 main `e40dab080811ae91fad8b0fefae8405fab900bda`。用 `git log -5 --oneline` 查看保存点。
- 目标为在线选择准备及移除，断网重开、答题刷新可恢复，按账号安全补传去重，明确状态及失败。范围为公开离线页、SW、PWA 组件、客户端离线存储和专项测试。无依赖、协议或数据库迁移，不合并或发布。
- 已读主仓六份文档。附件为空，`git worktree list --porcelain`、`git branch -avv`、`git log --all -- docs/parallel/offline-study.md` 和各目录未见旧任务。主仓 `git status --short --branch --untracked-files=all` 与 `git diff [--cached] --name-status` 确认暂存区空，两份 CSV 未暂存，tests/integration-browser.mjs 未跟踪，保留原状。3000 有服务，不使用。
- `git worktree add -b codex/offline-study /Users/lanmao/.codex/worktrees/offline-study/lexi-study e40dab080811ae91fad8b0fefae8405fab900bda` 成功。仅建立本报告和 HANDOFF 记录。开工 check_turns.py 本地估计 3。无测试进程、临时库、备份或待保留的未提交文件。
- 下一步阅读安装版本 Next.js 指南、同步与词书、学习和 PWA 代码，分阶段实现和测试。尚未运行功能测试、lint、构建和浏览器验收。
