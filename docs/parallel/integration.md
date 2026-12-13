# 词舟双窗口集成记录

2026-12-13（America/Los_Angeles）。集成聊天 `01a26e6f-be67-75e3-b6fb-e67102ecdce9`，任务 `integration`。从主目录 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 的已提交 `main` 基线 `e40dab080811ae91fad8b0fefae8405fab900bda` 创建并挂接 `/Users/lanmao/.codex/worktrees/integration/lexi-study`，分支 `codex/integration`。恢复用 `git log -5 --oneline --first-parent`、`git status -sb -uall` 和 [中断接手说明](../RECOVERY.md)。

## 本轮开工与主目录保护

- 开始时本聊天没有附件，Git 未列出本轮集成 worktree。第一次只读核对时账号导出尚在开发，等到两个窗口都更新并提交最终报告、两个任务目录干净后才从基线创建独立 worktree，并在这里按提交重新读取两份报告。额外的 `codex/coordination-review` 是另一个窗口的独立审阅记录，不用于合并。
- 两个任务 worktree 均在 `/Users/lanmao/.codex/worktrees/<任务代号>/lexi-study`，共同基线为 `e40dab0`。按 `codex/offline-study`（`1421c42`）再 `codex/account-export`（`3ef95c8`）的顺序审阅、测试、合并。两者都改动了 `HANDOFF.md` 和 `lib/account-sync.ts`，重点复验离线补传和导出。初始化时均未合入，尚未跑集成检查。
- 主目录暂存区为空，以下为开工 SHA-256。两个 CSV 保持未暂存，浏览器脚本保持未跟踪。仅使用基线中保存的 CSV，不复制、暂存、还原或挪动主目录改动。收尾复查哈希、状态和分支差异。保留所有 worktree，不推送或发布。

```text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
```

- 3000、3462、3847 已有监听，保持原状。3471 和拟用的 3896 未监听。测试只用隔离数据，临时根目录 `/tmp/lexi-integration.TKxxEt`，初始未启动集成服务。不涉及正式数据、迁移或备份。开工轮数本地估计 3，等待交付后再次估计 23，等待期间未按每约 10 次复查。

## 本轮审阅与合并

### 1. [离线学习](offline-study.md) · 已纳入

- 初始记录 `579f6d9`。已确认两个聊天均空闲。复查 Next 16.5.1 随包 PWA、public、客户端组件、Route Handler、connection 指南。按 `git diff e40dab0 1421c42` 审阅 15 个文件，纳入 `aa54e2a`、`6dc3027`、`0508541`、`098fe76`、`a9c4b4d`、`1421c42`。检查了在线准备与移除、公开静态页、按账号隔离的浏览器存储、题目固定操作 ID、上传前修复练习位置及每账号 Web Locks。只有公开的页面、两个脚本和四个图标进入 SW v3 缓存。无 Web Locks 时仍由服务端按操作 ID 去重。
- 先用 `git archive 1421c42` 在临时根目录的 `offline/` 解出已提交源码。与集成 worktree 各自用 `npm ci --offline --no-audit --no-fund` 安装锁定的 357 个包，已有 ESLint peer 提示。离线快照通过 `npm test` 72/72、`npm run lint`、`npm run build`、`npm run test:api`，构建使用 `build-offline/`。在 127.0.0.1:3896、`offline-db/` 串行运行 `node tests/pwa-browser.mjs` 和 `node tests/offline-study-browser.mjs`，Chrome 159 均通过。断网重开、刷新续答、写入失败提示、双页恢复一次上传、跨账号锁定、主动更新及 320/390px 检查通过。测试后 SW 校验值相同，3896 已停止。
- `git merge --no-ff --no-commit 1421c42` 只在交接同段冲突。整合了历史、分支验收及运行边界，其他文件与任务提交一致。后续复核导出、共同的同步模块及集成版本。最近轮数本地估计 31。

### 2. [账号导出](account-export.md) · 已纳入

