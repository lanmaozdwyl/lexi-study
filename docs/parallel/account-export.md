# account-export · 当前账号学习数据导出

## 任务与现场

- 状态为进行中，2026-12-12 23:48（America/Los_Angeles）完成开工核对。
- 聊天 `01a26e5b-ae22-7980-aeb3-91283d7bdc33`，已挂接 `/Users/lanmao/.codex/worktrees/account-export/lexi-study`。
- 分支 `codex/account-export`，来自 `main` 已提交基线 `e40dab080811ae91fad8b0fefae8405fab900bda`。用 `git log -3 --oneline` 查最近保存点，`git status -sb -uall` 查未提交文件。
- 目标为登录后下载有格式版本和 UTC 导出时间的 JSON 个人副本。服务器仅按现有会话读取本人的完整学习进度和自定义词书，排除凭证。页面需先确认在线、会话有效、同步成功且无待传操作。暂不支持导入或恢复。
- 仅改导出 API、`components/account-page.tsx`、必要的账号样式、专项测试、本记录和本分支 `HANDOFF.md`。不改同步协议、引擎、数据库结构、PWA、依赖、版本或主文档，不合并、推送、发布或删除 worktree。

## 1. 初始化

- 读主仓库六份指定说明。聊天附件为空，`git worktree list --porcelain`、`git branch -avv --no-abbrev`、各 worktree 报告路径和 `git log --all -- docs/parallel/account-export.md` 未发现本任务。以 `git worktree add -b codex/account-export /Users/lanmao/.codex/worktrees/account-export/lexi-study e40dab080811ae91fad8b0fefae8405fab900bda` 创建并核对 HEAD，初始工作区和暂存区干净。
- 主目录 `git status -sb -uall`、`git diff --cached --name-status`、`git diff --name-status` 和 `git ls-files --others --exclude-standard` 显示暂存区空，两份词书 CSV 有未暂存修改，`tests/integration-browser.mjs` 未跟踪。原样保留。只读核对 3000 有监听，未操作该服务或主项目数据。
- 本阶段只建本记录并更新交接。开工时 `python3 /Users/lanmao/.codex/skills/compact-before-limit/scripts/check_turns.py` 本地估计约 3 次。尚无任务服务、临时数据或需要恢复的忽略文件，未做生产数据变更或备份。
- 下一步先读本版本 Next.js 文档和现有账号、同步、进度逻辑，再实现并验证下载 API、账号页面和阻断条件。尚未执行功能测试、构建、lint 和浏览器验收。
