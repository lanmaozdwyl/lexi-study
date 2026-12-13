# offline-study · 已准备内容可离线继续学习

2026-12-12（洛杉矶），已完成待集成。原聊天 `01a26e5b-4879-7580-8b7c-c8531647f602`。

- 独立目录 `/Users/lanmao/.codex/worktrees/offline-study/lexi-study`，已关联聊天。分支 `codex/offline-study`，基线 main `e40dab080811ae91fad8b0fefae8405fab900bda`。用 `git log -6 --oneline` 查看保存点。
- 目标为在线选择准备及移除，断网重开、答题刷新可恢复，按账号安全补传去重，明确状态及失败。范围为公开离线页、SW、PWA 组件、客户端离线存储和专项测试。无依赖、协议或数据库迁移，不合并或发布。
- 已读主仓六份文档。附件为空，`git worktree list --porcelain`、`git branch -avv`、`git log --all -- docs/parallel/offline-study.md` 和各目录未见旧任务。主仓 `git status --short --branch --untracked-files=all` 与 `git diff [--cached] --name-status` 确认暂存区空，两份 CSV 未暂存，tests/integration-browser.mjs 未跟踪，保留原状。3000 有服务，不使用。
- `git worktree add -b codex/offline-study /Users/lanmao/.codex/worktrees/offline-study/lexi-study e40dab080811ae91fad8b0fefae8405fab900bda` 成功。仅建立本报告和 HANDOFF 记录。开工 check_turns.py 本地估计 3。无测试进程、临时库、备份或待保留的未提交文件。
- 下一步阅读安装版本 Next.js 指南、同步与词书、学习和 PWA 代码，分阶段实现和测试。尚未运行功能测试、lint、构建和浏览器验收。

## 设计与边界（实现前）

- 初始化 aa54e2a。独立目录 `npm ci --offline --no-audit --no-fund` 已装锁定版本 357 个包，有 ESLint peer 提示。已读 Next 16.5.1 安装指南 progressive-web-apps、public-folder、server-and-client-components（相关章节），以及账号同步、学习/词书、服务器校验、SW 和原 PWA 测试。
- 选用固定静态离线页和独立脚本。仅登录后在线准备，匿名保留原本机体验并提示登录。按账号和词书保存选择题快照与本轮位置，重开使用独立练习轮次。答案直接进入原本机待传队列，保留 UUID，原服务器判分和去重。不缓存 Next 文档、接口、RSC 或预取。
- 必需的接入点在此提前记录。为避免两套队列和身份判断，lib/account-sync.ts 将共享客户端待传键、批次及确认校验，并在过期、退出和跨页切换时保护离线访问。原账号页面/API 不动。components/wordbook-library.tsx 需挂载一处 PWA 准备状态组件，使用户能在词书页找到入口，避免悬浮窗遮住学习页。原 tests/pwa-foundation.test.ts 和 tests/pwa-browser.mjs 固定写死 v1 与五个资源，升级时同步更新预期并保留更新/草稿检查。其余回归另加专项测试。

## 阶段一 · 离线存储和同步（完成）

- public/offline-store.js 和 lib/account-sync.ts 共用原待传键、批量限制和同源 no-store 请求，确认返回账号和整批操作 ID 后清理，重新打开时只读本机当前账号。已知过期和退出禁用访问，切换账号不迁移记录。每本单独保存快照，固定每题的 UUID，先写队列再更新位置。移除不动待传记录。
- 首次 tsc 缺 Next 路由生成类型和 JS 参数标注，已补 JSDoc。执行 `node_modules/.bin/next typegen`、`node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint lib/account-sync.ts public/offline-store.js tests/offline-study.test.ts`、`git diff --check` 通过。`node --experimental-default-type=module --experimental-strip-types --test tests/{offline-study,account-sync}.test.ts` 6/6 通过，含失败写入、重放、账号切换和不正确的确认。
- 本地轮数估计 12。无服务或临时库。下一步接入 UI、SW 和静态离线学习页，之后运行全量测试、生产构建和独立浏览器，尚未验证实际离线导航。