- 离线学习的合并提交为 `1efd8a9`，提交前离线、PWA 和账号同步专项 12/12 通过。导出分支按 `git diff e40dab0 3ef95c8` 复核 8 个文件，纳入 `a210ffb`、`1ac56fe`、`1e407f7`、`3ef95c8`。已确认 WIP 后有最终验收记录。接口只按服务端当前会话读取进度和修订号，账号只输出 id、username 和 displayName。导出时必须能读取实时队列，下载前后均核对登录账号、联网状态、进度版本及待传记录。同步模块需要暴露这项操作才能覆盖内存队列，分支报告已说明初版未先记原因。
- 以相同方式解出 `3ef95c8` 到临时根目录的 `export/`，独立安装，运行 `npm test` 66/66、`npm run lint`、`npm run build` 和 `npm run test:api` 均通过。`/api/account/export` 是动态路由。匿名、退出后拒绝，两个账号内容隔离，含旧书历史、归档和新版本的完整进度一致，响应头、版本、时间和凭证排除通过。另用临时 `export-smoke.mjs`、`export-db/` 在 127.0.0.1:3896 隔离 Chrome 验证断网不请求或下载，重连下载 JSON 与服务器一致，320/390/1280px 无横向溢出，退出后按钮隐藏。3896 已停止。
- `git merge --no-ff --no-commit 3ef95c8` 出现两个冲突。合并 HANDOFF 摘要，`lib/account-sync.ts` 保留离线模块共享的 `operationPrefix`、上传锁与确认逻辑，保留导出的 `operationsFor(id, requireReadable = false)` 签名和严格读取逻辑，移除旧的重复前缀函数。其余六个文件逐一与导出分支一致。四份专项测试（上轮三份加账号导出）13/13 通过。轮数本地估计 39。
### 3. 合并后交叉验收

- 账号导出的合并提交为 `e26f7aa`。用 `git merge-base --is-ancestor` 确认两个分支交付提交都在其历史中。集成 worktree 首次通过 `npm test` 73/73、`npm run lint`、`npm run build`（含 TypeScript 和 33 项页面生成）、`npm run test:api`。构建目录 `build-both/` 用作临时数据目录，浏览器临时库在 `both-db/`，3896 服务已停止。
- 另一个审阅窗口已在 `371d933` 准备了匹配本轮的测试脚本。只读审阅后从该提交取出脚本到临时目录，在本集成构建上执行 `node "$TMP_ROOT/coordination-export-browser.mjs" --prepared`。Chrome 159 断网重开导入的 12 词模板并作答，刷新回到下一题。离线导出受阻，答案保留。两个标签共同联网只发 1 个 POST，JSON 含整本和一次作答，和临时库 API 逐项一致。人为延后下一份下载响应时另一标签提交第 2 题，旧文件被拒，再次导出两题各计 1 次，修订号递增 1。缓存只含 7 个公开资源，退出后无导出入口。独立审阅结论亦见 `git show 934f8d7:docs/parallel/coordination-review.md`。未合并审阅分支。
- 下一步检查离线页先得知过期、账号页尚未刷新时的导出行为，再统一版本和说明、执行最终回归。轮数本地估计 46。

### 4. 导出途中离线页发现登录过期

- `87bfa02` 后在 `tests/account-export.test.ts` 加入回归。模拟下载请求已取得当前账号的正常副本，另一页的 `reconnect` 先收到会话过期结果并撤掉离线访问标记，而账号页尚未收到 storage 事件。首次测试报 `Missing expected rejection`。此前只检查当前账号和内存状态，仍可能交给浏览器保存。
- `lib/account-sync.ts` 现在两次检查导出条件时都调用共享的 `offlineOwner()`，只有本机活动账号和访问标记仍一致才继续。无法读取、过期或切换时中止，提示重新确认登录。登录状态重新核实后可再次导出。此检查用登录时已设置的标记，不要求先准备词书、安装 PWA 或启用 Service Worker。未改 API、协议或数据库。
- 先失败后通过的场景为单测模拟。账号导出、同步、离线专项 9/9，全集 73/73、lint、生产构建、临时库 API 和 Chrome `--prepared` 联测再次通过。使用 `build-lock/`、`lock-db/`，3896 已停止。本地轮数估计 50。下一步整理集成版本说明、完整验证、保护主目录并收尾。

## 5. v0.7.0 正式集成开工

