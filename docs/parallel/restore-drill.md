# restore-drill · 临时 SQLite 备份恢复演练

## 任务身份与隔离

- 任务代号：`restore-drill`，词舟 0.11.0 窗口 D。
- 当前聊天：`01a26f99-b8e4-76d2-807f-bb583ada82ce`。
- worktree：`/Users/lanmao/.codex/worktrees/restore-drill/lexi-study`，已挂接到当前聊天。
- 分支：`codex/restore-drill`。
- 基线：`85511c9620d9dae5a38ae8c0109ec16538c33c7f`。
- 临时根：`/tmp/lexi-restore-drill.A12zNe`。本任务新建，临时库位于其 `database` 目录，每轮使用全新子目录。
- 首选预览端口：`127.0.0.1:41984`，初始化检查时空闲。任务进程必须显式使用本临时根内的 `LEXI_DATA_DIR` 和回环源，测试预览启用 `LEXI_ISOLATED_PREVIEW=1`。
- 当前阶段：演练及回归已完成，停止开发写入，待总协调独立审查。
- 演练只允许使用本任务每次新建的临时数据库、合成内容和虚构账号。禁止读取或操作正式数据库、正式备份、真实用户数据或主站。不得改数据库 schema、同步协议或生产备份逻辑，不得覆盖已有数据库。

## 开工现场核对

- 当前聊天附件在初始化前为空。Codex 会话列表中当前任务窗口为 active，另有 A、B、C 三个独立 0.11.0 任务窗口。没有同代号旧聊天、分支、worktree、报告或 `/tmp/lexi-restore-drill.*` 临时根。
- 主目录 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 当前 `main` HEAD 为 `d2a09c4a674b284f5fe66bde89a3ae46e7cd6d9d`，保留两份未暂存 CSV 和未跟踪 `tests/integration-browser.mjs`。只对这三个文件计算了 SHA-256，未查看文件内容、复制或暂存。

| 主目录受保护文件 | 当前主目录 SHA-256 | 0.10 参考工作树 SHA-256 |
| --- | --- | --- |
| `public/wordbooks/daily-life-50.csv` | `86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6` | `be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125` |
| `public/wordbooks/study-campus-50.csv` | `a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d` | `29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95` |
| `tests/integration-browser.mjs` | `4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200` | absent |

- 初始化时保留的监听服务：`127.0.0.1:41945` PID `71432`，`127.0.0.1:41965` PID `87111`。端口 `41981–41985` 均空闲。没有停止或改动这些服务。
- 初始化提交沿用基线作者 `lanmao <lanmao@lanmaodeMac-mini.local>`，仅对本次 Git 命令指定身份，不改全局配置。

## 交付目标与验收步骤

1. 新增可重复运行的 `scripts/verify-restore-drill.mts`、`tests/restore-drill.test.ts`、`docs/restore-drill.md`。需要的固定夹具仅放 `tests/fixtures/restore-drill/`，优先在运行时生成合成数据。
2. 核对源目录和备份来源都位于本任务每次新建的临时目录，拒绝符号链接越界、正式项目 `data/`、来源不明文件、非空恢复目标和旧 WAL/SHM。任何服务进程都显式设置临时 `LEXI_DATA_DIR` 及回环源。
3. 两个虚构账号通过应用注册并写入不同词书、归档、学习历史、错题、到期排期、收藏、自评、计划、拼写记录及已处理操作。保存预备份导出快照，运行 `npm run backup` 并通过 SQLite 完整性检查。源服务再写入一笔后续操作，确认快照时点可区分。
4. 停止本任务源服务后，仅把已校验备份复制到新的空数据目录，不带入 WAL/SHM。用同一生产构建启动恢复目录，分别重新登录两个账号，比对导出、排期、内容和 revision。重放备份前相同操作 ID 应去重，状态不变。恢复后再备份并核验。
5. 覆盖损坏的临时副本、空源、错误目录和重复演练。不得在报告、命令输出或日志中打印账号、密码、Cookie、令牌或完整学习数据。
6. 演练脚本至少成功运行两次。执行 `npm test`、`npm run lint`、`npm run build`、`npm run test:api`、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、新增专项及 `tests/offline-export-browser.mjs`。浏览器与 API 只用本任务临时库及独立上下文。
7. 记录准确提交、重复运行结果、数据一致性、备份/恢复耗时、恢复点、失败场景、限制、服务状态和未声称的正式恢复决策。完成全部测试后停止本任务开发写入，等待总协调窗口独立审查。

## 阶段记录

### 初始化 · 已提交

