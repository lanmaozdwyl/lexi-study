# 词舟项目交接

最后核对日期：2026-12-12，America/Los_Angeles。本文用于新对话接手；与 `AGENTS.md`、`README.md`、`PLAN.md` 一起阅读，再核对实际代码、Git 与运行状态。

## 产品方向与重要决定

- 项目目录：`/Users/lanmao/Documents/Codex/xingchi/lexi-study`；与同级 `论文解读/` 是独立项目。
- 暂定名：**词舟 / LEXI STUDY**，当前版本 `0.5.0`。
- 原始参考网站已从归档聊天恢复：**ClingWord**。用户最初提供 `https://clingword.com/home`；历史调查确认官网为 `https://www.clingword.com/`，学习应用为 `https://next.clingword.com/home`。本次未重新访问这些参考网址，不把历史状态写成当前在线验证。
- 参考方向：学习仪表盘、词书选择、语境学习、错题复习、学习统计和 AI 翻译点评；总体阶段与验收见 `PLAN.md`。
- 原先讨论的路线：先做响应式网站/PWA，Mac mini 开发和内测，后续 Android 复用同一套 API。正式公网部署环境仍待确认，原建议为云服务器。
- 当前实际技术为 Next.js 16.5.1、React 19.3.1、TypeScript、SQLite（better-sqlite3），Node.js 需 22.6 或更新版本。原规划中的 PostgreSQL、模型 API、完整 PWA 和 Android 均未实现。

## 最新工作与下一步

- 窗口 D 已在独立 worktree `/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation`、分支 `codex/pwa-foundation` 启动 PWA 基础任务，基线 `c23aace`。任务记录见 `docs/parallel/pwa-foundation.md`；基础实现已落盘，45/45 测试、lint、生产构建通过；独立 Chrome 浏览器离线/恢复/主动更新/待传保护/草稿保留/账号切换检查已通过，最终构建与浏览器回归已通过，待集成。缓存仅限公开离线页与图标，测试使用独立端口/数据/浏览器，不影响 3000。

- 当前最新阶段：用户要求把各窗口超限、中断接替与文件保存考虑进提示词。已新增 `docs/RECOVERY.md`，更新所有并行提示词、AGENTS 和 README，初始化本协调任务记录 `docs/parallel/integration.md`。新任务开工就建记录并阶段提交；预警先保存/WIP，替换窗口接手原 worktree，保留未提交文件，确认旧窗口停止写入；不把总结当作真实压缩。
- 本阶段使用 `compact-before-limit` skill，开工本地估计 33 次模型响应（不是服务端计数，之后需重查）。当前环境无可调用的自动压缩工具；默认 80 次预警，有需要时请用户在原聊天单独发送 `/compact`，已超限则用接替提示词。不是后台自动监听或自动恢复保证。
- 本阶段只修改文档，核对提示词/任务路径、Markdown 和 diff，未重跑应用测试、未改数据库、未创建四个开发窗口或 worktree；本地保存说明为 `docs: define checkpoint and recovery for parallel chats`，最新哈希查 Git。若本协调聊天中断，新聊天按 RECOVERY 的协调接手提示词恢复。
- 用户计划多窗口并行推进，本次已整理 `docs/PARALLEL.md`：四个开发窗口分别负责题目编辑与新版本、100 个原创测试词条、AI 翻译点评独立入口、PWA 基础；当前聊天/集成窗口统一审阅合并。每份提示词要求独立 worktree、独立测试数据和端口、各自提交与任务报告；本次仅编写分工，尚未创建窗口/worktree 或开发上述功能。接手先看实际任务报告和 Git，不把分工当作完成结果。
- 并行提示词阶段仅修改文档，已检查四份开发提示词、一份集成提示词、任务报告路径、Markdown 代码块和 diff 空白；未重跑应用测试，未修改学习数据。文档保存说明为 `docs: add isolated parallel task prompts`，实际最新提交以 Git 为准。
- 词舟 v0.5 已在另一对话完成本地保存：`98821a6`，提交说明 `feat: save Lexi Study v0.5 platform and project plan`。包含网站功能、测试、总体计划和交接记录；不是仅有初始提交的状态。
- 用户当前询问如何落实分阶段开发、版本保存、数据备份和中断后接手。本次已将固定协作方式写入 `AGENTS.md` 和 README：用户负责需求与效果反馈，Codex 负责阶段检查、交接、本地提交；实际数据变更前和含数据变化的阶段结束时备份。
- 本次执行 `npm run backup` 成功，正式数据库备份已通过完整性检查，路径见下方“启动、数据与恢复”。本次仅修改协作说明，检查文档 diff；没有重新运行完整代码测试。
- 仓库本次核对未配置远程地址，代码和数据库备份仍只在本机。没有远端推送或公网发布，也没有配置定时备份。
- 仓库未配置 Git 作者信息，本次提交通过单次命令参数沿用初始提交已有的作者标识；未修改全局 Git 配置。
- 推荐下个开发阶段：题目内容编辑和版本/进度规则、首批 100–300 个审核词条，然后 AI 翻译点评、账号恢复、PWA 和部署。用户本次要求整理计划，并未要求立即实施这些后续功能。
- 历史 API 链路曾出现 `session_turn_limit_exceeded`；交接文件用于恢复任务，不能声称服务端轮数限制已修复。

