# 词舟下一轮双窗口提示词

整理日期：2026-12-12（America/Los_Angeles）。这是新一轮并行任务的启动包。两个任务尚未开窗、尚未创建 worktree，也没有开始实现。

## 任务拆分与当前现场

两项任务按代码边界拆分，便于分别开发和审阅。

- 窗口 A 完成“已准备内容可离线继续学习”的闭环，主要涉及 Service Worker、离线学习页面和浏览器本地存储。
- 窗口 B 增加登录用户的词舟学习数据 JSON 导出，主要涉及账号页面与账号 API。

拆分依据是 `PLAN.md` 中完整离线 PWA 和账号数据管理两项待办。窗口 A 不得把账号/API/RSC 响应放入 Service Worker Cache Storage。窗口 B 不增加数据库表、不实现导入恢复。

主目录核对到 HEAD `4a32315`。已有未提交修改包括 `public/wordbooks/daily-life-50.csv`、`public/wordbooks/study-campus-50.csv` 和未跟踪的 `tests/integration-browser.mjs`。两个新窗口必须保留这些现场，不复制、不修改、不暂存，也不提交它们。现有 `wordbook-editor`、`starter-wordbooks`、`ai-feedback` 和 `pwa-foundation` worktree 都是旧任务的完成目录，不能复用作新任务。

开始前应重新核对主线 HEAD、Git 状态、附件和全部 worktree。若新任务同名目录或分支已经存在，按恢复提示词接手原现场。全新任务从当时已提交的 main HEAD 创建独立 worktree。主目录未提交内容继续留在主目录。

## 窗口 A：离线学习闭环

```text
你负责词舟网站“已准备内容可离线继续学习”的功能。请在隔离 worktree 中实际实现、验证、记录并提交，不停在方案。

主仓库：/Users/lanmao/Documents/Codex/xingchi/lexi-study
任务代号：offline-study
分支建议：codex/offline-study
worktree 建议：/Users/lanmao/.codex/worktrees/offline-study/lexi-study

如当前模型或窗口支持推理强度选择，选择 Max。客户端没有此选项时继续任务，不修改客户端配置来绕过。

先读主仓库最新 AGENTS.md、HANDOFF.md、README.md、PLAN.md、docs/PARALLEL.md、docs/RECOVERY.md。再核对聊天附件、git worktree list --porcelain、分支、HEAD、暂存区、未暂存和未跟踪文件。复用已有 offline-study 任务现场；仅当没有该任务的 worktree、分支或报告时才创建新 worktree。创建后先在自己的 worktree 建立 docs/parallel/offline-study.md，写明任务身份、基线、范围和下一步，并提交初始化记录后再开展实现。记录路径、分支和基线。

主目录当前已有未提交文件 public/wordbooks/daily-life-50.csv、public/wordbooks/study-campus-50.csv 和未跟踪的 tests/integration-browser.mjs。它们属于主目录现有工作，不能复制、修改、暂存或提交。不要在主目录开发，不操作主项目 data/，不停止或覆盖正在运行的 3000 端口服务。旧的 pwa-foundation worktree 属于已完成任务，不能复用。

现状是 Service Worker 只缓存公开离线提示页和固定图标。已打开的学习页面可以继续暂存答题，刷新或重新打开学习空间仍不支持离线使用。本任务完成一个受控的离线学习闭环，让用户在线准备过的词书能在断网后重新打开并继续学习，网络恢复后将答题安全补传。

实现前先读安装版本的 Next.js 指南和当前账号同步、学习页、词书存储、Service Worker 代码。沿用现有操作去重和账号隔离机制。需要明确展示离线内容是否已准备、当前网络状态、尚未同步数量和存储失败。为离线内容提供用户可理解的准备和移除操作。账号切换、退出登录、匿名体验、浏览器存储额度不足时均要有清晰行为，不静默丢题。

隐私与缓存边界必须保持严格。Service Worker Cache Storage 只放可公开复用的静态资源和离线页面。不得缓存 /api/ 响应、账号资料、学习统计、Next.js RSC/prefetch 响应或含个人数据的 HTML。私有学习内容只放在同源的 IndexedDB 或现有浏览器存储中，并按账号隔离。不能保存密码、Cookie、会话令牌或模型密钥。保留“用户主动启用新版”的行为，更新时不能强制刷新丢弃练习、草稿或待同步答案。

优先避免服务器 SQLite schema 迁移和新增依赖。若实现需要更改服务端数据结构、批量修改用户数据或超出本范围的身份验证设计，先停在该依赖点，记录实际原因和安全选项，不擅自迁移。用独立端口、独立浏览器上下文和临时 LEXI_DATA_DIR 验证，不使用真实账号或主目录数据库。不同端口可能共享主机 Cookie，必须用隔离浏览器上下文或临时测试账号。

验收至少覆盖在线准备词书、断网后重新进入并恢复已准备练习、离线答题刷新后记录仍在、恢复网络后补传一次且不重复计数、账号数据不串号、Service Worker 缓存不含个人 API/RSC 内容、存储失败时明确告知用户。执行适合本任务的测试、lint 和构建检查。浏览器或离线控制能力不可用时，不换工具绕过权限，使用自动化覆盖能验证的部分并把人工验收步骤标为未完成。

主要改动限于 public/sw.js、离线页面或路由、PWA 注册/状态组件、客户端离线存储和本任务专用测试。避免修改账号页面、账号 API、学习统计规则、全局样式、依赖、锁文件、README、PLAN 和版本号。若必须跨出此范围，先在任务报告写原因，尽可能拆成后续任务。

每完成一个可验收小阶段，就更新 docs/parallel/offline-study.md 和本 worktree 的 HANDOFF.md，检查 diff 并提交本任务文件。任务报告持续记录实际命令及结果、未运行的检查、服务进程/端口、临时数据目录、未完成项和下一步。使用 compact-before-limit skill 检查当前聊天的本地轮数估计，开工、长任务约每 10 次模型响应和收尾检查。接近 80 次时先保存一个明确标为 WIP 的本地提交，再提示我在客户端执行 /compact 或换接手窗口。不要声称压缩会自动完成。

只提交自己的改动，沿用已有作者身份，不推送、不合并 main、不发布、不删除 worktree。最终回复给出绝对 worktree 路径、分支、基线和最新提交号、实际验证结果、未完成项、预览方法与下一步。当前聊天负责后续协调集成，不要在此 worktree 合并其他窗口。
```