- 已完整读取指定的 `v0.11-prompts.md`，已读主目录和 0.10 参考目录的 `AGENTS.md`、`HANDOFF.md`、`README.md`，以及参考目录的 `PLAN.md`、`docs/PARALLEL.md`、`docs/RECOVERY.md` 和 0.10 集成验收记录。
- 已启用 `compact-before-limit`。开工本地估计为 2 次模型响应，预警 80 次。该技能当前没有真正可调用的压缩接口。
- 已确认指定基线存在，worktree 从该提交建立且初始工作区干净。初始化提交为 `3de4f9b`，只含本报告与 HANDOFF。下一步执行 `npm ci --offline --no-audit --no-fund` 并检查备份、数据库、API 与导出实现。
- 数据库备份路径、时间与完整性：尚未执行，无数据库。
- 运行状态：本任务服务未启动；保留 41945 与 41965；下一步为依赖安装和实现前代码核对。

### 文件与备份边界 · 2026-12-13（洛杉矶）

- 初始化 3de4f9b、52883a2。Node 22.24.0、npm 10.9.9，独立 `npm ci --offline --no-audit --no-fund` 成功，已有 ESLint 插件同级依赖警告。已核对 Next 16.5.1 的 CLI、环境变量、自托管退出与 Playwright 文档，阅读了原备份、数据库、API、导出与离线测试。原脚本和数据库代码均保持原样。
- 在临时根的 `database/probe-RLFSUB/backups/lexi-2026-12-13T14-28-10.719Z.sqlite` 验证原命令。空表的临时库能通过 SQLite 完整性检查，业务验收还须确认有两个账号及实际记录。发现原命令会留下空 WAL 和 SHM。better-sqlite3 13.2.0 直接打开 WAL 格式 Buffer 与 immutable URI 均报 SQLITE_CANTOPEN。改在新目录单独写入主文件，用只读连接核对结构、外键和记录。重读时核对文件身份及 SHA-256。只允许校验后从本次独立副本排他写入新目录。
- 新增 `scripts/verify-restore-drill.mts` 和 `tests/restore-drill.test.ts`。先通过 6 项，首轮 tsc 提示子进程缺 NODE_ENV，显式指定 production，补了副本内容变化、非空 WAL 与链接目标测试。最终专项 7/7、next typegen、tsc --noEmit 和专项 ESLint 通过。日志在临时根 logs/files2.tap。无运行中服务，轮数本地估计 36。下一步接入同构建的两次独立启动与双账号内容核对。

### 首次全流程注册失败与另一窗口服务事故 · WIP

- 使用已构建的 0.10.0 生产副本尝试脚本全流程。注册用户名与显示名拼入了过长的时间戳标签，超出 3–24 字符约束，首个虚构账号注册未成功。`finally` 中停止服务因未接受 Next.js 按 SIGTERM 关闭时的退出码 143 而报错，掩盖了原始的受控校验错误。聚合只读核对 `/tmp/lexi-restore-drill.A12zNe/database/2026-12-13T15-09-56-485Z-8y7oiD/source/lexi.sqlite` 显示用户、进度和操作数均为 0；未创建备份或恢复目录。失败库、WAL、SHM 和 `logs/drill1.log` 保留，不得复用。
- 服务进程排查时，曾误向 `127.0.0.1:41982` 的 PID 94066 发送 SIGTERM。随后 `lsof` 确认该 PID 工作目录属于另一个 `export-check` worktree，不属于本任务。41982 现在无监听。已在聊天中及时告知用户并要求该窗口核实。没有自行重启该服务，也未检查或改动其工作树/临时数据库。这是本任务操作失误，必须在集成审查中明确说明。此后严禁通过名称相似或进程列表推断所有权，只允许结束本脚本持有的 ChildProcess 句柄。
- 下一步将测试用户名缩短为随机虚构短 ID，显示名限制在 24 字符内，停止函数接受 Next.js 正常退出码 143，并在全新演练目录重试。端口 41984 当前空闲。临时失败数据保留，不参与恢复结论。

### 第二次全流程词条校验失败 · WIP

- 已将随机账号名和显示名缩短，并接受 Next.js 在 SIGTERM 清理之后的退出码 143。新一轮在账号注册成功后停于合成词生成。随机标签含数字，违反基线词条规则只允许英文字母等限定字符的校验。
- 本轮路径 `/tmp/lexi-restore-drill.A12zNe/database/1b71cda1-F7Pqrr` 仅含一个新注册的虚构账号，无操作记录、进度写入、备份或恢复。服务已由本脚本退出。日志仅记录通用失败提示，没有账号字段或响应体。
- 下一步将标签限制为小写英文字母，用新的目录完整重跑；旧失败目录仅保留，不读取或恢复。