## 阶段二 · 准备入口和断网重开（代码与自动化检查完成）

- 接续 6dc3027。components/offline-books.tsx 和独立 CSS 在“我的词书”挂载，在线准备前确认控制中的 SW 和服务器可见的词书。components/pwa-register.tsx 标出待传数与另开入口，保留主动更新。public/sw.js v2 仅预装 offline.html、offline-study.js、offline-store.js 及四个固定图标，排除 API / Next / 预取，导航仍优先 no-store 网络。静态页仅用 textContent 显示私有内容。更新原 PWA 两个测试的缓存/页面预期。
- `npm test` 70/70、`npm run lint`、`npm run build`（32 个页面、含类型检查）、`npm run test:api`（自建临时目录与随机端口，结束自动移除）、`git diff --check` 通过。无正式数据库变更、备份或迁移。
- 新建临时根目录 `/tmp/lexi-offline-study.IPprM5`，生产预览拟用 `LEXI_DATA_DIR=/tmp/lexi-offline-study.IPprM5/database`、127.0.0.1:3847，端口已查空闲，尚未启动。轮数本地估计 17。下一步隔离浏览器覆盖准备、重开、刷新、失败和补传去重、账号和升级边界。

## 阶段三 · 隔离生产浏览器验收（通过）

- 接续 0508541。新增 tests/offline-study-browser.mjs，原 tests/pwa-browser.mjs 加注册失败断言。执行环境 Node 22.24.0、外部 Playwright、Chrome 159.0.8154.59 无头独立上下文。首次启动未指定 LEXI_APP_ORIGIN，注册先超时，增加断言确认同源报错，停止自己的 PID 46580 后指定正确来源重启成功。新测试首次词书名称精确匹配包含了进度子节点，改用包含匹配后通过。没有改账号或安全校验。
- 工作目录为本 worktree。运行环境与复验命令如下，先启动服务，再在另一终端串行执行脚本。原 PWA 脚本用临时 profile，测试内临时替换 SW 版本模拟更新，finally 已复原，不能与其他浏览器测试并跑。

```sh
export LEXI_DATA_DIR=/tmp/lexi-offline-study.IPprM5/database
export LEXI_APP_ORIGIN=http://127.0.0.1:3847
node_modules/.bin/next start --hostname 127.0.0.1 --port 3847
# 另一个终端
export LEXI_PWA_ORIGIN=http://127.0.0.1:3847
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright
export LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
node tests/pwa-browser.mjs
LEXI_TEST_OUTPUT=/tmp/lexi-offline-study.IPprM5 node tests/offline-study-browser.mjs
```

- 原 PWA 回归通过，含未准备回退、原学习页、延后和主动升级、不自动刷新、保留跨标签草稿、待传阻止刷新、缓存清理及 390px。新回归通过游客提示、模板导入、准备内置和自定义两本书、强制准备与答题写入抛额度错误、关闭原页后断网从 /app 新标签进入、答题刷新到下一题、从 /study 再进、移除副本保留两条答案、联网仅一次 POST、重复 online 后服务端每题 1 次、退出锁定跨页、游客和另一账号不可见、公开缓存恰好 7 项且无个人内容。320px 宽度测量无横向溢出，检查了桌面和窄屏截图。专项脚本 ESLint 通过。临时截图在上述根目录及本 worktree 忽略的 data/pwa-test/。
- 预览 PID 46730 在 127.0.0.1:3847 运行，测试进程已结束。本地轮数估计 32。下一步收尾复核并重跑最终测试。未做系统安装、Safari、手机实机或公网验证。

## 补充复核 · 多标签同时恢复（修复中）

