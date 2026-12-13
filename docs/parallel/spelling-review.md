# spelling-review · 按最近拼写结果分组重练

## 初始化记录

- 聊天：`01a26f99-4e13-7461-a4fc-7b54a583b8a2`
- 项目：词舟英语学习网站 0.11.0，窗口 A
- 工作树：`/Users/lanmao/.codex/worktrees/spelling-review/lexi-study`
- 分支：`codex/spelling-review`
- 固定基线：`85511c9620d9dae5a38ae8c0109ec16538c33c7f`
- 临时根：`/tmp/lexi-spelling-review.GyLY5A`
- 临时数据目录：`/tmp/lexi-spelling-review.GyLY5A/database`
- 预览端口：`41981`，只绑定 `127.0.0.1`
- `LEXI_APP_ORIGIN` 与 `LEXI_PWA_ORIGIN`：`http://127.0.0.1:41981`
- 预览隔离：`LEXI_ISOLATED_PREVIEW=1`
- 阶段　已完成本机验收，交接提交后停止开发写入，等待总协调窗口独立审查。





## 开工现场

已从主仓库创建新 worktree，HEAD 与分支起点均精确匹配基线，初始状态干净。任务附件核对为空。当前聊天列表中 A–D 为本轮启动的独立任务窗口，未发现另一个 spelling-review 工作树、分支或报告。41981–41985 均无监听进程。未触碰主目录与其他工作树。

主目录已有修改 `public/wordbooks/daily-life-50.csv`、`public/wordbooks/study-campus-50.csv` 和未跟踪文件 `tests/integration-browser.mjs` 保持原位，其只读 SHA-256 如下：

| 文件 | SHA-256 |
|---|---|
| `public/wordbooks/daily-life-50.csv` | `86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6` |
| `public/wordbooks/study-campus-50.csv` | `a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d` |
| `tests/integration-browser.mjs` | `4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200` |

检查时保留了已有 `127.0.0.1:41965`（PID 87111）、`127.0.0.1:41945`（PID 71432）和主目录开发服务 `127.0.0.1:3000`（PID 44271）。本任务不使用这些服务或其构建目录。

## 目标与范围

在拼写记录中增加基于已保存 `lastOutcome`、`lastRetry`、`lastAt` 的分组练习。支持按最近一次拼错、提示后纠正、主动揭晓、拼错后揭晓筛选，可缩小至一本词书并选择本轮题量。保留原有一键重练。展示分组含义、分母、当前可练数及无结果空状态，不推断原始输入、错误原因或每日正确率。

沿用 `RecallPractice` 的 `initialRetry` 和拼写记录开关。关闭开关不落成绩，开启时仅按既有协议记录重练。不得增加原始输入记录，不修改正式选择题记录、每日目标、复习排期、统计首页和周报入口。归档只保留历史；退出、会话过期或换号时清理旧练习内容。换句只用当前版本可匹配的句子。

主改范围为 `components/spelling-records.tsx`、对应 CSS Module、`components/spelling-review/`、`lib/spelling-review.ts`、`tests/spelling-review.test.ts` 和 `tests/spelling-review-browser.mjs`。统计入口、公共导航、首页及周报由协调窗口处理。

## 验收计划

1. 复测 0.10.0 原有“重练未独立拼对的词”和累计拼写统计，记录基线行为。
2. 固定样例覆盖四种最近拼写结果、分母、实际可练数量、筛选与空状态，运行新增专项单测。
3. 隔离 Chrome 用合成数据与临时账号验证重练前后服务端进度、导出和断网队列。覆盖同形词、多书、关闭拼写记录、重复点击及新旧账号切换。
4. 在 320、390、1280px 检查页面和操作，覆盖键盘及触控。
5. 执行 `npm test`、`npm run lint`、`npm run build`、`npm run test:api`、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、本任务专项，以及 `study-planner`、`study-reports`、`integration-v010` 浏览器回归。记录失败、重试和实际边界，不把未跑项目描述为通过。

浏览器依赖按提示词使用 `/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright` 与 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。所有数据库、账号和构建均位于本任务临时根或独立 worktree。本任务不读取、写入或备份正式数据库，不改主目录或其他窗口文件，不合并、不推送、不发布。

