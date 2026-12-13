# 窗口 B · word-collection

2026-12-13（洛杉矶）完成，本地验收通过，待协调集成。聊天 `01a26eed-8a77-78a1-9402-64d9bd28e3a3`。任务来自 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study/docs/parallel/v0.9-prompts.md` 的窗口 B。

- 本聊天原无附件，未见同名分支、任务报告、工作树或旧写入者。从已验收 0.8.0 的 `eb807bfc03f4e55b628eebdfedbae180add282a8` 新建 `codex/word-collection` 并挂接 `/Users/lanmao/.codex/worktrees/word-collection/lexi-study`。已核对起点、空暂存区和干净目录。主目录 e40dab0 的两份 CSV 修改和未跟踪浏览器脚本、参考目录 ddeda05、3000 和 41932 原服务保持原样。
- 本轮仅用 `/tmp/lexi-word-collection.rV1ssk`。LEXI_DATA_DIR 为该目录下 database，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均用 `http://127.0.0.1:41942`。端口开工空闲，尚未启动。浏览器使用隔离上下文和临时账号。无正式数据变动、迁移或备份。
- 先提交本报告和 HANDOFF。下一步安装锁定依赖、读 Next 指南和当前代码，记录共享文件范围后分阶段实现进度与同步、自评与收藏控件和页面、自动化和独立浏览器验收。尚无功能改动或测试。主导航、学习室和单词详情统一接入留给协调窗口。不做 D 的计划与拼写。
- 恢复时先按 [恢复约定](../RECOVERY.md) 确认旧写入已停止，复用上方目录，核对附件、`git worktree list --porcelain`、`git status -sb -uall`、`git log -6 --oneline`、暂存和未暂存差异、端口与临时目录。只保存任务文件。开工轮数本地记录估计 1，80 预警前先保存进度。

## 一、数据与同步（2026-12-13，实施前记录）

初始化 `bc78eb2`。npm ci 按锁安装成功，有原有 ESLint 同伴依赖提示。已阅读本目录 Next 16.5.1 页面、布局、客户端边界、导航和 CSS 指南。最新轮数本地记录估计 9。

共享改动限定如下，修改前已核对调用路径。

- `lib/study-engine.ts` 给 v2 增加可选 wordCollection，并在已校验目录上标准化，避免旧存档报错、保存其他操作时丢字段。原计分、历史、排期和 v1 迁移保留。
- `lib/sync-types.ts` 接入独立操作，`lib/sync-engine.ts` 接入离线预测和游客合并，`lib/account-sync.ts` 更新队列白名单，防止刷新或导出前漏读。游客在本机独立保存，注册勾选或登录后手动合并才带入。收藏和自评分开取最新值，保留取消及清空时间，同毫秒冲突优先取消和清空。没有记录的字段不覆盖已有决定。
- `lib/server/validation.ts` 校验操作值、账号词条和导入字段，注册带入进度时如需同一校验只在 `app/api/account/route.ts` 接入，`lib/server/database.ts` 只在现有事务内分派新操作。已归档自有词条仍允许先前离线操作补传，页面只展示在用词条。沿用原唯一操作编号和去重。JSON 导出已通过 readServerProgress 取得完整进度，直接验证导出内容，无需改格式和接口。
- 新增独立规则和测试。客户端保存复用既有本机与账号接口。界面仅在 `components/mistake-book.tsx` 和 `components/wordbook-library.tsx` 增加入口，在账号页说明合并语义。其他 UI 限定在新路由和专用组件。数据库表、离线脚本、主导航、学习室、详情、D 的字段和操作不动。

现场核对发现 `queueLocalImport` 把去掉词书后的游客进度放在一个请求里。按 500 词全部作答、收藏、自评且一天活动的模拟，JSON 从 145370 增至 246779 字节，增加第二天活动可能超过既有 256000 字节请求限制。只在含生词本且超出常规批次预算时把生词本分成第二条 import，沿用队列与已校验词书。原学习记录单独已超限的情况属于旧版限制，本轮不更改请求上限。

已写入 `lib/word-collection.ts`、`lib/word-collection-client.ts`、上述七个数据接入文件及 `tests/word-collection.test.ts`。每次 word-collection 操作只改一个 field，携带 wordId 和 value。记录形如 `wordCollection[wordId].favorite = {value: false, at}` 或 `familiarity = {value: "unmarked", at}`。时间为 UTC ISO，沿用原 ID 去重。同毫秒自评按未标记、不认识、模糊、认识依次优先。注册和合并检查非法编号、值和时间。阶段待验证。