## 当前功能与边界

- 已实现：介绍页、学习仪表盘、词书分类与搜索、语境选择题、结果页、错题重练、每日目标、到期复习与真实统计，电脑和手机布局。
- 已实现：注册登录退出、服务端持久化、账号隔离、跨设备同步、操作去重、已打开页面断网答题暂存及恢复补传。
- 已实现：CSV/TSV 导入、全题预览、自定义词书同步、词书详情与状态筛选、改名、CSV 导出、归档与恢复。
- 当前内置仅 8 个体验词条，另有 12 个原创词条导入模板；没有完整考试词库。
- 待完成：原位题目编辑、管理后台、AI 翻译点评、密码找回、邮箱验证、完整离线 PWA、正式公网部署。当前 Manifest 不等于完整 PWA，尚无 Service Worker。
- 复习是基础规则（答错 10 分钟，答对逐步 1/3/7/14/30 天），不是 FSRS。
- 字段、容量、同步规则及恢复流程详见 README，不把候选功能当作已实现。

## 当前运行状态

- 本次核对：3000 端口有 Node 进程监听所有 IPv4 地址；未停止或重启既有服务。
- 本机介绍页 `http://localhost:3000/`、学习空间 `http://localhost:3000/app`，通过 `127.0.0.1` 请求均返回 HTTP 200。
- 网卡 `en1` 当前局域网 IPv4 为 `192.168.43.108`；同一局域网手机可尝试 `http://192.168.43.108:3000/app`，本次未做手机实机验证。网络和 IP 会变化，下次重新核对。
- 账号入口 `/account`，导入入口 `/wordbooks/import`；本次 API 验证同时检查了这些页面路由。
- 没有已验证的公网域名或 HTTPS 地址。手机上的 `localhost` 指手机自身，不能当作 Mac mini 的地址。

## 实际验证结果

此前保存 v0.5 的开发对话于 2026-12-12 执行并通过（本次仅调整协作说明，未重复执行）：

- `npm test`：**41/41 通过**。
- `npm run lint`：通过。
- `npm run build`：通过，包含 TypeScript 检查与页面生成。
- `npm run test:api`：通过。使用独立临时数据库和端口，覆盖注册登录、Cookie、双会话同步、账号隔离、重传去重、校验、跨源拦截、退出、词书导入作答、改名/归档/恢复同步、页面路由和临时数据库备份。
- 代码变更通过 `git diff --check`，提交时另核对暂存文件和 Git 状态。

这些检查未包含浏览器点击/视觉验收、手机实机验收、AI 调用或公网测试。本次另行完成了正式数据库在线备份，不能与 API 测试的临时数据库备份混为一谈。