## 恢复方法

中断后先确认本聊天已停止写入，再复用本 worktree、分支和临时根。核对 `git status -sb -uall`、HEAD、暂存区、未暂存及未跟踪文件、任务报告、HANDOFF、41981 监听和临时库。保留所有现场，不使用 `reset`、`clean`、强制检出或删除工作树。若阶段未完成，明确标记 WIP 后继续。最终提交后停止开发写入，交由总协调窗口独立审查。

## 阶段记录

### 初始化、锁定依赖与原行为复测 · 已完成

- 已读取 0.11.0 完整窗口 A 提示词、主目录和参考目录交接资料及 0.10.0 完整验收段。
- 已检查本地轮数，开工时估计为 1 次，低于 80 次预警。该值为本地估计，未验证服务端计数。
- 已建立 worktree、分支和临时数据库目录并挂接到本聊天。初始化文件提交为 `12552914474ef038bca54baa884f5bb9812d153e`。
- `npm ci --offline --no-audit --no-fund` 完成，安装 357 个锁定依赖。npm 对 Next ESLint 插件与 ESLint 10 的 peer dependency 给出覆盖警告，安装退出成功，未改 package 或锁文件。
- 在产品代码变更前复跑现有拼写进度与学习计划单测：`tests/spelling-progress.test.ts`、`tests/study-planner.test.ts`，**11/11 通过**。
- 基线复核确认 `lastOutcome` 有 correct、wrong、corrected、shown、shownAfterWrong 五种；`lastRetry` 标记最近结果是否发生于重练。现有一键入口取最近结果非 correct 且仍可见的词，点击后通过 `RecallPractice initialRetry` 练习。
- `catalogWords` 与多本词书的 `wordIds` 说明同一内置词 ID 可能出现在多本书中。新词书筛选需按书的 ID 集合限制，并保持当前可见性。
- 已读取 Next 16.5.1 的 Server/Client Components、`use client` 与 CSS Modules 文档。交互式筛选留在 Client Component，沿用现有 CSS Module。
- 尚未修改产品代码。下一步实现纯函数分组、词书与题量筛选，并覆盖分母、状态、可见性、同形词与数量边界。

### 分组、题量与账号边界

- 初始化 1255291，锁定安装 75995a0，原行为单测 106d3f1。产品改动前原单测 11/11 和源码核对完成。初稿落盘后，从固定基线单独 git archive 到临时根 baseline，离线安装、生产构建并在 41981 复验原 study-planner 浏览器脚本，未用初稿。Chrome 159.0.8154.59 验证 50% 首答、原一键 1 词、断网 7 笔、导出和切换账号通过。原服务已停，证据见 logs/baseline-* 和 baseline-shots。主站及旧版服务未动。
- 分组只看可见词条的 lastOutcome，lastRetry 区分重练，lastAt 倒序、同时间用 ID 排序。分母含当前所选词书内最近独立拼对的词，按有记录的可见 ID 去重。多个版本同形词按不同 ID 单独保留。筛书只按当前成员关系，不反推作答来源。首次拼错指该次还没有后续纠正或揭晓记录。独立拼对退出四组，累计值仍含归档。揭晓合计沿用既有算法，包括首轮直接揭晓和拼错后揭晓。
- 分组题量沿用专项习惯，默认 10，限定 1–100，实际取组内词数与题量较小值。原一键入口仍取全部可见未独立拼对词。固定本轮 ID，复用 RecallPractice initialRetry 与原开关。中途归档导致本轮有词不可见时结束整轮，所选书失效不会自动转全部。退出、账号或共享访问标记失效时卸载本轮。无任何记录时保留原开关和入门提示，有历史但分组为空时按原因提示。
- 初测合跑 7/8，四级实际含 allocate、retain 和 glimpse，修正预期并补考研交集。首次 tsc 缺少路由声明，next typegen 后解决。接入草稿的效果中同步清理状态触发 ESLint，改为渲染前校验和清理，未屏蔽规则。修正输入框焦点类型后 tsc --noEmit、相关 ESLint、专项 7/7、连同原拼写和填空 14/14 通过。轮数检查依次估计 16、29、42。待生产构建、全套检查及专项 Chrome。