- 2026-12-13（洛杉矶）聊天 `01a26e34-4b7b-71e2-8ba6-c1d3d7bb5173`。`main` 仍在 `e40dab0`，两个开发聊天空闲，worktree 均干净。另有正在写入的 `codex/integration` 与独立评审 `codex/coordination-review`。本轮新建并挂接 `/Users/lanmao/.codex/worktrees/integration-v0.7/lexi-study`，分支 `codex/integration-v0.7`。复用前者的已提交合并历史和修复 `2168439`，只在本轮目录写文件。中断后用 `git status -sb -uall` 和 `git log -6 --first-parent --oneline` 恢复。
- `git merge-base --is-ancestor` 证实 `1421c42` 和 `3ef95c8` 均已纳入，复查 `git show --remerge-diff e26f7aa`，共享队列与严格读取均保留。两侧差异和合入后的 `git diff --check` 通过。主目录 3 个文件 SHA-256 与上表一致，暂存为空。3000、3404、3462、3847 均有原进程，不操作。正式数据库无变更或备份。
- 开工本地轮数估计 50。测试根目录 `/tmp/lexi-v070.Kd6eUh`，暂无集成服务。下一步复查实现，补足同步及下载联测，核对并行修复后运行 v0.7.0 全套回归。

## 6. 离线补传后确认丢失

从 `f3a04aa` 开始，独立执行 `npm ci --offline --no-audit --no-fund` 安装 357 个锁定包，已有 ESLint peer 警告。已读 Next 16.5.1 随包 PWA、public、客户端组件、Route Handler 和 connection 指南，核对准备、共享队列、上传确认、账号切换及导出逻辑。四项专项套件 13/13 通过。新增 `node --experimental-default-type=module --experimental-strip-types --test tests/offline-export.test.ts` 1/1 通过。用真实客户端存储逻辑与内存 SQLite 模拟网络，连续两次丢弃服务器确认时未下载，第三次按同一 ID 重试后导出副本与库一致，修订号、作答与答对次数均为 1。专项 ESLint、next typegen、tsc --noEmit 通过。本地估计 63，无集成服务。下一步纳入已审阅的 `b6609d8`、版本更新并回归。

---

## 上轮记录 · 词舟 v0.6

2026-12-12（America/Los_Angeles）。协调聊天 `01a26d30-bb64-7891-b7b9-cfb46626b199`。主目录 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`，`main` 起点 `c23aace`，上版功能保存点 `98821a6`。恢复约定见 [RECOVERY](../RECOVERY.md)，集成范围见 [PARALLEL](../PARALLEL.md)。

### 开工核对

聊天附件为空。四个开发聊天均有收尾答复，已停止写入。逐个核对了工作区、任务报告、提交、差异和主要实现。主线、四个具名分支及额外的 detached 工作区均干净，没有未完成合并。额外目录 `/Users/lanmao/.codex/worktrees/ai-feedback/lexi-study` 在 `c23aace`，无任务提交。保留所有工作区。

| 报告 | 分支 | worktree | 起点 | 审阅到 | 状态 |
| --- | --- | --- | --- | --- | --- |
| [wordbook-editor](wordbook-editor.md) | `codex/wordbook-editor` | `/Users/lanmao/Documents/Codex/worktrees/wordbook-editor` | `f683584` | `b20470c` | `3bcd0b0` |
| [starter-wordbooks](starter-wordbooks.md) | `codex/starter-wordbooks` | `/Users/lanmao/Documents/Codex/xingchi/lexi-study-starter-wordbooks` | `f683584` | `0e3ead9` | `8fb468f` |
| [ai-feedback](ai-feedback.md) | `codex/ai-feedback` | `/Users/lanmao/Documents/Codex/xingchi/lexi-study-ai-feedback` | `f683584` | `6b26f88` | `c695a46` |
| [pwa-foundation](pwa-foundation.md) | `codex/pwa-foundation` | `/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation` | `c23aace` | `f3a798d` | `8ae2378` |

A、B、C 分别是单个功能提交，D 包含 `2143d21`、`d2d768e`、`f3a798d`。独立分支分别通过 47、46、50、45 项单测及 lint、构建、API 测试。B 通过双 CSV 校验，C 通过本地模拟 HTTP，D 通过 Chrome 离线与更新流程。以上为分支检查，整合后另测。

### 合并与验证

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