## 窗口 B：账号数据导出

```text
你负责词舟网站“登录用户导出自己的学习数据”为 JSON 的功能。请在隔离 worktree 中实现、验证、记录并提交，不停在方案。

主仓库：/Users/lanmao/Documents/Codex/xingchi/lexi-study
任务代号：account-export
分支建议：codex/account-export
worktree 建议：/Users/lanmao/.codex/worktrees/account-export/lexi-study

如当前模型或窗口支持推理强度选择，选择 Max。客户端没有此选项时继续任务，不修改客户端配置来绕过。

先读主仓库最新 AGENTS.md、HANDOFF.md、README.md、PLAN.md、docs/PARALLEL.md、docs/RECOVERY.md。再核对聊天附件、git worktree list --porcelain、分支、HEAD、暂存区、未暂存和未跟踪文件。复用已有 account-export 任务现场；仅当没有该任务的 worktree、分支或报告时才创建新 worktree。创建后先在自己的 worktree 建立 docs/parallel/account-export.md，记录任务身份、基线、范围和下一步，并提交初始化记录后再开展实现。记录路径、分支和基线。

主目录当前已有未提交文件 public/wordbooks/daily-life-50.csv、public/wordbooks/study-campus-50.csv 和未跟踪的 tests/integration-browser.mjs。它们属于主目录现有工作，不能复制、修改、暂存或提交。不要在主目录开发，不操作主项目 data/，不停止或覆盖正在运行的 3000 端口服务。账号导出与窗口 A 的 PWA/离线存储代码分开修改。

在登录后的“账号与同步”页面增加“导出学习数据”操作，用户点击后下载带版本信息和导出时间的 JSON 文件。导出必须包含该账号当前保存在服务器上的完整学习进度和自定义词书内容，方便用户保存个人数据副本。文件格式应稳定、可读，并给未来兼容留出 schemaVersion。导出不包含密码、密码哈希、Cookie、会话令牌、API 密钥、模型配置密钥或其他认证凭证。界面清楚说明该文件是用户保存的数据副本，当前没有自动导入或恢复功能。

服务端新增经过现有 Cookie 会话鉴权的下载 API，使用 no-store 和合适的 JSON 下载响应头。只返回当前登录账号自己的数据，不信任客户端传入的账号 ID。使用已有 readServerProgress 等读取逻辑，不新增数据库 schema，不改变登录协议或账号同步格式。

导出前必须处理尚未同步的浏览器操作。应确保在线且当前账号状态有效，触发已有同步流程并确认待同步数为零后再下载。断网、会话过期、同步失败或仍有待传操作时，阻止导出并给出清楚的恢复提示，避免生成看似完整的旧文件。不要把未经确认的本地草稿默认为服务器已保存数据。

只修改账号导出相关 API、components/account-page.tsx、必要的账号专用样式和测试，以及 docs/parallel/account-export.md。避免改 PWA/Service Worker、公共学习引擎、数据库 schema、全局样式、依赖、锁文件、README、PLAN 和版本号。若必须跨出范围，先记录原因和最小安全方案。

验收覆盖未登录请求被拒、当前账号可以下载、账号隔离、JSON schema 与时间戳、含自定义词书与学习记录、不含密码哈希/会话等秘密、下载头与 no-store、待同步或离线时不会导出不完整数据。使用独立端口、临时数据库、临时测试账号和本任务专用浏览器上下文。不能操作主目录数据库或真实账号。浏览器工具若拒绝访问，不以 curl、CDP 或其他浏览器入口绕过，改用本地 API 测试并把手动浏览器验收标为待做。

每完成一个可验收小阶段，就更新 docs/parallel/account-export.md 和本 worktree 的 HANDOFF.md，检查 diff 并提交本任务文件。任务报告持续记录实际命令及结果、未运行的检查、服务进程/端口、临时数据目录、未完成项和下一步。使用 compact-before-limit skill 检查当前聊天的本地轮数估计，开工、长任务约每 10 次模型响应和收尾检查。接近 80 次时先保存一个明确标为 WIP 的本地提交，再提示我在客户端执行 /compact 或换接手窗口。不要声称压缩会自动完成。

只提交自己的改动，沿用已有作者身份，不推送、不合并 main、不发布、不删除 worktree。最终回复给出绝对 worktree 路径、分支、基线和最新提交号、实际验证结果、未完成项、预览方法与下一步。当前聊天负责后续协调集成，不要在此 worktree 合并其他窗口。
```