## 恢复方法

在 `/Users/lanmao/.codex/worktrees/restore-drill/lexi-study` 继续，先运行 `git status --short --branch -uall`、`git log -3 --oneline`，核对报告、HANDOFF、被忽略的临时根和运行进程。保留已有文件与提交，不从 main 重建、不 reset/clean、不覆盖数据库。每完成一个阶段先更新本报告和 HANDOFF，再只提交本任务文件。

### 合成双账号演练首次通过 · WIP 保存点

- 修正虚构用户名、显示名长度，测试词标签仅用小写英文字母，并按 Next 16.5.1 的实现接受 SIGTERM 清理后的 143 退出码。演练目录为 /tmp/lexi-restore-drill.A12zNe/database/baaaeaae-fTp64g。安全摘要日志在 /tmp/lexi-restore-drill.A12zNe/logs/drill3.log。
- 两个虚构账号各两本合成词书及一册归档，测试历史、错题、到期复习、收藏、自评、计划、拼写与已处理操作。在线 npm run backup 通过内置完整性检查，再在源服务追加仅存在于备份后的设置。关闭源服务后仅把校验过的 .sqlite 主文件复制到新目录，不混入 WAL/SHM。使用相同生产构建，在恢复目录重新登录两个账号，比对两份账号导出、revision、进度及 SQLite 快照。重放原有导入操作无重复修改。恢复后再备份，记录与恢复点相等；损坏副本拒绝恢复。
- 源在线备份 279 ms、恢复后备份 253 ms。脚本当前“copy/start/compare 5 ms”实际上仅测停机和文件复制，不涵盖启动、登录及对照，下一阶段需修正并实际测全程。
- 专项 7/7、TypeScript、专项 ESLint、Next typegen 与全量 tsc 通过。该构建的 51 页生产构建通过。浏览器 offline-export 和全套通用命令仍未执行。41984 已停，未检测到本任务进程。
- 跨窗口误操作须明确披露：排查时曾向 PID 94066 误发 SIGTERM，后确认该进程属于 export-check 的 41982 服务。用户已即时收到说明。本轮结束核查到 41982 重新监听 PID 95847，我没有启动或操作它。其实际影响待对应窗口确认。
- 当前 compact-before-limit 本地估计 85 次响应，超过 80 次预警。未验证到可调用压缩接口。当前为未完成 WIP 保存点，待用户在客户端完成 /compact 后继续。待办为修正时长报告、第二次成功执行、操作手册、完整失败演练与通用/浏览器测试。

### 接续阶段 · 用时口径、操作手册与最终回归

- 已从 WIP 提交 `fa8cd8b8bb4c5999e7b43540777b3d2bd063600b` 继续，worktree `codex/restore-drill` 状态干净。仅检查了任务自己的回环端口 `41984`，当前无监听；没有操作其他端口或进程。
- 首次双账号成功演练的功能对照有效，但当时 CLI 的 `copy/start/compare 5 ms` 只涵盖停止源服务和复制文件，不能作为完整恢复耗时。此数值只保留历史说明，不用于最终性能结论。
- 本阶段先修正并分开报告源关闭与文件复制、恢复服务启动和双账号登录/对照、恢复后备份、整轮耗时。随后补齐本机操作手册、在全新任务演练目录完成第二次成功演练，并覆盖损坏副本、空源、错误目录和重复运行。
- 接下来执行专项、全量单测、lint、构建、API、词书、内容、质量及隔离 `offline-export` 浏览器回归。所有 API 和浏览器运行都显式指向本任务新建的临时根，不使用正式库、备份或主站。
- 仍须在每阶段结束更新本报告与 HANDOFF 并本地提交。最终核对计时与测试日志后停止本窗口的开发写入，等待总协调窗口独立审查。

## 最终复验与交付结论 · 2026-12-13（洛杉矶）

### 更新后脚本的两次独立成功运行

以下两轮均在单独新建的临时根中运行相同生产构建，分别创建双虚构账号与合成内容，经过在线备份、源库后续写入、源服务停止、全新恢复目标复制、重启、双账号重新登录、数据对照、重复操作去重、恢复后备份及损坏副本拒绝。账号凭证和完整进度没有写入报告。