### 首轮生产检查

功能提交 d2bdc49b29634f7b8d0d5435535a9bc066e32063。工作树独立构建 rLPrpy_hcw-eMzqdUc5zN。npm test 164/164，lint、build（类型和 51/51）、test:api（58291，全新临时库与其备份）、test:wordbooks、test:content、test:quality 均通过。日志在临时根 first-checks。校验三册 150 词、300 语境和 11 道候选，旧检查仍按 250 语境。无正式数据变更。下一步先以该构建在 41981 串行复跑原三套，再跑新增专项。

### 原浏览器通过，新增触控检查待修复（WIP）

9ba1c32 后以原构建串行运行 study-planner、study-reports、integration-v010 均通过。各套运行后对 public 下 sw.js、offline-store.js、offline-study.js、offline.html 核对 SHA-256 共 12 项一致，临时服务已停止。新增 tests/spelling-review-browser.mjs 使用合成数据、两个 Chrome 上下文及另一标签页，单独 ESLint 通过。首测 browser-1 和带尺寸日志复测 browser-2 均停在 320px 的重练卡。检查拼写、显示答案实测 42px，低于本专项选取的 44px，保留失败截图和日志。后续队列与账号断言尚未执行。下一步仅调整本区局部 CSS 并复跑。

### 触控修复和专项浏览器通过

7be8ae0 中首次触控失败源于共用卡片的 42px 样式优先级。本树只在拼写记录下让重练表单按钮和开关标签最小高度为 44px，未更改共用卡片。停服后重新构建，browser-3 专项和四文件哈希均通过，服务已停。查看了实际窄屏、桌面、空组、长书名、归档和填空截图。
- 临时账号 9 词有记录，四组分别为 3/9、2/9、2/9、1/9，另 1 词独立拼对。共用 ID、不同书的同形词、书筛选和旧一键 8 词、题量合法性与实际不足、键盘回车与空格、双击和触摸通过。职场 reception 切换补句与原句，另一同形词只有本书原句。
- 关闭记录时服务端 revision 22 不变，待传为空，无成绩请求。开启只加 1 至 23。离线 9 条均为原拼写重练事件，联网到 32，重放不增加。4 次下载比对账号、进度、修订号一致。核对正式答题、错词、收藏、计划、活动、目标、排期和首答字段不变，检查浏览器存储、请求和下载未出现测试输入。跨页归档、恢复、导航离开、撤销会话后另一页无法联网、登录旧账号、退出和新账号均通过。下一步用固定版本复验。

### 最近组名与新账号空状态（WIP）

- `421e9d4` 之后的未提交改动把“首次拼错”改为“最近一次拼错”，让无历史记录的账号也能看到四个零计数组，并调整浏览器专项以覆盖新账号空状态及筛书后结束重练的筛选保留。
- 当前生产构建失败，记录在 `/tmp/lexi-spelling-review.GyLY5A/logs/empty-state-build`。`components/spelling-records.tsx` 将 `spellingReview()` 返回值解构为 `history`、`visible`、`missed` 与 `review`，随后只将删去前三项的 `review` 传给 `SpellingReviewControls`；该组件现接收完整返回类型，TypeScript 因 `visible`、`history`、`missed` 缺失而拒绝构建。下一步保留完整对象，再从对象读取展示所需字段。
- 最近组名、新账号空状态和这一版专项改动均未通过新的生产构建和浏览器验收。此前一轮浏览器曾使用旧 `.next`，其组名断言失败不能视为源码验收。本轮修复后须停服再构建，确认新构建 ID，再启动 41981 重跑专项并检查四份公开 Service Worker 文件哈希。当前 41981 未监听，数据库仍位于本任务临时根。
- 工作树在 `421e9d42cd7b9c3ba10cf582d3f3981a263291da` 有四个未提交文件，暂存区为空，`git diff --check` 通过。轮数检查为本地日志估计 2 次，未验证服务端计数。下一步先提交本节与 HANDOFF 的 WIP 记录，再修复类型错误并继续完整验收。