- 接续 098fe76。新增普通 /app 与静态离线页一起恢复联网的专项场景，首次跑 tests/offline-study-browser.mjs 观测同一批发出 2 次 POST，数据库仍按操作 ID 只计 1 次。为满足单次补传，需在前述 lib/account-sync.ts 和 public/offline-store.js 的共享待传队列处按账号用 Web Locks 串行取批并重读队列，缺少该能力时维持服务端幂等。已停止自己的 3847 服务以重新构建。

## 阶段四 · 多标签单次补传（通过）

- 客户端共享 withSyncLock，在有 Web Locks 的浏览器内按账号串行处理，获取锁后重新读取当前待传项和账号，所有路径仍按操作 ID 去重。补充普通页和离线页共同恢复的断言，连续两次验证为 1 次 POST、服务端 1 次计数。
- 重新运行 `npm run build`、`npm test`（70/70）、`npm run lint`、`npm run test:api`、`node tests/pwa-browser.mjs`、`node tests/offline-study-browser.mjs` 和 `git diff --check` 均通过，环境如上。3847 当前 PID 47066，临时库不变。本地轮数估计 37。下一步检查极端存储故障及最终交接。

## 阶段五 · 位置写入恢复和最终交接（通过，待集成）

- 接续 a9c4b4d。专项模拟答案已写入但位置写入被拒，首次测试发现清空已确认操作后第一题选项变回 null。现在公共提交函数在发送前根据相同操作 ID 和单词 ID 修复缺失位置，仍写不进时明确提示并保留待传项。另测归档及损坏副本可移除且不丢待传记录。公开资源缓存升到 `lexi-pwa-public-v3`，升级验证临时使用 v4-browser-test 并已复原。最终源码范围用 `git diff --stat e40dab0..HEAD` 核对。
- 最终运行 `npm test` **72/72**、`npm run lint`、`npm run build`（类型检查、32 个页面）、`npm run test:api`、`node tests/pwa-browser.mjs`、`node tests/offline-study-browser.mjs` 均通过。复现采用阶段三命令。已核对差异和暂存范围。主仓两份 CSV 和未跟踪测试保持原状，3000 仍为原 PID 44272。未操作正式库，未改依赖、版本、账号 API、学习统计、README 或 PLAN。未推送、合并或发布。
- 旧预览 47066 已由本任务停止以重建。最新生产预览保留在本机 http://127.0.0.1:3847/wordbooks ，Next PID 47402，curl 返回 200。仅此预览仍在运行。测试数据目录 `/tmp/lexi-offline-study.IPprM5/database`，临时截图同上，无需保留其他未提交源码。本地轮数收尾估计 43，未达预警。
- 体验时用独立 Chrome 配置文件和临时账号，避免与 3000 共用主机 Cookie。先在线登录，进入“我的词书”选择词书，准备成功后可点“打开离线练习”。在该上下文模拟离线，重开 /app 或 /study，进入已准备的词书，答题后刷新应从首个未答词继续。恢复网络应见 0 条待同步。可在在线词书页或离线列表移除副本。若另有等待中的更新，由用户启用。
- 边界为已准备词书的独立逐词练习。原今日学习、错题排期、统计服务与编辑等完整界面仍需联网打开。联网补传需要打开词舟，关闭全部页面后在下次打开时重试。浏览器无 Web Locks 时多页可能重复发送，服务端按相同 ID 去重。登录过期只能在联网核实后锁定。退出锁定保留本机副本，清除站点存储或浏览器回收空间可能删除未传记录，建议只在私人设备准备并先同步再清理。副本为准备时快照，要刷新副本可移除后重新准备。
- 未做系统级安装、手机实机、Safari、真实磁盘耗尽和公网验证。额度不足使用写入异常模拟。AI 与原创词库独立脚本未重跑，未涉及这两项功能。下一步由协调窗口审阅并集成，合并本分支 HANDOFF 摘要，集成版再运行上述回归并更新主文档，优先复验手机重开和跨版本更新。不在此目录合并其他任务。