| 临时根 | 源备份 | 源服务停止 | 复制 | 重启、重登及对照 | 完整恢复核对 | 恢复后备份 | 整轮演练 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/tmp/lexi-restore-drill.rVGaYb` | 264 ms | 4 ms | 1 ms | 276 ms | 281 ms | 265 ms | 1,188 ms |
| `/tmp/lexi-restore-drill.5ZNzIW` | 273 ms | 4 ms | 1 ms | 265 ms | 270 ms | 259 ms | 1,182 ms |

- 完整恢复核对的计时从源服务停止前开始，到恢复库中的双账号验证、重复操作检查完成为止。整轮时间包括演练应用操作、备份、恢复及损坏副本检查，不包括生产构建。
- 两个账号的恢复后导出分别与各自备份前保存的progress 和 revision 一致，另核对重登账号 ID，未逐字段比较整个 JSON，导出 revision 与进度行相符；恢复后 SQLite 数据快照与源在线备份快照相等。核对覆盖各自词书内容与归档、历史、错题、到期复习、收藏、自评、计划、拼写结果和操作记录。
- 源库在备份后追加的设置只出现在源服务继续运行时的状态，未进入恢复点。重放备份前已处理的相同操作编号后，账号 revision 和进度保持不变。恢复库二次在线备份通过完整性检查，数据快照仍等于恢复点。
- 首次成功轮仍为 `/tmp/lexi-restore-drill.A12zNe/database/baaaeaae-fTp64g`，但其中旧版“5 ms”不作为全程恢复耗时。此前两次校验输入失败目录继续保留，不参与任何成功结论，也没有尝试覆盖或复用。

### 失败场景和自动化回归

- 专项 `tests/restore-drill.test.ts` 为 7/7 通过。覆盖错误根路径及符号链接、空源、重复创建新演练、替换/链接数据库、未知备份目录、损坏和修改后的副本、非空 WAL，以及既有空目录/带文件/链接恢复目标保持原样。专项也包含在全量单测内。
- `npm test` 164/164 通过。`npm run lint`、Next 路由类型生成、`tsc --noEmit`、`npm run build` 均通过，构建生成 51 个静态页面/路由结果。
- `npm run test:api` 通过。最终复跑的 API harness 临时目录为 `/tmp/lexi-restore-drill.HZ8D0O/lexi-api-test-uY2hNj`，运行后由测试清理，结束时未遗留该目录。它验证注册登录、隔离、同步去重、内容、导出与临时备份等现有 API。
- `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality` 均通过。
- `tests/offline-export-browser.mjs` 在独立库 `/tmp/lexi-restore-drill.HZ8D0O/database/export-browser` 及 127.0.0.1:41984 运行，通过离线导出拦截、待同步作答保留、真实 JSON 与 revision/进度一致、多标签过期响应丢弃、跨标签退出及登出隐藏导出。Chrome 159.0.8154.59。浏览器服务由本轮脚本启动并停止。
- 操作步骤、命令、失败处理、耗时口径和验证限制见[操作手册](../restore-drill.md)。

### 限制、跨窗口事件与服务状态

- 结果只证明在当前 Mac、当前构建、合成数据与临时目录中执行的本地练习有效。没有操作正式数据库、正式备份、真实用户数据或主站，也没有验证异地保存、实际灾难、其他版本升级、跨主机恢复、公网切换或正式停机决策。不能据此宣称正式恢复已实施或异地备份可用。
- 恢复点是运行 `npm run backup` 时的 SQLite 一致性快照。应用备份之后的写入不在恢复点内，正式操作所需的可接受数据损失窗口和人工批准尚未确定。
- 本任务 41984 已停止且没有监听。最终只读端口扫描显示 41983、41984、41985 无监听，41981 PID 691 与 41982 PID 95847 仍在回环监听。该次扫描仅查看监听状态。41982 早前曾因本任务误发 SIGTERM 而被中断，随后观察到该端口重新监听；其具体影响仍需 export-check 窗口核实，不能声称该事件无影响。
- 临时根和测试日志刻意保留，包括先前失败演练目录，以供本机审查。没有自动清理这些材料；清理需由任务负责人之后单独决定。
- 代码、脚本、操作手册、报告和本树 HANDOFF 已完成本轮独立验收。提交后停止开发写入，等待总协调窗口独立审查；不推送、不发布、不合入主分支。

### 收尾保存

- Chrome 补测先遇到重复等待退出事件和虚构用户名含连字符导致的表单校验失败。修正临时测试后，在 HZ8D0O 根下的 database/ui-smoke-fixed 通过 320、390、1280px 布局、Tab 顺序、Enter 注册及 390px 模拟触控注册。未留截图，未测真机。
- 上次交付遗漏最终提交。本次从 5b00282bd41f29b6a4529fb956936974c128f4ae 收尾，仅保存已验脚本、操作手册、报告及 HANDOFF。沿用上轮测试结果，41984 无监听，保留临时现场。收尾提交号以本分支 git rev-parse HEAD 为准。