### 修复控件 props 类型并通过定向检查（WIP）

- 在 `components/spelling-records.tsx` 保留 `spellingReview()` 的完整返回对象，再从它读取 `history`、`visible` 和 `missed`，因此传给 `SpellingReviewControls` 的对象仍包含完整结果字段。
- 按已安装 Next.js 16.5.1 文档要求先检查了客户端组件、CSS Modules 与交互式应用相关指南。`npx next typegen`、`npx tsc --noEmit`、四个改动文件的 ESLint，以及拼写进度、分组重练与填空专项单测通过。定向测试为 **11/11**。首次运行有 Node 对未标记 ES module 的提示，不影响结果。`git diff --check` 通过。
- 生产构建、全集单测、通用命令、API/内容检查和隔离浏览器回归尚未运行或复验。41981 当前空闲；下一步提交此次修复检查点，再在本树停服务状态下生产构建，确认构建标识后重新启动隔离预览执行最新版浏览器专项与三套旧回归。

### 最新构建浏览器复验（WIP）

- 修复后的干净本树生产构建 ID 为 `MHzmrBN8coE6VKAfQUpHr`。`npm test` **164/164**、lint、build、`test:api`、`test:wordbooks`、`test:content`、`test:quality` 均通过。日志在 `/tmp/lexi-spelling-review.GyLY5A/final-checks/`。
- 首次浏览器尝试使用 shell 后台启动服务，执行环境回收了子进程；五套脚本因此遇到连接拒绝，该次不作为验收。改用持续前台会话托管后，端口 `127.0.0.1:41981` 持续可用。同一 Chrome 159 构建下 `study-planner`、`study-reports`、`integration-v010` 均通过，四个公开 SW/离线资源文件前后 SHA-256 均未变化。
- 新版 `spelling-review` 在新账号零记录、分组、词书过滤、题量、触控与关闭记录阶段通过。接着在 CET4 筛选下完成一次离线重练后，测试在 `expectGroups` 把 CET4 的分母 `3` 错写成 `4` 而失败；实际可见显示为拼错组 `1/3`。该筛选在重练后按预期保留，固定样例 CET4 含三个有拼写记录词条，因此这是专项断言与筛选范围不一致，须调整为按该书的三个记录词检查四组，再重跑整套专项。
- 持续预览当前仍运行于 41981，PID 由 `lsof -nP -iTCP:41981 -sTCP:LISTEN` 核对为 691。测试数据仍在本任务临时库，专项截图与日志在 `/tmp/lexi-spelling-review.GyLY5A/browser-final/`。接下来仅修改专项预期，不构建；用同一生产构建重新跑专项并核对截图和资源哈希，完成后停止本任务预览。

### 离线专项后续组队流程修正（WIP）

- CET4 分母改为 3 后，首段通过，但第二处再次证明脚本已消耗该书唯一的“提示后纠正”词，随后错误地从空组读取题量字段。失败日志仍是 `/tmp/lexi-spelling-review.GyLY5A/browser-final/spelling-review-retry.log`。
- 调整专项的离线步骤为：CET4 拼错组练 retain 并纠正；CET6 拼错后揭晓组练 deliberate；CET4 纠正组对 retain 主动揭晓；CET4 主动揭晓组按两题重练 retain 与 glimpse；CET6 纠正组对 resilient 拼错后返回；最后 CET4 余下的 allocate 拼错并揭晓。目标仍是恰好 9 笔仅含原协议字段的离线重练事件，并维持原题库、正式作答、计划与排期不变。
- 预计全范围归档前分组为 [2,1,1,1]/9；归档工作室词书后为 [2,0,0,1]/7。须以专项实际结果为准。当前只改专项脚本，产品代码不变；41981 的持续会话仍在运行，下一步重跑脚本，若断言再失败则保留日志、重新核对实际样例后续改。

### 最终验收与独立审查交接 · 2026-12-13

