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
- 阶段　已完成本机验收，交接提交后停止开发写入，等待总协调窗口独立审查。详见[最终验收](#review-final)。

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

浏览器依赖按提示词使用 `/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright` 与 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。浏览器使用本任务临时库和独立工作树的构建。API 脚本另建一次性测试目录。本任务不读取、写入或备份正式数据库，不改主目录或其他窗口文件，不合并、不推送、不发布。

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
- 分组只看可见词条的 lastOutcome，lastRetry 区分重练，lastAt 倒序、同时间用 ID 排序。分母含当前所选词书内最近独立拼对的词，按有记录的可见 ID 去重。多个版本同形词按不同 ID 单独保留。筛书只按当前成员关系，不反推作答来源。“最近一次拼错”指该题首次提交拼错，尚无后续纠正或揭晓记录。独立拼对退出四组，累计值仍含归档。揭晓合计沿用既有算法，包括首轮直接揭晓和拼错后揭晓。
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

### 新账号空状态与专项重试记录

- 在 `421e9d4` 后将第一组名称改为“最近一次拼错”。无记录时显示四组零计数和入门说明。曾在 `browser-4` 等待错误的题量，在 `browser-5` 用旧构建查找新组名，均超时。接着生产构建发现分组控件收到的对象缺少 history、visible、missed，见 `logs/empty-state-build`。在 `acf1335` 记录失败后，`ff3ec33` 改为保留完整结果对象。next typegen、tsc --noEmit、相关 ESLint 和两套拼写测试 11/11 通过。Node 曾提示模块类型，复验用项目的模块和类型剥离参数。
- 首次启动的后台进程在命令结束后退出，四套浏览器脚本连接被拒，zsh 也将四个资源路径当成了一个参数。该轮不计入验收。`browser-final/preview.pid` 和 `preview.log` 对应已退出的 379。改用持续会话和四个独立路径后，三套旧回归通过。
- 专项首先在 CET4 保留筛选后误用了分母 4。该书四个词中只有 allocate、retain 和 glimpse 有记录，retain 纠正后实测四组为 1、1、1、0，分母 3。随后脚本两次在纠正组已空时查找题量，见 `browser-final/spelling-review.log`、`spelling-review-retry.log` 和 `spelling-review-final.log`。这些尝试都尚未执行末尾的新账号检查。
- 调整为先选有两个词的主动揭晓组，再填 2 题。保留 9 条有序事件校验，覆盖 retain 拼错后纠正、deliberate 独立拼对、retain 主动揭晓、retain 与 glimpse 独立拼对、resilient 拼错返回、allocate 拼错后揭晓。完整专项、空账号和换号均通过，见 `browser-final/spelling-review-final2.log`。之后又串行复跑全部四套，结果见下节。

<a id="review-final"></a>

### 最终验收与独立审查交接 · 2026-12-13

**窗口 A 完成本机验收，停止开发写入，等待总协调独立审查。** 应用代码固定于 `ff3ec33382cedae1e0d6645cbd22797136f73916`。包含最终专项的提交为 `2bf620c50452728f2b75cd5aa55a21b967af7f8d`，此后仅交接文档。含本文的完整交付号用 `git rev-parse codex/spelling-review` 核对。相对基线共 9 个文件，含拼写记录组件与样式、分组控件与样式、分组函数、两份新测试、任务报告和本树 HANDOFF。

| 验证 | 实测结果 | 临时根下证据 |
|---|---|---|
| 单测、类型、代码检查 | npm test 164/164，零失败、零跳过。专项单独 7/7，与原拼写进度、语境填空合跑 14/14。typegen、tsc、lint 通过 | `final-checks/`、`recheck/target.log`、`recheck/spelling-unit.log`、`recheck/lint.log` |
| 生产构建与 API | npm run build 51/51，构建 ID `MHzmrBN8coE6VKAfQUpHr`。test:api 通过，脚本使用独立临时库并验证测试备份，60033 已停 | `final-checks/build.log`、`final-checks/api.log` |
| 内容 | test:wordbooks、test:content、test:quality 均通过。三册 150 词、历史 250 句断言、质量校验 300 语境及 11 道待审候选 | `final-checks/` |
| Chrome 159.0.8154.59 | spelling-review、study-planner、study-reports、integration-v010 串行通过。每套之后核对 sw.js、offline-store.js、offline-study.js、offline.html。16/16 项 SHA-256 一致 | `recheck/*.log`、`recheck/*.sha-check` |

- 分母按所选词书中可见且有保存结果的词条 ID 去重，含最近独立拼对者。固定样例初始分母 9，拼错、纠正、主动揭晓、拼错后揭晓为 3、2、2、1，另有 1 词独立拼对。原一键仍练全部 8 词。离线重练后四组为 2、1、1、1，分母 9。归档工作室词书后为 2、0、0、1，分母 7，恢复后回到归档前计数。新账号四组全零，开关默认关闭。筛选不推断原始输入、错误成因或每日正确率。
- 在独立 Chrome 上下文中，关闭记录时无成绩请求和待传，服务端 revision 保持 22。开关开启到 23，9 笔待传均为 `spelling-attempt` 且 `retry: true`。重连到 32，队列清空，重放仍为 32。四次实际下载与服务端快照一致。检查请求、存储和下载未发现测试输入原文。正式选择题、错词、收藏、目标、计划、活动、排期及拼写首答未变。双击、键盘、触控、同形词换句、跨页归档、离开、会话撤销、过期、重新登录、退出与换号均已复验。
- 首次 1280px 截图底部有重复像素。另用临时脚本 `recheck/visual.mjs` 在同一构建关闭 Chrome GPU 加速，等待字体和两帧重绘，确认只有一个可见拼写区，截图前后进度相同。原图和失败日志均保留。请使用 [320px](/tmp/lexi-spelling-review.GyLY5A/recheck/visual/groups-320.png)、[390px](/tmp/lexi-spelling-review.GyLY5A/recheck/visual/groups-390.png)、[1280px](/tmp/lexi-spelling-review.GyLY5A/recheck/visual/groups-1280.png)、[新账号](/tmp/lexi-spelling-review.GyLY5A/recheck/visual/fresh-390.png)、[空组](/tmp/lexi-spelling-review.GyLY5A/recheck/visual/empty-320.png)、[重练](/tmp/lexi-spelling-review.GyLY5A/recheck/visual/context-390.png)、[断网](/tmp/lexi-spelling-review.GyLY5A/recheck/shots/queued-390.png)和[归档](/tmp/lexi-spelling-review.GyLY5A/recheck/shots/archived-390.png)。四组各自选中的截图也在 `recheck/visual/`。

**预览与复验**　保留[本机拼写记录](http://127.0.0.1:41981/stats#spelling)供复查。仅监听 127.0.0.1，PID 691，前台工具会话 33683，/stats 返回 HTTP 200。已核对进程的工作目录和打开的临时库 `/tmp/lexi-spelling-review.GyLY5A/database/lexi.sqlite`。临时浏览器使用独立账号，打开新浏览器上下文时可能只看到空状态。预览运行期间不要在本树重建。协调窗口请另从交付 SHA 导出副本，按原提示独立安装、构建，用新的临时库、空闲回环端口及一致的 APP/PWA origin。启用隔离预览，按上文配置 Chrome 和 Playwright，设置 `LEXI_SPELLING_SHOTS` 指向已建的截图目录，在独立预览就绪后执行下列命令。

```sh
node --experimental-default-type=module --experimental-strip-types --test tests/spelling-review.test.ts tests/spelling-progress.test.ts tests/recall.test.ts
for suite in spelling-review study-planner study-reports integration-v010; do
  node --experimental-default-type=module --experimental-strip-types "tests/$suite-browser.mjs" || exit 1
done
```

**验收边界**　仅使用隔离账号与测试数据。手机尺寸和触控由 Chrome 模拟，未测真机、Safari、WKWebView 和真实软键盘。临时库、日志、截图未纳入 Git，可能被系统清理。主目录三项文件哈希与开工一致，原服务保留。未操作或备份正式库，未改其他工作树、公共入口、README、PLAN、依赖、版本、锁文件、旧测试及 SW。未合 main、推送或发布。收尾阶段轮数本地估计 66，低于 80 次预警，未验证服务端计数。统计主页面、周报入口和版本由总协调统一处理。