首跑专项 6/6 通过。全新工作树直接执行 tsc 遇到 Next 的 LayoutProps 尚未生成，先运行 next typegen 再查。新增 `tests/word-collection-import.test.ts` 走实际客户端队列与服务端验证，模拟 500 词带入。

阶段验证通过。next typegen 后 tsc --noEmit、专项 7/7、npm test 93/93、npm run lint 通过。500 词双日样例通过 5 条词书与 2 条进度操作带入，历史和记录完全一致。内存 SQLite 重传两轮修订号只增一次，游客写入失败时内存可读。尚未跑生产端到端，未启动服务。轮数本地记录估计 23。

## 二、界面与入口（2026-12-13）

数据提交 `eb167fa`。新页面提供收藏与全部可用词条两种视图，未收藏也可自评，列表按词条编号匹配。页面可从词书列表与错题本进入。额外核对发现 `components/app-shell.tsx` 的面包屑将未知路径显示为“账号与同步”，仅给 /collection 增加标题分支，保持导航项目及其顺序不变。账号页只更新勾选与合并提示。

已写入 `app/(workspace)/collection/page.tsx`、`components/word-collection/{collection-page.tsx,controls.tsx,controls.module.css,collection.module.css}`，以及前述词书、错题、账号、页面标题四处接入。默认按最近收藏展示，支持按单词、释义或例句搜索，联合筛选、自评清空、取消后撤销、每次加载 24 条。切换账号重新挂载筛选，过期时引导原账号登录。待验证。

通过 npm test 93/93、lint、生产构建 38/38（含 /collection）、npm run test:api（临时库 64685，已退出）。Chrome 159 隔离上下文由词书入口进入空状态，再收藏 4 词、设置各状态并重载。320/390/768/1024/1280px 无横向溢出，已看桌面和手机尺寸截图。测试服务 127.0.0.1:41942 在运行，测试根目录下 guest-*.png 为游客示例。下一步补双会话进度、联网补传、词书、错题、账号切换、导出和非法输入实测。轮数本地记录估计 29。

## 三、生产联测（2026-12-13）

界面提交 `daaa3a7`。新增 `tests/word-collection-browser.mjs`，使用独立桌面和触屏上下文，对照 GET /api/progress 与实际页面下载文件。覆盖游客、双设备、补传、重练、归档、切换、合并和非法输入。本专项关闭浏览器 Service Worker 便于控制断网，沿用线上页面暂存接口。生产临时服务 PID 63632，127.0.0.1:41942。待执行。

首跑和复跑游客段通过，注册等待超时，临时库 users 表仍为 0 行。正在核对触屏模拟的表单和实际请求，未判账号验收通过。

定位到测试随机用户名截取了 UUID 的第 9 个字符（短横线），原页面合法地拦下表单，未发出 POST。修正测试数据取 8 个十六进制字符，不改用户名规则。

修正测试名后首轮通过。实测两设备同一账号，触屏端断网 3 笔旧操作，桌面更新收藏和自评后联网补传，再重复提交同组 2 次，修订号未重复增长。词书归档中、恢复后和另一账号的实际 JSON 与服务器完整进度一致。新增会话过期、重载保留队列、原账号重新登录、同拼写与 80 字符词的浏览器场景，待复跑。

扩展专项通过，包括页面断网后登录失效、隐藏旧账号词条、刷新仍有待传、重登原账号补传，导入同拼写的 allocate 与原体验词分别保存，80 字符词不溢出。npm run lint 和 node --check 通过。再顺序运行完整专项、基线学习、离线和导出浏览器回归，保留其他窗口服务。

完整生词本浏览器脚本连续通过两次。原 `study-framework-browser.mjs`、`offline-study-browser.mjs`、`offline-export-browser.mjs` 在独立上下文依次通过。离线与导出回归保留了原 Service Worker 路径，断网重开、重连、跨页退出和阻止旧下载均通过。未运行会改写公开脚本的 PWA 更新脚本。轮数本地记录估计 46。

## 四、交付与复验（2026-12-13，洛杉矶）

