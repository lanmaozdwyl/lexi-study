# 词舟 v0.6 集成记录

2026-12-12（America/Los_Angeles）。协调聊天 `01a26d30-bb64-7891-b7b9-cfb46626b199`。主目录 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`，`main` 起点 `c23aace`，上版功能保存点 `98821a6`。恢复约定见 [RECOVERY](../RECOVERY.md)，集成范围见 [PARALLEL](../PARALLEL.md)。

## 开工核对

聊天附件为空。四个开发聊天均有收尾答复，已停止写入。逐个核对了工作区、任务报告、提交、差异和主要实现。主线、四个具名分支及额外的 detached 工作区均干净，没有未完成合并。额外目录 `/Users/lanmao/.codex/worktrees/ai-feedback/lexi-study` 在 `c23aace`，无任务提交。保留所有工作区。

| 报告 | 分支 | worktree | 起点 | 审阅到 | 状态 |
| --- | --- | --- | --- | --- | --- |
| [wordbook-editor](wordbook-editor.md) | `codex/wordbook-editor` | `/Users/lanmao/Documents/Codex/worktrees/wordbook-editor` | `f683584` | `b20470c` | `3bcd0b0` |
| [starter-wordbooks](starter-wordbooks.md) | `codex/starter-wordbooks` | `/Users/lanmao/Documents/Codex/xingchi/lexi-study-starter-wordbooks` | `f683584` | `0e3ead9` | `8fb468f` |
| [ai-feedback](ai-feedback.md) | `codex/ai-feedback` | `/Users/lanmao/Documents/Codex/xingchi/lexi-study-ai-feedback` | `f683584` | `6b26f88` | `c695a46` |
| [pwa-foundation](pwa-foundation.md) | `codex/pwa-foundation` | `/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation` | `c23aace` | `f3a798d` | `8ae2378` |

A、B、C 分别是单个功能提交，D 包含 `2143d21`、`d2d768e`、`f3a798d`。独立分支分别通过 47、46、50、45 项单测及 lint、构建、API 测试。B 通过双 CSV 校验，C 通过本地模拟 HTTP，D 通过 Chrome 离线与更新流程。以上为分支检查，整合后另测。

## 合并与验证

- 开工时 3000 和任务预览已停止。未改正式数据和数据库结构，无新备份。测试使用独立数据、端口与浏览器上下文。保留历史报告中的测试环境描述，当前运行状态以主交接为准。
- 仅本地保存。版本 0.6.0。开工轮数本地估计 52 次，后续本地日志已出现一次压缩标记，服务端计数未知。
- A（`b20470c`）。合入后专项 6/6 通过。分支浏览器曾出现会话过期，需在隔离上下文复查。
- B（`0e3ead9`）。专项 5/5 和 CSV 实际导入逻辑通过，跨书 100 个目标词无重复。已做作者自审，音标、地区用法与干扰项难度仍待独立复核。
- C（`6b26f88`）。专项 9/9 通过，含结构化输出、超时重试、权限与限额。真实模型调用 0 次，单进程限额重启清零。
- D（`f3a798d`）。专项 4/4 通过。离线导航仅显示提示，系统安装及手机实机待验。
- 四次合并均只需处理 HANDOFF 同段冲突，已逐条整合，四个分支最后的提交均为主线祖先。
- 入口和版本已统一为 `0.6.0`。我的词书链接到导入页的两份 CSV，下载后由用户选择与确认。桌面和手机新增 AI 翻译，游客直接引导登录，归档词条保留草稿并提示重新选词。未增减依赖。
- 集成后通过 `npm test`（65/65）、`npm run lint`、`npm run build`（含类型检查）、`npm run test:api`、`npm run test:wordbooks` 和 `npm run test:ai`。API 逐字节核对了两份下载及页面入口。账号、同步、备份仅用临时库，AI HTTP 仅用本地模拟服务。
- 下一步：在隔离的 Chrome 上执行 PWA 更新、桌面和移动端用户流程，确认无会话过期、下载和版本保存正常，再更新 README/PLAN。