- **完成状态**：分组重练、空状态、触控调整及专项测试通过。修正 `components/spelling-records.tsx` 对完整 review 结果的传参后生产构建通过。最终专项再次通过，此后无未解决测试失败。任务仍只在本 worktree 和临时根内进行。最终代码、测试、交接文档提交后，窗口停止开发写入，等待总协调独立审查。
- **完整命令**：`npm test` 164/164、`npm run lint`、`npm run build`（51/51 页面）、`npm run test:api`、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality` 均通过。另 `npx next typegen`、`npx tsc --noEmit`、四个改动源码和专项脚本的 ESLint、拼写进度/分组/填空定向单测 11/11 通过。Node 对未声明 package module type 的既有测试文件给出性能提示，不影响检查。详细日志在 `/tmp/lexi-spelling-review.GyLY5A/final-checks/`，构建 ID `MHzmrBN8coE6VKAfQUpHr`。
- **Chrome 159.0.8154.59 浏览器验收**：最新版 `spelling-review` 专项、`study-planner`、`study-reports` 与 `integration-v010` 均通过。实际检查四组和分母、词书筛选、题量、空组及无记录账号、同形词版本、320/390/1280px、键盘触控、关闭开关不记成绩、开启开关只写原协议的拼写重练、九条断网结果补传、重复提交去重、导出一致、归档/恢复、访问撤销、过期、重新登录、退出和换号隔离。样例 revision 为 22→23→32；重放队列仍为 32。正式选择题、错词、收藏、每日目标、学习计划、活动及排期字段核对未变。首次组名检查曾在错误旧构建运行，不计入通过；后来一轮固定样例分母和空组题量断言经修正，最新版专项完整重跑通过。测试首次后台服务连接失败也已改用持续会话重跑，不作为功能失败。
- **Service Worker 边界**：四项 `public/sw.js`、`public/offline-store.js`、`public/offline-study.js`、`public/offline.html` 的 SHA-256 在浏览器回归前后保持一致。生产构建不需要改这些文件。
- **截图**：保存在 `/tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/`。分组窄屏 [320px](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/groups-320.png>)、标准手机 [390px](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/groups-390.png>)、桌面 [1280px](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/groups-1280.png>)；另有 [空组提示](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/empty-320.png>)、[长书名](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/long-title-320.png>)、[断网队列](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/queued-390.png>)、[归档状态](</tmp/lexi-spelling-review.GyLY5A/browser-final/spelling/archived-390.png>) 与填空页三尺寸截图。日志在同级 `browser-final/`。
- **服务与隔离**：本机预览继续运行于 `http://127.0.0.1:41981/stats#spelling`，仅绑定回环地址，PID 691，构建 ID 如上。使用临时数据 `/tmp/lexi-spelling-review.GyLY5A/database` 和隔离模式。`/stats` HTTP 200。后续若停服，先核对监听 PID 与目录，再在本 worktree 用相同环境变量及 `next start --hostname 127.0.0.1 --port 41981` 恢复；不要原地重建被该服务使用的 `.next`。
- **边界**：账号与词书为合成测试数据，临时目录可能被系统清理；浏览器尺寸和触控为 Chrome 模拟，未验真机、Safari/WKWebView、真实软键盘或正式账号。未读取、写入或备份正式数据库，未改主目录及其他工作树，未改 README/PLAN/依赖/版本/公共导航或 Service Worker，未合并、推送或发布。主目录原有两份 CSV 和 `tests/integration-browser.mjs` 的 SHA-256 与开工记录一致。
- **本地轮数**：最后一次收尾检查为 57 次模型响应本地估计，低于 80 次预警；服务端计数未核验。
- **总协调下一步**：使用本分支 `codex/spelling-review` 最终 HEAD 做独立审阅，核对本报告、完整 diff 和专项证据。可由 `git rev-parse codex/spelling-review` 查询准确 SHA。未经审查不合并或清理本 worktree。

- 第三轮脚本因先在已耗尽的纠正组查找题量输入框而超时，日志 `/tmp/lexi-spelling-review.GyLY5A/browser-final/spelling-review-final.log` 保留。界面在空组隐藏题量表单是预期状态；下一次先点有两词的 CET4 主动揭晓组，再填题量 2。尚未执行该轮之后的队列与隔离断言。