最新代码和测试保存点 `198843b99c62e7cc99d269d78a23a0dbe1c8f2e6`。本次仅整理 HANDOFF 和报告，查 `git log -5 --oneline` 获取最终提交。无遗留 WIP 或需加入 Git 的忽略文件。另测注册带入未来时间或错误布尔值，均返回 400，临时库没有创建账号。临时库 integrity_check 为 ok。再次通过专项 7/7、npm run test:wordbooks 及基线以来的 git diff --check。已确认版本、锁文件、全局样式、公开资源、README 和 PLAN 均未改。

- 41942 与 API 临时端口 64685 均已停止，无后台测试或编译。工作树仍挂接聊天。保留 /tmp/lexi-word-collection.rV1ssk 下的 database、日志和 guest-*.png 截图，仅供本机临时检查。正式库和正式备份未操作。3000 和 41932 保持初始监听进程。主目录两份 CSV 与 tests/integration-browser.mjs 的 SHA-256 和开始时一致，暂存区空。参考目录 ddeda05 保持干净。
- 窗口 B 本轮已完成，提交本节后停止开发写入。收尾检查时轮数本地记录估计 54，未触发 80 预警。没有执行压缩。只在本地保存，无合并、推送、版本更改或发布。
- 在已打开页面断网暂存，重新联网或重开在线页面由原账号补传。独立离线练习页未加入生词本，断网冷启动 /collection 不在本次范围。手机仅浏览器视口和触屏模拟，未验真实设备、Safari 或公网。跨设备先后以客户端时间为准，有时钟偏差时可能与实际操作顺序不同。请求上限和时钟校验沿用基线。

### 协调接入

`components/word-collection/controls.tsx` 提供可单独放置的两个客户端控件。由父组件读取当前进度和账号，传入可见词条，避免为每一行重复订阅进度。仅对在用词条渲染，加载中或过期时禁用。示例适用于已经引入并调用 useStoredProgress 和 useAccountSync 的父组件。

```tsx
import { FavoriteButton, FamiliarityPicker } from "@/components/word-collection/controls";

const props = {
  word,
  ownerId: sync.account?.id ?? null,
  entry: progress.wordCollection?.[word.id],
  disabled: sync.phase === "loading" || sync.phase === "expired",
};
return <><FavoriteButton {...props} /><FamiliarityPicker {...props} /></>;
```

- `favorite.value` 是布尔值，`familiarity.value` 是 unmarked、known、unsure 或 unknown。缺失默认未收藏、未标记。生成的操作为 `{id, at, timezone, type: "word-collection", wordId, field, value}`。用户取消收藏后仍可在“全部词条”看自评。归档和取消记录均保留在个人 JSON。导出仍为 schemaVersion 1 的 progress v2。
- 协调窗口统一接入主导航、学习室及详情。合并 D 时注意 study-engine、sync-types、sync-engine、account-sync、server/validation、server/database 和可能的注册带入路径。合并可选字段、队列白名单、校验和事务分支，避免整文件替换。交叉验证两边各改一个字段，叠加旧客户端答题和离线重传，再比对 JSON。大容量带入中第二个 import 只携带生词本和空的默认进度，合并不得清空 D 或既有历史。
- 独立复验用锁定依赖和独立 .next。先检查端口，换端口时同步调整两项 origin。按 [基线浏览器复验](integration.md#复验方法) 设置 LEXI_PWA_PLAYWRIGHT、LEXI_PWA_CHROME，使用临时目录和账号。启动服务的终端与运行浏览器的终端使用相同环境变量。

```sh
export B_ROOT="$(mktemp -d /tmp/lexi-word-collection.XXXXXX)"
export LEXI_DATA_DIR="$B_ROOT/database"
export LEXI_APP_ORIGIN=http://127.0.0.1:41942
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN"
npm ci --no-fund --no-audit
node --experimental-default-type=module --experimental-strip-types --test tests/word-collection*.test.ts
npm test
npm run lint
npm run build
TMPDIR="$B_ROOT" npm run test:api
npm run test:wordbooks
npm run start -- --hostname 127.0.0.1 --port 41942
```

第二个终端在服务就绪后顺序运行以下脚本，结束后停止自己的临时服务。

```sh
node tests/word-collection-browser.mjs
node tests/study-framework-browser.mjs
node tests/offline-study-browser.mjs
node tests/offline-export-browser.mjs
```