## 启动、数据与恢复

```sh
npm install
npm run dev
```

手机局域网访问可用 `npm run dev -- --hostname 0.0.0.0`。已有服务时先确认用途，避免结束他人进程或启动冲突端口。

生产启动：`npm run build` 后运行 `npm run start -- --hostname 0.0.0.0 --port 3000`。API 验证也需要先构建，详细命令见 README。

- 数据库默认 `data/lexi.sqlite`；`LEXI_DATA_DIR` 可覆盖数据目录，`LEXI_APP_ORIGIN` 配置公开访问源。
- `.gitignore` 排除 `data/`（含数据库备份）、`.env*`、依赖和构建产物；代码 Git 提交不包含实际学习数据或密钥。
- `npm run backup` 使用 SQLite 在线备份并验证完整性，默认输出 `data/backups/`。本次于洛杉矶时间 **2026-12-12 18:28** 执行成功：`data/backups/lexi-2026-12-13T02-28-16.412Z.sqlite`，完整性检查通过。文件名使用 UTC；这只是本机备份，并未复制到外部磁盘或远程。
- 恢复数据库先停服务、保留整个旧数据目录，再按 README 在新目录恢复并用 `LEXI_DATA_DIR` 启动，不混用旧 WAL/SHM 文件。
- 不将密钥、密码、Cookie 或账号数据写入交接文件。

## Git 与交接维护

- 本地分支 `main`；v0.5 功能保存点为 `98821a6`，此前初始提交为 `a0aa92c`。协作流程文档会单独保存为后续提交，最新提交号用 `git log -3 --oneline` 核对。
- 接手用 `git status --short --branch` 和 `git log -3 --oneline` 核对实际保存点，保留后续未提交修改，不使用 reset、clean 或 checkout 丢弃文件。
- 每完成一个可独立验收的小阶段、改变目标、遇到阻塞或结束工作前，更新本文的进度、真实验证结果和下一步；总体范围变化同时更新 `PLAN.md`。
- 中断后在同一项目新建对话，要求读取 `AGENTS.md`、`HANDOFF.md` 和 `PLAN.md`，核对保存点后接手；旧对话仍在写同一目录时，不要同时开始修改。

## 窗口 D：PWA 基础完成（独立分支待集成）

- worktree `/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation`，分支 `codex/pwa-foundation`，基线 `c23aace`。初始化提交 `2143d21`，功能提交 `d2d768e`；最终验证保存点查询该分支 `git log -3 --oneline`。详细文件、命令、边界、回滚见 `docs/parallel/pwa-foundation.md`。
- 已完善 Manifest、192/512 PNG、maskable 与 Apple 图标；生产环境安全上下文注册 SW。仅缓存公开离线页和四张图标，不缓存页面 HTML、API、用户进度、Next RSC/JS/CSS。文档导航网络失败时显示离线说明，不是完整离线学习。
- 已验证已加载题目离线答题暂存和联网自动补传一次；用户主动启用新 worker，不自动刷新；多标签页草稿保留、待传时阻止刷新、用户取消/确认刷新、旧版自身缓存清理及其他缓存保留、账号切换进度隔离均通过。
- `npm test` 45/45、lint、build（含 TypeScript）、API 回归通过；独立 Chrome 159 临时 profile 生产浏览器回归通过，安装条件无错误，390px 截图已检查。未实际安装到 OS，未做 Safari/iOS/Android 实机或公网 HTTPS 验收。
- 本任务预览 `http://127.0.0.1:3404/app`，Next PID 34042，数据仅本 worktree `data/pwa-test/`；主 3000 PID 27827 保留且 /app HTTP 200。没有正式数据改动/迁移/备份，没有推送、发布或合并 main。保留 worktree 等待集成。
- README/PLAN 及本文历史“尚无 SW”描述是本分支基线状态，集成窗口需按本条与任务报告统一更新；其他任务进度不由窗口 D 判断。