## 两窗口协作与断线接手

- 分别把上面两个完整代码块粘贴到两个新窗口。每个窗口必须先创建自己的 worktree 和任务报告，不能让两个窗口共同写主目录。
- 两个窗口使用不同任务代号、分支、worktree、临时数据库目录、端口和浏览器上下文。主目录中已有的三项未提交文件保持原样。
- 当前聊天保留为协调窗口。等两个任务都明确收尾后，再分别审阅 diff 和测试，决定是否集成。不能只看“任务完成”的描述就合并。
- 每个阶段结束都要先写文件再提交。突然掉线后，工作区已落盘的未提交文件通常仍在本地。新窗口按 `docs/RECOVERY.md` 中“替换开发窗口”的提示词，带上任务代号，复用原 worktree；先核对 `git status`、分支、提交、任务报告、HANDOFF、临时数据目录和仍运行的服务，再继续。不要从 main 重做，不用 reset、clean 或删除旧 worktree。
- 80 次是本地轮数估计预警，不是服务器自动压缩保证。预警时保存 WIP 后，在客户端单独执行 `/compact` 并确认完成；没有确认时用接手提示词开新窗口。
- Git 提交保存在本机，不能防磁盘损坏或设备丢失。当前没有远程仓库或异地数据库备份。任务范围不包含推送或公网发布。

## 集成窗口提示

当前协调聊天负责集成。两个开发窗口都提交任务专用分支并更新报告后，先创建隔离集成 worktree，读取两份任务报告，逐个审阅、测试和集成。集成过程及主目录中既有未提交改动的处理方式记录在 `docs/parallel/integration.md`。未经用户另行要求，不推送、不发布、不删除任何任务 worktree。
