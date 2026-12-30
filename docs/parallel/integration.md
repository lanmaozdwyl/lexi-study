# 词舟集成记录


> 当前责任入口（2026-12-29 迁移）：[项目主线](t3-thread://v2/fcca2bda-5b81-4289-96c8-ff104eadceeb/mcp:launch:62ae162091d660408dd8e9a4e35bba0522f9cc5c48a9e90f8f6f4601aab60ad2)。旧窗口已收起，历史责任与证据保留；不再向旧窗口派工。当前仅续作 C4-A-01，随后按 C4-A-01 → F3-X-01 → F4-A-01 串行门槛推进。
<a id="phase4a"></a>
## 2026-12-29 · 阶段 4 A 隔日复习

- **2026-12-30发布事实**：产品候选 `136f417` 已通过独立验收及[CI 52680572659](https://github.com/lanmaozdwyl/lexi-study/actions/runs/52680572659)，按RELEASE-R2上线访客Preview部署 `819b39a3-da12-4c66-b282-9817841b930d`。[公开入口](https://m21-study.cizhou-ag3.pages.dev/app)和[固定部署](https://819b39a3.cizhou-ag3.pages.dev/app)的接口、app/study与31项核心JS/CSS及词书Worker外壳逐字节核对通过；原账号Production仍为 `89acafb4`。
- **本轮公网回路**：Chrome152的390×844日夜视口，Incognito加标签页内合成存储；4候选取3，1独立+1本地提示+1自评=1/3、每词仅记1次，随后1词=1/1、0词隐藏；双击未重记，结算自测前后正式进度SHA一致。一次后台RSC预取连接关闭后原URL重试200且哈希匹配，保留此网络记录和CSS预载警告；无应用运行时错误或未恢复资源故障。原浏览器存储未改，测试标签页关闭。只构造昨日时间戳，未改浏览器时钟；实体机、真人、真实隔日留存与真实AI未测。
- **回退与保护证据**：候选941项；精确67e084e历史源码重建完整942项回退包已由总控R2核准（659项固定资源和Worker一致，额外CSS分块保留），本轮未触发回退。包、8张截图、网络/进度SHA和集成树原增量备份位于本机 `data/phase4a-20261229.LZTG1rAo/release/`，详细见[交付记录](phase4-c4-a01.md)。后续项目仍由总控编号派工。

- **接续候选**：项目主线已增量补齐学习页、深潜偏好隔离、小舟辅助计分和首答结算。隔离副本572/572、类型/lint、双时区10+10项、Worker/PostgreSQL、Next55页/访客45页通过；共享浏览器合成数据的日夜390窄屏、3词混合结果1/3、单词1/1、连点、结算自测与重入通过。详见[候选回执](phase4-c4-a01.md)。候选完成不代表独立验收或上线；F3-X-01/F4-A-01未启动。


- **负责人和范围**　Mac 集成窗口，主仓 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`，`main@67e084e`。改动限首页、学习队列和本轮结果、相关测试与交接。仅更新 `m21-study` 访客预览，保留原账号站及集成工作树未暂存的两份文档。
- **规则**　从原跨书到期批次按顺序选出上次作答早于本地今天且仍待巩固的最多三个不同词。保留批次上限、排期和首答写入规则，提示、自评和重测不计入首次独立答对。
- **起始现场（历史）**　主仓、集成与两条远端分支起点为 `67e084e`，基线访客站 `9f757c28`、账号站 `89acafb4`；后续发布事实及证据以上方2026-12-30条目为准。

<a id="design13"></a>
## 2026-12-29 · 设计 13 交互验收

- **负责人及范围**　Mac 集成窗口，主仓 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 的 `main`，起点 `095ee73`。范围为 12 个组件和样式文件、3 个学习模块、17 个测试文件及两份交接记录。首页按目标和实际进度提示下一步，移出计划先确认，本轮结果按词给出后续练习。
- **接入核对**　只使用 SHA-256 为 `7488f607a8c745cd8da4623c64e58084a4c883da18840f933f0a4e18f87d25b6` 的独立补丁。与 `e29f532` 的完整差异逐字节一致，32 个文件的应用后 SHA-256 全部匹配，未合并设计分支。集成目录原有两份文档增量独立保留。
- **本地门禁**　类型检查、零警告 lint、单测 567/567、Pages 访客与本地 PostgreSQL 两组通过。隔离构建 Next 55 页、访客 45 页，最大客户端 JS 分别为 297,273 与 301,000 字节。访客包 941 个文件，无账号离线包，Worker 禁用数据库和写入。
- **浏览器验收**　M20、M21、访客及离线重启通过。390 × 844 首页从 0/3 到完成，移出默认聚焦取消，同位置连点未误移出，确认后可撤销。结算区分还需再练、重测改对、自评熟悉，「先练」返回后逐项比对学习记录无变化。离线缓存 v8、BYOK 默认 session、深潜答前提示保护、character 三行 6px 间距已复核。以上均为浏览器测试，未新增真机结论。
- **发布顺序与取证**　核对原有未暂存增量后将 `codex/integration-v0.18` 快进到同一提交，分别推送两分支。以 `main` 对应提交的 CI 全绿为发布条件，只更新 `m21-study`，复核公网访客回路及账号站 `89acafb4`。实际提交、运行号、部署号和截图按阶段记录在主仓本机 `data/design13-live-20261229.C2jSUDnY/`，不随站点上传。

<a id="ci-main"></a>
## 2026-12-29 · 主分支合入与持续集成

- **负责人及范围**　Mac 集成窗口，从 `codex/integration-v0.18` 的 `b7e3a21` 接续，目标为 `main` 的 `721b798`。本次只涉及[自动检查](../../.github/workflows/ci.yml)、集成记录和[交接历史](../../HANDOFF.md)，保留原有产品代码与两站部署。
- **现场保护**　主仓的 3 个已修改文件、1 个未跟踪测试和集成工作树的 2 份文档增量已各自打包。两处 `data/backups/stage3-main-ci-20261229.6Lri5euh/` 都有完整副本，原文件归档和基于各自起点的补丁均已独立还原并逐字节比对。两份旧文档增量不参与合并。
- **检查范围**　推送到 `main`、`codex/integration-v0.18` 或提交拉取请求时，使用 Node 22 安装锁定依赖，依次生成 Next 路由类型、检查 TypeScript、执行零警告 lint、单测、Worker 测试和访客构建。只读检出，不保留 Git 凭据。构建只用隐私页已公开的联系地址，无上传或部署步骤。
- **合入前验证**　从集成基线导出的干净目录按上述顺序全部通过，单测 561/561，访客静态页 45/45。合并预演只在 `HANDOFF.md` 发生冲突。主仓复验后再同步远端，线上结果以[该分支的 CI 记录](https://github.com/lanmaozdwyl/lexi-study/actions/workflows/ci.yml?query=branch%3Amain)为准。

<a id="cp22"></a>
## 2026-12-29 · C-P2-2 词书与词典按需加载

**负责人和范围**　词舟集成窗口，`codex/integration-v0.18`，基线 `42e381f`。工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。仅发布 `m21-study` 访客预览。主分支、账号站及其数据库配置保持不变。

- [构建脚本](../../scripts/prepare-study.mts)按现有词典编号生成 256 份补充语料和 8 册题卡。开发和生产构建自动执行，更新语料后可运行 `npm run prepare:study`。生成目录 `public/study-v1/` 不入库。浏览器按需取用，Node 仍直接读原始资料。[普通练习](../../components/study-room.tsx)进入深潜时才加载研习界面。差集练习只对首次作答检查未学额度，巩固不重复计数。
- [离线准备](../../lib/offline-material.ts)只在账号版主动下载约 58 MB 公共资料。33 个文件校验成功才写入新目录，失败可续传。已有副本可点“补齐离线资料”，无需移除副本。[v8 页面](../../public/sw.js)只读取本机公开资料，查词、小舟、深潜与巩固共用现有逻辑。离线深潜使用本机判题，拓展练习不产生待传答案。访客版维持本浏览器保存和原断网提示。
- [账号同步](../../lib/account-sync.ts)在收到 503 后保留本机学习空间与待传队列，自动重试至少间隔 30 秒，也可手动重连。访客版不轮询账号。服务故障保护已在隔离环境验证，未对原账号生产站进行修复或发布。

**验收和后续**　工作树 561 项单测、类型检查、零警告 Lint、两组 Worker 测试、隔离 Next 55 页与 Pages 访客 45 页通过。与基线逐项核对 38,846 张卡片、43,823 个词条和对应课程（含 103 课精编内容）、87,646 次巩固选句。最大访客脚本由 3,309,238 字节降至约 301 KB。[旧版升级](../../tests/pwa-browser.mjs)分别从 v4、v5、v6、v7 验证副本、位置、答案和导入草稿。[断网冷启](../../tests/offline-material-browser.mjs)、[503 降级与重连](../../tests/account-outage-browser.mjs)及差集练习通过。测试采用独立桌面 Chrome 配合移动视口。实体设备和真实移动网络仍需另验。

从本次提交导出发布副本，复核后只推送集成分支。部署记录和公网耗时以本机 `data/m21-split-20261229.NfZRC9Wj/验收索引.md` 为准。检查新版本时在 [访客工作台](https://m21-study.cizhou-ag3.pages.dev/app)进入首题，再打开 [character 深潜课](https://m21-study.cizhou-ag3.pages.dev/study/dict-character?track=ai)复核 `tore` 与 `rewound`。

<a id="m2-018"></a>
## 0.18.0 · M2 试用前验收 · 2026-12-16

<a id="m21-phase1"></a>
### 2026-12-28 至 29 日 · 第一阶段缺陷复核

Mac 集成窗口在 `codex/integration-v0.18`（`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`）接续 `fa5ec4f`。开工核对 Git、交接、已有部署记录及设计 12 样式。原有未暂存的 AGENTS 26 行、HANDOFF 30 行增量独立保留，暂存区为空。范围限账号站 503 只读排查、密钥与深潜学习隔离、陪练、成句间距、朗读及相关验证。只在本地保存，不发布。

#### C-P0-1 · 账号站健康检查

- **站点**　12 月 29 日 05:09、08:02、08:52 UTC 复测，账号站 `/app` 和匿名 `/api/account` 返回 200，`/api/health` 返回 503。访客站返回 200 和 `database=disabled`，没有访问账号库。生产部署仍为 `89acafb4`（`5cc1274`），访客预览为 `931e1961`（`6fc1962`）。08:52 另查生产部署的固定地址，三项状态与账号站一致。
- **调用链**　[Worker](../../cloud/api.ts) 的匿名账号读取无需查库。健康检查会核对四项绑定，再调用 `lexi_pages` 的 `health` 分支，超时上限为 10 秒，异常统一返回 503。[数据库函数](../../cloud/supabase.sql) 先验证调用方，再只读查询一行。上述两份文件从生产基线到本轮无改动。生产能核实四个绑定名称存在，不能由此确认其值与本机一致。
- **已定位的故障**　本机历史绑定格式通过，曾有成功记录。用该地址直连健康 RPC 和无需凭据的认证服务健康接口，两次均在 TLS 握手完成前超时（8 秒，curl 28），同机访问供应商状态站成功。08:02 和 08:52 UTC，Cloudflare 与 Google 公共解析器对该项目域名的 A、AAAA 查询均返回 `NXDOMAIN`，无地址记录，均带 `supabase.co` 的 SOA。同轮对照查询 `supabase.co` 的 A 记录均成功。本机解析器对可达站点也返回非公网地址，单凭其 TCP 连接不能判断源站可达。
- **证据边界**　所测项目域名在公共 DNS 层无法解析。无法从这个结果判断项目是否暂停、引用是否有误，或生产是否还另有绑定问题。没有收到数据库鉴权或 SQL 错误。参见 [Supabase 域名排障](https://supabase.com/kb/troubleshooting/nxdomain-error-connecting-to-a-supabase-project)和[项目暂停与恢复](https://supabase.com/docs/guides/platform/free-project-pausing)。
- **最小恢复步骤**　具备项目只读权限后，先核对原项目标识、状态和生产绑定来源。若确为暂停，取得恢复授权后只恢复原项目。若仍为活动状态且域名一致，向供应商提供脱敏时间和解析结果。若项目缺失或标识不符，先核实原项目和备份来源。恢复后依次确认 DNS、TLS、账号站健康检查 200 且 `database=ok`，再执行 `npm run check:public -- https://cizhou-ag3.pages.dev`。账号登录、同步和导出另行验收。本轮未恢复、重建或改写线上项目，未更换任何凭据。

#### 账号切换、陪练与成句

- **C-P1-1**　研习页和 AI 私教默认使用当前标签页会话。手动记住在设备上的配置也标记归属。确认退出或切换账号后清除密钥，其他标签页丢弃自己的旧会话副本。退出失败保留原会话，旧草稿不能保存到新账号。原账号站不启用无归属的旧密钥，需重新填写。
- **C-P1-2**　译文批改后、对答选对后、成句核对通过后、自由造句收到批改后才解除对应限制。跳过后回顾仍按各题实际状态判断。作答前小舟只给本地思路，不能通过索取译文、查另一个词或询问模型获取答案。重试收回答案，离开课程清理上下文。
- **C-P1-3**　手札、错题和能力统计分开保存为 `lexi-ai-course-v1:guest` 和 `lexi-ai-course-v1:account:<id>`。切换时重置缓存和研习界面，过期、账号标记不符或写入归属未确认时暂停读写。原全局键保留，混合站点不自动认领。仅独立访客版在新键不存在时读取旧访客记录，首次更新写入新键。没有修改云表。
- **跨标签页实测**　隔离的本机 Next 应用和 SQLite，Chrome 两个标签页、两个临时账号和访客。拦截模型响应后，甲提交、另一标签退出、乙登录再放行旧响应，三个空间均无串写。重新登录甲只见甲的错题。核验了会话与设备两种存储清理。未请求真实模型。
- **C-P1-4**　按设计 12 的 `compose-gap-6.css` 将 420 像素及以下的成句列间距改为 6 像素，421 像素仍为 8 像素。[复验脚本](../../tests/ai-course-guard-browser.mjs)在同一夜间 `character` 课保留两处错词，对照旧间距与实际样式。测试 359、360、361、390、420、421 像素宽，布局高 711 像素，模拟键盘后可见高 392 像素。各宽度首格有焦点、按钮中心命中、输入框高至少 44 像素，未见文字裁切或横向溢出。

| 360 像素夜间成句 | 旧 8 像素行数 | 新 6 像素行数 | 核对按钮底边距可视区底部 |
| --- | ---: | ---: | ---: |
| Chrome 159 | 4 | 3 | 8.14 像素 |
| WebKit 26.5 | 3 | 3 | 8.14 像素 |
| Firefox 153 | 3 | 3 | 8.10 像素 |

#### C-P2-1 · 首次朗读

首次语音列表为空时订阅 `voiceschanged`，订阅后立即复查，最长等待 1.5 秒并在超时前复查一次。只选本机英语语音，显式选择的语音不可用时不替换成远程语音。选声、取消、换词、页面隐藏或等待失败会清除等待监听。深潜词头同步传入词条标识和音标。模拟延迟就绪后，`record` 的名词音标和本地音色匹配已核对的读音提示，重复事件只播放一次。查词取消后音色到达不会补播。

#### 本地验收与交接 · 2026-12-29

账号、手札与陪练 `1ec7b03`，窄屏成句 `e7df6b3`，延迟朗读 `2263026`。隔离副本与集成工作树的 25 个代码及测试文件逐个核对 SHA-256 一致。两个目录各自按下表顺序执行。

| 命令 | 两次结果 | 退出码 |
| --- | --- | ---: |
| `npm test` | 每次 557/557，失败、跳过、取消均为 0 | 0 |
| `npm run test:pages` | 访客 Worker、账号 Worker 与本地 PostgreSQL 两组检查均通过 | 0 |
| `npx tsc --noEmit --incremental false` | 无类型错误 | 0 |
| `npm run lint -- --max-warnings=0` | 无错误或警告 | 0 |

- **补充验收**　离线、PWA、听写和朗读专项 47/47。隔离的 Next 构建预渲染 55/55 页，`npm run test:api` 与 `npm run test:ai` 均返回 0。Chrome 的普通学习、深潜、输入法组合事件、读音和提示回归通过。Chrome、WebKit、Firefox 各自完成日夜两套阅读流程。构建时 Next 检出嵌套副本的两份锁文件，选用了集成目录作为工作区根目录。没有改动原构建或配置。
- **本机证据**　Git 忽略目录 `data/phase1-1228.F3rqRkA6/` 下，`diag/confirmation.log`、`diag/recheck.log` 为脱敏诊断，`log/worktree-*` 与 `log/candidate-*` 为验收日志及退出码，`log/cross4.log`、`log/delayed3.log` 为切换账号和延迟选声检查。三套截图及逐项测量在 `shots/guard-chrome/`、`shots/guard-webkit/`、`shots/guard-firefox/`，对照图 `character-8px-control.png` 和修复图 `character-6px.png` 均附可视区裁图。
- **下一步**　提交总控复核本地差异。账号站需独立确认项目状态。真实手机键盘、安装、断网和语音听感待设备验收。隔离服务已关闭，临时数据库、构建副本与下载的测试引擎已清理。未切换分支、推送或部署。

<a id="m21-github-preview"></a>
### 2026-12-28 · GitHub 同步与访客版公网验收

Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。[网站提交](https://github.com/lanmaozdwyl/lexi-study/commit/6fc1962449d7a5268bd3876e792ee9ca6947d41e) 已推送并核对远端。后续改动限公网检查脚本、测试与交接。公开入口为 [学习工作台](https://m21-study.cizhou-ag3.pages.dev/app) 和 [直接练习](https://m21-study.cizhou-ag3.pages.dev/study)。同一浏览器下也请固定使用此域名，其他域名的学习记录不会自动带入。

- **部署范围**　只上传 `build/pages-guest` 至词舟 Pages 预览分支 `m21-study`。核对 673 个发布文件和新增 Git 对象，未检出本机绑定值、邀请码或私有数据文件。预览部署 `931e1961` 的源版本为 `6fc1962`。原生产部署仍为 `89acafb4`（`5cc1274`）。未改变 GitHub 默认分支或 main，未上传数据库。
- **公网验证**　17 个页面与文件和本地访客包逐字节一致，另两项接口确认为访客模式。执行 `npm run check:public -- https://m21-study.cizhou-ag3.pages.dev --guest` 通过。独立 Chrome 在 390 × 844 视口打开公网首页并点击开始，显示第一题。访客页无注册表单，查 `rewound` 命中 `rewind`，答题后再次进入工作台，`allocate` 计一次。只允许同源 GET 和 HEAD，无账号试写。
- **回归与依赖**　`npm test` 541/541，包含两种站点类型不能混用的检查。普通 Pages 演练包 45 页，保留账号、原离线脚本和数据库入口。原内测站 `/api/health` 在发布前后均返回 503，直连只读健康接口超时，原因待查。未恢复或更换数据库。证据留在本机 `data/m21-websync-20261228-191717/`，真实手机、安装、音频与目标网络另验。

<a id="m21-guest-build"></a>
### 2026-12-28 · M21 访客版构建

Mac 集成窗口在 `codex/integration-v0.18`（`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`）核对本地工作树和 GitHub 版本，按用户要求将集成分支从 `e43e192` 快进至 `508b64e`。两个原有未提交文档增量独立保留。原内测站静态页面可访问，发布前两次 `/api/health` 返回 503，未修改生产配置或数据库。

**范围与验证**　新增[独立访客构建](../../cloud/README.md#访客预览)，页面标明进度只存在当前浏览器，不展示账号表单。访客 Worker 只提供匿名状态和访客健康检查，拒绝账号写入、同步和导出。账号版与访客版共用静态资源路由，数据库实现不变。

- 隔离副本运行 `npm test` 539/539、`npm run test:pages` 两套 Worker 和本地 PostgreSQL、`npm run build` 55 页、`npm run build:pages -- --guest` 45 页均通过。新副本首次直接检查类型时缺少 Next 路由类型，运行 Next 构建生成类型后 `tsc --noEmit --incremental false` 与 `npm run lint -- --max-warnings=0` 通过。
- `node tests/guest-pages-browser.mjs` 在本机 Pages 的独立 Chrome 上下文通过。390 × 844 下看板插图和首题可见，访客说明页无表单，课堂查 `rewound` 命中 `rewind`。答题、模拟断网、恢复后重新打开，`allocate` 记录仍为一次。
- **下一步**　只发布并复验访客预览，核对 GitHub 远端和原站部署。无真实账号、模型、真机或线上数据试写。

<a id="m21-forms-offline"></a>
### 2026-12-28 · 词形朗读与离线学习复核

Mac 集成窗口在 `codex/integration-v0.18`（`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`）从 `6c53042` 开始。开工核对分支、已有交接、暂存区和工作树。原有 `AGENTS.md` 26 行、`HANDOFF.md` 30 行增量单独保留。

**离线复核已完成。** 在独立副本执行 `npm run build`，仅监听 `127.0.0.1:64443`，使用临时库、合成账号和独立浏览器上下文。旧脚本仍在词书页直接找准备按钮，使用已撤下的词书编号，还会进入 404 的 `/study/allocate`。按现有“我的词书 → 离线包管理 → 账号页”流程修正 README 及导出、存储、移动和升级脚本。未改离线运行逻辑。重启打断的检查使用新临时库重新执行。

- `node --experimental-default-type=module --experimental-strip-types --test tests/offline-*.test.ts tests/pwa-foundation.test.ts` 通过 20/20。以下 `tests/*-browser.mjs` 在 Chrome 159 单实例分批执行，批次间使用 `mac-heavy checkpoint`。
- `offline-study`、`mobile-offline` 通过。断网答题后冷开续答，三份副本按实际词条去重为 107 词。双页恢复联网时两条答案一次提交，每条计一次。缺回执重试沿用原操作编号。登录过期、退出和换号时前一账号受保护，切回原账号可恢复原记录。
- `offline-export`、`offline-quota-guard` 通过。导出包含已确认的作答，下载期间新增答案或退出时拦截旧文件。六组只读检查均无请求或越界访问。存储写满、取消移除、单独移除时待传答案均保留。
- `pwa` 分别用模拟的上版 worker 和 `e51d8eb` 的 v4 离线资源升级至 v6。两条待传、已选答案、续答位置及另一页导入草稿保留。恢复后 `allocate` 计一次，`government` 的两次独立作答各计一次。公共缓存仅七项，四个离线资源复核与基线一致。

离线服务已停，64443 端口已释放。本机日志和截图保存在 `data/m21-forms-offline-20261228-054323/`（Git 忽略）。下一步核对 `rewound` 等词形及课堂查词的朗读目标。设备由协调方处理，未验证实体安装、真实断网或人声听感。

<a id="m21-form-playback"></a>
#### 词头、词形与朗读 · 接续 `45e46a2`

Mac 集成窗口沿用上述分支及目录。全局搜索和详情已正确列出 `rewound → rewind（过去式 / 过去分词）`。显示的 `/ˌriːˈwaɪnd/` 属于词头。精读页点单词发送 `rewind`，朗读原句保留 `She rewound the tape.`。没有为词形另造读音。

- `tore` 的新增用例在修复前实际返回两个音标。搜索和点词现复用小舟审校的“撕裂”义与词头读音 `/teə(r)/`。保留小舟的例句筛选，`tear`、`tears` 仍有多义，`torn`、`tearing` 仍走各自词条。
- 深潜研习显示词形说明，朗读时传递词条标识和音标。模拟 Daniel 时，`sown`、`LED`、`Reading` 的本地朗读文本分别为 `sew`、`L E D`、`Redding`，与全局查词一致。页面仍显示原词头，未改变例句、拼写答案和在线请求规则。
- 独立生产构建 `OwtqwcRY1c4qaSZairUk2`。查词与伴学单测 33/33，`npm test` 539/539，`npm run build` 55 页，`tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0`、`npm run test:api` 均通过。Chrome 159 的 `m21-pronunciation`、`m6-output-reader`、`m13-guides`、`day-night-reading`、`m21-consolidation` 均通过。课堂会记住学习模式，测试离开课堂前通过“普通模式”切回，保留原有练习断言。
- 320 像素课堂和桌面搜索各核对 12 组。另用临时触屏浏览器上下文核对 390 × 844 夜间 18 组及 844 × 390 横屏 `rewound`，详见上述证据目录中的 `log/forms-mobile-proof.log` 和 `forms/`。51852、52890 端口已释放。未使用手机、真实语音或付费模型。

下一步单独修正离线空页与安装提示中的旧入口，验证从原 v6 升级后数据保留。

<a id="m21-offline-v7"></a>
#### 离线准备指引与 v7 升级 · 接续 `8abadf0`

Mac 集成窗口沿用上述分支及目录。v6 在换号后的离线空页仍提示直接到“我的词书”准备，安装提示也指向旧入口。现引导用户从“我的词书”点击“离线包管理”，在账号页的“离线学习”中选书。保留已打开的练习可继续作答及留意暂存提示的提醒。运行改动限于 `public/offline-study.js`、`components/pwa-register.tsx` 两处文字和 `public/sw.js` 的缓存版本。布局、离线存储和同步协议未改。

- **升级**　在独立生产副本用 `tests/pwa-browser.mjs` 分三次验证。分别从 `e51d8eb`、`b617267`、`8abadf0` 提取 `public/` 到临时目录，每次只设置对应的 `LEXI_V4_PUBLIC`、`LEXI_V5_PUBLIC` 或 `LEXI_V6_PUBLIC`。检查旧版文件摘要与旧指引，真实注册、等待和选择启用 v7。两条待传答案的编号与原始内容、选项和书内位置、另页导入草稿均保留，重开续答 `system`，联网后同词两次独立答题各计一次。仅保留词舟七项公开资源，未删除无关缓存。
- **换号与断网**　断开请求后，原标签页曾显示在线且同步失败，单凭这个画面无法确认浏览器离线状态。改用新标签页检查 `navigator.onLine === false`、页面“离线 · 0 条待同步”和新版提示。三组升级及 `mobile-offline` 均通过，不显示原账号词书。参见本机证据目录下的 `log/coldfrom6-pwa.log`、`cold-v6/updated-empty.png` 和 `v7/mobile-switched.png`。
- **安装与设备自检**　`install-banner` 通过日夜、320/390/1280 宽度、触控与键盘、更新优先级检查。桌面显示指向账号页的说明，窄屏沿用紧凑布局。设备自检先让切换焦点引起的日夜主题读取结束，再检查点击行为，保持原有存储白名单和请求断言。`device-readiness` 的 13 次检查均无请求和越界调用，包含离线文件缺失、超时、权限受限及回执延迟。
- **服务端复核**　53039 端口释放后只读检查隔离 SQLite，完整性及外键通过。两轮各三组升级的原账号均恰有 3 个不同答题编号，`allocate` 1 次、`government` 2 次，操作与进度一致。六个第二账号均无作答、无单词进度，修订号为 0。仅保留汇总 `log/v7-database.log`。
- **构建和测试**　离线、安装和自检单测 29/29，`npm test` 539/539，`tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0` 通过。`npm run build` 55 页（`Qu35J16eQnX6pxHhwNPX_`），`npm run build:pages -- --preview` 45 页，`npm run test:pages` 本地 Worker 与 PostgreSQL 通过。静态包内的 worker 和七项公开资源与源文件逐字节一致，安装提示已更新。

仅本地保存。临时服务已停，未改其他工作树、真实账号或线上环境。浏览器断网、安装事件及语音接口使用模拟条件，实体设备验收由协调方另行推进。

<a id="m21-android-dc06532"></a>
### 2026-12-27 · 第十七轮 Android 真机复验准备

Mac 集成窗口在 `codex/integration-v0.18`（`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`）复验 `dc06532`。相对 `f29359a` 仅有三份文档差异。保留原有协作修改，限本条、手机验收记录和交接。

- **候选核对**　从 Git 导出后核对 899 个非 Markdown 文件。与 `162bcff` 相比，设计 12 的七个交付文件一致。四个保护文件中三个一致，103 课仅 `dict-tell` 的英译中例句有变化。不同版本的设备结果分开记。
- **本机预检**　隔离 Next 构建 55/55 页，`BUILD_ID=Bvj1n5k_YgbFVstXn_rId`。回环端口 61860 的 9 个学习入口及账号、词书、报告、错题、统计 5 页均直接返回 HTTP 200 和本次标识。页面直接引用的 33 个脚本和 13 个样式文件与构建产物逐字节一致。记录在本机忽略目录 `data/m21-android-dc06532-20261227-172334/`。
- **设备阻塞**　17:24（洛杉矶）识别中兴 ZTE 8012N、Android 10。系统报告熄屏且锁屏，未尝试解锁，未启动 Chrome，未向手机输入内容。**真机 0/7，七项都未执行。** 17:29 已释放本次空会话及 61860 端口，未建 USB 转发。机主解锁并确认空闲后，使用原机键盘和临时访客，先复验 [06、05、07](#design12-android)，再用新访客走完 01–04。另行记录夜间 `character`。[授权 HTTPS 十项验收](../mobile-acceptance.md#candidate-f29359a-mobile)另计，0 项通过、0 项失败、10 项未执行。

<a id="m21-seventeenth"></a>
### 2026-12-27 · 第十七轮词书与小舟

Mac 集成窗口在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 上从设计侧锁定版本 `162bcff` 继续。两组词书和小舟均已交稿停写，集成窗口复核并接入 247 个新增词条，补齐查词显示、词形精确义项和回归测试。未切换分支、未 pull、未合入 `main`、未推送或部署。

- **内容范围**　中考全册保留 1,601 词，另七册各覆盖前 1,700 词，共 13,501 个位置、7,463 个不同词和 7,035 条不同听写句。小舟覆盖各册前 255 词，新增 96 组提示、192 条双语例句及 2 条第二例，补齐 `angle`、`mood` 等追问素材。反向中文入口新增 86 条学习指南，学习指南总数 720。
- **全库审计**　`audit-context-senses.mts --pending` 通过：`annotations=5,290`、`annotatedWords=4,717`、`annotatedBookWords=9,154`、`translatedWords=10,601`、`missingTranslations=4,335`、`reviewedPhonetics=6,710`、`contrastExamples=447`、`practiceAlternatives=1,129`、`companionClues=1,784`、`companionExamples=3,369`、`dictionaryOnlyWords=122`、`caseCandidates=0`。第十七轮深审计的 13,501 个题位、7,035 条去重听写句和 13,501 个挖空均通过，失败查词、错误细节和中文不一致均为 0。
- **词形与读音**　查词层合并重复的 `sows` 变形结果，精确展示 `sown`、`reused`、`overhauled`、`alloyed`、`merchandised`、`cupping`、`rowed` 等过去式或分词义项，并保留有歧义词的双读音。`winded` 作为独立词典入口保留 `/ˈwɪndɪd/`，不改变 `wind` 的默认结果。文章查词卡和本机朗读会沿用当前精确义项，未宣称真实设备语音听感。
- **自动化验证**　隔离构建的 `npm test` **538/538**、`npm run build` **55 页**（`BUILD_ID=i0Zwc3GddvMI-QUxkDTo-`）、`tsc --noEmit --incremental false`、零警告 lint、Pages 本地预览 **45 页**、`test:api`、本地注入响应的 `test:ai` 和 Pages Worker + PostgreSQL 检查均通过。AI 检查只使用本地注入响应，没有调用真实模型。
- **浏览器验证**　在 `/tmp/lexi-m21-r17-TAx6YBrr` 隔离构建与临时数据库上由 `mac-heavy` 串行执行 19 套 Chrome 脚本，覆盖 M21 学习、伴学小人、查词读页、发音、巩固、输入法、日夜设置、收卷陪练、句子听写和输出文章；另以 Firefox、WebKit 各执行日夜读页。所有批次通过，使用的临时端口 `43003–43009` 均已释放。旧版 9 项定向缺口已由精确义项、朗读和文章读者回归覆盖。
- **并发与保护**　单浏览器批次遵守 `--workers=1` / 单实例队列策略，未关闭其他窗口或用户预览。两份协作文档的原有未提交内容继续保留，当前新增交接仅通过范围脚本维护。设计侧本轮设备列表为空，`162bcff` 的实体设备记录为 physical `0/7`，因此本轮没有宣称 Android 真机通过。专业真人审校、真实模型质量、真实设备 HTTPS/PWA、线上发布仍待单列验收。
- **下一步**　整合者先读 `AGENTS.md`、`HANDOFF.md` 与本条，核对当前分支和未提交 diff，再决定是否授权合入 `main`。合入前复查内容差异、文档冲突、真实设备清单和真人审校边界。本轮只完成本地集成和验证，没有提交到 `main`、推送或部署。

<a id="m21-seventeenth-candidate"></a>
#### 2026-12-27 · 第十七轮候选收口与深潜语料复审

候选头为 `0dbd16b`，本轮只在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 上复审和收口。`codex/deep-study-corpus` 的 `dbb8890` 与候选并非同一历史线，整条分支相对候选有 123 个文件差异，其中包含删除日夜界面、集成交接文档和大量已有测试的变更，不能直接合并。

- **最小接入**　逐文件审阅 `dbb8890` 后确认它只有 `content/ai-course-lessons.json` 和 `tests/ai-course-corpus.test.ts` 两个独立改动，且与候选内容相容。因此只 cherry-pick 该提交，候选新头为 `70a4d49`，无冲突。`tell` 的英译中例句改为 `Can you tell natural silk from man-made fibres by touch alone?`，测试移除旧的 `dict-tell` 查重豁免，改为强制 206 条翻译句全部互异且不重复 `polysemy.json`。
- **候选复验**　重跑 `npm test` **538/538**、`audit-context-senses.mts --pending`、第十七轮深审计（`ALL ROUND 17 DEEP AUDITS PASSED!`）、Next **55 页**构建（`BUILD_ID=SqTVjfPz72Hsc2D9wdfJF`）、类型检查、零警告 lint、Pages **45 页**预览、API、AI 本地注入响应和 Pages Worker + PostgreSQL。Chrome `m21-consolidation-browser.mjs` 通过，覆盖 `tell` 深潜课程、三关流程、BYOK 模拟评分、日夜布局、归档和错题入口。
- **隔离与边界**　候选复验使用 `/tmp/lexi-m21-r17-final.B8Iqh1`，浏览器临时服务端口 `43020` 已释放，服务端检查使用独立临时库和临时端口。设计侧设备清单仍为空，实体设备记录为 physical `0/7`，真实 Android/iOS HTTPS、PWA 安装、真实语音听感、专业真人审校和真实模型质量仍待单列验收。没有修改 `main`，没有 push 或 deploy。
- **交接状态**　候选已停止写入。手机验收执行表已补在 [候选 `f29359a` 手机验收表](../mobile-acceptance.md#candidate-f29359a-mobile)，覆盖登录、日夜、小舟、查词/词形、报告、离线恢复、语音、PWA、真实模型和系统回收。整合者后续只需复查 `git diff`、冲突和未提交文档，再按授权决定是否进入 `main` 合入流程。本轮不再扩词书或新开设计方向。

<a id="design12-android-layout"></a>
### 2026-12-27 · 安卓横屏问答与成句复验

Mac 集成窗口在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 上，从 `6e8028f` 应用候选 C（`47b6792`）的五文件补丁。补丁 SHA-256 为 `7455875476192c55d95967f00567cc438e0cd45295c2e3c6725967dbfe64ad6c`。本条所在提交为下一轮真机复验版本。

- **首轮真机**　设计窗口在 ZTE 8012N、Android 10、Chrome 138.0.7204.45、原机搜狗中兴版上执行了[全部七项](#design12-android)。基线 `6e8028f` 的 01–05、07 主要交互可完成，05、07 的「核对成句」下沿被底栏遮住，长词标题有词尾单独换行。06 横屏打开键盘时只剩 53.5 个 CSS 像素，正文、切换和关闭入口不可见。`bovine` 两次、`internationalization` 一次均复现。
- **候选真机抽测**　设计窗口用 A 版白天、C 版夜晚复测横屏问答，可读写、回看和关闭。05、07 成句在 A 版复测，核对按钮可见，C 沿用相同成句代码。集成窗口核对了本机 `设计12/集成交付/真机记录/` 下 12 月 26 日 2236、2318、2341 三批记录，并抽看故障和修复截图。A、C 抽测与本次提交后的整机复验分开记录。
- **改动范围**　`floating-companion.tsx` 和同名样式在可用高度低于 168 像素时紧凑排列正文、输入框与操作按钮，长词标题按宽度调整。`ai-course-room.tsx` 只给成句区增加 `data-folio-compose` 标记，`study-editor.ts` 在空间允许时把纠错提示和核对按钮一起滚入可见区域，空间不足时优先保留当前词格。`tests/day-night-reading-browser.mjs` 新增模拟键盘、草稿、首行及按钮命中检查。103 课、判分、输入法处理和存储未改。
- **设计侧模拟**　核对同脚本的 `fit-before2` 与 `fit-c` 六份记录。每个引擎各测日夜两种主题，Chrome、WebKit、Firefox 各自的问答通过数从 14/46 升至 46/46，长词单行显示从 7/12 升至 12/12，成句从 0/8 升至 8/8。
- **集成侧复验**　增强脚本在旧版隔离构建复现。Chrome 模拟 773 × 271、键盘上方高度 53.5 像素时，输入框位于第 76–120 像素，无法点击。修复版 Next 55 页、Pages 本地预览 45 页构建通过，两端均通过 Chrome、WebKit、Firefox 日夜读页，包括 53.5 像素下两种纵向偏移及 167/168 像素边界。Next 另过 Chrome 小舟两种动效偏好和 M21 成句输入法、焦点及巩固流程。`npm test` 529/529，类型检查、零警告 lint、临时库 API 通过。
- **版本和运行**　集成工作树与隔离构建的 899 个非文档文件一致，七个交付文件和四个受保护文件的摘要均匹配。保留独立访客预览 `http://127.0.0.1:42990/app`，八个入口均返回 200 且构建标识为 `LMDMNiRWYc3GeKatPnBpM`。原 42980 仍为旧版，临时基线与 Pages 服务已关闭。记录在本机忽略目录 `data/design12-android-layout/checks/`。两份协作文档原有的 56 行独立保留。未操作手机、真实数据或其他工作树，未合入 `main`、推送或部署。
- **下一步**　设计窗口按本条所在提交核对构建和七个交付文件，独立访客优先复测 06 的两个词、05 的 `patch` 和 07 的 `address`，记录日夜、旋转、草稿、长回答首行、原句切换、关闭及纠错后核对按钮，再补齐其余入口。15 秒后台返回仍有草稿，尚未验证系统回收及真人连续使用 20–30 分钟。原机没有本地英语语音，听感待验。未启用在线 AI。

<a id="design12-reply-235"></a>
### 2026-12-26 · 小舟长回答首行复验

Mac 集成窗口在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 上从 `fdabed8` 继续。交付补丁 SHA-256 为 `a310f6e80d41de020d8f511ee6c23ddd49a48ace115bea0e8ce5b7f87c7b7ed8`。只改 `components/floating-companion.module.css` 和 `tests/day-night-reading-browser.mjs`，另更新本记录与交接。两份协作文档原有的 56 行改动独立保留。

- **复现与修复**　旧版在可用高度达到 235 像素时恢复快捷按钮，回答顶部的 9 像素留白挤占了首行空间。用增强后的读页脚本测试旧版隔离副本，Firefox 在 320 × 235 首行底端为 65.02 像素，超出 63 像素的消息区。现将顶部留白清零的范围从低于 235 像素扩至低于 300 像素。原有按钮、徽标、输入法和判分逻辑不变。回归新增 234、235 和 300 像素边界，直接测量首行文字的上下边缘。
- **设计侧专项**　核对本机 `设计12/集成交付/长回复首行/前后复验.json` 和 12 份原始记录，补丁摘要一致。修复前后各 60 组模拟可用视口、240 次首行测量。Firefox 从 64/80 到 80/80，最小底部余量从 −2.28 到 +6.72 像素。Chrome 与 WebKit 各保持 80/80。两版各 180 次控件检查全部通过。
- **集成侧复验**　Next 55 页、Pages 本地预览 45 页构建通过。Next 依次通过 Firefox、WebKit、Chrome 的日夜读页及 Chrome 下两种动效偏好的小舟回归，Pages 复验 Firefox 日夜读页通过。新构建与集成线 899 个非文档文件一致，设计 12 更新后的七个交付文件摘要均匹配。各批次通过本机重任务队列执行。临时基线及 Pages 服务已关闭，保留独立临时访客预览 `http://127.0.0.1:42980/app`，原 42970 的版本不变。
- **当时实机状态**　提交 `6e8028f` 时[Android 七项](#design12-android)尚未执行，原候选为 `fdabed8`。设计窗口随后使用 `6e8028f` 上机，见[首轮结果](#design12-android-layout)。第 06 项补测 `/study/dict-internationalization?track=normal` 时，打开键盘问「词根」，在手动滚动前检查键盘弹起、收到回复、关闭重开及返回回答时的第一行。设备操作和留证由设计窗口负责。

<a id="design12-integration"></a>
### 2026-12-26 · 设计 12 连续研习与小舟陪练

Mac 集成窗口在 `codex/integration-v0.18` 的 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 从第十六轮 `f87a8ca` 继续。独立前端在 `9386e68` 收尾停写，设计 12 包含该分支第五、六轮改动。只应用相对 `431692d` 的六个组件文件和 `tests/day-night-reading-browser.mjs`。两份协作文档的 56 行旧改动独立保留。

- **范围与保护**　交付补丁 SHA-256 为 `56480d19351ccceaf9ca267248a161db6ded57bcbd3d1e148c71ae130e8b9367`。与 `git diff --binary 431692d 9386e68 -- components tests` 一致，`git apply --check --whitespace=error` 通过。七个文件均与前端交付和真机候选清单一致。103 课语料、判分、存储等八个保护文件与输入法处理、绑定及引用四处代码逐项对照通过。第十六轮语料、学习顺序和接口未改。
- **体验**　短横屏首页让出底栏空间，学习计划可展开。问答可切换原句和最新回答。深潜研习中可用方向键查词、Esc 清空，同题重试保留译文，换题清空，批改时锁定编辑、跳过与换题。成句区分漏填与有误，收卷可逐条回看三步批注、翻页自测。陪练翻页更新小舟上下文，回看不另记学习次数。
- **专项验证**　隔离的 Next 和 Pages 各在 Chrome、WebKit、Firefox 跑过日夜读页，覆盖 20 种首页尺寸、原句和回复转屏定位、4 种研习尺寸、快捷查词、重试、手札回车及收卷陪练。Next 上另测三引擎各 3 种尺寸和 2 种主题，共 18 组模拟软键盘操作。WebKit 在最早可交互时快速输入并提交，40/40 轮保持译文。
- **全量研习**　Next 的 320 × 568 触屏模拟中，三个引擎分别跑完 103 课 × 2 种主题 × 6 个状态，逐课核对主题和状态数，共 618 次完整研习、3,708 个状态。未发现操作按钮被遮挡、需要滚动才能看到选项、内容横向溢出或词格截断。验收脚本用临时访客和本地判题。
- **集成校验**　`npm test` 529/529，`tsc --noEmit --incremental false` 和 `npm run lint -- --max-warnings=0` 通过。语境审计输出与第十六轮逐字节相同。隔离副本与集成工作树的 899 个非文档文件一致。`npm run build` 55 页、`npm run build:pages -- --preview` 45 页、`npm run test:api`、`npm run test:ai`（本地模拟）、`npm run test:pages`（Worker 与 PostgreSQL）均通过。
- **既有回归与运行**　另跑 Chrome 的 Next 32 组、Pages 13 组，均通过。词书抽屉共 96 次检查无溢出。安装和更新测试结束后核对 `public/sw.js` 已还原。仅保留本轮 Next 临时访客预览 `http://127.0.0.1:42970/app`，下列七个入口均返回 200，临时 Pages 的 42971 已关闭。验收汇总在本机忽略目录 `data/design12-integration/checks/acceptance.json`。未触及真实学习数据、主分支或线上环境。

<a id="design12-android"></a>
#### Android 七项实机验收清单

**首轮已执行，补丁合入后待复验**　[真机结果与复验版本](#design12-android-layout)由集成窗口核对，设计窗口负责设备操作与留证。2026-12-26 预检时中兴 ZTE 8012N（Android 10）由另一会话占用，两次返回 `DEVICE_IN_USE / Not dispatched`，Chrome 未启动，临时 42964 转发已撤销。后续解锁并完成首轮。设计侧桌面模拟的 42 次入口检查另计。

最初候选为 `fdabed8`，实际首轮基线为 `6e8028f`。复验使用上方新版本，设计窗口逐文件核对后使用独立生产构建、空临时库和新访客。下表按该构建的根地址填写路径。详细用例与证据格式见本机 `/Users/lanmao/Documents/Codex/设计探索/词舟-01/设计12/集成交付/真机验收单.md`。

| 顺序 | 入口 | 约 10 分钟的首轮检查 |
| --- | --- | --- |
| 01 | `/app` | 日夜各做竖屏转横屏，学习入口、计划表单末尾可点，底栏不遮挡 |
| 02–03 | `/study/dict-patch?track=ai` | 拼音输入半句，查 `pa`、滚动、点外收起和清空。同题重试保留译文，键盘展开时一次点击只核对一次 |
| 04–05 | 同一课的对答、成句、收卷 | 先答错再改对。用原机输入法选词，检查候选确认不跳格，词尾空格仅前进一格。核对漏填与错词、三句陪练、手札和重练清空 |
| 06 | `/study/dict-bovine?track=normal` | 看更多例句，保留未发送草稿，在原句和回答间切换、旋转并收放键盘。检查首行和关闭入口可达 |
| 07 | `/study/dict-instrument?track=ai`、`/study/dict-account?track=ai`、`/study/dict-address?track=ai`、`/study/dict-jelly` | 查长词、长对答、长成句，以及提示、两个补例与回到原题的翻译 |

首轮后安排 20–30 分钟真人连续使用，记录主题切换、后台恢复、手感、阅读疲劳和本机语音听感。每项记版本、机型、浏览器、输入法、方向、预期与实际、复现次数和脱敏证据。输入丢失、误提交、无法继续、重复记分或泄题时先修复再复验。真实在线模型另验。

<a id="m21-sixteenth"></a>
### 2026-12-26 · 第十六轮词书、小舟与日夜版移动端复核

Mac 集成窗口在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 上从 `1ab2afe` 继续。各组只写 `data/m21-sixteenth/editors/` 下的独立稿件，停写后由集成窗口核对并更新六份语料、审计脚本、三份测试和五份文档。保留两份协作文档原有的 56 行未暂存改动。主仓库和设计工作树只读。

- **词书与听写**　按新用户默认顺序，八册各前 1,600 词共 7,216 个不同词、6,786 条不同听写句。12,800 个题位均能单空还原和听写。新增覆盖 371 个词，其中 344 个补上语境标注，保留 131 条原句、改写 213 条。另复核 27 个已标注词，修订 18 个，其中 6 个换句。本轮共换 219 条首句，解决了 `kilogram`、`ape`、`allergy` 的多空问题以及 19 条不合听写要求的例句。`surplus` 的原译把盈余写成赤字，已按原文更正。
- **小舟**　新增 90 组提示和 183 条双语补例，其中 `slightly`、`grant`、`combat` 各补第二例。现有 1,688 组提示、3,175 条补例。八册各前 240 词的 1,920 个题位实跑提示、举例和翻译，第 31–240 位另追问第二例，共 7,440 次本地问答，未调用 `fetch`。此检查已纳入 `npm test`。单空还原、共用吉他原句的 `during` 和 `if`、八册离线问答三项回归在旧语料上失败，更新后全部通过。
- **全库核对**　`node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 通过。首选例句有译文的词条净增 110 个，现为 10,495 / 14,936，待补 4,441 个。音标对照表 6,487 条，中文索引核对 24,309 行，来源读音一致。402 条新句与既有语料和 100,331 条词典原句比对无重复。新增覆盖的 371 个词没有与其他词共用首句。28,032 个默认位置和 14,936 个答案索引与基线相同。
- **构建与服务**　Mac 上 `npm test` 529/529、`tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0` 通过。隔离副本经 888 个文件逐一比对，`npm run build` 55 页、`npm run build:pages -- --preview` 45 页、`npm run test:api`、`npm run test:ai`（本地模拟）、`npm run test:pages`（Worker 与 PostgreSQL）通过。使用临时数据库，未读写真实学习记录。
- **浏览器**　Chrome 在 Next 跑 32 组、Pages 跑 13 组，均通过。两端实测 `jelly` 的答前提示、答后双例追问和原题翻译。另在 Next 的同一访客会话依次打开 `during / if`、`send / get / once / worse`，两条共用原句的六个目标词各自匹配提示和两条例句，并核对 `surplus` 等四题的答后译文。词书抽屉在两种主题、六种尺寸下共检查 96 次。安装与更新提示测试只改临时副本，测后已确认服务工作线程文件还原。
- **运行与限制**　保留本机临时预览 `http://127.0.0.1:42960/app`，Pages 的 42961 已关闭。核验材料在本机忽略目录 `data/m21-sixteenth/checks/`。真机预检尝试通过 USB 打开上一版本的 42950，设备服务报 `Daemon request timed out. May have reached the device.`，按提示读取状态又报 `Daemon request timed out. Not dispatched.`，已停止并撤销临时转发。无法确认手机是否打开页面。上述输入法、横屏与模拟跨时段检查仅来自桌面 Chrome，HTTPS 真机、人工听评、专业审校和真实模型待验。
- **并行边界与下一步**　独立日夜前端第五轮正在处理横屏遮挡、答后下一步、回车跳过手札和原句截断，本轮未取用其在改文件。等该组交付后单独复验。现有词序下各册前 1,700 词将新增覆盖 247 个不同词，其中 227 个缺语境标注、104 个缺首选译文、21 句需复核听写。小舟第 241–255 位缺 96 组提示，`angle` 和 `mood` 缺第二例。姓氏 `Cance` 的读音仍待核实。合入主分支前先看[保护清单](#m21-main-preflight)，本轮未合入 `main`、推送或发布。

<a id="m21-day-night-integrated"></a>
### 2026-12-25 · 第十五轮语料接入日夜界面

Mac 集成窗口在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 上，以语料提交 `6eba74b` 为基线，接入设计 09–11。主仓库与独立前端保持只读，未涉及真实学习库、远端同步或发布。

- **范围核对**　交付包与 `git diff --full-index --binary e781291 431692d -- app components lib public tests` 逐字节相同。76 个路径与第十四、十五轮无重叠，`git apply --check --whitespace=error` 通过。只接入应用 5 个文件、组件 58 个、日夜逻辑 1 个、静态资源 2 个和测试 10 个。未导入设计分支的两份交接文档。8 份保护文件和 6 段课程交互代码通过比对，含 103 课、输入法组合态、焦点定时器与判分流程。成句提示改用「波浪线」描述错误位置，比较判分代码时单独排除了这句提示文案。
- **使用方式**　「日夜」可选自动或固定外观，可设置两个不同的起始时间和减少动态效果。默认本机 06:00 起白天、18:00 起夜晚。已保存的固定偏好继续生效。当前答题不会因跨时段切换丢失草稿。首页海浪声需主动开启。深潜保留学习记录、逐词校订、点词查询与手札键盘操作。
- **构建与服务**　隔离副本中 `npm run build` 55 页、`npm run build:pages -- --preview` 45 页，`npm run test:api`、`npm run test:ai`（本地模拟）与 `npm run test:pages`（Worker 和 PostgreSQL）通过。已逐项比对 888 个构建和测试输入。接入后在集成工作树复跑 `npm test` 527/527、`tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0`，全部通过。
- **浏览器**　日夜版 Next 32 组、Pages 13 组通过。Next 计入词书抽屉和小舟快捷问答两项专项检查。抽屉在 6 种尺寸、两种主题下检查 8 册的焦点、点击与溢出，共 96 次。跨 820/821 像素断点保留草稿，组词确认未发送。模拟跨过傍晚的 25 分钟学习，15 次首答、1 次重测、2 次换句巩固无重复记分。临时副本还通过安装横幅、断网提示和更新优先级回归，服务工作线程文件已恢复并比对。两套 Pages 同时启动时曾发生本机端口竞争，单独重启后完成验收，临时 Pages 均已关闭。
- **运行与边界**　交接时保留本机 `http://127.0.0.1:42950/app`，为临时数据库上的 Next 生产构建。不要将预览当作长期数据存储。验收汇总在本机 `data/m21-fifteenth/checks/acceptance.json`。手机尺寸、旋转与输入法事件由 Chrome 模拟，设备列表为空。HTTPS 真机、真人听评、长时间连续学习、真实模型和专业语言审校待验。

<a id="m21-main-preflight"></a>
#### 主分支合入前清单

本次仅核对本机已有分支与工作区。在独立临时对象目录以 `git merge-tree --write-tree --name-only --no-messages` 预演，未执行合并。正式整合前重新检查目标和工作区。

2026-12-26 补记　主仓库未提交内容另有 `components/app-shell.tsx`，把版本号改为从默认导入的 `packageJson.version` 读取。该组件在日夜版已有其他变更。正式合入前连同下方两份 CSV 和浏览器脚本一起保护，单独核对页脚版本显示。

1. 先核对 `main` 的 `721b798` 与集成线的共同基线 `e40dab0`。主分支独有 5 个提交，仅涉及 `HANDOFF.md`。提交树预演冲突为该文件。人工保留两边的实测记录，尤其是两台手机与百度内置浏览器的历史结论，逐条核对后再整理入口。
2. 另行保护工作区未提交内容。主仓库的 `public/wordbooks/daily-life-50.csv` 修改了 `ripe`、`commute`、`detour`、`lend`，`public/wordbooks/study-campus-50.csv` 将 `summarize` 改为 `summarise`。集成线从 `0f4c32c` 起已移除两份旧词书。先保留原文件和差异，再核对五条编辑是否适合移植到现行词典。另有未跟踪的 `tests/integration-browser.mjs`，须先保留再单独审阅。提交树预演不含这些未提交改动。
3. 取得主分支合入授权后，在隔离环境解决交接冲突并复跑词序、问答、构建、同步和移动端检查。涉及真实数据前按项目约定备份并验证。远端推送和发布分别按用户授权执行。

<a id="m21-fifteenth"></a>
### 2026-12-25 · 第十五轮词书、小舟伴学与日夜界面整合

- Mac 集成窗口负责 `codex/integration-v0.18`，工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，基线 `704ba51`。保留上轮两份文档的 56 行未暂存内容，主仓库和设计工作树只读。各编校组只写 `data/m21-fifteenth/editors/` 下各自的稿件，正式文件仅由集成窗口修改。
- **词书**　新增覆盖 383 个不同词条，原来缺标注的 346 个词保留 148 条原英文、重写 198 条。另复核 37 个已有标注的词，修正 14 个，其中 5 个换句。加上 `dodge`，共替换 204 条首选例句。八册各前 1,500 词共 6,845 个不同词、6,415 个不同听写句，12,000 个题位均通过单空还原与听写检查。首选译文覆盖 10,385 / 14,936 个词条，净增 116，待补 4,551。音标对照表 6,142 条，中文索引 23,184 行与来源读音一致。
- **查词与听写**　`apple`、`f` 取消旧首选映射，保留原始词典。首次检查发现 `f` 的整串字母回到了第三例，继续修订了第三、四例及 `apple` 的第四例。两个词的四个位置均可单独练习。修订按原句和来源编号匹配，上游改变原句时保留新原句。两项定向回归先在旧语料上失败，修复后通过。
- **小舟**　按原句更新 `dodge` 的提示与追问，校正 `shift` 的简体译文。新增 89 组提示、178 条双语补例，为 `event`、`shift`、`compose` 各补第二例。共 1,598 组提示、2,992 条补例。对八册各前 225 词实测 1,800 个题位、6,960 次本地问答，含 1,560 次第二例追问，零网络请求。
- **全库核对**　`node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 通过。388 条新编句与既有语料和 100,331 条词典原句查重未见重复，新增 383 词未与其他词共用首句。28,032 个默认位置和 14,936 个答案索引与基线一致。动词变形、查词读音、中文索引通过。核验材料留在本机忽略目录 `data/m21-fifteenth/checks/`。
- **原界面验收**　Mac 上 `npm test` 525/525、`tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0`、`npm run build` 55 页、`npm run build:pages -- --preview` 45 页、`npm run test:api`、`npm run test:ai`（模拟）、`npm run test:pages` 通过。Chrome 在临时 Next 上跑 7 组、Pages 上跑 5 组，全部通过。临时端口 `:42952`、`:42953` 已关闭。
- **后续**　各册前 1,600 词预计新增 371 词，344 个待标注、109 个缺译文、19 句不适合听写。`kilogram`、`ape`、`allergy` 需修复挖空。小舟第 226–240 位缺 90 组提示，`slightly`、`grant`、`combat` 缺第二例。保留姓氏 `Cance` 读音待核，`beddings` 的不同种类动物垫料义列入人工复核。

<a id="m21-fourteenth"></a>
### 2026-12-25 · 第十四轮词书与小舟伴学

- 集成窗口负责 `codex/integration-v0.18`，工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，基线 `e781291`。开工时仅有上轮协作入口的两处未暂存文档改动，已留存原文。主仓库、独立日夜前端及线上数据保持只读。
- **开工盘点**　按八册默认顺序复算第 1,301–1,400 位，覆盖范围新增 393 个不同词，其中 355 个待标注，另有 38 条已有标注需复核。第 196–210 位缺 96 组小舟提示，另有 3 组需补第二例。各组只写 `data/m21-fourteenth/editors/` 下各自的稿件，集成窗口负责合稿、审计、测试及交接。
- **词书与听写已完成**　新标注的 355 词保留原英文 152 句、改写 203 句。在 38 条已有标注中修正 18 条，其中 3 条换句。共替换 206 句，含原来会在挖空后留下同词变形的 `deceive`。八册各前 1,400 词共 11,200 个题位、6,462 个不同词条、6,031 个不同听写句，所有题位均可单独听写和单空还原。全库带首选译文的词条净增 133，达到 10,269 / 14,936。音标对照表增至 5,795 条，中文索引 21,964 行与来源读音一致。
- **小舟已完成**　新增 96 组提示、192 条双语补例，另为 `cricket`、`rub`、`census` 各补第二例，累计 1,509 组提示、2,811 条补例。中考第 205 词 `book` 的书籍义可连续追问借书和干花两例，预订义仍用独立提示。对八册各前 210 词共 1,680 个题位测试 6,480 次本地问答，含 1,440 次第二例追问，网络请求为零。对照基线，28,032 个默认学习位置未移动，14,936 个词条的答案索引未变。
- **语料复核**　`node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 通过，缺例句和大小写候选均为零。将 401 条新编句与既有内容及 100,331 条词典原句比对，未发现重复。逐词检查查词读音与动词变形。草稿、核验脚本与结果保留在本机 Git 忽略目录 `data/m21-fourteenth/`，汇总见其中的 `checks/`。
- **日夜前端试合**　`431692d` 相对 `e781291` 的 76 文件交付补丁可通过 `git apply --check --whitespace=error`，与本轮语料、脚本和测试无同路径改动。仅在临时副本应用补丁并比对文件，未合入集成线。晚间复现六个脚本假设初始为浅色、点击后等不到深色的问题。测试现仅为新访客预置一次浅色偏好，保留跨页持久化检查。首页逐项检查今日进度、待复习、连续打卡和累计已学，兼容两版布局。未修改主题或界面实现。
- **Mac 实测**　集成版与日夜试合版分别通过 `npm test` 523/523、525/525，均通过 `tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0`、`npm run build`（55 页）和 `npm run build:pages -- --preview`（45 页）。集成版另通过 `npm run test:api`、`npm run test:ai`（本地模拟）及 `npm run test:pages`（Worker 与 PostgreSQL）。Chrome 回归按脚本和环境去重，集成版 Next 13 项、Pages 10 项，日夜试合版 Next 15 项、Pages 12 项，最终 50/50 通过，含六个修正脚本各跑四个环境。
- **交接与下一步**　Next 本机预览使用临时数据，集成版 `:42900`、日夜试合版 `:42946`，临时 Pages `:42912`、`:42947` 已退出。未验证真实模型、真机 HTTPS、真人听感和专业审校。全库待补 4,667 条首选译文，姓氏 `Cance` 读音待核。下一轮先复核第 1,401–1,500 位新增 383 词中的 346 个待标注词与 14 条听写不合格句，再补第 211–225 位的 89 组提示和 `event`、`shift`、`compose` 的第二例。正式整合日夜前端前复核交互和分支差异，推送、合入 `main` 和发布须另获授权。

<a id="m21-workbuddy-sync"></a>
### 2026-12-25 · 合入 `workbuddy/coordination-board`（`83ad8d0`）、融合聚焦守卫与并发复验

基于本地第十三轮提交 `05ff219` 拉取并合入 GitHub 远端 `origin/workbuddy/coordination-board`（`83ad8d0`，共 5 个提交：`3136b72` → `a8a68f5` → `d8c58ad` → `0a87f5a` → `83ad8d0`）：

- **唯一冲突与融合（`components/ai-course-room.tsx`）**　统一采用 `slotFocusTimerRef`（在 `resetLessonProgress`、卸载清理与 `enterStage` 入口均清理），同时保留：① 若焦点已落在任意词格内则跳过；② 若处于 IME 合成态或 100ms 守卫期则不抢焦并停止；③ 首格尚未挂载时最多重试 10 次 × 40ms。
- **回归断言与文档治理**　收编 `tests/m21-consolidation-browser.mjs` 新增的 `stageFocusRace` 回归断言；合入 `docs/VERIFY.md`（保留 Windows 实测边界，补充 `--preview` 与 macOS `521/521` 基线）、4 份旧脚本指引修正以及 `docs/parallel/workbuddy-coordination.md`（已将第十三轮 `05ff219` 与本次并发验收同步回看板，下一语料里程碑更新为第十四轮）。
- **Mac 验收结果**　`git diff --check`、`npx tsc --noEmit` 零错误、`npm run lint -- --max-warnings=0` 零警告、`npm test` **521/521** 通过、`scripts/audit-context-senses.mts --pending` 通过（前 1,300 词 `6,069` 去重词、小舟 `1,413` 组提示、`caseCandidates: 0`）；Next **55 页**与 Cloudflare Pages **45 页**（`--preview`）构建通过。Next `:42900` 与临时 Pages `:42912` 并发执行 Chrome 回归：`:42900` 5 路由 HTTP 200，两端 `m21-consolidation`（含 `stageFocusRace`）均连续 **3/3 次通过**，另通过 `m20-learning`、`m21-study`、`m201-companion`、`study-shortcuts-mobile`；临时 `:42912` 已退出，`:42900` 保持运行。
- **边界**　仅在本地 `codex/integration-v0.18` 完成合并提交，未推送远端（`origin/codex/integration-v0.18` 仍为 `e43e192`，待用户确认）、未改动 `main` 或前端设计分支 `codex/cizhou-day-night-ui`（`f6a260f`）。

<a id="m21-thirteenth"></a>
### 2026-12-25 · 八册第 1,201–1,300 词、小舟第 181–195 词、音标统一与聚焦守卫

从 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 干净提交 `e43e192` 继续。默认前 1,300 词去重为 **6,069** 词（较前 1,200 词新增 **442** 词），开工缺 **401** 个本句义，含 **68** 条强制改写（`pierce`、`detest`、`magnify` 挖空异常、20 条听写不合格首句及跨段/段内复用句）；另有 **18** 个已有标注词需补线索/解释、拆分复用句或升级旧式音标；小舟第 181–195 词缺 **95** 组 `(wordId, context)` 提示（含 `dict-company` 在中考第 184 位的基础义）及 `dict-fulfil` 第二例。分四路并行编辑稿（A1/A2/A3 与 B）配合集成端 18 词修正与两处代码修复完成。基线与验收报告保留在本机忽略目录 `data/m21-thirteenth/`。

#### 并行集成与代码修复

1. **词书与听写**　401 个待标注词保留 279 条原英文、改写 122 条（除 68 条必改外，另替换了 `spade`、`intercourse`、`zealous`、`hum`、`hibernate`、`lame`、`wolf`、`spoonful`、`hysterical`、`din`、`rudimentary`、`mistress` 等暴力/低俗/偏见/事实或拼写错误原句，并在跨稿查重时将 `dict-two` 改为独立例句），18 个已有标注词全部补齐或拆分（6 条改写，`dict-used`、`dict-learned`、`dict-abstract` 保留 `/juːzd/`、`/lɜːnd/`、`/ˈæbstrækt/`，`dict-pearl` 统一为简体中文）。`context-senses` 净增 **273**，`corrected-examples` 净增 **128**（至 **2,453**），`translated-examples` 净增 **145**，全库首选译文词条增至 **10,136 / 14,936**（净增 **146**，待补 **4,800**）。前 1,300 词共 **10,400** 题位、**6,069** 词、**5,633** 个去重听写句，全部 **28,032** 个默认学习位置 **0 移位**、**14,936** 词条答案索引 **0 改动**。
2. **小舟与双键索引修复**　`lib/companion-supplements.ts` 由单键 `wordId` 升级为 `(wordId, context)` 双键索引，使 `dict-company` 的中考基础义（「公司，企业」）与进阶陪伴义各自独立匹配提示与补例。本轮新增 **95** 组提示与 **190** 条补例，补齐 `dict-fulfil` 第二例，合计 **1,413** 组提示、**2,616** 条补例（前 195 词去重 **1,394** 词）。断网实测 **1,560** 题位、**6,000** 次问答（1,320 个双例追问），联网请求为 **0**。
3. **音标统一与词格聚焦守卫**　前 1,300 词题卡与查词旧式音标归零，`reviewed-phonetics.json` 增至 **5,438** 对（全采用 Unicode `ɡ`，无 ASCII `g`），中文索引 **20,738** 行原音标 **0 失配**，全部 6,069 词 `lookupExactToken` 与 `learnerEntry` 读音一致。`components/ai-course-room.tsx` 新增 `slotFocusTimerRef`，在重置/卸载时清理并在定时器回调中检查焦点是否已在词格内，消除 `enterStage(2)` 40ms 自动聚焦竞态。

#### 验收与后续盘点

- `npx tsc --noEmit` 零错误，`npm run lint -- --max-warnings=0` 零警告，`npm test` **521/521** 通过（新增 `dict-company` 双义独立提示单测并升级 `m201-sense`、`m21-content`）。
- `scripts/audit-context-senses.mts --pending` 已升级至校验各册前 1,300 词与前 195 词小舟（按 `(wordId, context)` 双键核对），`caseCandidates: 0`、`wordsWithoutExamples: 0`；**319** 条新编英文例句与 100,331 条词典原句及既有素材查重 **0 重复、0 跨词共用**；动词变形回归（128 原形回退、232 非歧义、104 独立优先、92 歧义）**0 报错**。
- `npm run test:api`、`npm run test:ai`、`npm run test:pages` 均通过；Next 生产构建 **55 页**与 Cloudflare Pages 本地演练构建 **45 页**通过。
- Chrome 回归：Next `:42900` **8 组**通过（`m21-consolidation` 连跑两次验证聚焦守卫、`m20-learning`、`m21-study` 新增 `company`/`learned`/`abstract`、`m21-pronunciation`、`m201-companion`、`study-cues`、`study-shortcuts-mobile`）；Pages 临时 `:42912` **3 组**通过（`m21-consolidation`、`m20-learning`、`m21-study`），完成后 `:42912` 已退出，`:42900` 保持运行。
- 下一轮（第十四轮）基线缺口：八册第 1,301–1,400 词（新增 **393** 词，总计 **6,462** 词），缺 **355** 个本句义、**130** 个首选译文，**22** 条听写不合格首句及 `deceive` 挖空待修；小舟第 196–210 词需 **96** 组提示及 `cricket`、`rub`、`census` 第二例；新段题卡与查词分别有 **307**、**322** 个旧式音标待统一。

<a id="m21-deep-study-103"></a>
### 2026-12-25 · 深潜研习单焦点三关、IME 词格修复、词舟书页版式与百词多义课（103 词）集成

从 `5db781d` 继续推进，先后完成三批独立提交并合入窗口 3 语料：

- **`ed33e98` · 单焦点三关沉浸式交互与独立档案错题本**：新增 `content/ai-course-lessons.json`（首批 20 词）、`lib/ai-course-engine.ts`、`lib/ai-course-store.ts`、`components/ai-course-room.tsx`、`tests/ai-course.test.ts`。将原卡底附加区重构为独立单焦点三关闯关流（语境英译中红绿批改与重做闭环 → 情景对话 3 选 1 → 逐词字母数横线成句），并沉淀独立单词档案、5 项能力维度与 6 类错题分类。
- **`ba5f018` · 四层 IME 词格防误跳守卫与词舟原创书页研习版式**：修复拼音输入法组合期内部空格误跳下一格的问题（`compositionstart/end`、`isComposing`/`keyCode === 229`、100ms 延迟保护标志及非空词尾空格才跳格）；将 UI 重构为词舟原创「潮汐书页 × 夜航电台」版式（「深潜研习」「航行手札」「错题锚点」），消除 `react-hooks/purity` lint 报错。
- **`c5832f4` · 合入窗口 3 `codex/deep-study-corpus`（fast-forward，零冲突）**：`content/ai-course-lessons.json` 由 20 词扩编至 **103 词**（`+3,154` 行，保留原有 20 条，**100% 覆盖** `content/polysemy.json` 全部 100 个多义词，含 `patch`、`pupil`、`tell`、`charge`、`spring`、`yield`、`bank` 等）；新增 `tests/ai-course-corpus.test.ts`（5 项语料校验：103 词覆盖率、3 选 1 情景反馈、`zhToEn` 4–11 词格、`keyTerms` 对齐与离线判题、206 条例句互斥且与 `polysemy.json` 无新增重叠）。
- **验收结果**：
  - 静态检查与单测：`npx tsc --noEmit` 零错误，`npm run lint -- --max-warnings=0` 零警告，`npm test` **520/520** 通过（0 失败、0 跳过），`scripts/audit-context-senses.mts --pending` 通过且全库指标与第十二轮一致（`38,846` 词位、`14,936` 词条、前 1,200 词 `5,627` 去重词）。
  - 双端构建：Next 生产构建 **55 页**、Cloudflare Pages 本地演练构建 **45 页**均通过。
  - Next Chrome 回归（`:42900`）：10 个路由 HTTP 200（含 `patch`/`pupil`/`tell`/`charge`/`spring`/`yield`/`bank`）；`m21-consolidation`、`m20-learning`、`m21-study`、`m201-companion`、`study-shortcuts-mobile` **5 组全部通过**；新增词 `charge`、`spring` 390×844 抽检无溢出（`390/390px`）、零 `pageerror`、零 `>=500` 响应。
  - Pages Chrome 回归（临时 `:42912`，已退出）：`m21-consolidation` 与 `m20-learning` 均通过。备注：首次与 Next 回归并发运行时，`m21-consolidation` 在 `compositionend` 焦点断言处偶发失败，排查系 `components/ai-course-room.tsx:294` `enterStage(2)` 的 40ms 自动聚焦定时器晚于测试手动聚焦 slot 2 触发；单独重试即稳定通过，本轮未改动业务代码，留作后续小修。
- **边界**：仅在 `codex/integration-v0.18` 本地提交，未改动 `main`、未触碰前端设计窗口分支 `codex/cizhou-day-night-ui`（`f6a260f`）、未推送或发布线上、未使用真实用户数据。

<a id="m21-dual-track"></a>
### 2026-12-24 · 双轨道模式（普通模式 / AI 小课）、一词多义拓展与中译英造句批改

在 `071ed28` 基础上继续对标词灵（ClingWord）核心体验，解决单义记忆盲区与主动造句输出闭环：

- **双轨道切换**（`lib/study-ai-lesson.ts`、`components/study-ai-step.tsx`）：支持 `normal`（普通模式：离线卡片流 + 多阶巩固）与 `ai`（AI 小课：语境认词 → 常见搭配 & 常用另一义 → 中译英/自由造句输出批改），持久化于 `lexi-study-track-v1`。桌面端置于背词顶栏，手机窄屏（`<= 520px`）收纳于「学习设置」顶部避免顶栏横向溢出。
- **一词多义与熟词生义**（`lib/polysemy.ts`、`content/polysemy.json`）：精校 100 个高频多义词（242 组义项与双语例句，含 `pupil` 小学生/瞳孔、`tell` 讲述/分辨、`movement`、`wave`、`address`、`present`、`minute`、`board`、`charge` 等），结合 `advanced-examples.json`、`contrast-examples.json` 与 `context-senses.json` 自动筛除与当前卡重叠的义项，展示不重复的另一常用义及双语例句。
- **中译英 / 自由造句与页内 AI 接入**：优先选取不与首句重复的同义项双语补例出中译英题；背词页内置「配置 AI 批改模型」弹窗（复用 `lib/byok-ai.ts` 的 DeepSeek、硅基流动、OpenRouter、Groq、OpenAI、本机 Ollama 预设与连接测试），已配 Key 时返回 0–100 评分、问题诊断与地道英文改写；未配 Key 时自动提供离线词形检测与参考句对齐批改。
- **本地验收**：`npm test` **511/511** 通过（新增 `tests/polysemy-ai-lesson.test.ts`），TypeScript 零错误，ESLint 零警告；Next 55 页与 Pages 45 页构建通过；Next 与 Pages Chrome 浏览器回归（含 `m21-consolidation` 验证 `pupil/tell` 多义、双轨道切换、离线批改与模拟 BYOK AI 95 分实时批改，以及 `m20-learning` 首屏与无横向溢出校验）全部通过。未合并主分支、推送或发布。

<a id="m21-consolidation"></a>
### 2026-12-23 · 轮内多阶巩固引擎与开篇 279 词双语高频搭配

从 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 干净提交 `6ab698b` 继续。参考词灵（ClingWord）「认识一次不等于掌握、搭配与主动输出并重」的学习流，新增轮内多阶巩固机制与直出高频双语搭配条，保留原 6 种题型、SRS 记忆排期与同步协议兼容。

- **多阶巩固状态机**（`lib/study-consolidation.ts`、`lib/study-round.ts`）：提供 `deep`（默认三阶：语境初识+搭配 → 换句填空 → 拼写输出）、`standard`（二阶：初识+搭配 → 换句填空）、`off`（单轮快刷）三档，持久化于 `lexi-study-consolidation-v1`，在学习设置栏一键循环切换。第 2、3 阶自动优先选取同义项小舟双语补例或词典同义项次例句（避免复读同一句），顶部显示阶段徽标（如 `巩固 2/3 · 换句填空`、`巩固 3/3 · 拼写输出`）；点「太简单」或「跳过本词巩固」可跳过后续阶段；成熟熟词复习（`stability >= 7` 且非错词）自动降为单阶以兼顾效率。巩固卡不重复调用 `recordAnswer`，不污染首答正确率与复习间隔，本轮结果页单独展示巩固通过次数与深化词数。
- **双语高频搭配体系**（`lib/collocations.ts`、`content/collocations.json`）：并行编校八册各前 35 词与示范词共 **279 词、837 条双语高频搭配**；全库统一按「精校双语搭配 → `learner-guides` 搭配 → 本句词块线索 → 过滤介词碎片后的词典搭配」四级解析。答题后（含答对与点「认识」）在反馈区下方直出可点读的「常见搭配」条，移动端 390px 采用单行横向滑动，确保「深入学习」与「下一题」保持在首屏内。
- **验收结果**：`npm test` **509/509** 通过（新增 `tests/study-consolidation.test.ts` 4 项单测），TypeScript 零错误，ESLint 零警告；Next 55 页与 Cloudflare Pages 45 页本地构建通过；Chrome 回归通过 **Next 20/20 组**与 **Pages 15/15 组**（新增 `tests/m21-consolidation-browser.mjs`，并验证 `m20-learning` 390px 首屏预算；`m20-learning` 与 `m201-flow` 显式设 `lexi-study-consolidation-v1="off"` 保持原单轮回归覆盖）。未合并主分支、推送或发布。

<a id="m21-twelfth"></a>
### 2026-12-23 · 八册第 1,101–1,200 词、小舟第 166–180 词与独立词形全补齐

从 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 干净提交 `5505829` 继续。默认前 1,200 词去重为 5,627 个（较前 1,100 词新增 405 词），开工缺 367 个本句义、147 个首选译文，19 句未通过听写，`kilo` 与 `minute` 需修正挖空，另有 49 组与前文共用例句，题卡与查词分别有 318 个、339 个旧式音标标记。分四路独立编辑稿（词书 A1/A2、小舟 B、词形 C）并行编校，集成端补齐既有词条的线索/听写/进阶基准句修复、统一音标、查重回归与本地保存。基线与检查记录保留在本机忽略目录 `data/m21-twelfth/`。前端视觉与真实学习数据保持原状。

#### 并行集成结果

1. **词书与听写**　八册第 1,101–1,200 词共 800 个位置，跨册新增 405 个首次进入前 1,200 词的词条。补齐 367 个本句义和目标段 147 个首选译文（全库有首选译文词条增至 9,990 个，净增 149 个），367 词中保留 192 条原英文、改写 175 条；同步修复 `kilo`、`minute` 挖空，重写 `Atlantic`、`conqueror` 等 19 条不适合听写的首句，拆分 `English`、`underground`、`present`、`minute` 等 49 组共用例句（同步 `advanced-examples.json` 中 `dict-minute` 与 `dict-present` 的 `baseEn`），补齐 `X-ray`、`VCD`、`beancurd`、`gramme`、`rape`、`rehabilitate`、`capillary` 的句中线索与英文解释。八册前 1,200 词共 9,600 个题位、5,627 个不同词条、5,188 个去重听写句；雅思第 1,157 题与四级第 1,185 题进入第二难度层。
2. **本地小舟**　第 166–180 词新增 97 组提示与 194 条双语补例，优化 14 条原题使其更适合语境推理（`of`、`after`、`end`、`school`、`debate`、`enthusiasm`、`priest`、`demonstrate`、`obstacle`、`artistic`、`accidental`、`batter`、`retort`、`exemplary`），并补齐 `system`、`novel`、`stripe` 的第二例句，共新增 197 条补例。默认前 180 词去重为 1,299 词，连同 20 个进阶用法（`dict-novel` 在四级第 177 位与进阶题重合）合计 1,318 组提示、2,425 条补例。阻断全部网络请求后实测 1,440 个题位、5,520 次本地回答，其中第 31–180 词的 1,200 个题位均完成连续两次追问并准确回到原题翻译，网络请求为 0。
3. **独立词形与音标**　补齐此前遗留的 22 个纯词典词形（`closest`、`torn`、`meant`、`sowing`、`doing`、`done`、`flying`、`lying`、`risen`、`raised`、`raising`、`fallen`、`falling`、`hanging`、`hung`、`seeing`、`going`、`gone`、`founded`、`said`、`made`、`written`）的全部 66 条次例句，实现全库 121 个词书外独立词形 100% 四例全覆盖；另新增 20 个高频独立变形词（11 个仅总词典：`including`、`according`、`earlier`、`interested`、`supposed`、`greatest`、`prepared`、`surprised`、`proposed`、`continuing`、`armed`；9 个词书内：`planning`、`tired`、`worried`、`amazing`、`surprising`、`proceeding`、`fixed`、`concerned`、`involved`）的查词指南与 73 个例句标注。42 词共 168 个例句位置均通过精确查词、小舟随句追问、单空填词、听写与切句练习验证。前 1,200 词的题卡与查词旧式音标归零，`reviewed-phonetics.json` 增至 5,031 对，中文索引命中的 19,334 行原音标全部匹配。总词典可带入练习的次例句达到 369 词、1,086 条。

#### 数据完整性与回归

- `scripts/audit-context-senses.mts --pending` 已升级至校验各册前 1,200 词（9,600 题位）、前 180 词小舟素材、38,846 个词书位置及 121 个词书外词条，并保留前千词与前 1,100 词统计。核对全部 28,032 个默认学习位置及 14,936 个词条的正确选项位置，与基线 `5505829` 完全一致，0 移位。
- 本轮新增或改写的 409 条英文例句按听写归一化后，与 43,823 个原始词条的 100,331 条原句、6,256 条既有自编素材及同批新句逐一查重，结果 0 重复、0 跨词共用。动词变形回归覆盖 128 个原形回退、232 个非歧义变形、104 个独立词条优先命中、92 个歧义变形，0 报错。
- 修复 `tests/retention-target.test.ts` 中 `recordAnswer` 用例混用固定历史日期与 `Date.now()` 导致的跨日失败；同步 `tests/study-cues-browser.mjs` 中 `X-ray` 补齐句中线索 `an X-ray` 与本句英文释义后的断言。
- 下一轮（第十三轮）可继续推进各册第 1,201–1,300 词：新增 442 词（总计 6,069 词），缺 401 个本句义、140 个首选译文，20 句需修订后才能听写，`pierce`、`detest`、`magnify` 待修挖空；小舟第 181–195 词需补 94 组提示及 `company`、`fulfil` 第二例句；新段题卡与查词分别有 356 个和 375 个旧式音标待统一。全库仍有 4,946 个词条缺首选译文，姓氏 `Cance` 读音待核。

#### 本地验收

- `npm test` 通过 **505/505**（0 失败、0 跳过），TypeScript 零错误，`npm run lint -- --max-warnings=0` 零警告。
- `npm run test:api`、`npm run test:ai`、`npm run test:pages`（Pages Worker + PostgreSQL）均通过；Next 生产构建生成 55 页，Cloudflare Pages 本地演练构建生成 45 页。
- Chrome 回归通过 **Next 19/19 组**和 **Pages 14/14 组**（范围同第八轮）。`m21-study` 新增覆盖 GRE 第 171 词 `hover` 的题前提示、两次追问与原句翻译，以及 `minute`、`including`、`supposed`、`torn`、`lying` 的详情切句与音标切换。
- 验收仅使用临时数据目录和模拟 AI，未调用真实模型，未触碰真实学习数据，临时测试服务已全部停止，仅保存本地提交。

<a id="m21-eleventh"></a>
### 2026-12-21 · 八册第 1,001–1,100 词、小舟第 151–165 词与独立词形

从 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 干净提交 `ff50c74` 继续。默认前 1,100 词去重为 5,222 个，缺 317 个本句义、102 个首选译文，17 句未通过听写，`cup` 需修正挖空。题卡与查词分别有 271 个、279 个旧式音标。分三份独立编辑稿处理前 160 个词、小舟新增 101 组提示与 4 条第二例，以及 44 个常见词形的 132 条次例。集成端负责其余 157 个词、旧题复核、读音和查词联动、验收和本地保存。基线与检查记录放在本机忽略目录 `data/m21-eleventh/`。前端设计与实际学习数据保持原状。

#### 三路集成结果

1. **词书与听写**　八册第 1,001–1,100 词共有 800 个位置，跨册去重为 769 个词条，其中 341 个首次进入前 1,100 词。补全了 317 个本句义和 102 个首选译文，修复 17 个无法听写的首句和 `cup` 的挖空问题。317 条中保留 137 条英文，重写 180 条。八册前 1,100 词的 8,800 个题位都有本句义、英文解释、译文、音标、上下文线索和可还原的单一填空。合并后为 5,222 个不同词条、4,776 个不同听写句。
2. **本地小舟**　新增 101 组提示，沿用 57 条题面，重写 44 条题面。新题各配两条例句，另为 `commission`、`logic`、`grace`、`echo` 补齐第二例，共增加 206 条。默认前 165 词跨册去重 1,201 词，另有 20 个进阶用法，合计 1,221 组提示、2,228 条补例。拦截全部网络请求后实测 1,320 个题位、5,040 次问答，网络请求为零。第 31–165 词的 1,080 个位置都验证了第二次追问，最后请求翻译仍回到原题。
3. **独立词形与读音**　原定的 44 个词形和复查时发现的 14 个关联词形合计 58 个，其中 49 个在词书内，9 个只在总词典中。每个词形有 4 个可练习的语境，232 句均可单独填空、听写和向小舟提问。次例句中保留 84 条英文，改写 90 条。将 `got` 和 `married` 共用的句子拆开，避免合并听写时少练一个词。核对前 1,100 词时，题卡和查词的旧式音标标记均归零。查词、题卡和小舟的读音逐条比对通过。

#### 查词与发音复核

- 补录 8 个缺失的变形映射，连同原索引中已有但容易误解的 6 个变形，共为 14 个变形配置 28 条专用双语例句。直接词头和上游已有映射优先。输入 `borne` 可找到 `bear`，`lain` 与 `lied` 分开解释，`founds` 只举创办学校和公司的例子。校正 `drunk` 的过去分词标记，排除 `borning` 等错误关联。对照 Cambridge 的 [borne](https://dictionary.cambridge.org/dictionary/english/borne)、[lay 与 lie](https://dictionary.cambridge.org/grammar/british-grammar/lay-or-lie)、[found](https://dictionary.cambridge.org/dictionary/english/found)、[drunk](https://dictionary.cambridge.org/dictionary/english/drunk) 与 [bared](https://dictionary.cambridge.org/dictionary/english/bared)。
- 另有 105 个原形按词性筛选例句，其中本轮新增 7 个。核对 232 个非歧义变形，128 个回到原形，104 个优先显示独立词条。另有 92 个兼作复数等形式的结果未计入单义核对。上述统计按词形记录计数。
- 英式读音参考 Cambridge 的 [learned](https://dictionary.cambridge.org/pronunciation/english/learned)、[composite](https://dictionary.cambridge.org/pronunciation/english/composite)、[apparatus](https://dictionary.cambridge.org/pronunciation/english/apparatus)、[promulgate](https://dictionary.cambridge.org/pronunciation/english/promulgate) 和 [goodwill](https://dictionary.cambridge.org/pronunciation/english/goodwill)。本机用 Daniel 和 Samantha 分别试听 `learned` 和 `learnèd`。只有选中 /ˈlɜːnɪd/ 且使用这两个匹配地区的本机声音时，单词朗读才使用后者。原拼写、整句朗读、听写答案和在线发音请求保持原文。

#### 数据完整性

- `scripts/audit-context-senses.mts --pending` 检查 38,846 个词书位置、110 个仅词典可查的词条及各册前 1,100 题，保留前千词单独统计。14,936 个词书词条中，9,841 个已有首选译文，7,112 个已有本句标注。总词典有 327 个词条支持次例练习，共 960 条。核对 28,032 个默认学习位置及 14,936 个词条的答案索引，没有移位或丢失。
- 将 592 条新增或改写的英文按听写规则归一化，与 43,823 个原始词条中的 100,331 条例句、旧素材及同批新句比对，未发现重复。审校层保留原始词条编号和原文校验，不改底层词库。ESLint 排除 Git 已忽略的 `data/`，避免把私有数据库、备份和临时验收脚本当作项目源码。
- 后续可优先处理各册第 1,101–1,200 词。新增覆盖的 405 个不同词条中有 367 个缺本句义，147 个缺首选译文，19 句需要修订后才能听写，`kilo` 与 `minute` 的填空待修。小舟第 166–180 词还需 97 组提示，`system`、`novel`、`stripe` 待加第二例。全库仍有 5,095 个词条缺首选译文，姓氏 `Cance` 的读音待核。

#### 本地验收与接续复核 · 2026-12-22

- 12 月 21 日在独立测试目录完成最终验收。`npm test` 通过 503 项，无失败、取消或跳过。TypeScript、`npm run lint -- --max-warnings=0`、Next 生产构建（55 页）、Pages 本地预览构建（45 页）、临时 API、模拟 AI、Pages Worker 和本地 PostgreSQL 检查均通过。
- Chrome 回归通过 Next 19 组、Pages 14 组，范围同[第八轮](#m21-eighth)。两端均从 `slice` 的题前提示走到答题后两次举例，最后回到黄瓜原句的译文。另测 `borne`、`founds` 查词和 `provided`、`drunk`、`bear`、`cup` 切换例句。`learned` 的浏览器用例核对传给语音引擎的单词和整句，实际读音另用本机语音样本试听。
- 12 月 22 日核对末尾的输入和朗读日志，确认临时服务已停止。工作区和暂存区的 24 个非文档变更逐一匹配 `data/m21-eleventh/checks/verified-sha256.json`。本工作树复验的 57 项专项测试、TypeScript 和 ESLint 均通过。38,846 个词书位置的语境审计输出与已保存的报告一致。再核对全部默认题序和正确选项位置，未见变化。阻断网络后复验 5,040 次小舟回答，网络请求为零。
- 验收使用临时数据和模拟 AI，未调用真实模型，未操作或备份真实学习数据。手机真机、其他语音引擎和专业语言审校待验证。本轮只保存本地版本。

<a id="m21-tenth"></a>
### 2026-12-21 · 八册第 901–1,000 词、小舟第 136–150 词及读音和词形

从 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 干净提交 `cefbd91` 继续。本轮按三路并行推进词书语境、小舟本地素材和独立词形与读音，保持前端视觉由另一窗口负责。基线、编辑稿和检查日志保留在本机忽略目录 `data/m21-tenth/`，未改真实学习记录。

#### 三路交付

- **词书语境与听写**　八册每册前 1,000 词共有 8,000 个题位，跨册去重后为 4,881 个词条。第 901–1,000 段有 800 个位置、768 个不同词条，其中 351 个是前 900 词没有出现过的新词条。开工统计缺 334 个本句义、104 个首选例句译文，另有 22 条首句不能进入听写。本轮补齐了这些缺口，替换和校订 239 条首句、97 条次例句，并补上相关的 197 条译文记录。现在 8,000 个位置都能还原为原句、只有一个挖空并进入逐句听写。按英文去重后的合并听写为 4,409 句。
- **小舟本地问答**　每册前 150 词去重后有 1,100 个词条，连同 20 个熟词进阶用法共有 1,120 组提示。新增 100 组提示和 206 条双语补充例句，特别补齐 `adult`、`patch`、`provoke`、`diminish`、`accurate` 和 `military` 的第二例。禁网走完八册前 150 词的 1,200 个位置，完成 4,560 次本地回答，其中 960 个位置继续追问第二条例句，网络请求为 0。提示不会泄露目标词或中文选项，回答最后能回到当前题的原句。
- **独立词形、释义和读音**　新增并复核 44 个独立词形，共 176 个例句位置。10 个词在词书内，34 个词只从总词典入口进入，不加入默认词书。132 条次例句逐句检查，73 条保留原文，59 条改为更明确的自编语境。动词回原形回归覆盖 121 个词根和 216 个不同变形，明确动词变形没有错误。新增 `compliment` 的名词和动词读音，区分 `complimentary` 的免费或赞赏义与 `complementary` 的互补义。题卡初始发现 282 个、查词初始发现 293 个旧式音标标记，目标前千题和本轮独立词形均已换成统一音标。读音核对参考 [rendezvous](https://dictionary.cambridge.org/pronunciation/english/rendezvous)、[overture](https://dictionary.cambridge.org/pronunciation/english/overture)、[transient](https://dictionary.cambridge.org/pronunciation/english/transient)、[parliamentary](https://dictionary.cambridge.org/pronunciation/english/parliamentary)、[motif](https://dictionary.cambridge.org/pronunciation/english/motif) 以及 [Cambridge 的 compliment](https://dictionary.cambridge.org/pronunciation/english/compliment)。

#### 数据与顺序核对

- `scripts/audit-context-senses.mts --pending` 现在逐项检查八册前 1,000 词、38,846 个词书位置和 101 个词书外条目。它还检查填回目标词后必须恢复原句，避免挖空位置错位。当前报告为 4,881 个前千词条、4,409 条去重听写句、2,022 条小舟补例、709 条可进入词典练习的次例句和 9,739 个已有首选译文的词条。唯一仍没有可靠音标的是姓氏 `Cance`。
- 全库的本句语境校订、音标、补例和译文都通过了本地查重。新增或改写的 542 条英文与 100,331 条词典原句、既有素材及同批新句按英文词序比较，没有重复。前千题中没有缺句义、缺音标、双挖空或听写无法进入的问题。
- 更新例句后，自动避开相邻相同线索的规则把中考第 978 和 979 题的词条互换为 `baby`、`pupil`。全程仍保留 28,032 个题位，正确选项位置没有变化。这个局部题序变化已在离线检查中记录，手动移词、重新洗牌或插入复习仍会产生用户自己的题序。
- 全库仍有 5,197 个词条缺少首选例句译文，`Cance` 的读音也待专业来源确认。手机、其他系统语音、真实模型和专业语言审校不在本轮范围。

#### 本地验收

- `npm test` 通过 498 项测试。TypeScript、隔离源码 ESLint、Next 生产构建 55 页和 Pages 本地预览构建 45 页通过。API、模拟 AI、Pages Worker 与本地 PostgreSQL 检查通过。模拟 AI 使用本地注入响应，没有调用真实模型。
- Next 与 Pages 的 Chrome 回归各通过 19 组和 14 组。新增用例覆盖 `declare` 的提示、两次追问和原句翻译，`compliment`、`estimated`、`pitched` 的逐句读音切换，以及 `dream` 的详情读音。临时服务已经停止。
- 本轮没有改前端视觉设计，没有迁移真实学习数据，没有合并主分支、推送或发布。真实手机体验、专业词典审校和现网部署仍需单独验收。

<a id="m21-ninth"></a>
### 2026-12-20 · 第 801–900 词、小舟第 121–135 词和独立变形词

从 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 分支、干净提交 `411bda2` 接续。开工复核默认前 900 词缺 305 个本句义、96 个首例译文，18 个首句不适合听写。第 121–135 词缺 100 组提示，另有两组缺第二例句。三个独立编辑目录分担 165 个本句义、100 组小舟素材与 40 个独立变形词。集成端负责另外 140 个本句义、已有词条校订、读音与词形联动、回归及保存。基线与校验材料在本机忽略目录 `data/m21-ninth/`。本轮不动前端设计或真实数据。

#### 2026-12-21 · 三路集成

- **词书**　八册默认第 801–900 词有 800 个位置，跨册去重后有 752 个词条，其中 332 个没在前 800 词出现过。补齐 305 个本句义和 96 个首例译文缺口，保留 182 条原英文，改写 123 条。修正 18 条无法听写的首句，例如 `September` 和 `February` 改用不含数字的短句。旧题中有 46 个已标注词条缺英文解释和短语线索，这次一起补齐。
- **小舟**　第 121–135 词新增 100 组提示和 200 条双语补例，其中 33 组换用了更明确的原题。给 `triumph` 和 `gradual` 各补第二例句。每册前 135 词去重共 1,000 个词条，另有 20 组熟词进阶用法，合计 1,020 组提示和 1,816 条补例。模拟断网，逐题测提示、举例和原句翻译。1,080 个位置共 4,080 次本地回答，网络请求为 0。第 31–135 词的 840 个位置都可追问第二例。雅思默认第 131 词 `graphic` 已加入浏览器用例。
- **音标**　前 900 词原有 255 个题卡音标、262 个查词音标含旧式记号，两处复验均为 0。校订表按词条编号和原音标匹配，新增 291 对，累计 4,081 对。还修正了 `god` 的首音及 `fine`、`AIDS` 等无典型旧式标记的音标。所有直接从词书载入的词条中，296 个显示读音有变化。对照词典英文点词结果，4,530 个不同词条都能查到本句读音。中文索引中命中校订表的 15,864 行原音标全部吻合。原始词书与词典分片未改动。

#### 独立变形词与本句读音

1. 上轮的 40 个独立词形中有 10 个缺音标，22 个含旧式记号。补 `articulate` 的形容词和动词读音时发现 `articulated` 也优先命中独立词条，一并处理。共 41 个词形、43 种标注读音、146 个例句位置。5 个词在词书内，36 个只供查词与单独练习。保留 94 条原语料、1 条已有自编句，换写 14 条首句和 37 条次句，保留 4 条既有校译。最终稿含集成时对 `surveying`、`documented` 等的修订。
2. 逐个验证 41 次独立词形查词和 146 次随句追问。例句、翻译、读音与练习一一对应，146 句合并听写未丢题。对最近 51 个动词原形的 114 个明确变形做回归，73 个回到原形的动词义，41 个命中独立词条。例如 `documented` 保留独立读音，`documenting` 回到动词 `document`。兼作复数等有歧义的形式另计，未强制归为动词。
3. `carol` 原例全是人名，现可练习「圣诞颂歌」。`dwarf` 删除了虚构的奥运项目说法。`prop up` 首句线索扩为 `prop up this mirror`，防止小舟在没有句子编号时误解「把头垫高」。修正 `vacuum` 第二句的拼写提示泄题。词典现有 177 个词条的 514 条次例句可进入练习。
4. 读音复核参考 Cambridge 的 [articulate](https://dictionary.cambridge.org/pronunciation/english/articulate)、[articulated](https://dictionary.cambridge.org/pronunciation/english/articulated)、[dissect](https://dictionary.cambridge.org/pronunciation/english/dissect)、[vibrate](https://dictionary.cambridge.org/pronunciation/english/vibrate) 等条目。`incensed` 按[Collins 的 incense 词条](https://www.collinsdictionary.com/dictionary/english/incense)区分激怒和奉香义。`surveying` 示范 [Oxford 的动词读法](https://www.oxfordlearnersdictionaries.com/definition/english/survey_2)和 [Collins 的名词读法](https://www.collinsdictionary.com/dictionary/english/surveying)，两种重音可有变体。
5. 本机 Daniel 和 Samantha 单独读 `articulate` 时都偏向动词结尾。试听后仅对这两个本机声音和形容词音标启用辅助拼读，选到动词时仍读原词。整句、在线请求、题面和听写答案保留原拼写。没有为 `incensed` 和 `surveying` 强制替换拼读，单词朗读未必体现两种重音。手机及其他语音引擎未验证，仍需专业语言审校。

#### 数据核对

- 八册默认前 900 词共 7,200 个位置、4,530 个不同词条。有本句义、英文解释、短语线索、译文和音标，逐条可单空填词和听写。按英文去重的合并听写共 4,047 句。考研第 853 词进入第二难度层。默认自动精简后全程 28,032 个位置的编号、顺序以及原题答案位置与基线相同。手动移词、改变种子或插入复习后实际顺序可能不同。
- 全库 14,936 个词条中，有首句本句义的从 6,136 个增至 6,444 个，有首例译文的从 9,522 个增至 9,627 个。目标以外多覆盖 `cater`、`beneficiary`、`riders`、`insulting`、`inclined`、`fauna`、`orchid`、`compressed`、`snip`，无已译词条回退。总共替换首句 173 条、次句 57 条。连同新增的 202 条小舟补例，432 条新英文与词典原句及本批例句按英文词序查重，未发现重复。
- 基线、三份编辑稿、集成调整、检查脚本与日志都在本机忽略目录 `data/m21-ninth/`。提示组完成文本润色后遇到额度中断，集成时已从最终文本重新生成并对照 `411bda2` 检查，原题和补例合计 300 句通过。核对最终结果以 `checks/audit.log`、`checks/offline-ask.json`、`checks/overall.json`、`checks/verbs.json`、`checks/forms-check.json` 及受版本控制的内容为准。

#### 本地验收与后续

- `scripts/audit-context-senses.mts --pending` 核对 38,846 个词书位置与 101 个词书外词条。497 项单测通过，TypeScript、隔离源码 ESLint 零警告、Next 生产构建 55 页、Pages 本地预览构建 45 页通过。隔离 API、模拟 AI、Pages Worker 和本地 PostgreSQL 检查通过。未调用真实模型。
- 本机 Chrome 回归在更新朗读后复跑，Next 19 组、Pages 14 组全部通过，范围与[上一轮](#m21-eighth)相同。`m21-study` 新增 `graphic` 提示和连续追问、独立变形词、`articulate` 等三个词的读音切换。`m21-pronunciation` 覆盖朗读用词、还原原句和隐藏拼写。`word-audio` 用本机 Daniel 和 Samantha 分别完成 `articulate` 第一、三句对应的单词朗读。完成事件与实际音质分开核对，前述试听使用本机单词样本。临时服务已停。没有改动前端设计、操作真实学习数据、合并主分支、推送或发布。
- **下一轮候选**　默认第 901–1,000 词跨册去重 768 个，比前 900 词新增 351 个。还缺 334 个本句义和 104 个首例译文，22 条首例未通过听写，`dream` 未通过单空检查。小舟第 136–150 词需补 100 组提示，`adult`、`patch`、`provoke`、`diminish`、`accurate`、`military` 各需第二例句。下段题卡有 282 个、查词有 293 个旧式音标。全库仍有 5,309 个词条缺首例译文，姓氏 `Cance` 的读音待核。

<a id="m21-eighth"></a>
### 2026-12-20 · 第 701–800 词、小舟第 106–120 词和旧式音标

在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 从 `13b8fd7` 继续。开工时八册默认前 800 词去重共 4,198 个，缺 317 个本句义、99 个首例译文。小舟前 120 词需补 107 组提示和两个已有词的第二例句。三份独立稿件分别负责 165 个本句义、小舟素材与前 105 词中的 164 个旧式音标。集成端负责另 152 个本句义、其余音标、查词与练习一致性和回归。沿用前端分工，不改视觉设计。基线与验证记录放在本机忽略目录 `data/m21-eighth/`。

#### 三路交付

- **词书**　八册第 701–800 词共 800 个位置、745 个词条。补齐 317 个本句义和 99 个译文缺口，保留 190 条原英文，另写 127 条双语短句。八册默认前 800 词共 6,400 个位置、4,198 个不同词条，均有当句释义、译文和读音，能单独挖一个空、逐句听写。合并听写按英文去重后为 3,751 句。精简后全程 28,032 个位置的词条编号、顺序及原题答案位置与基线一致。手动移词、更换种子或插入复习会改变实际题序。
- **小舟**　第 106–120 词新增 107 组提示、214 条补充例句，另为 `unlikely` 和 `necessity` 各补一条。34 条新提示对应的原题改为双语短句。前 120 词共 900 个不同词条，另加 20 个熟词进阶用法，共 920 组提示、1,614 条补例。禁网逐个测试 960 个位置，共 3,600 次本地回答，联网请求为 0。第 31–120 词的 720 个位置都能连续问两条例句，再翻译回原题。
- **音标**　查词和题卡按词条编号及原音标匹配 3,790 组校订，保留自建内容、已变更的上游读音和原有的分义读音。未改词书、词典原始分片。按 ASCII 重音符、冒号或西里尔 `ә` 统计，默认前 105 词原有 164 个旧式音标，前 700 词有 899 个，前 800 词有 1,162 个，查词有 3,406 个。复验这些位置均为 0。另校正了不含这些标记的短词，例如 `this`、`book`、`side`。直接从词书加载时有 1,313 个词条的音标变化，其中包括 `novel` 的基础名词用法。英文点词逐个检查 4,198 个词，均能查到当前例句的读音。中文索引中命中校订表的 14,765 行原音标均匹配，另做了中文反查抽测。

#### 例句、读音与追问

- 中考默认第 107 词 `cause` 讲为教育平等筹款。提示先引导看 `raised money`，答后两例分别讲和平事业和公益募捐。托福默认第 735 词 `haven` 的原始四句都来自 `haven't` 的误匹配，现有四个名词用例。挖空排除直撇号和弯撇号的否定缩写，保留 `can` 在 `can't` 中的用法。`enjoy` 仍用原句。
- 另外改写了 `seem`、`atom` 的双空题及 `patience` 与 `source` 的重复题。为 `dictate` 区分第一句和第三句的短语，确保小舟拿不到来源编号时也能判断本句义。补齐 9 条含数字、太短或太长的旧次例句，改写 `throughout` 的一条补例。校验现在覆盖默认前 800 词、129 个词条的 379 条可选次例句及 1,614 条小舟补例，均能单独挖一个空并进入听写。
- 给 `impact`、`allied`、`legitimate`、`excess`、`combat`、`initiate`、`supplement`、`complement`、`document`、`appropriate`、`dictate`、`ferment`、`pervert`、`torment`、`converse` 共 15 个词逐句标注 60 例，切换词性时使用本句读音。另加 `haven` 的三条例句，新增 48 条可直接带入练习的次例句。前 105 词的 164 个旧式音标及新增 107 组小舟素材逐词对照英音，其他词按词义复核并抽查。参考 [Cambridge 对 impact 的标注](https://dictionary.cambridge.org/pronunciation/english/impact)、[document](https://dictionary.cambridge.org/pronunciation/english/document)、[supplement](https://dictionary.cambridge.org/pronunciation/english/supplement)、[ferment](https://dictionary.cambridge.org/pronunciation/english/ferment)、[converse](https://dictionary.cambridge.org/pronunciation/english/converse)、[Oxford 的 complement 名词](https://www.oxfordlearnersdictionaries.com/definition/english/complement_1)及[动词](https://www.oxfordlearnersdictionaries.com/definition/english/complement_2)、[Collins 的 legitimate](https://www.collinsdictionary.com/dictionary/english/legitimate)。同一用法可能有其他英音变体。
- 为 50 个动词原形补小舟的词义、读音和搭配。实测 111 个明确的动词变形，71 个实际查回原形，均选中对应的动词读音与释义。其余 40 个命中独立词条，保留独立词条优先规则，未逐一审校。例如 `documenting` 回到 `document` 的动词读音，`impacts` 可以是名词复数或第三人称单数，仍列两种读法。
- 实际试听本机 Daniel 和 Samantha 的单词样本。为 `impact`、`allied`、`legitimate`、`excess`、`ferment`、`converse` 增加辅助拼读，仅在这两种本机声音、对应口音与当前音标都匹配时使用。题面、拼写、整句朗读和在线请求保留原文。其他九词已分开标注音标，合成器单独读词时仍可能读成同一个音。未做专业审音或手机实听。
- 全库有本句义的词条从 5,819 增至 6,136。有首例译文的从 9,421 增至 9,522，额外覆盖共用原句的 `pronoun`、`wily`。无已译词条退回缺译。三路共替换 164 条首例、34 条次例句。按来源编号新增 64 条补译、校订 102 条原译、更新 8 条旧补译、移除 27 条失去引用的旧补译。还有 5,414 个词条、5,296 个不同原句待译。姓氏 `Cance` 仍缺可靠读音。

#### 验收与边界

- `scripts/audit-context-senses.mts --pending` 核验八册 38,846 个原始位置和 65 个词书外词条。第一轮暴露 `dictate` 第三句的提示短语冲突，修正后全量回归通过。最终 495 项单测通过，TypeScript、隔离源码 ESLint 零警告、Next 生产构建 55 页、Pages 本地预览构建 45 页通过。隔离 API、模拟 AI、Pages Worker 与本地 PostgreSQL 检查通过，未连接真实模型或线上数据。
- Chrome 本地回归覆盖答题、隐藏拼写、双例追问、原句翻译、动词变形、切换词性与音标、听写、进度隔离。模拟语音用例检查送给引擎的文本，单词试听另用本机声音合成样本。脚本、基线和详细结果在本机 `data/m21-eighth/`，包含 `checks/audit.log`、`checks/offline-ask.json`、`checks/overall.json` 和 `checks/verbs.json`。无前端设计变更、真实用户数据写入、合并、推送或发布。
- Chrome 的 Next 19 组、Pages 14 组最终全部通过。Next 的 `m14-confusable` 曾在错题重练后返回词组、清空搜索时等待「混合练习 · 8 题」超时一次。返回逻辑在下一帧将焦点交给标题，测试现在等待焦点归位，再分别检查清空筛选和切换分类的结果。未更改页面行为或延长超时。复验在 Next 和 Pages 各连续通过 5 次。两端共测 `m21-pronunciation`、`m21-study`、`m14-confusable`、`m201-spelling`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning`、`m11-book-comparison`、`m15-sentence-dictation`、`study-cues`、`m13-guides`、`m9-lexicon`、`m8-depth-listen-byok`。Next 另测 `m20-motion`、`m19-cling-upgrade`、`study-expressions`、`study-input`、`word-audio`。本机测试服务均已停止。
- **后续候选**　默认第 801–900 词跨册去重 752 个词条，相对前 800 词新增 332 个。缺 305 个本句义、96 个译文，18 条例句需调整后才能听写。小舟第 121–135 词缺 100 组提示，`triumph` 和 `gradual` 各缺第二例句。下一段题面有 255 个、查词有 262 个旧式音标。前述 40 个独立变形词中另有 10 个缺音标、22 个含旧式记号，宜分别核对其词义和读音。

<a id="m21-seventh"></a>
### 2026-12-20 · 第 601–700 词、小舟第 91–105 词和词性重音

集成工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 从 `e04d5af` 继续。八册默认前 700 词去重共 3,861 个，开工时缺 382 个本句义和 116 个首例译文。前 105 词共 793 个，缺 108 组小舟提示，另有 5 个已配提示的词要补第二条例句。三份独立稿件分别负责 195 个本句义、小舟教学素材和多读音词。集成端处理余下 187 个本句义、重叠词、朗读和统一验收。基线和记录在本机忽略目录 `data/m21-seventh/`。沿用前端分工，不改视觉设计。

#### 三路交付

- **词书与听写**　第 601–700 词有 800 个位置，跨册去重共 758 个词条。补齐 382 个本句义和 116 个首选例句译文，其中 222 个保留原英语句子，160 个使用新编双语句。修正了把 `feat` 用作长度单位和把 `twice a month` 译为「每两个月一次」等问题。八册默认前 700 词共 5,600 个位置，3,861 个不同词条都有本句义、译文、音标和可挖空的目标词。自动精简后保留的全部 28,032 个位置与基线逐项一致，答案位置未变。手动移除、重新洗牌、插入复习会改变实际题序。
- **小舟**　第 91–105 词新增 108 组提示和 216 条双语例句，另为 `argue`、`represent`、`chapter`、`experimental`、`liability` 各补一个第二例句。前 105 词去重共 793 个，另有 20 个熟词进阶用法，合计 813 组提示、1,398 条补充例句。替换了 40 个新提示对应的首例，保留 `sprout` 有来源记录的种子发芽例句。八册 840 个位置禁网测试共获得 3,120 次本地回答，网络请求为 0。第 31–105 词共 600 个位置均能连续追问两条不同的例句，随后翻译回原题。
- **词性和发音**　为 32 个词补齐查词说明和 128 条逐句标注，每词四句，两个读音各有上下文。第 2–4 句新增 96 个可直接带入练习的用法。另有 `neutralize` 原来的优先例句回到词典第二句，仍可带入单词练习。全库现有 113 个词条的 331 条次例句可带入相应用法。英音核对依据包括剑桥词典的 [compact](https://dictionary.cambridge.org/pronunciation/english/compact)、[delegate](https://dictionary.cambridge.org/pronunciation/english/delegate)、[convict](https://dictionary.cambridge.org/pronunciation/english/convict)、[construct](https://dictionary.cambridge.org/pronunciation/english/construct)、[insult](https://dictionary.cambridge.org/pronunciation/english/insult)、[survey](https://dictionary.cambridge.org/pronunciation/english/survey)、[resume](https://dictionary.cambridge.org/pronunciation/english/resume)、[buffet](https://dictionary.cambridge.org/pronunciation/english/buffet) 和 [protest](https://dictionary.cambridge.org/pronunciation/english/protest)。

#### 交叉检查与使用示例

- 逐句听写保留原有 4–14 个英文词的限制。新稿中有 11 条沿用的原句含数字或过长，已经改编。再核对前 700 词时发现另有 94 个早期首句无法参加听写，已改用短句，同步更新 24 组小舟素材的原句，其中 7 组提示也跟着改写。全量校验现在逐个检查 5,600 个位置能否单独进入听写。跨册合并听写时按原有规则去重，保留 3,456 个不同句子。32 个多读音词的 128 句和新增 221 条补充例句也分别通过听写筛选。
- `board` 的基础句是对弈前摆放棋子，进阶句是董事会投票任命董事。基础句改编后不带外部语料编号，进阶匹配需同时满足词条一致、无外部编号和基础句全文一致。校验编写的基础句对应哪条原文，防止上游改句、换成其他例句后误套进阶题。`draw` 保留「平局」这一自动精简特例。
- 六级默认第 99 词 `delegate` 可先问「给我一点提示」，答题后再问「再举个例子」「还有呢」「把整句话翻译成中文」。两个补充例句谈校务委员会和会议代表，最后回到同学选举的原句。切到词典第二句后是「委派，交办」。进入听音默写时沿用第二句读音，仍需拼写 `delegate`，返回详情后可继续练习同一句。另可比较 `compact` 的第一句「小巧的」、第三句「协定」、第四句「压实」。
- 实际试听本机 Daniel 和 Samantha 各 20 个单独合成的样本，覆盖 `record`、`conduct`、`construct`、`convict`、`convert`、`protest`、`compact`、`delegate`、`resume`、`buffet` 各两种读音。新增的辅助拼读只对两种匹配口音的本机声音、精确词条和当句音标生效。整句、在线请求、题面和判分沿用原拼写。试听用于辨别两种用法，不能保证每个音素和重音都与词典录音一致。
- 八册 14,936 个词条中有本句义的从 5,425 增至 5,819，首例有译文的从 9,296 增至 9,421。无已译词条退回缺译，尚有 5,515 个词条涉及 5,393 个不同英语原句待译。三路合计替换 301 条首例、37 条次例句。按原句编号统计，补译 99 条、修订 139 条上游译文、更新 8 条本地补译、移除 73 条不再引用的补译。未改动原词典和词书分片。

#### 验收与边界

- `scripts/audit-context-senses.mts --pending` 检查 38,846 个原始位置、65 个词书外条目、331 条可选次例句。新增例句回归覆盖逐句听写、当前词性读音、切换回第一句、进阶题和无关例句隔离。492 项单测、TypeScript、隔离源码 ESLint 零警告、Next 生产构建 55 页、Pages 本地预览构建 45 页均通过。API、模拟 AI、Pages Worker 与本地 PostgreSQL 通过，无真实模型调用。
- Chrome 中 Next 与 Pages 各通过 14 组共用场景，含 `m21-pronunciation`、`m21-study`、`m14-confusable`、`m201-spelling`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning`、`m11-book-comparison`、`m15-sentence-dictation`、`study-cues`、`m13-guides`、`m9-lexicon`、`m8-depth-listen-byok`。Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-expressions`、`study-input`、`word-audio`，共 19 组。模拟语音核对传给引擎的文本。本机真实 Web Speech 检查英美两种声音分别完成 `delegate` 的名词和动词朗读，以及停播、重播和听写流程。
- 设备列表无可用 Android 设备，iOS 检查提示 `unable to find utility "simctl"`。手机实听、其他系统语音、在线音源、专业教学审校及新前端联调待验证。仅使用隔离测试数据。临时服务已停，未改真实学习数据、合并、推送或发布。
- **后续候选**　前 800 词去重共 4,198 个词条，第 701–800 词还缺 317 个本句义和 99 个首选例句译文。前 120 词去重共 900 个，小舟第 106–120 词需 107 组提示和 `unlikely`、`necessity` 各一条第二例句。前 700 词中有 899 个音标含旧记号（撇号、英文冒号或 `ә`），其中前 105 词涉及 164 个。这是格式筛查结果，读音需要结合词性和上下文逐项复核。八册内的姓氏 `Cance` 仍缺可确认的读音。

<a id="m21-sixth"></a>
### 2026-12-20 · 第 501–600 词、小舟第 76–90 词和变形词发音

在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 从 `1f8d190` 继续。开工时八册新用户默认前 600 词共 3,463 个不同词条，缺 389 个本句义和 119 个首选例句译文。前 90 词去重共 685 个，缺 105 组小舟提示，另有 4 个已有提示的词还需补充第二条例句。三路各写独立稿件，分别处理第 501–600 词中的 196 个本句义、小舟教学素材和 96 个独立变形词的查词与首例。集成任务完成余下的 193 个本句义，核对多音词其他例句和朗读，合并后统一复测。基线与验证记录放在本机忽略目录 `data/m21-sixth/`。沿用前端分工，不改视觉设计。

#### 三路内容和学习顺序

- **八册第 501–600 词**　800 个位置涉及 756 个不同词条。本轮补齐 389 个本句义和 119 个首选例句译文缺口。389 个词中，235 个保留英语原句，154 个改用词舟编写的双语例句。八册默认前 600 词共 4,800 个位置，去重后 3,463 个词条均有本句义、中文译文、明确的音标及可挖空的目标词。自动精简后保留的 28,032 个位置与基线逐项对比，词条编号和顺序全部一致。中考第 449 词和高考第 231 词进入第二难度段。用户重新洗牌、手动移除或插入复习时，实际题序会变化。
- **小舟第 76–90 词**　新增 105 组提示及 210 条双语例句，给 `indeed`、`assault`、`landscape`、`mode` 各补一条例句。29 个词的主例句改写后同步更新提示。八册默认前 90 词去重共 685 词，另有 20 个熟词进阶用法，合计 705 组提示、1,177 条补充例句。禁网验证逐个走完 720 个位置，提示、追问和整句翻译共 2,640 次本地回答，网络请求为 0。第 31–90 词的 480 个位置均能连问两条不同的例句。考研第 79 词 `deficit` 可试「给我一点提示」「再举个例子」「还有呢」「把整句话翻译成中文」，最后应回到俱乐部支出超过收入的原句。
- **独立词形和读音**　校对了 96 个独立词条的查词说明和首选例句，其中 31 个在八册内，65 个仅可从总词库等入口练习。后者标记为 `dictionaryOnly`，不加入词书或默认队列。另核对 `fell`、`housing`、`reading`，本轮共新增 95 个查词说明、修订 4 个。19 个有多种读法的词共 76 条例句都核对了本句义、音标和译文。新增 19 条对照例句，按词条、原句编号和英文全文匹配，改写后不再带原语料编号。复核依据包括剑桥词典的 [bowed](https://dictionary.cambridge.org/pronunciation/english/bowed)、[wound](https://dictionary.cambridge.org/pronunciation/english/wound)、[used](https://dictionary.cambridge.org/pronunciation/english/used)、[led 和 LED](https://dictionary.cambridge.org/pronunciation/english/led)，以及牛津词典的 [Reading 地名](https://www.oxfordlearnersdictionaries.com/definition/english/reading_2)。
- **整库变化**　14,936 个八册词条中，有专门本句义的从 5,018 增至 5,425，首选例句有译文的从 9,170 增至 9,296，已译词条没有退回缺译。余下 5,640 个词条涉及 5,512 个不同英语原句。三路合计替换 200 个首选例句，另给无原句的 `subordinated` 新编一例。按原句编号统计，新增 86 条补译，修订 213 条原译，更新 17 条已有补译，移除 12 条不再引用的补译。原词书和词典分片保持不变。

#### 查词、练习和朗读

- 查询 `led` 可见 `lead` 的过去式和过去分词，查询 `LED` 或「发光二极管」会选中第三句。查「雷丁」或 `Reading` 会选中地名例句。两种拼写共用各自原有词条编号。小舟区分原词形、词性、词义和音标，避免在同一轮追问中换成另一读法。
- 80 个词条中有 234 条带已核读音和译文的次例句，可从详情进入相应用法的单词练习。词书内的词还能从详情进入听音默写，听写链接用例句序号保留选择，不写出答案。加载所选例句失败时可以重试。临时题卡保留原有词条编号和正确选项位置，不覆盖默认题卡。可从中考 `read` 的第二句进入听写，填 `read`，返回时应停在第二句。再进单词练习，题面应是读法语书的句子。直接打开默认题卡仍为过去分词。
- 词条点读、学习页自动朗读、R 键、听写和磨耳朵按当前词条及音标选择本机读法。支持的同音词仅用于单词合成，如过去分词 `read` 用 `red`，原形用 `reed`。原拼写用于显示、核对、整句朗读和在线请求。无可靠匹配时保留原文。需特殊拼读的词只对本地 Daniel 英式和 Samantha 美式启用。
- 用系统语音分别合成并试听了两组各 20 个样例，覆盖 `read`、`bow`、`bowed`、`wound`、`used`、`does`、`led / LED`、`rows`、`tearing`、`reading / Reading`。另用 Chrome 实测两种声音的朗读事件、停播和听写。浏览器里的模拟语音用于检查传给引擎的文本和操作顺序。未逐一试听全部读音，重音、弱读及其他设备与在线服务的实际效果仍取决于语音引擎。

#### 验收和后续

- `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 核对全部 38,846 个词书位置、65 个词书外条目及上述 234 条可选例句。复核发现 `going` 首句、`rowing` 两个次例句在拼写提示里写出了目标词，已改为中文说明并增加检查。三条 `August` 例句现用各自的上下文识别，带原句编号和仅有句子时均能匹配到同一条标注。
- 优先回归 `m21-pronunciation` 和 `m21-study`。前者覆盖切句、单词与整句、自动朗读、R 键、听写往返、大小写、加载失败重试和上述三道拼写题，后者新增 `deficit` 提示和连续追问。旧回归中 `mm` 的新例句可直接挖空，`natural` 改用天然湖泊例句，释义需展开。已更新检查，同时保留无例句回退和 `10mm` 不能拆词挖空的单测。早期语音测试的演示词书路径已停用，改从高考词书搜索 `dict-allocate`，继续检查无语音环境、播放中断、临时账号导入和跨标签页切换。
- `npm test` 通过 490 项，TypeScript 通过，隔离源码 ESLint 零警告。Next 生产构建 55 页，Pages 本地预览构建 45 页。API、模拟 AI、Pages Worker 与本地 PostgreSQL 集成检查通过，均使用隔离测试数据。
- 隔离 Chrome 中，Next 和 Pages 各通过 14 组回归，包含 `m21-pronunciation`、`m21-study`、`m14-confusable`、`m201-spelling`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning`、`m11-book-comparison`、`m15-sentence-dictation`、`study-cues`、`m13-guides`、`m9-lexicon`、`m8-depth-listen-byok`。Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-expressions`、`study-input`、`word-audio`，合计 19 组。Pages 的 `m9-lexicon` 曾在点击「重试查词」时超时，日志显示按钮在点击前被移除，原脚本随后连过三次。测试改为等手动重试成功后再放行延迟的词书请求，断言重试新增请求且词书随后成功加载。两套站点各连续通过三次，保留原有超时设置。此处只调整测试时序。
- 本轮仅在集成工作树保存。未改动视觉设计或真实学习数据，未调用真实模型、合并主分支、推送或部署。测试使用临时数据目录，未对真实数据库执行迁移或备份。本地验收日志和编辑稿保存在 Git 忽略的 `data/m21-sixth/`，以实际提交内容为准。
- **后续候选**　按当前默认顺序，前 700 词去重共 3,861 词，第 601–700 词还缺 382 个本句义、116 个首选例句译文。小舟第 91–105 词尚需 108 组提示，另有 5 个已有提示的词需要第二条例句。姓氏 `Cance` 仍缺可靠读音。专业教学审校、手机真机核听和新前端联调待另行安排。

<a id="m21-fifth"></a>
### 2026-12-20 · 第 401–500 词、小舟第 61–75 词和多音词、易混词

在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 从 `e8882a8` 继续。开工时按八册新用户默认顺序统计，前 500 词共 3,046 个不同词条，444 个缺本句义，111 个缺首选例句译文。每册前 75 词去重共 580 个，需要新增 113 组小舟素材。多音词先从 39 个常见词的 156 条实际例句开始。三路分别写独立编辑稿，主任务处理其余词条、易混词、交叉核对和集成。基线、编辑稿及验收记录放在本机忽略目录 `data/m21-fifth/`。沿用前端分工，不改视觉设计。

#### 合并结果

- **第 401–500 词**　800 个位置涉及 758 个不同词条，补齐了 444 个本句义和 111 个首选例句的译文缺口。444 个词条中，304 个沿用原文，另有 140 个换成词舟编写的双语例句。八册默认前 500 词共 4,000 个位置，均有按原句匹配的释义、中文译文、音标和挖空练习。与基线对比，自动精简后保留的 28,032 个位置的词条编号和顺序全部一致，相邻同句及前三个字母相同的均为 0 对。中考从第 449 词、高考从第 231 词进入第二难度段。重新洗牌、手动移出或插入复习后，实际顺序会变化。
- **小舟第 61–75 词**　新增 113 组提示和 226 条双语例句。另有 7 个词已在其他词书配过提示，其中 `resolution`、`sustain`、`scandal` 各补第二条例句，合计新增 229 条。为 18 个词替换难以判断词义的主例句，并同步改写提示。现在各册前 75 词去重后有 580 个词，加上 20 个熟词进阶用法，共 600 组提示、963 条补充例句。三路编辑任务曾因额度中断，已从保存的稿件恢复，补写余下的 218 个语境和 13 个查词说明，统一合并、校验。
- **多音词与多义词**　复核 48 个词的 192 条例句，其中 45 个词在查词页列出两种读音。新增 30 条用于展示另一种用法的次例句，见 `content/contrast-examples.json`。次例句须同时匹配词条编号、原句编号和英文原文，自编句不沿用语料库编号。复核时发现 `row` 和 `subject` 各有两句用相同的短语作线索，现已区分。统一 `discard` 的动词重音，名词表示弃牌时使用另一读音。可对照 [Cambridge 的 discard 读音](https://dictionary.cambridge.org/pronunciation/english/discard)和 [bow 的读音](https://dictionary.cambridge.org/pronunciation/english/bow)。
- **动词变形与反查**　小舟新增 46 个词的动词说明、77 条搭配及 4 条补充例句，见 `content/companion-verb-senses.json`。按词典给出的变形关系检查了 100 种明确的动词形式。只有查词落到原形且词形只对应动词时才使用这一组，保留独立词条和复数等歧义。问 `conducted`，小舟只展示原形 `conduct` 的动词用法。问 `rowed`，划船和争吵都保留。中文搜「争吵」时，读音注释不影响完整命中。抽查参考 [conduct](https://dictionary.cambridge.org/pronunciation/english/conduct)、[row](https://dictionary.cambridge.org/pronunciation/english/row)、[content](https://dictionary.cambridge.org/pronunciation/english/content) 和 [invalid someone out](https://dictionary.cambridge.org/dictionary/english/invalid-out)。
- **易混词**　四类各增加两组，现有 40 组、80 个词、160 道双语题。新收录 `bring / take`、`cloth / clothes`、`breath / breathe`、`site / sight`、`choice / choose`、`conscience / conscious`、`continuous / continual` 和 `classic / classical`。从词典可直接进入对应练习。
- **整库变化**　有专门本句义的词条从 4,548 个增至 5,018 个。三路合计新增 166 条自编主例句，新增 74 个查词说明、更新 7 个。按来源编号统计，新增 88 条补译，修订 262 条原译，更新 1 条旧补译，移除 10 条不再引用的译文补丁。八册首选例句有译文的词条从 9,054 个增至 9,170 个，无已译词条退回缺译。余下 5,766 个词条涉及 5,632 个不同英文原句。原词典和词书分片均未改动。

#### 验收与复测

- `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 检查了 38,846 个词书位置、14,936 个不同词条，另核对默认前 500 词、前 75 词提示、第 31–75 词双例句及新编对照句。八册仍只有姓氏 `Cance` 的查词和练习音标待核。无待复核的句中大小写冲突。
- 禁用网络，逐题向小舟索取提示、补充例句和原句译文。八册 600 个位置共 2,160 次本地回答，网络请求为 0。第 31–75 词的 360 个位置均能连问两条不同的补充例句。中考第 64 词 `run` 先提示特卖会的时长，接着举展览和暑期课程的例子。六级第 74 词 `pitch` 提示地点与帐篷，两次追问分别得到湖边和草地上的例句，索取翻译时回到题目原句。
- 联调时可从 `bow` 的第二句切到第四句，看「鞠躬」与「琴弓」的译文和音标切换。再从 `close` 的第四句回到第一句，看「关门」变为「快到十点」。在 `breath` 词条点「辨析 breath / breathe」，两题应各考一个词，作答后显示译文且不改动背词进度。
- `npm test` 通过 485 项，类型检查通过，隔离源码 ESLint 零警告。临时目录中的 Next 生产构建生成 55 页，Pages 预览构建生成 45 页。API、本地注入响应的 AI、Pages Worker 和本地 PostgreSQL 集成检查通过。
- 两套构建的隔离 Chrome 访客都通过 `m21-study`、`m14-confusable`、`m201-spelling`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning`、`m11-book-comparison`、`m15-sentence-dictation`、`study-cues`。Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-expressions`、`study-input`，合计 14 + 10 组。临时服务均已退出。未接触个人学习数据、调用真实模型、修改视觉设计、合并主分支、推送或发布。
- **后续候选**　按当前默认顺序，各册前 600 词去重共 3,463 个词条。第 501–600 词还缺 389 个本句义和 119 个首选例句译文。小舟第 76–90 词尚需 105 组提示。独立词典里的同形变体如 `bowed` 仍按其自身条目查询，未逐一校正。专业教学审校、实际语音核听、真机和新前端联调待另行安排。

<a id="m21-fourth"></a>
### 2026-12-20 · 第 301–400 词、小舟第 46–60 词和缺失音标

在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 继续，基线 `4508c92`。固定新用户默认队列，前 400 词共 2,580 个不同词条，528 个缺专门的本句义，142 个缺首选例句译文。前 60 词需补 115 组小舟素材。八册有 455 个练习词条缺音标，另有 4 个词条仅在查词时缺音标。三份编辑稿独立编写，主任务合并、核对重叠词条并验收。基线与测试结果存于本机忽略目录 `data/m21-fourth/`。沿用视觉设计分工，只做本地内容、逻辑和检查。

#### 合并与出题核对

- **每册第 301–400 词**　补齐 528 个本句义和 142 个首选例句译文缺口，其中 405 条保留英文原句，123 条改用词舟新编双语句。首次学习前 400 词的 3,200 个位置全部有本句义、译文、音标和可挖空例句。去重共 2,580 个词条。与基线逐项比较，八册精简后保留的 28,032 个位置顺序不变，相邻同句及前三个字母相同的均为 0 对。高考从第 231 个词进入第二难度段。重新打乱、手动排除和插入复习会改变实际顺序。
- **小舟第 46–60 词**　120 个位置对应 119 个不同词条。另册已配过 `defence`、`scale`、`crystal` 和 `charter`，后两者各补第二条例句。新增 115 组提示和 230 条双语例句，另有上述两条补充。将 12 条较难从语境判断或搭配不当的主例句换成新句，并同步更新提示。前 60 词去重有 467 个词条，加上 20 个进阶用法，共 487 组提示、734 条补充例句。
- **音标和词义**　补齐 454 个练习词条的音标，另补 `surprisingly`、`states`、`remaining`、`turnpike` 的查词音标。补录按原 ID 匹配，上游已有读音时保留上游值。多音词的通用查词可以列出两种读法，题面使用匹配当前例句的读音。单独核对 132 个缺音标词条的语境，纠正其中 38 个词性，改写 25 条主例句。新增 54 条查词说明，含 `hats`、`ideas`、`furnished` 等易错词。另为 9 个词的 3 条主例句和 25 条其他例句分别标注读音与词义。保留原词典分片和既有学习 ID。
- **核对边界**　八册的题面和查词均只剩 `dict-cance` 缺读音。例句中的 `Ms. Cance` 使用姓氏，[FamilySearch 姓氏资料](https://www.familysearch.org/en/surname?surname=cance) 未提供可用于该人名的读音，保留空值待核。英式音标对照抽查了 [discharge 的动词、名词重音](https://dictionary.cambridge.org/us/pronunciation/english/discharge)和 [elusive 的起始元音](https://dictionary.cambridge.org/pronunciation/english/elusive)等。独立总词典共 43,823 个词条，计入本轮补录后仍有 6,534 个缺通用音标，含上述姓氏。本轮没有逐词核听音频或进行第三方专业教学审校。
- **合计**　八册增加 663 个首选例句的语境标注，现有 4,548 个不同词条具备专门的本句义。三路共新编 160 条主例句，保留被替换的英文及来源编号。以原句编号去重，新增 137 条补译、300 条原译修订，另更新 3 条旧补丁，移除 6 条已无引用的译文补丁。八册首选例句有译文的词条从 8,864 增到 9,054，无已译条目退回缺译。其余 5,882 个词条对应 5,738 个不同英文原句。

#### 验收与联调

- 可运行 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 检查 38,846 个词书位置、前 400 词、前 60 词的提示和第 31–60 词的双例句要求。新检查覆盖普通查词缺音标、练习缺音标、单句混入双读音、其他例句的原句与译文。另按学习顺序对八册前 60 词的 480 个位置禁网运行提示、追问和整句翻译，1,680 次回答全部匹配，网络请求为 0。第 31–60 词的 240 个位置均返回了两条不同的新例句。
- 雅思第 56 词 `prey` 的答前提示指向狐狸静候的动作。答后连问「再举个例子」「还有呢」，先得到猫头鹰的例句，再得到兔子的例句。要求翻译原句时应回到狐狸。打开 `refund` 详情，第一句是询问车票退款的名词用法，第二句 `will refund` 是动词，返回第一句时重音和译文一并恢复。另可核对中考第 57 词 `read` 的过去分词、高考第 301 词 `bored`、考研第 376 词 `attribute` 和托福第 351 词 `elaborate`。
- `npm test` 通过 477 项，TypeScript 和隔离源码 ESLint 零警告，API、注入模拟响应的 AI、Pages Worker 与本地 PostgreSQL 集成检查通过。Next 生产构建 55 页，Pages 本地预览构建 45 页。两套构建均在隔离 Chrome 访客中通过 `m21-study`、`m201-spelling`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning`、`m11-book-comparison`、`m15-sentence-dictation`、`study-cues`。Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-expressions`、`study-input`，共 13 组和 9 组。已检查临时服务退出。未改前端视觉、操作个人学习数据、接入真实模型、推送或发布。
- **后续候选**　按相同默认顺序，各册前 500 词共 3,046 个不同词条。第 401–500 词还需 444 个本句义、111 个首选例句译文，第 61–75 词还需 113 组小舟素材。多音词的其余用法、真机和新设计联调仍待核验。

<a id="m21-third"></a>
### 2026-12-20 · 八册第 201–300 词、小舟第 31–45 词和大小写复核

基线为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18`，提交 `dfe6e05`。按默认学习顺序各取前 300 词，共 2,035 个不同词条，596 个缺本句义，143 个缺首选例句译文。各册前 45 词去重后需新增 114 组小舟素材。全库 286 条大小写线索中有 6 条与本批重合。按题目去重分配，三个编辑任务只写独立草稿，由主任务统一处理内容文件、脚本和验收。基线和校验输出放在本机忽略目录 `data/m21-third/`。本轮不改视觉设计，不操作个人学习记录。

#### 词库、提示与查词

- **第 201–300 词**　补齐 596 个本句义和 143 个首选例句译文缺口。逐册核对实际出题后，前 300 词都有本句义、译文、音标和可挖空的例句。`spike` 原本有本句义，缺的是备用例句被选作首句后的译文。本次按实际使用的来源编号补上。普通原句与原始译文仍按来源编号和文本匹配，编写的新句保留被替换的原文与编号供核对。
- **小舟第 31–45 词**　八册的 120 个位置里，有 6 个词在别册更早出现过。新增 114 组提示和 228 条双语补充例句，另给其中 5 个只有一条例句的旧词补上第二条。换掉 7 条依赖生僻背景或意思不清的原句，同时更新提示。前 45 词共 352 个不同词条，加上 20 个进阶用法，共 372 组提示、502 条补充例句。第 31–45 词的 120 个位置都可连续追问两次。
- **全库大小写**　逐项核对原有 286 条线索，198 条改用新例句，88 条保留原句并标注实际用法。核对其中 73 个专名、国籍、语言或缩写的点词、详情和题面拼写。将 `Thomas Hardy` 和姓氏 `Foster` 换成 `hardy plants` 和 `foster a love of reading`。`PhD` 等缩写恢复规范写法和缺失的读音。旧的 `dict-reservior` 与 `dict-reservoir` 仍沿用各自的进度编号，均显示为 `reservoir`。未批量改写用户的进度。
- **多义词与文本完整性**　补充 `aged`、`hardy`、`foster`、`crest` 的词典说明和中文反查。修复 5 条被截断的搭配说明，涉及 `put off`、`bring about`、`log in`、`lighten up`、`orient oneself`。审校脚本增加括号配对检查，并核对提示、补充例句及挖空。第 31–45 词检查按每册的实际位置执行。
- **合并结果**　跨任务去重后补全了 876 个新的语境义项。保留原句的条目新增 545 条语境标注，另有 331 条改用原创例句。连同为小舟重写的 7 条，共新编 338 条主例句。按原句去重后新增 105 条补译和 315 条修订。全库有首选例句译文的词条从 8,577 增至 8,864，仍有 6,072 个词条、5,920 个不同英文原句待补。已有译文的词条没有退回缺译状态。

#### 复验和交接

- 按 `dfe6e05` 比对八册默认队列，保留的 28,032 个位置逐项一致，相邻同句及前三个字母相同的均为 0 对。高考第 231 词起进入第二难度段，保留原有分级。重新打乱、个人排除及插入到期复习会改变学习顺序。可运行 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 复查。当前未标注的句中大小写线索为 0，这项检查仅覆盖特定模式。
- 可用雅思第 43 词 `embark` 联调。答前问「给我一点提示」会看到 `on a journey`。答后连问「再举个例子」「还有呢」，依次得到徒步旅行和新项目两条例句。随后要求整句翻译应回到题面中队伍横穿沙漠的原句。托福第 214、215、233 词分别可验证 `hardy`、`aged`、`foster`，其中 `aged` 的动词读音为 /eɪdʒd/。
- 并行编辑任务在收尾时遇到额度中断，已取回前 300 条审校结果、280 条独立大小写草稿和 100 组提示。主任务补齐剩余内容，修正 3 条提示片段、两条不适用英文听写的拼写和重复原句的译文差异后统一验证。草稿和输出在本机忽略目录 `data/m21-third/`。临时审校脚本仅作文本留档，未修改项目类型检查范围。

- **最终验收**　`npm test` 通过 473 项，TypeScript、隔离源码 ESLint 零警告、API、模拟 AI 和 Pages Worker 集成检查通过。Next 生产构建 55 页，Pages 本地预览构建 45 页。两套构建均在隔离 Chrome 访客中通过 `m21-study`、`m201-spelling`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning`、`m11-book-comparison`、`m15-sentence-dictation`、`study-cues`。Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-expressions`、`study-input`，共 13 组和 9 组。已检查临时服务退出，未改真实学习数据、接入线上模型、合并、推送或发布。
- **后续候选**　按本轮队列继续第 301–400 词，去掉前面已覆盖或已出现的词后，新增 545 个不同词条，其中 528 个缺本句义，142 个缺首选例句译文。每册第 46–60 词去重后还有 115 个词条待补专门提示。全库有 455 个词条未提供音标，前 300 词未发现缺音标。全库专业教学审校、手机真机和新设计联调尚未进行。

<a id="m21-next"></a>
### 2026-12-20 · M21 后续学习内容与巩固练习

从 `f42e161` 开始，工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18`。按默认进度冻结八册前 200 词的范围，跨书去重共 1,428 个词条，其中 661 个缺专门的本句义，162 个缺首选例句译文。继续补充语境、提示和进阶练习，核对提示后答对的巩固逻辑。基线与草稿保存在本机忽略目录 `data/m21-next/`。沿用前端分工，只做本地验证。

**第 101–200 词**　已新增 547 条原句语境标注和 114 条自行编写的双语替换例句，后者也含词性、本句义、短语和英文释义。更新 394 条来源译文，其中 118 条为补译，276 条为修订。各册前 200 词的次序逐项对照基线无变化，1,428 个不同词条均能按实际出题的句子找到译文、本句义和挖空提示。全库首选例句有译文的词条从 8,409 增至 8,577，仍缺 6,359 个词条，涉及 6,193 个不同原句。位置、词条和原句数量各自统计。

**内容验收**　`scripts/audit-context-senses.mts` 已按实际出题顺序检查前 200 词，包括小舟仅凭当前句子能否得到一致的本句义。自动检查覆盖 38,846 个词书位置及 14,936 个去重词条。听写回归发现 `residual` 的新句超出 14 词上限，已缩为 10 词，并增加逐条报错。TypeScript、464 项测试与差异格式检查通过，保存于 `18e2e5a`。

**小舟与进阶练习**　各册第 16–30 词去重后补入 119 条专门提示，另为新增的 12 个熟词进阶用法编写提示。现在共有 258 条提示和 269 个补充例句，覆盖各册默认前 30 词的 238 个不同词条和全部 20 道进阶题。按词条和当前例句同时匹配，检查补充例句不会重复词典原句。另补 10 条基础义标注，修订 `capital` 和 `exercise` 的旧译文。

- 八册默认保留位置合计从 28,002 增至 28,032。原有词条全部保留，新增 30 个位置均有专门的进阶例句。各册前 200 词次序与基线一致，实际出题后相邻同句或相同前三个字母的均为 0 对。以上只适用于新用户的默认设置。
- 联调时可用 `present`。高考例句中的 `my present job` 读 /ˈpreznt/，表示「目前的」。雅思到期复习中的 `present their findings` 读 /prɪˈzent/，表示「汇报」。问「给我一点提示」会指出 `will` 后需要动词。答对后追问「再举个例子」应看到 `present its design`，再问整句译文应回到学生在会议上汇报研究结果的原句。同一个词沿用同一份进度。

**拼写巩固**　沿用「错词本轮重测」。拼错后改对的词安排在另外两题之后，主动看额外字母后答对的词尽量隔四题。安排时不足两道余题，就只保留原定复习。首次直接答错的原有重测规则不变。每词最多重测一次，重测不沿用额外字母和拼错状态，单独统计结果，不重复写入成绩和下次复习时间。小舟文字问答不会触发字母提示计分。

**本地验收**　`npm test` 通过 468 项，TypeScript、隔离源码 ESLint 零警告、`test:api`、`test:ai` 模拟响应和 `test:pages` 均通过。Next 生产构建生成 55 页，Pages 本地预览构建生成 45 页。

- 两套构建均在独立 Chrome 访客中通过 `m201-spelling`、`m21-study`、`m201-flow`、`m201-companion`、`m201-dock`、`m20-learning` 和 `m11-book-comparison`。验证了上述雅思追问、跨书进度、重测前后的记录一致和关闭重测。5 词场景中独立答对 3 词，重测一词独立通过、一词提示后通过，最终正确率仍为 60%。
- Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-cues`、`study-expressions` 和 `study-input`。本机验收输出位于 `data/m21-next/checks/`。两套服务均已停止。未接入真实模型、操作真实学习数据、改动前端设计、合并主分支、推送或发布。
- **待继续**　优先审校各册第 201–300 词，并把小舟专门提示扩展到第 31–45 词。运行 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 可查看 286 条大小写复核线索。全库专业教学审校、手机真机和新视觉方案联调仍待完成。

<a id="m21"></a>
### 2026-12-19 · M21.1–M21.3 本地学习能力与内容

从 `3fe366e` 开始，在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 集成。当前会话拆分问答逻辑、首批翻译与审校、分级过滤与排序，主任务负责共享字段、数据接入、跨模块验证和保存。按基线默认队列各前 100 词冻结 198 句待补译原文，临时稿及检查置于忽略目录 `data/m21/`。不改视觉设计和个人学习记录，不上线。

#### 已完成的内容与联调样题

- **M21.1 小舟问答**　背词页向小舟传递是否已判题和正在显示的译文。问答使用当前题及最近三轮对话。八册默认开局的 119 个不同词条和 8 道进阶题合计配有 127 条专门提示、135 条补充双语例句。其他题可以按词性和原句挖空给提示。追加例句须符合当前义项，缺少合适内容时会明确说明。隐藏答案的题型及判题前的提示走本地逻辑。
- **联调方式**　用新访客进入四级第一题 `movement`。问「给我一点提示」会提示看 `took part in` 和 `student`，再问「为什么」会得到挖空线索。选「社会运动」后可问「为什么」「再简单一点」「怎么记这个词」「再举个例子」「还有呢」「把整句话翻译成中文」。换到 `wave` 后提示应转向 `of fear`。拼写题作答前不显示目标词、原句或详情链接。此次只接入学习状态，未动页面布局、样式、动效或独立原型。
- **M21.2 首批语料**　八册按默认设置和空进度各取前 100 个，合计 760 个不同词条。原有 199 个词条缺译文，涉及 198 个不同原句。补译、选用其他例句或改写后，这 760 个词条均有本句义、译文和可挖空的例句。中考全册 1,601 词已有首选例句译文。八册共 38,846 个词书位置，14,936 个不同词条均有英文例句，有首选例句译文的从 8,169 增至 8,409。
- 语境标注从 241 条增至 884 条。新增 327 条译文记录，其中 105 条修订已有译文，按来源编号、原文和旧译文匹配。另有 33 个词改用词典内其他原句，41 个词改用自行编写的双语例句，补充了来源说明。已修掉 17 处会在中文释义中露出目标英文的情况。各项涉及的词条有重叠。
- **M21.3 分级与复习**　自动精简保留 30 个已核对用法，另为 `address`、`screen`、`novel`、`channel`、`fine`、`spring`、`minute`、`book` 增加四级及以上对应词书的进阶题。手动设置和移出操作优先。同一单词共用进度，已学词按到期时间复习，不按义项分别计分。只为当前词书收录的词换题，原始词典、答题索引和存储结构不变。
- 八册默认保留的词书位置合计由 27,889 增至 28,002。按中考、高考、四级、六级、考研、雅思、托福、GRE 顺序分别为 1,601、2,133、3,157、3,308、2,551、3,334、5,550、6,368。默认分级乱序在同一难度内错开前三个字母相同或例句相同的相邻题。本次八册默认完整队列的这两类相邻题分别由 95 对、4 对降到 0 对。各册前 15 词顺序和前 100 词集合保持不变。更换随机种子、排除词或加入个人复习记录后仍可能出现相似题相邻。

#### 本地验收与后续

- 通过 `npm test` 464 项、TypeScript、隔离源码 ESLint 零警告、`test:api`、`test:ai` 模拟响应和 `test:pages`。工作树另以 `npm run lint -- --ignore-pattern "data/**" --max-warnings=0` 复核，排除本地数据目录内 M20 临时验收脚本的旧警告。Next 生产构建生成 55 页，Pages 本地预览构建生成 45 页。
- 隔离 Chrome 访客在两种构建上均通过 `m21-study`、`m201-companion`、`m201-dock`、`m201-spelling`、`m201-flow`、`m20-learning` 和 `m11-book-comparison`。Next 另通过 `m20-motion`、`m19-cling-upgrade`、`study-cues`、`study-expressions`、`study-input`。最终版 `m21-study` 只预置一条到期记录，在中考题「地址」退出后，从首页换至四级练 `address the delay`，验证答题前原记录不变、答对后只累计一次、回首页仍只有一条记录。两种构建复跑均通过。
- 全库检查可运行 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts`，加 `--pending` 可列出 290 条大小写待复核线索。验收输出在本地 `data/m21/checks/`。并行任务中途曾中断，已从落盘草稿接续并统一复验。临时服务已停，未操作真实账号、学习库、线上模型或发布环境，未合并主分支。
- **待继续**　还有 6,527 个词条的首选例句缺译文，涉及 6,351 个不同原句。建议先按默认学习顺序延伸到各册第 101–200 词，结合专名、多义词和拼写线索复核。全库专业教学审校、手机真机和新视觉方案联调尚未进行。

<a id="design-worksplit"></a>
### 2026-12-19 · 设计探索与学习功能分工

设计窗口在 `/Users/lanmao/Documents/Codex/设计探索/词舟-01` 独立对比三套原型和五套小舟概念稿，手机与电脑均有原型。问答使用示例内容。当前窗口在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`，代码基线 `22a6661`。后续接入时先复核集成分支的最新验收点，避免从较旧的 `main` 覆盖学习功能。

| 负责人 | 当前范围 | 交接时需要的结果 |
| --- | --- | --- |
| 设计窗口 | 首页、词书、背词和问答的布局、文案呈现、动效、角色素材及响应式设计 | 选定一套方案和一个小舟，说明答前、答后、重试及无内容时的呈现 |
| 本窗口 | 词库、出题、学习队列、复习与进度、小舟本地问答、数据接口和回归测试 | 提供真实题目、回答与状态样例，列明可用能力和无数据时的行为。暂停改页面、组件、样式和形象 |

**联调用例**　四级默认首词 `dict-movement` 在原句 “Your son took part in the student movement, I hear.” 中指“社会运动”。原型与题库的四个选项及答案一致。用本地词典调用 `answerCompanionQuestion` 时，“怎么记这个词？”可返回构词分析，“请用一句话解释这里的词义”可返回本句义。“给我一点提示”和“再举个例子”都只返回操作说明，现有“看更多例句”在这道题上只返回原句。

**本窗口建议顺序**（待实施）

1. 先为提示、记忆和补充例句建立回归用例。提示从原句找线索，答题前不直接点出正确选项。补充例句应与原句不同且同义项，缺少合适例句时明确说明。接入时明确传递答题阶段，避免从是否有释义推断答题状态，拼写和中译英题答前也可能已有释义。
2. 优先审校八册默认队列各前 100 词的译文缺口。按默认分级乱序和自动跳过规则生成队列，未计个人进度。合计 760 个不同词条中 199 个缺首选例句译文，按原句编号去重后为 198 句。全库 14,936 个词条均有例句，6,767 个词条缺首选例句译文，涉及 6,575 个不同原句。补译后逐词核对本句义。
3. 用固定队列验证切换词书、过滤简单词、错题重试、退出续学和进度同步。接入新界面后用相同输入对照结果，检查是否漏题、重复计数或丢失进度。

本轮只读核对原型与本地词库，运行小舟、词义、原创例句、词书队列、学习引擎、题型、轮次和计划同步相关 10 个测试文件，73 项通过。新问法的缺口由单独试问发现，尚未修复。未改原型、产品代码和学习数据，未调用在线 AI 或部署。

<a id="study-originals"></a>
### 2026-12-19 · 词库补句与小舟微表情

基线 `d9296cc`，工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。在当前会话并行处理语料和小舟。小舟先独立保存到 `52da178`。语料按 1–480、481–960、961–1250、1251–1451 分批编写，交叉审读后统一集成。以下是本地结果，未推送、部署、访问真实账号或调用在线 AI。

- 小舟只在学习页以外保留轻浮动。学习时用眼睛、嘴、鳍和帽子区分待机、正确、鼓励、连对、专注和思考。首次拼错便给予鼓励，改正后微笑。每独立连对三次庆祝一次，重测和改正不会追加庆祝。答题动作 420–600 毫秒，专注和减少动态效果均采用静态表情。问答面板用本地查词的真实等待状态显示思考，关闭时不重播原动作。
- 隔离副本 Next 生产构建、TypeScript 和涉及组件的 lint 通过。Chrome 访客测试通过 `study-expressions`、`m20-motion`、`m201-character`、`m201-dock`、`m201-companion`、`m201-spelling` 和 `study-input`。新测试最初误将第三次按「太简单」算作第三次独立回答，实为首错重测，且五词加练到此轮最后一题即结束。已按真实队列检查独立连对和下一次普通微笑，用独立题验证专注状态。临时 Next 服务已停。未测试真机。

#### 例句和词义

- `content/original-examples.json` 补写了 1,451 个词条的英文例句、简体中文译文、本句词性和义项。按原词条 ID 在缺句时填入，已收录的外部语料和自建词不替换。只有完整句子匹配才使用本句义。学习页、查词详情、小舟、拼句、听写和服务端练习共用题面。保留原始目录数据，页面按实际加载的词书计数。新句标注「词舟编写 · 学习例句」，不分配外部语料编号。
- 8 册共有 38,846 个词书位置，去重后 14,936 个词条，含例句从 13,485 增至 14,936。新句覆盖 1,704 个位置，其中中考 8、高考 16、四级 23、六级 58、考研 27、雅思 91、托福 402、GRE 1,079。首选例句有中文译文的为 8,169 个，6,767 个旧例句尚无译文。全部新句均能挖空、拼句和听写。全书首选例句中逐条可挖空 14,935 个，可拼句 14,524 个，可听写 14,010 个。旧例句中的 `10mm` 无整词匹配，`mm` 仍仅该题改用看中选英。
- 保留旧 ID，修正 `reservior` 为 `reservoir`，将 `uptodate` 改为表语 `up to date`，与名词前的 `up-to-date` 分开练。已同步 13 处大小写展示并新增 7 条词典学习提示。短语在句中整体高亮，其他单词仍可点查。新句的词典义折叠到「查阅词典释义」，避免把多义词的另一释义当作本句解释。未合并或删除旧词条，未改变判分位置或改写已有记录。
- 将出题和完整词典条目处理移到同一模块，在取书、查词时并行加载。Pages 版欢迎页曾因自动预取学习链接而下载语料，现已关闭此处预取。两种构建中均用冷启动访客确认欢迎页、隐私页及词书列表未下载语料脚本，学习主页会随当前词书加载。新句文件 305,357 字节，gzip 约 114 KB。包含其他语境资料的合并脚本 gzip 约 128 KB。

#### 完整验收

- `scripts/audit-context-senses.mts` 逐项核对八册、词典、选项和原始来源，缺句数为零。听写测试原先假设每句都有外部编号，已按原文区分两类来源并要求全部自编句参与。原有无例句测试使用总词典中真实缺句的 `medium-sized`、`self-image` 和 `conga`，新增短语高亮、挖空、拼写保密、问答、来源及词典展开检查。
- TypeScript、零警告 lint、446 项自动化测试、模拟 AI 请求和 Pages 本地数据库测试都通过。Next 生成 55 页，Pages 预览生成 45 页。两套产物分别通过 26 和 16 组浏览器回归。另对两套构建各核对 8 册实际计数和 7 个新词卡，检查显示、作答和译文。初次 Pages 测试启动早于监听，离线脚本初次缺少正确的本地来源和临时目录设置。补齐独立测试环境、确认服务就绪后全部重跑通过。
- 验收摘要存放在本机 `data/study-ui/ZRC50hm5/checks/`，截图在同级目录和 `release-next/`、`release-offline/`、`release-pages/`。同目录 `study-examples.html` 使用实际小舟组件和六条例句，可点选表情、切换例句。截图和本机预览未纳入 Git。测试端口 42641、42642 均已停止，临时副本和测试库已清理。
- 审读和程序检查没有替代逐句的专业人工审校。后续优先检查低频词、异体拼法和多义词。移动端验证限 Chrome 模拟，中文输入法、扬声器和真机旋屏仍待复核。原有线上版本没有变化。

<a id="study-dictionary-cues"></a>
### 2026-12-19 · 无例句词条的词典线索与横屏选择题

从 `a355407` 继续，在现有隔离副本检查题面、发音、深入学习和横屏布局。保留词书数据、题目顺序、判分、首答和复习调度。

- 用现有出题函数检查八册 14,936 个去重词条。13,485 个有例句，其中 13,484 个能挖空。`mm` 在 `10mm` 里无法整词匹配。另有 1,451 个没有例句，其中 1,404 个有英文释义，47 个没有英文释义。这些数字是题面数据检查结果，不代表人工审校。
- 没有可填空的句子时，仅本题使用「看中选英」的揭晓、发音和快捷键规则。保留用户选定的「例句填空」，下道有合适例句的题会自动恢复。没有例句的普通词卡不再展示或朗读模板。可用的英文释义仍支持点词查义和朗读。小舟、拼句和朗读设置只接收真实例句。英文释义包含原词、大小写变体或常见词形时，拼写题先隐藏它，答完再显示。1,404 条中有 33 条命中这一规则。
- 横屏看中选英、听音辨义、例句填空和极速刷词沿用看句选义的双栏布局，底部导航横排，横屏拼写在键盘出现前后使用一排按钮。查词列表用左侧标记区分当前选项。触屏上的极速刷词按钮隐藏键帽，同时保留读屏名称。
- 在 568×320、667×375、740×360、812×375、844×390 独立取样。每个尺寸检查 8 张选择或自评题卡和 1 张拼写题卡。用四个选项的底边与导航上沿或窗口下沿比较，40 张选择或自评题卡中首屏有遮挡的从 36 张降到 0 张。另取其中 25 张，从题卡起点到点「不认识」后显示反馈，页面平均纵向偏移约从 295 降到 12 像素，最大从 345 降到 49 像素，包含浏览器为点按目标产生的滚动。长内容允许滚动。这些是定向样本。
- 新增 `tests/study-cues-browser.mjs`、线索单测和横屏触控回归。第一次隐藏触屏键帽时丢失了「认识 (3)」的完整无障碍名称，已改为仅视觉隐藏，并添加名称检查。两套环境原有的拼写、撤销和重测流程复验通过。
- TypeScript、零警告 lint、443 项单测、AI 模拟和 Pages 测试通过。Next 和 Pages 预览生产构建分别生成 55 页和 45 页，浏览器回归分别通过 21 组和 14 组。截图及检查摘要保存在本机 `data/study-ui/VzU559uD/` 下的 `cues-before/`、`cues-final/`、`touch-final/`、`landscape-before/`、`landscape-ok/` 和 `checks/final/`。同目录的 `study.html` 汇集各项调整前后的对照，引用上一阶段的本机图片。截图与临时结果未纳入 Git。
- 设备面板无可用设备，软键盘与字号放大为 Chrome 模拟，朗读测试检查送入合成器的文本。仍需在真机上复核输入法、旋屏、系统字号和实际发音。已确认本机端口 42631、42632 停止监听，临时副本与测试库已清理。没有修改词库或用户数据，未调用真实 AI、推送或发布。

<a id="study-mobile-input"></a>
### 2026-12-19 · 背词时的手机输入和横屏

从 `b275b7f` 接续，沿用集成工作树。在隔离副本使用临时数据与本机端口 42631、42632。

- 竖屏把字母格移到输入框上方，中文提示作为标题。横屏并排显示提示和表单，短窗口输入时并排放置操作按钮。拼写与笔记按可见窗口调整滚动位置，避让导航和底栏。手动缩放时保留平移控制。查词面板跟随可见区域，方向键只滚动结果列表，输入法组合期间不切换选项。
- 本机 Chrome 模拟 320×660、390×844、540×320、568×320、812×375、844×390 等窗口。在 320 宽、可见高度 328 下，初始拼错后「检查拼写」底边由 458 移到 268，笔记保存按钮底边由 580 移到 320，第七个查词结果底边由 655 移到 305。540 和 568 宽的横屏只留 160 像素高度时，17 个字符的字母格仍为一行，默认字号能完整显示已输入的长词，三个操作都能点到。实际长内容仍允许滚动。
- 新增 `tests/study-input-browser.mjs`。按屏幕坐标触控，校验旋屏保留输入、改错不重复计分、笔记保存、查词跳转、关闭面板不判题、根字号 24 像素与可见区平移。更新 `tests/study-visual-browser.mjs`，核对输入框与字母格的关联和揭晓前隐藏目标词。
- 类型检查、零警告 lint、440 项单测、AI 模拟、Pages 测试通过。Next 和 Pages 预览生产构建分别生成 55 和 45 页，浏览器回归分别 20 组和 13 组通过。本机截图与数据在 `data/study-ui/VzU559uD/{baseline,verified,long-words,checks}/`，未纳入 Git。
- 设备面板未列出设备。尚未在真实输入法、系统大字和浏览器地址栏自动收展下测试。未访问真实账号或调用真实模型，未推送或发布。复用本机隔离预览继续检查没有例句的词条。

<a id="study-modes-ui"></a>
### 2026-12-19 · 长词与夜间阅读

从 `c79942c` 接续，沿用下方的集成工作树和隔离环境。保留计分、乱序、重测与复习调度逻辑，使用本机访客和临时测试数据。

- 短屏上长释义使用整行宽度，发音键移到词头旁。首次选错语境题或听音题时，单词和复习时间放在一起，正确释义可占整行。听音辨义和看义选词的例句在作答后显示在选项下方，朗读按钮关联当前词性供读屏使用。反馈改用淡入，避免浏览器按动画起始位置多滚动几像素。极长内容仍可自然滚动。
- 拼写格只读取已经遮盖的提示，输入计数不参与判分。窄容器缩小格间距，连字符保留位置且不计入字母数。使用 320×660 及 320×844 实测八册中最长的 7 个 17 字符词，加上 international。提示前后均在一行内。320×660 的紧凑词头区宽 224 像素，使用实际标题样式批量排版八册 14,936 个去重词头，当前 Chrome 下未发现换行或横向溢出。此项仅检查标题。
- 查词卡的词头、音标、链接、按钮和标签改用主题色。实测词头、音标及「完整释义」与卡面亮度对比，浅色为 16.17、5.79、11.85，深色为 15.75、7.71、9.55。关闭及操作按钮保留 44 像素触控高度。手机「…」内搜索框铺满可用宽度。
- 看句选义用八册各前 15 题，分别在 320×660、360×760、390×844 开启动画测试。快捷键 E 选「太简单」360 次，另用触控轮换点第 1–4 项 360 次（含 255 次错选，关闭本轮重测以固定这组样本）。初测点错时 320 宽还有 4 题滚动 1–22 像素。调整后这 720 次判题未见自动滚动、选项区位置变化、横向溢出或底栏遮挡。最初版 320×660 首题点错滚动 93 像素，现为 0。
- `tests/study-visual-browser.mjs` 增加长词、拼写提示、深浅色查词、错误选项、揭晓前隐藏目标词及减少动态效果的断言。截图保存在本机 `data/study-ui/utMefbr2/{stable-view,stable-review,stable-peek,verified-modes,spelling-final}/`，对照页为同目录下的 `study.html`。各项调整前的截图按阶段取样。原始分题数据在 `accepted-tap/` 和 `accepted-easy/`，运行摘要在 `checks/`。均未纳入 Git。
- 类型检查、`npm run lint -- --max-warnings=0`、440 项单测、模拟 AI、Pages 测试、Next 55 页和 Pages 45 页生产构建通过。Next 19 组、Pages 12 组浏览器回归通过，含本地访客答题、单个小舟、重测和手机快捷操作，Next 另测离线场景。六题型在 320×660、390×844 和 1280×720 的 international 样例中，判题后主按钮均可点击，四种选择题的选项区上下边界保持稳定。
- 端口 42621 和 42622 已关闭，隔离构建及临时数据已清理。未改动实际学习数据，未调用真实模型、推送或发布。未跑所有历史验收脚本。上述浏览器模拟不覆盖真机软键盘、系统大字号和不同字体的显示，下一步在手机实机复核。

<a id="study-review-ui"></a>
### 2026-12-19 · 深入学习与本轮结果

从 `953fd91` 继续，工作树与隔离环境沿用下方题卡记录。未更改数据结构、判分和复习调度。

- 展开「深入学习」可直接看到当前单词、释义和双语例句。换句时阅读区跟随变化，保留原题评分和词义标记。按需挂载可查词的例句，避免折叠时重复渲染译文。朗读、单词详情、听音默写、收藏和熟悉程度集中排列。底部保留「回到题卡」及下一题入口。
- 结果页减少顶部留白和重复按钮。首答成绩与重测分开，前三个待巩固词直接展示，其余可展开。填空与拼句并排，统计、专项练习等移到「更多练习与记录」。320×660 的全对及单个错词样例中，两项练习都能直接点到。
- 初测发现 Esc 偶发同时收起查词和深入学习。将查词的按键事件移到文档层并明确消费 Esc，复测连续 6 次通过。新回归还覆盖收起和再次展开时保留笔记草稿、原位换句、返回原题、全对和 1 或 4 个错词、交错重测计数、所有结果链接和本轮进度未变化。截图位于本机 `data/study-ui/utMefbr2/{before-review,read2}/`。
- 隔离的 Next 与 Pages 生产构建、类型检查、lint、440 项单测、模拟 AI 和 Pages 测试通过。Next 18 组、Pages 12 组本地浏览器回归通过。未运行全部历史版本验收脚本，未测真机或真实模型。未推送及发布。

<a id="study-ui"></a>
### 2026-12-19 · 背词页面视觉优化

从 `1d8760a` 接续。工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。本轮优化背词页的首屏、排版、反馈、切题和窄屏布局，保留原有计分、词序及伴学。使用隔离副本、临时数据和本地端口 42621、42622 验证，未发布。

- 题卡保留一个醒目的目标词，把词性、音标和读音放在一起。原题说明留给读屏，自定义题干仍显示。切题时仅单词轻移、例句和选项淡入。反馈优先显示对错和下次复习，重测标记移到进度行。短屏按选项长度排版，长释义保留完整文本。低高度桌面减少垂直留白，横屏手机把常规语境题并排展示。
- 手机将查词、账号和主题合并到「…」。实测原先使用的临时浮层在正对选项的位置关掉时会触发答题，已换成原生模态对话框并复测。新增 `tests/study-visual-browser.mjs` 对比答题前后的选项坐标、命中、焦点、进度和键盘输入，并检查横竖切换、长词。保留单一伴学入口。
- 两种隔离生产构建通过，Next 55 页、Pages 45 页。类型检查、lint、440 项单测、模拟 AI 和 Pages 测试通过。Next 浏览器测试 16 组、Pages 10 组通过，覆盖学习、伴学、拼写、动作、短屏、重测和词书对比。补充的旋转与长词断言在两种构建均通过。1280×720 和 980×700 首题揭晓时的滚动量分别从 20、40 像素降至 0。
- 八册首 15 题以「太简单」分别抽测 320×660 和 390×844，未见横向溢出、被遮挡的操作或选项在文档中的位置跳变。窄屏自动滚动从 13/120 降至 5/120，390 像素为 0/120。超长内容和很矮的屏幕允许滚动以显示反馈。本机截图和测量在 `data/study-ui/utMefbr2/`，未进 Git。未测真机、未调用真实模型、未推送或发布。后续继续整理「深入学习」和本轮结果。

<a id="boat-followup"></a>
### 2026-12-19 · 小舟交互细化

从 `be43f38` 接续，工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。原版实测可把小舟留在答案正中挡住点击，停在左侧时问答仍跑到右下角，切到 wave 后还保留 movement 的回复。

- 学习页保留同一个纸船帽形象。宽屏拖动时倾身，松手后避开整个题卡栏、侧栏和顶栏。调整窗口或进入专注模式只改变显示位置，恢复布局时仍用原位置。轻浮、眼神、帽子和尾巴有各自的动作，减少动态效果时停用动画。窄屏保留单个固定入口。
- 问答靠近入口，尽量给原句留空间。窄屏快捷提问排成一行。点击快捷问题不清掉手写草稿。同题收起再打开保留内容，换词、例句、题型或账号时清空对话和待处理请求。拼写、听力、填空和看义选词在揭晓前隐藏目标英文。主动提问仍能查词，本轮未调整计分。
- 本地「句中词义」优先引用已核对的原句片段。未命中时标注常见义。普通查词保留完整内容。词库和模型设置均未变更。

**本地验证** 使用独立副本、临时数据和 Chromium。新脚本 `tests/m201-dock-browser.mjs` 覆盖两侧遮挡、缩放、专注、键盘、草稿、Polish 换义、320 像素触屏和拼写遮词。首次测试在入场动画未结束时量到缩放中的按钮，改为等待动画结束后再测。两套最终构建均通过，包括竖屏四个快捷提问实际尺寸均至少 44 × 44 像素。

- `next typegen`、`tsc --noEmit --incremental false`、`npm run lint`、`npm test` 440/440、`npm run test:ai` 本地模拟、`npm run test:pages` 本地 Worker 与 PostgreSQL 检查均通过。Next.js 构建 55/55，Pages 预览构建 45/45。
- 共同通过 8 组浏览器脚本，覆盖 M20.1 的 dock、character、companion、flow、spelling，M20 的 motion、learning 和 M19 的 cling-upgrade。Next.js 另通过 study-shortcuts-mobile、m8-depth-listen-byok、m5-ui-motion、m4-upgrades、product-foundation、mobile-offline，共 14 组。另在同一账号页验证临时访客注册和退出时旧草稿、旧回复不再显示。
- 截图、简化交互演示和检查摘要在本地忽略目录 `data/m201/boat-5h4C2gkV/`，包括 `next/baseline-*.png`、两套 `dock-*.png`、`xiaozhou.html` 和 `checks/`。服务 42611、42612 已关闭。未使用真实账号或模型，未改用户数据，未合并、推送或部署。下一步可以在手机真机上复核弹出键盘、旋转和收起后的焦点。

<a id="m201"></a>
### 2026-12-19 · M20.1 验收整改

基线 `3852120`，集成目录 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。本次在同一会话按文件分三组并行，主任务负责换书、进度展示、单一伴学形象、原场景复验和本地版本保存。以下按 [M20 实际使用验收](m20-acceptance.md) 复查。

| 原场景 | M20.1 本地复验 |
| --- | --- |
| 四级首轮第 7 个新词，直接打开单词练习 | 两条路径均显示 `Polish`、名词、`/ˈpəʊlɪʃ/`，语音合成收到保留大小写的单词，选「波兰语」判对。答完切到大使的例句显示「形容词 · 波兰的」，伴学跟随新句，旧题答题数和选项不变。小写查词与中文反查、详情页切换一起验证。 |
| `raid` 先拼成 `raia`，再改正确 | 只记录一次，首答 0/1、提示后答对 1，10 分钟后复习。混合五题中的一次主动提示、一次改正和三次独立拼对，结算为 3/5、60%。重测不会改写首答，撤销移出后不会重复中断连对。 |
| 学满 15 个后换书 | 首页、抽屉、词书和详情使用同一入口规则。切换雅思和 GRE 一次进入新词加练，雅思首题为 `raid`。模拟完整词书尚未下载、限额和到期词。到期时保留复习，新词上限生效，加练不超出剩余额度。 |
| 已学比例不足 1% | 首页和词书等入口显示 `<1%`，保留实际词数和至少 3 像素的进度。未学显示 0%，全部学完才显示 100%。不回写历史百分比。 |
| 矮屏伴学与词典混义 | `740 × 320`、`320 × 340` 下第一行回复、输入框和关闭按钮均通过可见性和实际点击位置检查。横竖切换只滚动对话记录。`tore` 按撕裂义解释，`raid` 例句不混入磁盘阵列。 |
| 用户追加的单形象设计 | 用纸船帽、墨绿色轮廓和鲸尾原创绘制「小舟」，移除四套旧图形和形象选择器。宽屏学习区可拖动、锁定和复位，手机仅保留一处入口。覆盖旧设置、暗色、减少动画及页面切换。 |

**范围与边界**

- [词库核对与待查项](m201-sense.md)覆盖 8 册、38,846 个词位和 14,936 个不同词的结构检查。八册默认首轮的 120 个位置均有语境标注。总计 241 条批注，205 个书内单词的首例覆盖 809 个词位。四级首题缩短等长选项后，320 × 660 下「移出简单词」也在底栏之上。304 个大小写候选需判断，1,451 个去重单词暂缺语料例句。两种 `polish` 读法仍共用一个 ID，单独练习沿用官方首例。
- [拼写计分与复习](m201-spelling.md)仅改变学习室本轮判断。默认首字母不扣分，额外提示和首次拼错后改对都进入待巩固。账号和访客复用原同步格式，不追溯旧记录。
- [小舟与问答](m201-companion.md)沿用本地词典和个人配置。浏览器模拟触屏、视口与减少动态效果，未接真实模型、未做真机系统键盘和语音试听。本次没有修改数据库结构或批量修改学习数据，未操作真实用户账号、备份、远端分支或内测站。

**验证记录**

构建采用独立副本，服务只监听本机回环地址，数据库和浏览器会话隔离。输出与截图保存于本机 `data/m201/local-Vf6YIONR/`，其中 `next/` 与 `pages/` 为两套构建的浏览器证据，`xiaozhou.html` 可直接打开预览角色和表情。该目录按仓库约定不纳入 Git。

- `npm run lint`、`tsc --noEmit --incremental false`、`npm test`（435/435）、语境检查脚本、`npm run test:api`、`npm run test:ai`（本机模拟）、`npm run test:pages` 均通过。`npm run build` 生成 55/55，`npm run build:pages -- --preview` 生成 45/45。
- Next 26 组和本地 Pages 10 组浏览器脚本通过，两边均包含 M20.1 的四组新脚本、M20 学习、M20 动效和 M19 工作台。Next 额外覆盖移动离线、设备准备、移动导航、学习计划等。最后一轮复用测试库时，学习计划注册返回 429，移动离线脚本在登录阶段超时。保持应用和断言不变，给这两组分别分配空的临时数据库后均通过。未调整注册限制。端口 42611–42614 均已释放。
- `checks/` 保存最终构建、自动核查和脚本结果。主要截图为 `next/boat-study.png`、`next/boat-dark.png`、`next/m20-study-320.png`、`next/m201-polish.png`、`next/m201-first-attempt.png` 和 `next/m201-companion-740.png`。

<a id="m20"></a>
### 2026-12-19 · M20 三阶段并行工作记录

**后续使用验收**　基于 `31fa48f` 跑完 15 词、5 词加练与真实计时的跨书复习。详见[验收结果、未通过项目及修复标准](m20-acceptance.md)。语境义项、拼写首答和短屏伴学回复仍需处理。仅本地更新了设备验收脚本与说明。

从 `421d105` 和原有 11 份 M20 草稿接续，保留 `codex/integration-v0.18` 工作树。按[学习计划与队列](m20-logic.md)、[学习室](m20-room.md)、[动效与伴学](m20-motion.md)拆分并行开发，主任务集成导航、首页、词书和回归。下方 M19 复核为修复前的复现记录。

1. **学习记录与出题。** 四级目标设为 2，答对 movement 后移出末题 wave，结算完成 1 词且首答正确 1 次。仅一题也能撤销。隔题撤销不继承后一道题的判定或复习时间。首页、计划、到期与加练使用实际词书队列，四级新学首词 movement、雅思加练首词 raid 均与预告一致。模拟学完精简词后，四级、雅思和 GRE 均显示 100%，加练剩余 0。自动精简保留已学词的到期复习，手动移出暂停该词，恢复本书不影响其他书独有的词。恢复计划默认值为每日 15 词。
2. **手机首屏与导航。** 首页和移动端共用五项主导航，低频功能集中到 `/tools`，答题设置、答后扩展内容按需展开。390 × 844 默认访客打开四级首题时，选项 D 底边为 600 px，答对后「下一题」底边为 719 px，底栏从 783 px 开始。词书首册操作上沿为 369 px。320 px 宽首题的选项 D 底边为 532 px。检查封面、按钮与伴学入口的遮挡，覆盖大字号和安装提示条下的导航。
3. **动效与可访问性。** 修复打包后模块动画名称与全局关键帧不匹配、切书时焦点落到底层、离开学习室后伴学入口隐藏等问题。在构建产物中分别检查正常动画和减少动态效果，覆盖切书、键盘回焦、图表切换及伴学对话。

**集成验证已完成。** 在隔离副本和临时数据目录中执行，下列结果针对同一份应用代码。

- ESLint、Next 路由类型生成及 TypeScript 检查通过。单测 412 项全部通过，无跳过。学习逻辑另核对 8 册 × 6 种精简设置 × 3 种出题顺序共 144 种组合。
- `test:api`、`test:ai`、`test:pages` 通过。使用本地服务、模拟 AI 响应及临时数据库，没有调用真实模型。
- Next 生产构建 55/55 与 Pages 本地预览构建 45/45 均通过。Next 浏览器检查通过 20 组，含 M4–M6、M8–M19、M20 学习与动效、基础流程、计划及移动导航。另通过公开隐私页与 AI 入口状态独立检查。Pages 本地预览复跑 M5、M11、M14、M19 及 M20 两组，共 6 组通过。
- 本机 `data/m20/local/` 保留访客首页、书架、详情、答题与反馈等 11 张截图，按仓库约定忽略。使用桌面 Chrome 模拟 320、390、1280 px 等视口，尚未验证真机和真实在线模型。仅本地保存，未改线上数据或部署，未合并或推送。上次线上核对为 M19。

<a id="m20-audit"></a>
### 2026-12-19 · M19 线上访客与 M20 本地草稿复核

用户要求先判断简化界面和动画的优先级，排查遗留问题。本次仅记录核查结果，未改应用代码、线上数据或部署。工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。基线 `8cce721`。M20 工作区含 8 个已改文件和未跟踪的 `app/(workspace)/tools/page.tsx`、`components/tools-hub.tsx`、`components/tools-hub.module.css`。不要只从旧主仓库或提交快照重建 M20。

**下次优先验证以下可复现问题**

1. 在隔离的本地 Pages 访客会话中，四级默认分级乱序，每日目标设为 2，答对 movement，再移出末题 wave。界面退回已答过的 movement，重复答对后结算显示完成 2 词、首答正确 2。只剩一题时移出，该轮没有撤销入口。另测加练时移出 sailor，给下一词 figure 选“太简单”后点“撤销移出”，恢复的 sailor 直接显示“本题已记录”和 figure 的复习时间，再点下一题又出现 figure。检查 `components/study-room.tsx` 的移出、撤销、锁定、作答与结算，给以上情况补回归。未断言后台记录被改写。
2. 线上新访客在首页展开“按出题顺序查看”，首词 government，点“按计划开始”首题实际为 movement。本地切到雅思，加练预告为 on、say、as、go、all，首页今日一词也为 on，实际加练首词为 raid。`components/study-plan.tsx` 的计划预览没有传入词书过滤与顺序设置，`components/dashboard.tsx` 的今日一词可直接取原表首词。M20 首页主按钮固定指向 `/study`，当天已达标时仍显示“开始学习”，进入后要再点加练。
3. 用真实词库和内存模拟记录，设精简保留的词全已学、未到期。四级、雅思、GRE 的“已学 / 精简总数”均已满，进度条分别为 82%、66%、85%。`lib/study-engine.ts` 的 `getBookStats` 按原书统计，首页分母却取 `lib/study-deck.ts` 的精简词数。此时不带词书设置查加练会返回 5 个，实际带设置为 0。手动移出唯一到期词时，`totalDueCount` 仍报 1，实际可复习为 0。统一计划、计数和实际队列，保留仅被自动精简的已学词到期复习。另需核对词书详情中“全部恢复”的范围，它当前调用全局恢复。
4. 桌面 1280 × 800 稳定后，访客首页导航由线上 11 项减为草稿 5 项。390 × 844 浏览器视口下，首页默认页高约 3119 → 1808 px。两版看句选义首题 movement 的选项 A 上沿均在约 951 px，线上切专注仍约 897 px。词书页首册“设为当前词书”上沿均在约 1101 px，底部导航从 783 px 开始。本地答对后“下一题”前堆叠了搭配、同词族、助记和笔记。优先保证题目、答题和下一题可达，收起设置与扩展资料，给浮动小人留出空间。M20 手机版仍用“更多”弹窗，进入测词页高亮“更多”。切书对话框打开后按 Tab 焦点可落在底层日历链接。
5. 在未开启减少动态效果的环境中，实查生成 CSS 的动画名、已注册关键帧和浏览器实际播放。线上书本、抽屉、柱图、曲线及伴学小人浮动等引用带模块前缀的名称，`app/motion.css` 只定义同名全局关键帧，匹配失败。M20 的部分入场动画也有此问题。小人眨眼可播放。修复后应检查实际播放及减少动态效果偏好。旧脚本 `tests/m19-cling-upgrade-browser.mjs` 仍等待“已精简 1,731 基础词”，与草稿文案不同，需更新检查并覆盖交互。

**本次范围**

- 线上 [词舟](https://cizhou-ag3.pages.dev) 以独立访客核对 `/`、`/app`、`/study`、`/wordbooks`、`/stats`、`/read`、`/listen`、`/ai-coach` 均返回 200，页面引用覆盖本机 M19 发布包同页的 JS、CSS 文件名。`/api/health` 返回服务与数据库正常。`/tools` 线上 404，本地 M20 可见。未登录线上账号，未调用真实模型。小人访客默认本地词典速答。
- 将工作区应用文件和本机依赖复制到单独临时目录，排除数据库和个人配置。干净副本初次类型检查缺 Next 生成类型，`next typegen` 后 `tsc --noEmit --incremental false` 通过。ESLint 0 错误、1 条 `floorShortLabel` 未使用警告。单测 399/399，Next 构建 55/55，Pages 本地预览构建 45/45，`test:api`、`test:ai`（模拟提供方）、`test:pages` 通过。仅做本轮定向浏览器复现，未跑全部历史浏览器套件。Wrangler 42463 已退出，检查用标签页已关闭。手机尺寸模拟不能替代 Android、iOS 真机与多网络验收。官方词书和自动干扰项的专业审校仍待确认。

### 2026-12-19 · M18 + M19 记忆健康曲线、ClingWord 风格主页、3D 词书分级乱序与可选择伴学小人

接续同一集成工作树，基线 `2da48d0`（M18 提交 `71ecc76`，随后完成 M19）：

- M18 实现：新增 `lib/memory-health.ts`、`components/memory-health-panel.tsx`、`components/memory-health-panel.module.css`、`tests/memory-health.test.ts` 与 `tests/m18-memory-health-browser.mjs`，更新 `components/study-stats.tsx`。
- M19 实现：
  - 分级乱序与基础词精简：`lib/official-catalog.ts`、`lib/study-deck.ts`、`lib/use-study-deck.ts`、`lib/study-planner.ts`、`lib/study-engine.ts`、`lib/study-insights.ts`、`tests/study-deck.test.ts`。
  - 可选择伴学小人问答：`lib/companion-personas.ts`、`lib/companion-ask.ts`、`lib/byok-ai.ts`、`components/study-companion.tsx`、`components/study-companion.module.css`、`components/floating-companion.tsx`、`components/floating-companion.module.css`、`components/app-shell.tsx`。
  - 3D 词书与工作台：`components/book-cover-3d.tsx`、`components/book-cover-3d.module.css`、`components/book-switcher-drawer.tsx`、`components/book-switcher-drawer.module.css`、`components/dashboard.tsx`、`components/dashboard-cling.module.css`、`components/study-deck-controls.module.css`、`components/wordbook-library.tsx`、`components/wordbook-detail.tsx`、`components/study-room.tsx`、`app/motion.css`、`tests/m19-cling-upgrade-browser.mjs`。
- 静态、构建与回归验收：
  - `npx tsc --noEmit --incremental false`、`npm run lint` 0 错 0 警告；`npm test` 通过 `399/399`（4 套测试文件，0 失败 0 跳过）。
  - `npm run build` 生成 `54/54` 静态页面；`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过。
  - 本地 Next `127.0.0.1:42218` 通过全部 `16/16` 套浏览器回归（`m19` 至 `product-foundation`），`PORT 42218 FREE`；隔离端口 `42220` 通过 `public-launch-pages-browser.mjs`（`/privacy` 及 `/ai-practice` coming-soon/hidden）。
  - `m19-app-{light,dark}.png`、`m19-drawer-light.png`、`m19-wordbooks-light.png`、`m19-study-companion-{light,dark}.png` 视觉复检通过（修正了 KPI caption 换行与迷你 3D 封面底行排版）。
  - `LEXI_SUPPORT_CONTACT="lanmaowyl@163.com" npm run build:pages` 生成 `654` 份静态产物（最大 `1,792,204` 字节 `official-toefl.json` `< 25 MiB`），零符号链接、零 `.ts`/`.tsx`/`.mts`/`.map`、零 `/Users/` 路径泄露。
  - 本地 `wrangler pages dev`（`127.0.0.1:42219`）全部 `13/13` 核心路由返回 HTTP `200`，并通过全部 `16/16` 套浏览器回归（`m19` 至 `product-foundation`），`PORT 42219 FREE`。
- 正式站部署与线上回归：
  - 提交 `5cc1274`（`5cc1274637b81d55e4bb027bbdc0c13ec0cc5720`，含 M18 `71ecc76`）部署至 Cloudflare Pages `cizhou`，Production Deployment ID `89acafb4-7b70-438e-95b7-4906c9c2dfc6`（`https://89acafb4.cizhou-ag3.pages.dev` -> `https://cizhou-ag3.pages.dev`；`Uploaded 263 files (388 already uploaded) (28.05 sec)`）。
  - `npm run check:public -- https://cizhou-ag3.pages.dev --wait` 通过；`/api/health` 返回 `{"status":"ok","database":"ok","timestamp":"2026-12-19T03:06:42.178Z"}`；`13/13` 核心路由均返回 HTTP `200`；线上 `/app`（`52,019` 字节）、`/stats`（`52,320` 字节）、`/wordbooks`（`78,755` 字节）、`/study`（`53,242` 字节）与 `build/pages/*.html` 逐字节一致。
  - `LEXI_PUBLIC_READONLY=1` 线上只读浏览器回归全部通过：`m19-cling-upgrade-browser.mjs`、`m18-memory-health-browser.mjs`、`m17-notes-export-browser.mjs`、`m5-ui-motion-browser.mjs`、`product-foundation-browser.mjs`。

### 2026-12-19 · M17 生词本助记笔记、Anki/CSV 导出与可打印默写纸

接续同一集成工作树，基线 `230e0d6`。打通助记笔记汇聚、Anki/CSV 词表导出、纸质默写纸与生词/错题听写联动：

- 实现与测试改动：升级 `lib/word-notes.ts`（`EMPTY_WORD_NOTES` + 引用稳定缓存 `readAllWordNotes`）、`lib/collection-filter.ts`（向后兼容扩展 `notesOnly`/`notedCount`/`notes` 检索）；新增 `lib/wordlist-export.ts`、`components/wordlist-export.tsx`、`components/wordlist-export.module.css`、`tests/wordlist-export.test.ts` 与 `tests/m17-notes-export-browser.mjs`；更新 `components/word-collection/collection-page.tsx`、`collection.module.css`、`components/mistake-book.tsx`、`components/mistake-filter/list.module.css`。
- 静态、构建与回归验收：
  - `npx tsc --noEmit --incremental false`、`npm run lint` 0 错 0 警告；`npm test` 通过 `391/391`（4 套测试文件，0 失败 0 跳过）。
  - `npm run build` 生成 `54/54` 静态页面；`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过。
  - 本地 Next `127.0.0.1:42218` 通过全部 `15` 套浏览器回归（`m17` 至 `product-foundation` + `public-launch-pages-browser.mjs`），`PORT 42218 FREE`；`m17-collection-notes-light.png`、`m17-export-sheet-light.png`、`m17-export-sheet-dark.png` 视觉抽检正常。注：历史遗留 `tests/collection-filter-browser.mjs` 在 `profile()` 中仍提交已下线的演示词 ID `"allocate"` 到 `/api/progress` 返回 HTTP `400`（未修改该旧脚本）；M17 新脚本已单独覆盖 `筛选结果练习` 内全部控件 `>= 44×44px` 与 `320/390/1280px` 无溢出契约。
  - `LEXI_SUPPORT_CONTACT="lanmaowyl@163.com" npm run build:pages` 生成 `647` 份静态产物（最大 `1,792,204` 字节 `official-toefl.json` `< 25 MiB`），零符号链接，零 `/Users/` 路径或密钥泄露。
  - 本地 `wrangler pages dev`（`127.0.0.1:42219`）全部 `11` 个核心路由返回 HTTP `200` 并通过全部 `14` 套核心浏览器回归（含 `m17` 笔记筛选/搜索、Anki `.tsv` 与 CSV `.csv` 下载内容、三模式遮盖、复制/打印调用、深色计算背景 `rgb < 60`、`320/390/1280px` 无溢出及 `/mistakes` 笔记/导出验证），`PORT 42219 FREE`。
- 正式站部署与线上回归：
  - 提交 `52be102`（`52be102b4e66cf986b1cb776202d4c0ad26f4037`）部署至 Cloudflare Pages `cizhou`，Production Deployment ID `20d5fe84-49c9-47d4-bb49-c93fa0608f49`（`https://20d5fe84.cizhou-ag3.pages.dev` -> `https://cizhou-ag3.pages.dev`；`Uploaded 253 files (391 already uploaded) (7.47 sec)`）。
  - `npm run check:public -- https://cizhou-ag3.pages.dev --wait` 通过；`/api/health` 返回 `{"status":"ok","database":"ok",...}`；`/collection`、`/mistakes`、`/read`、`/listen`、`/confusables`、`/ai-coach`、`/study`、`/wordbooks`、`/app`、`/privacy` 均返回 HTTP `200`；线上 `/collection`（`51,786` 字节）与 `/mistakes`（`51,492` 字节）均与 `build/pages/` 对应 HTML 逐字节一致。
  - `LEXI_PUBLIC_READONLY=1` 线上只读浏览器回归全部通过：`m17-notes-export-browser.mjs`、`m16-article-cloze-browser.mjs`、`m15-sentence-dictation-browser.mjs`。

### 2026-12-19 · M16 沉浸阅读语境挖空精读

接续同一集成工作树，基线 `65260ac`。将 `/read` 升级为可读、可练、可听的纯客户端闭环：

- 实现与测试改动：新增纯函数挖空引擎 `lib/article-cloze.ts`、单元测试 `tests/article-cloze.test.ts` 与浏览器回归 `tests/m16-article-cloze-browser.mjs`；更新 `components/article-reader.tsx` 与 `components/article-reader.module.css`，接入 `0.8× / 1× / 1.15×` 朗读变速、零泄露行内挖空精读（每轮最多 `6` 空、`sourceKey` 隔离状态、期间禁用“朗读全文”、中文提示、`只重测这 N 个薄弱空` 与 `换一组新空`、键盘快捷键及 Obsidian-Forest 深色样式）以及右侧查词卡易混词 `/confusables?word=...` 与紧凑版 `SentenceDictation` 联动（仅当 `dictationDeck` 允许 `4..14` 词短句时展示）。
- 静态、构建与回归验收：
  - `npx tsc --noEmit --incremental false`、`npm run lint` 0 错 0 警告；`npm test` 通过 `386/386`（4 套测试文件，0 失败 0 跳过）。
  - `npm run build` 生成 `54/54` 静态页面；`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过。
  - 本地 Next `127.0.0.1:42218` 通过全部 `14` 套浏览器回归（`m16` 至 `product-foundation` + `public-launch-pages-browser.mjs`），`PORT 42218 FREE`。
  - `LEXI_SUPPORT_CONTACT="lanmaowyl@163.com" npm run build:pages` 生成 `645` 份静态产物（最大 `1,792,204` 字节 `official-toefl.json` `< 25 MiB`），零符号链接，零 `/Users/` 路径或密钥泄露。
  - 本地 `wrangler pages dev`（`127.0.0.1:42219`）全部 `11` 个核心路由返回 HTTP `200` 并通过全部 `13` 套核心浏览器回归（含 `m16` `320/390/1280px` 无溢出、`390px` 按钮高度 `>= 44px`、深色按钮计算背景 `rgb < 60` 与 `lexi-study-progress-v2` 未改动断言），`PORT 42219 FREE`；`m16-read-cloze-light.png`、`m16-read-cloze-summary.png`、`m16-read-cloze-dark.png` 视觉复检正常。
- 正式站部署与线上回归：
  - 提交 `b4a3919`（`b4a3919bfe90bac9600a0f4335f368d8e70b7273`）部署至 Cloudflare Pages `cizhou`，Production Deployment ID `f20a9a9b-a671-4551-b8e3-9b7704908e22`（`https://f20a9a9b.cizhou-ag3.pages.dev` -> `https://cizhou-ag3.pages.dev`；`Uploaded 252 files (390 already uploaded) (82.28 sec)`）。
  - `npm run check:public -- https://cizhou-ag3.pages.dev --wait` 通过；`/api/health` 返回 `{"status":"ok","database":"ok",...}`；`/read`、`/listen`、`/confusables`、`/ai-coach`、`/study`、`/wordbooks`、`/app`、`/privacy` 均返回 HTTP `200`；线上 `/read` 与 `build/pages/read.html` 逐字节一致（`57,321` 字节）。
  - `LEXI_PUBLIC_READONLY=1` 线上只读浏览器回归全部通过：`m16-article-cloze-browser.mjs`、`m15-sentence-dictation-browser.mjs`、`m6-output-reader-browser.mjs`。

### 2026-12-18 · M15 盲听与逐句听写

接续同一集成工作树，基线 `6c21459`。先修正盲听仍会显示词形、音标、锁屏信息，以及加载失败时误报空词表的问题。再接入仅用本机语音、可慢放和逐词对照的短句听写。参考 [Duolingo 的听力练习说明](https://blog.duolingo.com/covering-all-the-bases-duolingos-approach-to-listening-skills/)。

- 实现与测试改动：修正 `components/listen-player.tsx`、`components/listen-player.module.css`、`lib/public-lexicon.ts`、`components/word-audio/word-detail.tsx` 等文件；新增 `lib/sentence-dictation.ts`、`components/sentence-dictation.tsx`、`components/sentence-dictation.module.css`、`tests/sentence-dictation.test.ts` 与 `tests/m15-sentence-dictation-browser.mjs`，同步更新 `components/app-shell.tsx`、`components/confusable-practice.tsx`、`components/vocabulary-search.tsx`、`lib/study-progress.ts`、`tests/book-download.test.ts`。
- 静态、构建与回归验收：
  - `npx tsc --noEmit --incremental false`、`npm run lint` 0 错 0 警告；`npm test` 通过 `381/381`（4 套测试文件，0 失败 0 跳过）。
  - `npm run build` 构建 `55/55` 路由；`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过。
  - 本地 Next `127.0.0.1:42218` 通过全部 `12` 套核心浏览器回归（`m15-sentence-dictation-browser` 至 `product-foundation-browser`）及 `tests/public-launch-pages-browser.mjs`，`320/390/1280px` 无横向溢出且移动端按钮高度 `>= 44px`；`m15-listen-blind.png`、`m15-dictation-diff.png`、`m15-dictation-dark.png` 视觉抽检正常。
  - `npm run build:pages` 生成 `646` 份静态产物（最大单文件 `1,792,204` 字节 `< 25 MiB`），零符号链接，零本机路径或密钥泄露；本地 `wrangler pages dev`（`127.0.0.1:42219`）全部 `11` 个核心路由返回 HTTP `200` 并通过全部 `12` 套核心浏览器回归。
- 正式站部署与线上回归：
  - 提交 `b7caac1`（`b7caac1e1510135665d48be68c1d96d3111adb4e`）部署至 Cloudflare Pages `cizhou`，Production Deployment ID `0ea6304f-8477-422e-9e28-9f544d211a5c`（`https://0ea6304f.cizhou-ag3.pages.dev` -> `https://cizhou-ag3.pages.dev`）。
  - `npm run check:public -- https://cizhou-ag3.pages.dev --wait` 通过；`/api/health` 返回 `{"status":"ok","database":"ok",...}`；`/listen`、`/confusables`、`/ai-coach`、`/read`、`/study`、`/wordbooks`、`/app`、`/privacy` 均返回 HTTP `200`；线上 `/listen` 与 `build/pages/listen.html` 逐字节一致（`52,937` 字节）。
  - `LEXI_PUBLIC_READONLY=1` 线上只读浏览器回归全部通过：`m15-sentence-dictation-browser.mjs`、`m14-confusable-browser.mjs`、`m8-depth-listen-byok-browser.mjs`。

### 2026-12-18 · M14 易混词辨析

接续 M13 的同一工作树和集成分支，基线 `ee475c5`。参考 [Cambridge 常见易混词](https://dictionary.cambridge.org/grammar/british-grammar/easily-confused) 与 [affect 和 effect 用法](https://dictionary.cambridge.org/grammar/british-grammar/affect-or-effect)，为 32 对已有词条分别编写用法提示和两套语境，共 128 句双语练习，尚未经外部审校。入口 `/confusables` 与 `/confusables?word=affect`，也可从 64 个单词详情进入。支持中英文筛选、按错题和生词标记选题、每批最多 4 组 8 题、换例句只练错题、保留下一批、原句重组与本机朗读。练习独立计分，无账号写入、复习排期或每日限额变更。

类型、lint、374 项单测、Next 构建、临时 SQLite 接口、模拟 AI、Pages 与临时 PostgreSQL 验证通过。Pages 发布包 648 个文件通过公开内容一致性、体积和敏感值检查。Next 与本地 Pages 各通过 11 套浏览器回归（M14、M13、M12、M11、M10、M9、M8、M6、M5、M4、基础产品）。检查了 320、390 与 1280 像素下的题库、作答、答后讲解和换句重练，朗读使用模拟本机语音。Android 真机尚未复测。

### 2026-12-18 · M13 词性、常用义与弱网整书下载

正式部署 `60416518`，代码 `ee475c5`。HTTPS 检查通过，M12 独有词重跑通过，包括仅请求目标词书、5 + 1 词、到量限制、错词重练和故障恢复。M13 中英文检索、搭配朗读（模拟本机语音）和 M11 跨书对比均在正式域名通过访客回归。两种本地环境各 10 套浏览器回归通过。

修正 ECDICT 的 `a.`、`interj.`、`pl.` 等词性识别，兼容已分发的旧词表，也修正后续构建脚本。为提前排除了非核心义的 56 个词及余下未标词性的 128 个词补写简明释义、英中搭配和英文解释，合计 184 个，见 `content/learner-guides.json`。释义与搭配为本项目自行编写。参考 [Cambridge 对 natural 的用法分类](https://dictionary.cambridge.org/dictionary/english/natural) 和 [tough 的用法分类](https://dictionary.cambridge.org/dictionary/english/tough)。英文检索、中文反查、词书答题、阅读、详情和词族共用对应的学习释义。词性按主要用法显示，多义词保留补充词性。未修改原词库分片、个人词书、词条 ID 或服务端答案位置。

检查 8 本词书所有位置、14,936 个不同词条，题卡和详情的学习释义、词性一致，均有四个不重复选项，正确位置不变。按当前 43,823 条词典数据计算，补充 9,303 个原本无词性的条目，余下 4,366 条保留未知。检查元数据与英文索引一致，验证中文新义、旧义排除、自建词隔离和语音模拟。仍需英语专业审校，词性覆盖不代表释义质量已全部达标。

书架不预载整书。切入独有词练习只加载目标书，在结算用实际记录统计跨书到期量。整书等待响应上限 25 秒，持续接收时伸长可用时间，20 秒无新数据或总计 60 秒中止，8 MiB 限制。小分片仍为 20 秒。使用测试时钟覆盖 30 秒慢传、中文字符跨块、首包无响应、读到一半停滞和总时限。369 项测试通过。

### 2026-12-18 · M12 从对比到独有词练习

M12 代码 `00c93e7`，生产部署 `10e025f1`。公网 `check:public` 通过。一次访客在 5 + 1 轮、错词填空和返回后，故障模拟的重试未能出题。后续诊断捕捉到六级 JSON 在 20,003 毫秒被取消，且额外下载了四级和雅思词书。未将中断的整套检查计为通过，跟进见 M13。

新增 `/study?mode=difference&from=official-cet4&to=official-cet6` 等两书组合链接。只传两本公开词书 ID，按学习者此刻的记录取差集，跳过学过的词。按目标书排序，每轮上限 5 词，复用每日新词限额。不切换主学词书。处理书目错误、加载失败、索引和原书不一致、额度变化和到达上限。普通学习和定向练习共用答题、重测、拼句与复习流程。首答连对数不再混入重测。结算按首答统计，答错部分可单独填空。修正手机切题、返回和结果页的滚动位置。

`tests/m12-difference-browser.mjs` 使用临时访客，主学雅思，对比四级和六级，限额 6 词，验证按 5 + 1 出题、首答错 1 词、重测通过且只写一次、错词填空不修改正式成绩、返回原对比页、无效链接和断网重试。通过 364 项单测、类型、lint、Next、隔离 API、模拟 AI、Pages 与 PostgreSQL。Next 与 Pages 各 9 套浏览器流程通过。最后修正滚动后两种环境又各跑了 M12、M11、M10、M8 和 M6。检查了 320 和 390 宽度手机模拟与桌面截图。

### 2026-12-18 · M11 词书对比与跨书统计

上线代码 `0a5b4bb`，部署 `90ea655d`。Next 和 Pages 本地各 8 套浏览器用例通过。正式域名 `check:public` 与 M11、M10、M9 的访客测试通过。

从八本已发布词表生成 `public/catalog/membership.json`，以书目顺序确定各位，用拓扑排序保留每本书的原有顺序。14,936 个不同词条，原文件约 233 KiB，gzip 约 74 KiB。不记录用户信息。运行 `python3 scripts/build-dictionary.py --membership-only` 可只更新此文件。书架和首页仅在有官方词条学习记录或展开对比时请求索引。统计页使用相同索引，展开明细后按需加载词义。索引失败时保留已加载词书的可用数据并提供重试。原书例句覆盖与总数由清单统一提供，尚有未学词时百分比最高为 99%。

按词条 ID 判断是否有作答记录。两书共有不等于已学，自建同形词不合并。四级、六级共有 3,450 词，六级独有 1,956 词，反向四级独有 396 词。所有 56 个方向用原书逐项验证。每天新学 1–100 词可估算目标书剩余新学天数，试算不写入计划。详情词书失败时可直接重试。

通过类型、lint、361 项单测、Next 构建、独立 API、模拟 AI 和 Pages + PostgreSQL。专用 `tests/m11-book-comparison-browser.mjs` 在冷启动下覆盖进度、模拟索引和整书失败、重试、交换、天数、抽样、进度不变、手机窄屏以及统计明细。已检查桌面亮色和手机暗色截图。未操作真实账号。

### 2026-12-18 · M10 语境拼句

上线代码 `bd33695`，部署 `b757db03`。本机 Next 及本地 Pages 各 7 套浏览器通过。正式站 `check:public`、M10、M9 和 M8 只读访客测试通过。

进入练习时把当前例句放在前面，结算页优先本轮错词，错题本遵循当前筛选。每轮去重至多 10 句，每句 4–16 个词块，跳过释义、模板或过长句，保留标点、缩写与同形词。结果分独立完成、提示或纠正后完成、看过答案。仅本轮可见。自动验证入选句子都能打乱、正确处理重复词、通过逐步提示回到原文。整库覆盖 30,135 个词条、94,748 条引用（同一句可能出现在多个词条中）。已检查 320 像素宽、亮色、暗色截图，将窄屏朗读放在标题右侧，隐藏桌面键位，排满后收起词块区。

类型、lint、356 项单测、Next 构建、隔离 API、模拟 AI、Pages 与 PostgreSQL 测试通过。专用浏览器流程 `tests/m10-sentence-browser.mjs` 验证四个入口、键盘和点击、提示、原文核对、专项重练、退出、宽度和学习记录隔离。本机模拟发音，无真实外部音频或模型请求。

以词灵公开的语境推断与语序重组、Quizlet 的个性化练习和 Duolingo 的错题专项为参考。在例句上做本地词块还原，错题和提示题可以独立重练。复用原文与来源，不改正式成绩和账号结构。

- [词灵](https://www.clingword.com/)
- [Quizlet Learn](https://help.quizlet.com/hc/en-us/articles/360030986971-Studying-with-Learn)
- [Duolingo Practice](https://blog.duolingo.com/guide-to-duolingo-practice-hub/)

### 2026-12-18 · M9 弱网查词、文章提取和跨书练习

上线代码 `db0f640`，部署 `9ba634dc`。本地 Pages 的 M8、M6、M5、M4、Foundation 和修正后的 M9 浏览器检查通过。正式域名 `check:public` 以及 M9、M8、M4 三套只读浏览器检查通过。

接续 `ca311a6`。常用词库索引和词条分片只复用成功或在途请求，20 秒超时后允许重新尝试。查词网络中断时仍可搜索本机自建书。按词形分批查询，抽词不会把预览词混入学习目录。编辑原文、换示例、修改筛选或点取消后，过期响应不会覆盖新结果。跨书记录只补未载入的词，单批并发至多 6，失败的分片不连累成功的词条。词书中的选项与单元优先于单词独立查询结果。

新增 `tests/lexicon-readiness.test.ts` 和 `tests/m9-lexicon-browser.mjs`。Chrome 测试在独立浏览器上下文模拟断网，验证首屏迟到的词书、查词重试、取消、旧结果失效、损坏的详情重新提取、320 像素布局、无自动建书及无写请求。已在本机 Next 和 Wrangler 上分别通过。更新旧的单次模拟断网以保证断网持续到按下重试，防止页面重新渲染自动恢复使测试失去意义。修复冷启动跳转时发现零新词计划的报告回归，已在计划限制之后处理冷启动，并补单测。353 项测试、类型、lint、Next 构建、隔离 API、模拟 AI、Pages/PostgreSQL 与 634 个打包产物检查通过。只对本机 Pages dev 使用默认打包，以避免传 --no-bundle 时的临时中间件模块缺失。正式 deploy 仍用 --no-bundle。

### 2026-12-18 · M8 上线接续与后续优化

重试已完成。仅在本次 Wrangler 进程用 Undici 单连接并放宽建连超时，保留默认 TLS 验证。上传 509 个新文件，122 个复用，另有路由、响应头和 Worker。独立生产项目 `cizhou` 返回部署 `b29f6c21`，正式域名 10 条路由、词典元数据和健康检查均 200，关键页面与本地包逐字节一致，`check:public` 通过。Chrome 只读访客回归 M8、M6、M5、M4、Foundation 各通过一轮，包括词条换例句、搭配、词族、磨耳朵切换、未配置私教、阅读及导入。浏览器测试使用模拟语音，不推断真机发音与后台存活。无真实 AI 服务调用和数据库改动。

实数统计来自 256 个词条文件。43,823 个词条中，30,972 个有例句，26,153 个有多条例句，16,366 个有词族，9,181 个有搭配。100,331 条例句引用里有 81,898 条去重后的英文句子，26,209 条引用配有中文翻译。元数据 examples 指有例句的词条数。

在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 接续。工作区起点 `7ee3248`，无未提交文件。初查正式域名 /listen、/ai-coach 仍是 404，Cloudflare 生产列表最新为 M7，旧版例句覆盖词数 16,882。初次重试上传在连接 Cloudflare API 时超时。已核对原发布包 634 个文件、公开联系方式、私密配置隔离及词典与源文件一致性，改用本次进程内的单连接重新上传。后续优先验证正式域名，然后处理弱网查词、文章抽词和无需第三方服务的语境主动输出。不变更账号库和其他项目。

### 2026-12-18 · M7 旗舰前端质感与深浅色精雕（提交 `5a0ecdf` / 部署 `edb6c560`）

- **四线并行质感升级**：保持 0 元/月纯免费架构与 `app/layout.tsx`、`lib/study-shortcuts-mobile.ts` 零改动，完成四线并行视觉与交互打磨（共 25 个文件，新建 [components/study-companion.tsx](../../components/study-companion.tsx) 与 [study-companion.module.css](../../components/study-companion.module.css)）：（1）全局设计系统升级 `--surface-subtle / --border-subtle / --shadow-card`、Obsidian-Forest 暗色面板与 `inset 0 1px 0 rgba(255,255,255,0.05)` 顶部高光边框、磨砂粘性顶栏、左侧翠绿活动导航条、`tabular-nums` 等宽数字、实体 `<kbd>` 按键帽、[vocabulary-search.tsx](../../components/vocabulary-search.tsx) 键盘提示页脚，并修复显式与系统暗色下 `[class*="scoreNumber"] > span` 直子代匹配；（2）学习室接入零文本纯 SVG `<StudyCompanion />`、将 `<StudyWordTools>` 限为 `resolved` 后按需呈现以去除三重音频栏冗余、升级 Recessed Linear 风格分段 [study-mode-bar.tsx](../../components/study-mode-bar.tsx) 与选项两行省略钳位；（3）[word-detail.tsx](../../components/word-audio/word-detail.tsx) 改为无空白 `.primaryCol` + 吸顶 `.side` 双栏结构并补充 `.posBadge` 与例句左翠绿引线、[vocab-test.tsx](../../components/vocab-test.tsx) 与 [vocab-test.module.css](../../components/vocab-test.module.css) 修复 `.scoreNumber > span` 恢复大号衬线主数字并默认折叠 `> 8` 盲区词、[article-reader.tsx](../../components/article-reader.tsx) 与 [article-reader.module.css](../../components/article-reader.module.css) 将单词与紧邻标点绑定为 `.wordCluster` 消除孤立换行逗号并默认折叠 `> 12` 可学词汇卡；（4）[dashboard.tsx](../../components/dashboard.tsx) 快捷入口升级为图标与副标题启动台、[study-plan.tsx](../../components/study-plan.tsx) 摘要改为结构化元数据行、[wordbook-library.tsx](../../components/wordbook-library.tsx) 适配单书横向 Showcase（`.library-grid-single` / `.library-card-featured`）与双书对称网格（`.library-grid-two`），并统一落地页 Hero / Bento 暗色表面。
- **全量校验、截图复核与公网发布**：最后一次代码修改后，`npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**333/333**）、`npm run build`（`51/51`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全通过；隔离 Next 端口 `42218`（已释放）通过全部 **8 套** Chrome 159 回归并逐一视觉核对 10 张刷新截图（确认 `/vocab-test` 大字号、`words/*` 无空白双栏、`/study` 单音频条 + 陪练徽章 + 键帽、`/wordbooks` 对称/Showcase 网格、`/read` 标点随词不断行、`/app` 与落地页 Obsidian-Forest 暗色均达标）；`npm run build:pages` 产出 **617** 个文件（最大 `1,675,639` 字节 `< 25 MiB`），零敏感路径/密钥泄露；`wrangler pages dev`（端口 `42219` 已释放）8 路路由全 HTTP 200 并通过 M6/M5/M4/Foundation 四套回归。部署至 Cloudflare Pages `cizhou`（`https://edb6c560.cizhou-ag3.pages.dev` → `https://cizhou-ag3.pages.dev`）后，公网 `check:public`、8 路路由 HTTP 200 与 `/api/health`（`database: ok`）通过；针对公网冷/跨区场景下 Next App Router `<Link>` 后台 `?_rsc=` 预取阻塞 `networkidle` 超时问题，将 4 套公开回归脚手架（`m6-output-reader-browser.mjs`、`m5-ui-motion-browser.mjs`、`m4-upgrades-browser.mjs`、`product-foundation-browser.mjs`）`waitMode` 更新为 `process.env.LEXI_WAIT_MODE || "load"`（保持原有显式断言、溢出与报错校验零削弱）后，全部 4 套只读访客 Chrome 159 公网回归均在 `https://cizhou-ag3.pages.dev` 通过（其中 `m4-upgrades-browser.mjs` 首次曾遇 `/wordbooks/import?mode=text` 多片词库请求超时，随后单独复测一次通过）。

### 2026-12-18 · M6（P1 输出闭环与保持率调节 + P2 `/read` 沉浸阅读器，提交 `9ee3f43` / 部署 `dfc10a13`）

- **四线并行与集成**：保持 0 元/月纯免费架构与零新增运行时依赖，完成四线并行实施与整合：（1）新增 [lib/retention-target.ts](../../lib/retention-target.ts)（`relaxed 85%` / `standard 90%` / `intensive 95%` 三档缩放因子）、扩展 [lib/study-modes.ts](../../lib/study-modes.ts) 第 6 题型 `"spell"`（拼写填空）与拼写辅助函数、为 [lib/study-engine.ts](../../lib/study-engine.ts) `computeAdaptiveReview`/`applyAnswer` 与 [lib/study-progress.ts](../../lib/study-progress.ts) 增加保持率因子（保持现有 `StudyPlan` 同步/导出字段兼容性），并在 [components/study-plan.tsx](../../components/study-plan.tsx) 增加“目标记忆率”选择；（2）在 [components/study-room.tsx](../../components/study-room.tsx)、[components/study-mode-bar.tsx](../../components/study-mode-bar.tsx) 与 [study-mode-bar.module.css](../../components/study-mode-bar.module.css) 接入拼写填空交互、例句整句一键朗读（`S` 快捷键）、记忆率快捷切换、实时 `连对 N` 徽章与轮末“继续加练新词 →”连刷，保持 `320px` 零溢出与移动端 `>= 44px` 触控高度；（3）新建 [lib/article-reader.ts](../../lib/article-reader.ts) 提供 6 篇涵盖中考/高考/四级/六级/考研/雅思的免版权原创短文、无损句子/段落分词及词库状态优先级分类统计；（4）新建 [app/(workspace)/read/page.tsx](../../app/(workspace)/read/page.tsx)、[components/article-reader.tsx](../../components/article-reader.tsx) 与 [article-reader.module.css](../../components/article-reader.module.css) 并接入 [components/app-shell.tsx](../../components/app-shell.tsx)、[landing-page.tsx](../../components/landing-page.tsx)、[bento-showcase.tsx](../../components/landing/bento-showcase.tsx) 及 [scripts/build-pages.mjs](../../scripts/build-pages.mjs)，支持精选/自贴短文切换、四种高亮过滤、整篇与单句朗读、右侧吸顶查词收藏卡片及一键抽词生成专属词书开练。
- **全量校验、Wrangler 与公网实测**：最后一次代码修改后，`npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**333/333**，含新增 [article-reader.test.ts](../../tests/article-reader.test.ts)、[retention-target.test.ts](../../tests/retention-target.test.ts) 与更新的 [study-modes.test.ts](../../tests/study-modes.test.ts)）、`npm run build`（`51/51`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全通过；隔离 Next 端口 `42218`（已释放）通过全部 **8 套** Chrome 159 回归（含新增 [m6-output-reader-browser.mjs](../../tests/m6-output-reader-browser.mjs)）；`npm run build:pages` 产出 **616** 个文件（含 `build/pages/read.html`，最大 `1.60 MiB` < 25 MiB），静态资源与 `_worker.js` 扫描零敏感信息泄露；本地 `wrangler pages dev`（端口 `42219` 已释放）8 路路由全 HTTP 200 且通过 M6/M5/M4/Foundation 四套浏览器测试。部署至 Cloudflare Pages 项目 `cizhou`（`https://dfc10a13.cizhou-ag3.pages.dev` → `https://cizhou-ag3.pages.dev`）后，公网 `check:public`、8 路路由 HTTP 200、`/api/health`（`database: ok`）及只读访客 Chrome `m6-output-reader-browser.mjs`、`m5-ui-motion-browser.mjs` 一次通过，`m4-upgrades-browser.mjs` 首次冷加载 `/app` 遇单次 `40s` `networkidle` 超时后原地重跑与 `product-foundation-browser.mjs` 均通过。

### 2026-12-18 · M5 界面排版、微交互动效、交互式首页与专注模式（提交 `2a0d0f1` / 部署 `1941a0b8`）

- **四线并行与视觉集成**：保持 0 元/月纯免费架构与零新增运行时依赖，完成四线并行实施与整合：（1）新增 [app/motion.css](../../app/motion.css) 与微调 [app/globals.css](../../app/globals.css)、[app/theme-dark.css](../../app/theme-dark.css)、弹窗/搜索模块 CSS，系统提升主要按钮与题卡字号（选项 `14px`、按钮 `13px–14px`、辅标 `>= 12px`），新增毛玻璃粘性顶栏、弹簧缓动 Token、错答轻震/答对弹跳动效与 `prefers-reduced-motion` 全局抑制，并将 `.lexi-stagger-*` 调整为 `.lexi-delay-*`、收紧 `[class*="tag"]` 为 `.tag, [class*="__tag"]` 以消除暗色主题下首页 `h1` 背景误染；（2）新建 [hero-sandbox.tsx](../../components/landing/hero-sandbox.tsx) 与 [bento-showcase.tsx](../../components/landing/bento-showcase.tsx) 接入 [landing-page.tsx](../../components/landing-page.tsx)（保持 Server Component），顶栏纳入 `<ThemeToggle />`，Hero 沙盒提供 `resilient / allocate / sustainable` 切词试答、句内点词浮层与发音（并预留桌面底部间距防止浮动徽章遮挡提示文字），方法区升级为带指针聚光灯高亮的 6 格 Bento 特性墙；（3）新增 [focus-mode.ts](../../lib/focus-mode.ts)、[sound-effects.ts](../../lib/sound-effects.ts) 与 [confetti-burst.tsx](../../components/confetti-burst.tsx) 接入 [app-shell.tsx](../../components/app-shell.tsx) 与 [study-room.tsx](../../components/study-room.tsx)，提供学习室一键/快捷键（`F` / `Esc`）专注模式（离开 `/study` 与完成轮次自动退出）、可选 Web Audio 答题反馈音效及轮次高分 CSS 彩带；（4）新增 [number-motion.ts](../../lib/number-motion.ts) 与 [animated-number.tsx](../../components/animated-number.tsx) 优化 [vocab-test.tsx](../../components/vocab-test.tsx) 与 [dashboard.tsx](../../components/dashboard.tsx) 的 KPI/测评数值递增与切题过渡。
- **全量校验、Wrangler 与公网实测**：最后一次代码修改后，`npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**317/317**，含 [m5-ui-motion.test.ts](../../tests/m5-ui-motion.test.ts) 与 [number-motion.test.ts](../../tests/number-motion.test.ts)）、`npm run build`（`50/50`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全通过；隔离 Next 端口 `42218`（已释放）通过全部 7 套 Chrome 159 回归（含新增 [m5-ui-motion-browser.mjs](../../tests/m5-ui-motion-browser.mjs)）；`npm run build:pages` 产出 **608** 个文件（最大 `1.60 MiB` < 25 MiB），静态资源与 `_worker.js` 扫描零敏感信息泄露；本地 `wrangler pages dev`（端口 `42219` 已释放）7 路路由 HTTP 200 且通过 M5/M4/Foundation 三套浏览器测试。部署至 Cloudflare Pages 项目 `cizhou`（`https://1941a0b8.cizhou-ag3.pages.dev` → `https://cizhou-ag3.pages.dev`）后，公网 `check:public`、7 路路由 200、`/api/health`（`database: ok`）及只读访客 Chrome `m5-ui-motion-browser.mjs` 一次通过；`m4-upgrades-browser.mjs` 首次冷加载 `/app` 超时 `40s`（`networkidle`）后重跑与 `product-foundation-browser.mjs` 均通过。

### 2026-12-18 · M4 对标词灵基础能力补齐与 Cloudflare Pages 公网发布（提交 `f0f4f08` / 部署 `d669a858`）

- **四线并行实现与联调**：在保持 0 元/月免费架构、8 本官方词书规模（`zk=1,601` 至 `gre=7,504`）与现有离线/同步协议不变的前提下，完成四项能力集成：（1）`/study` 多题型练习栏（`看句选义 / 例句填空 / 看中选英 / 听音辨义 / 极速刷词`）及错词本轮 `index + 3` 重测（`isRetry` 卡不重复调用 `recordAnswer`）；（2）`/wordbooks/import?mode=text` 文章/纯词单智能抽词建书，基于本地总词库还原词形并自动构造合规四选一词书；（3）`/vocab-test` 盲区词清单与一键收藏、历史自测记录及 PNG 战绩海报，`/stats` 52 周热力图与每日打卡分享卡，以及 `<head>` 纯 ES5 防闪烁脚本 + 顶栏深浅色切换；（4）接入 Tatoeba `eng_sentences.tsv.bz2` + `cmn_sentences.tsv.bz2` + `eng-cmn_links.tsv.bz2` 重建静态词库，达到 `43,823` 词条、`16,882` 句例句、**`10,249` 条中文译文**，补齐词根词缀助记与按账号隔离的个人笔记、可选“在线人声（失败自动回落本机朗读）”，并同步更新 `credits.txt` 与 `/privacy`。
- **全量校验与隔离浏览器验收**：`tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**308/308** 全过）、`npm run build`（`50/50`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全通过；在独立本机端口 `42218`（已释放）通过 Chrome 159 全 6 套回归（`m4-upgrades-browser.mjs`、`product-foundation-browser.mjs`、`offline-study-browser.mjs`、`mobile-offline-browser.mjs`、`public-security-edge-browser.mjs`、`public-launch-pages-browser.mjs`）。
- **Pages 发布与线上核查**：`npm run build:pages`（`LEXI_SUPPORT_CONTACT=lanmaowyl@163.com`）产出 **606** 个文件（最大 `catalog/books/official-toefl.json` **1.60 MiB** < 25 MiB），扫描零密钥、零邀请码、零 `/Users/` 路径；`npx wrangler pages dev`（端口 `42219` 已释放）12 路路由 HTTP 200 且通过 `product-foundation-browser.mjs` 与 `m4-upgrades-browser.mjs`。随后部署至 `cizhou`（`https://d669a858.cizhou-ag3.pages.dev` → `https://cizhou-ag3.pages.dev`），公网 `npm run check:public`、13 路路由 HTTP 200、`/api/health` 数据库 `ok`、`/privacy` 支持邮箱，以及无写入访客 Chrome 159 运行 `product-foundation-browser.mjs` 与 `m4-upgrades-browser.mjs` 均通过（蓝昴空间与 `main` 主仓库未改动）。

### 2026-12-17 · M3 P0+P1 基础体验升级与 Cloudflare Pages 公网发布（提交 `0f4c32c` / 部署 `73daf4a6`）

- **产品升级内容**：在 `codex/integration-v0.18` 上完成 ECDICT + Tatoeba `357` 片区静态总词库与全站 `"搜索词汇"`（前缀、词形还原、中文反查、Damerau-Levenshtein 拼写容错与发音）、4 阶段 8 本官方千词书（`official-zk` `1,601` 词至 `official-gre` `7,504` 词，默认 `official-cet4`）、学习室发音/英美切换/例句内点词查词/自适应“不认识 & 太简单”评分、`/account#offline` 离线入口收口，以及 30 题 `/vocab-test` 自适应词汇量评估；并修复 `study-room.tsx` 类型传递、5 处 React Hooks lint、`lib/book-mastery.ts` 回退默认值、`lib/server/ai-service.ts` 官方词书磁盘加载及 `/privacy` 内联 `/wordbooks/credits.txt` 链接 44px 触控高度问题。
- **构建与本地验收**：`tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test` **287/287**（0 失败 0 跳过）、`npm run build`（`50/50`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全通过；隔离 Chrome 159（端口 `42201` 已释放）串行跑通 `tests/product-foundation-browser.mjs`、`tests/offline-study-browser.mjs`、`tests/mobile-offline-browser.mjs`、`tests/public-auth-ops-browser.mjs`、`tests/public-launch-pages-browser.mjs`、`tests/public-security-edge-browser.mjs`（说明：原硬编码旧版 8 词 `demoWords` 与 `/wordbooks/starter/{daily-life,study-campus}` 的 `study-framework-browser.mjs` / `focus-practice-browser.mjs` / `word-collection-browser.mjs` 未保留为 M3 验收脚本，由 `product-foundation-browser.mjs` 覆盖现行工作台核心流程）。
- **Cloudflare Pages 打包、本地 Wrangler 与公网核验**：`npm run build:pages`（`LEXI_SUPPORT_CONTACT=lanmaowyl@163.com`）输出 **605** 个文件（最大 `catalog/books/official-gre.json` **1.44 MiB** < 25 MiB），605 个产出扫描零邀请码、零环境变量密钥、零 `/Users/` 路径；`npx wrangler pages dev`（端口 `42202` 已释放）10 路核心及动态路由全部 HTTP 200 并通过 `tests/product-foundation-browser.mjs`。随后 `npx wrangler pages deploy build/pages --project-name cizhou --branch main` 完成生产发布（`https://73daf4a6.cizhou-ag3.pages.dev` → `https://cizhou-ag3.pages.dev`）；线上实测 `npm run check:public`、11 路路由 HTTP 200、`/api/health` 数据库 `ok`、`/privacy` 联系邮箱及 `LEXI_PUBLIC_READONLY=1 node tests/product-foundation-browser.mjs` 全部通过（零云端测试账号写入，蓝昴空间与 `main` 主仓库未改动）。

### 2026-12-17 · 新增四级、六级、考研与雅思词书（基线 `e44d1ba`）

在保留原有 3 本原创词书（及其固定 SHA-256 与 11 道审校候选）、原有 4 本公开语料选编书、内置 8 个 `demoWords`（及 `demoWordbooks` 名称）与单学习空间 `10 本 / 500 词` 上限的前提下，于精选书架新增四本考试向 50 词词书：`cet4`（《四级高频》）、`cet6`（《六级进阶》）、`kaoyan`（《考研英语》）与 `ielts`（《雅思学术》）。全套精选词书扩展为 11 册、550 个互不重复目标词与 1100 个可挖空英文语境（8 册选编书共 400 词，5 个主题各 10 词且词性对齐）。

离线核验：`python3 scripts/check-open-sources.py` 通过 Open English Wordnet 2026（`400/400` 词形+词性对）与 Tatoeba 英语 CC0 压缩包（`305/305` 精确句号与原文，含四六级/考研/雅思 170 句 CC0 原句与 30 句词舟原创第二例句）；`npm test` **366/366**、`test:wordbooks`、`test:content`、`test:quality`、`test:pages`、`eslint`、`tsc --noEmit --incremental false`、62/62 页 `next build` 与 `test:api`（全 11 本试读及下载）全通过。`npm run build:pages`（注入公开支持邮箱 `lanmaowyl@163.com`）输出 52 页静态导出包，319 个产出文件扫描零秘密、零邀请码、零本机路径；`wrangler pages dev` 本地回环跑通 `tests/open-wordbooks-browser.mjs` 全部 8 册选编书；十一册合辑生成于 `data/m2-018/pages/词舟-11本精选词书.zip`（253,911 字节）。

部署至 Cloudflare Pages 独立项目 `cizhou` 生产环境（部署 `9342d634`，`https://9342d634.cizhou-ag3.pages.dev` -> `https://cizhou-ag3.pages.dev`；未触碰 `lanmaospace-app` 与 Supabase 表结构）。公网 `check:public` 返回 `/api/health`、`HSTS`、`/api/account`（`inviteRequired: true`）、`/study` 正常，`cet4/cet6/kaoyan/ielts-50.csv` 及 `credits.txt` 逐字节与本地仓库一致，四本试读页 HTTP 200；公网 `tests/open-wordbooks-browser.mjs` 首次于 `/wordbooks/starter/travel` 遇单次 15 秒网络加载超时（页面短暂提示 `暂时连接不上服务器`），原地未改代码复跑一次全部 8 册及离线壳通过。尚未经专业语言教学审校；大陆直连与手机真机仍待验收。

### 2026-12-17 · 离线练习与图标分开下载

生产版本 `9d5e241`，部署 `1c0b9bc0`。正式域名 sw.js 与提交字节相同，七册 CSV 逐字节一致，试读标题、公开健康检查、隐私页、登录、缓存策略通过。正式站 Chrome 访客测试用默认超时完整跑通四册试学、切换主题、译文和来源、加入词书、答题、单词详情与刷新，另验邀请码字段、不同宽度和离线缓存。新会话打开书架约 3.7 秒时 v6 可用，模拟断网成功打开离线页。另在本机让一个图标请求始终不返回，Chrome 约 2.53 秒启用新版，另外六项已缓存且能离线打开。耗时为单次样本。手机设备服务超时后未再操作手机。仍需真机和大陆多网络验证。

版本 `1236554` 上线后核实 JS 和 CSS 哈希文件长期缓存，账号接口不缓存，HTML、CSV 和 sw.js 未设不可变缓存。一次公网冷启动中三个练习文件约 3 秒内返回，苹果图标耗时约 19 秒，旧版本必须等所有图标成功才能安装。

v6 以三个练习文件为完整安装条件。图标分别缓存，总等待上限 2.5 秒，与练习文件并发。新增失败和卡住的图标测试，保留旧 v5 脚本用于浏览器升级测试。366 项单测、类型检查、lint 和本地 Wrangler 新书回归通过。隔离浏览器一次等待另一标签页的更新提示超时，诊断重跑和原脚本连续三轮均通过，未更改超时断言。验证草稿、两条待同步答案、离线副本及位置保留，重连后不重复计分，未清除其他缓存。

### 2026-12-17 · 七本词书公网试用与静态资源缓存

正式入口 https://cizhou-ag3.pages.dev/wordbooks 。只给词舟生产环境绑定四项配置，预览无凭据。邀请码保存在仅本机可读的 data/m2-018/pages/invites.txt，每条均可重复使用。公开邮箱在正式隐私页已核实。没有购买额外资源、迁移原有数据或更改其他站点。

正式域名 HTTPS、HSTS、匿名邀请码配置、AI 禁用、七册试读和 CSV 字节比对、隐私说明、离线壳和静态资源均已核对。用一个随机测试账号验证两个登录会话，依次加入七本书并答题，重复提交只计一次。导出、改密、旧会话撤销、退出通过。仅按该账号的 ID、用户名、昵称和修订号清理，所属账号、会话、回执均已为零，短期限流计数保留自然过期。云服务告警检查无警告。

访客回归一轮四册全部完成，其他轮次先后遇到 15 秒超时，本机对站点的 TLS 握手也曾超时。手机打开 Chrome 和读取快照均报告 Daemon request timed out，已停止手机操作。未验证大陆直连、真机、iOS 或跨运营商。为减少重访请求，仅对 Next 按哈希命名的静态块设置长期不可变缓存。构建、295 项打包检查、Wrangler 访客回归和改动文件 lint 通过。

七册离线合辑在 data/m2-018/pages/词舟-7本主题词书.zip，前十列与线上文件一致，核过 350 条补句。

### 2026-12-17 · 修复 Pages 请求兼容性

首次部署页面和匿名配置可达，数据库健康检查返回 503。用最小 workerd 请求实测，兼容日期 2026-01-01 不支持 redirect error 模式，请求未发出。改用 manual 且拒绝全部非 2xx，增加了 307 拒绝测试。test:pages、lint、类型检查与构建通过，Wrangler 回环加载新包与独立生产凭据后仅访问 health，数据库返回 ok。发布包机密扫描通过。待上线重验。

### 2026-12-17 · 词舟独立内测环境就绪，待首次发布

仅在用户指定的 Free 组织和新加坡 cizhou 项目执行 cizhou_invitation_accounts_and_private_sync。开工核对无表、账号和历史迁移，无现存业务数据可备份。五张表在私有 schema，均开启 RLS，数据库仅存访问凭据摘要，公开函数为 invoker。数据库网关无凭据和错误凭据均为 401，正确凭据的 health 为 200。安全、性能和健康检查无警告。空库初始化脚本和行数记录保存在 data/backups/cizhou-empty-20261217，校验值通过，在 PGlite 中重建后核对行数和 health，未做含真实数据的云端还原。蓝昴空间未修改。

已修复 Next 静态导出下自定义词条详情的标题不一致及路由预取 404。Wrangler 本机回环 320–1440 宽度布局、四册试读、主题、译文、加入、作答、详情刷新、注册入口及离线页壳均通过。365 项测试、lint、类型检查、内容回归、test:pages、test:api、Node 和 Pages 构建通过，295 个产物扫描未命中凭据。Pages 项目 cizhou 只绑定生产环境，预览环境无机密。下一步上传发布包，验证真实域名并清理专用临时测试账号。

### 2026-12-17 · 新增旅行、自然、人际、科研四本选编词书（基线 `47d5c9e`）

全套七本 350 个不重复词、700 句。新书均为五个主题，每主题 10 词，带音标、词性、四选项、解析和带译文的第二例句。下载文件保留来源和许可，站内不调用外部翻译。按词书内容编号和位置匹配例句。原有三册及其离线审校数据未改变。

离线比对原始快照，Open English Wordnet 2026 词形加词性 200/200，Tatoeba 英语 CC0 句子编号与文本 135/135。其余 65 句补句与 200 句主例句自行编写。通过 npm test 365/365、test:wordbooks、test:content、test:quality、类型检查、lint、Next 构建与 test:api 七册试读下载。未替用户写入学习记录，未做专业审校。旧站保持原状。云端平台已复核，新项目仍空，待部署。

### 21:12 · 新加坡项目与内容扩展（基线 `e07d0f3`）

用户取消轮数预警和手动压缩要求。已移除本机技能及活动工作树提示词中的相关指令，保留阶段保存与恢复流程。Supabase 组织和项目查询可用，现有一个 Free 组织和一个原有项目。用户选择在该组织新建新加坡 cizhou，工具报价每月 0 美元。已创建并实查 ACTIVE_HEALTHY，public 和 lexi_private 无表，pgcrypto 位于 extensions。未改旧库。优先筛选允许再分发的词表与例句，保留逐条出处，不改三本旧书内容标识。未执行云端 SQL 或发布。

### 双平台状态复查

Cloudflare 重新实查成功，仍只有原蓝昴空间项目。Supabase 已显示连接成功，当前工具尚未提供 list_projects，组织、项目列表和免费名额待查。未修改云端。

### Cloudflare 账号验证 · 接续 51e98f0

用户已完成 Wrangler OAuth。核对 whoami 和 pages project list --json 成功，具备 Pages 写权限，账号内仅有蓝昴空间现有项目。未写入云端。当前 Supabase 连接状态为未连接，未取得实际免费项目名额。接续先核对 Supabase 是否已连接并只读查看组织和活跃项目，再按免费额度部署到两个独立的新项目。无需重复申请仍有效的 Cloudflare 授权。

### 21:00 · 免费 Pages 与 Supabase 适配，待账号授权（基线 `0cb16c3`）

核对蓝昴空间 README 和 GitHub Actions，发现其通过 Pages Direct Upload 部署静态文件和 Worker，使用独立 Supabase 项目。其发布凭据保存在原仓库 Actions secrets，本机 Wrangler 未登录。不读取、不复用原项目凭据或数据库。Supabase 连接入口已提供，用户要求连接后先查询免费项目名额。尚未查到可用的已连接 Supabase 工具。未下单、推送、发布、创建云资源或改动真实学习数据。

新增 Pages 隔离构建、运行时词书入口、离线页免重定向、服务端同源 API、独立 Supabase 私有表与仅服务角色可执行的 RPC。保留原 Node/SQLite 入口，抽取共享进度计算逻辑。按版本提交与操作回执去重，保留改密撤销会话、邀请码、导出和速率限制。独立云构建时 AI 隐藏并禁止调用。详情见 [部署说明](../../cloud/README.md)。

本机 Node 22.24.0 验证。npm test 363/363，npm run lint、tsc --noEmit --incremental false、npm run test:pages 通过。PGlite 内存 PostgreSQL 迁移重复执行通过，验证匿名与认证角色权限、注册、改密、会话撤销、账号隔离、重复提交、导出和未配置时拒绝访问。npm run build:pages 完成 44/44，输出 build/pages。已验证隐私页包含用户指定联系邮箱、存储说明和 Cookie 名。Wrangler 本机回环端口抽查 /study、/offline.html、动态词书、听写、/privacy 均 200 且无跳转。匿名账号返回需邀请码，AI 隐藏。无后端密钥时 /api/health 按预期返回 503。演练服务已停止。没有迁移、备份或传输真实库。

待办为 Supabase 免费名额与 Cloudflare 授权、全新独立免费项目、云端机密变量及 SQL、前端实机交互和 REST 联调、备份恢复、大陆访问质量与免费配额实测。不得将本地接口测试表述为公网验收。邮箱只读自本机 data/m2-018/pages/public-contact.env，构建前导出该文件的变量。若没有免费项目空位，先评估 Cloudflare D1，勿暂停原项目。

### 20:37 · 香港选型与源码包复验（基线 `a094828`）

改选香港地域，原大陆采购方案搁置。先按月试用，不代开续费。报价来自公开页面，未核实账号优惠、最终税费或实时库存，付款前须确认具体订单。暂未选定服务商、购买服务器或域名，也未开通公网服务。

- [V.PS 香港](https://v.ps/locations/hong-kong/) HKG Pro 标价 €9.95/月，4 核、4 GB、40 GB、4 TB。订购页标注不含中国大陆优化线路，公开页面的库存提示不一致。[流量规则](https://v.ps/faq/)按双向合计，Cloud KVM 超额可停机至月底。核对[允许用途](https://v.ps/aup/)与[退款例外](https://v.ps/tos/)，避免其他业务影响网站可用性。
- [腾讯云香港入门型](https://cloud.tencent.com/document/product/1207/73452) Linux 2 核、4 GB、70 GB、30 Mbps、2048 GB，官网 90 元/月。面向网站选购时也要[实测跨境线路](https://cloud.tencent.com/document/product/1207/50103)。正式提供账号同步前，核对数据存放地、隐私说明及适用的[个人信息跨境要求](https://www.cac.gov.cn/2024-03/22/c_1712776611775634.htm)。
- 其他厂商的许可范围各有不同。[FormoHost 香港](https://www.formohost.com/hong-kong-vps/)允许自己的设备使用个人 VPN，给他人提供服务需另行书面批准。[DMIT 使用政策](https://www.dmit.io/pages/aup)明确限制连接中国的 VPN 隧道。不能从地域或技术可行性推断用途获准。
- 对 [xTom 香港测试页](https://hkg.lg.xtom.com/) 发起三次 HTTPS HEAD，首次握手超时，另两次返回 403，随后 GET 也返回 403。本机经虚拟网络，不能推断大陆用户直连表现。[厂商延迟表](https://smokeping.xtom.com/targets/)中的香港至大陆数据属于 Premium 节点。购前需复核实际套餐线路，试用时用大陆移动、联通、电信在晚高峰验证 HTTPS、首题与同步。

**打包纠正**　17:42 的旧包通过摘要校验，但解包构建时因 `scripts/build-*.mts` 引用了包外的 `tools/` 而报 TS2307。保留旧文件供追溯，禁止用于发布。新包只带服务和运维相关脚本，未关闭类型检查。源码来自 `70f05ba`，到本阶段基线间部署文件无改动。新包和校验清单在本机忽略目录 `data/m2-018/hong-kong/`，SHA-256 为 `80448eb8d89183cb326c1c9ff924c7c4b539cfeb3c41f0545058e1b297227675`。未包含真实库、密钥或本机依赖。

**本机验证**　Mac arm64、Node 22.24.0，独立空库，关闭 AI 调用。干净解包后 `npm ci --offline --include=dev --no-audit --no-fund` 成功，有 ESLint 同伴依赖警告。生产构建 54/54 通过。4 个并发客户端共 60 次只读 GET 全部返回 200，覆盖首页、学习、隐私、账号、匿名邀请制配置和数据库健康检查。构建与请求期间按约 100 毫秒间隔采样进程树 RSS，分别观察到最大 2225.5 和 148.8 MiB，含共享页重复计数。仅作选型参考，未模拟真实用户、其他服务或 Linux 内存限制。隔离库备份校验通过，完整性正常、外键错误 0、摘要匹配。测试进程已关闭。未处理真实库或备份，未在香港实机测试。

已按[部署手册第 6.1 节](../DEPLOY.md#61-在本机准备服务器源码包)从本阶段基线重新制包，清单一致，209 个普通文件的权限和内容逐项相同。修正 Linux 配置目录的组访问权限，尚未在 Linux 执行。下一步核对库存、预算和线路。取得可用主机后先用独立空库在 Linux 重建，验证本机回环端口、反代、备份和 HTTPS，再做真机验收。构建前仍需真实公开支持邮箱与选定的域名。

### 17:42 · 国内部署选购准备（基线 `70f05ba`）

查阅[腾讯云轻量活动](https://cloud.tencent.com/act/pro/lhsale)、[备案条件](https://cloud.tencent.com/document/product/1207/45756)与[域名定价](https://wanwang.aliyun.com/help/price.html)。初选中国大陆轻量 4 核 4 GB、3 Mbps 一年，新用户标价 109 元。尚未登录核实折扣、库存与续费。CNNIC WHOIS 返回 `cizhou.cn` 已注册，`xuecizhou.cn` 与 `cizhoustudy.cn` 暂无匹配记录。不保证可注册。未更改云端资源。

使用 70f05ba 生成本机忽略目录 `data/m2-018/mainland/` 中的 `lexi-study-0.18.0-70f05ba-source.tar.gz`，附清单与 SHA256SUMS。为源码包，主机上仍须安装 Linux 依赖、配置并构建。仅包含应用、资源、脚本、锁文件、发布模板与共享备份脚本。未带入开发库或真实配置。未改应用代码或数据库，无正式库备份。

主机、域名均需新购，付款前向用户确认明细。查过当前工作树、SSH 配置、已连接机器、云 CLI 与项目模板，尚未发现可直接部署的目标。用户选择公开支持邮箱，不能拿示例地址替代。先核对域名、备案主体、主机规格、实际订单价、续费与带宽，再由用户确认付款。域名可注册状态须以注册商实时结果为准。

部署使用独立空库、邀请制、AI 筹备模式，禁止带入 Mac 真实库、访问凭据或临时测试配置。直连 Caddy 时需覆盖访客地址请求头，避免通用代理模式误信客户端提供的地址。模板中的 Linux 备份服务会调用共享脚本，脚本拒绝符号链接目录。准备发布时验证这两点、构建时注入正式邮箱与域名、备份与恢复、备案信息展示，获准对外提供访问后再做手机验收。尚未下单、部署或改动线上服务。

### 08:42 · 临时公网收尾与中国大陆 LTE 复测（基线 `9f40e83`）

使用独立生产副本和空 SQLite。邀请码必填，AI 处于筹备模式，不使用真实账号。ZTE 8012N、Android 10、Chrome 138，系统活动网络为移动 LTE，运营商国家代码 cn，USB 仅供操作与读取界面，端口反向映射为空。下列时间按洛杉矶记录。

- localhost.run 首次只转发随机校验值，手机和 Mac 均匹配。服务更换免费地址后旧地址显示 No tunnel here，按新域名校准源站后重启并重验了健康、邀请限制、HSTS 和配置。08:33:15 收到 Android 的学习页请求，08:34:41 仍在准备，08:34:46 收到手机账号接口请求，08:34:55 左右看到首题。服务提示免费通道限速。Mac 经受信任 HTTPS 检查健康与匿名账号接口，均为 200，SQLite 正常，匿名且需要邀请码。
- 手机上作答 allocate 后显示回答正确和本题已记录。账号页显示邀请码输入框。回到学习后还剩 5 题，从 resilient 开始。只验了访客，未填写或提交真实资料。08:36 已关闭 localhost.run 和对应站点，库内用户、会话、学习进度均为 0。
- Quick Tunnel 第四个临时地址初次查询为 NXDOMAIN，数分钟后查到记录，未证实其 HTTPS 可用。第五次 QUIC 注册后中断。第六次仅提供随机校验值，08:33:42 通过 HTTP/2 注册，08:41:48 本地就绪接口仍为 200，但 Cloudflare DNS、Google Public DNS 和手机 Chrome 均报告 NXDOMAIN。Mac 请求超时，未接入词舟。末次复核手机网络已切换至 NR。无法据此推断所有 Cloudflare 域名在中国大陆的表现。
- 08:42 两条临时通道、应用、探针和回环代理全部结束，42230–42234 无监听，USB 反向映射为空，临时配置和本次自签证书密钥已移除。空库 quick_check 正常，用户、会话、进度均为 0。原预览 42205 未停止。主目录原两份 CSV 和联测脚本 SHA-256 核对一致。未修改真实库或新建正式备份。手机仅保留这次临时站点的访客状态，未清除浏览器数据。
- 手机题目、判分、邀请码框、续答截图保存在被忽略的 `data/m2-018/evidence/lte-{question,answer,invite,resume}.png`，仅供本机复核。新 [公网检查命令](../../scripts/verify-public-access.mts) 经隔离副本与进程内信任的回环 HTTPS 证书验证成功，访问失败的 Quick Tunnel 返回非零。它检查匿名只读接口和学习页脚本，不能代替真机交互。详细步骤见[部署手册](../DEPLOY.md#33-邀请制试用的公网检查与中国大陆手机验收)。
- 单测 363 通过、0 失败、0 跳过，包含新增 6 项。lint 通过。协调树首次检查缺少生成的 PageProps、LayoutProps，运行 `next typegen` 后 `tsc --noEmit --incremental false` 通过。独立干净副本生产构建 54/54 后类型检查和 363 项单测也通过，构建 `QfV3oxe1-q_V-BPOIoYba`。本次未重跑全部跨版本和浏览器回归。

**下一步**　已有一次中国大陆 4G 访客答题证据。免费地址轮换且首题耗时过长，不能用于长期试用。固定域名与托管线路确定后，优先覆盖多地区、运营商和时段的首题耗时，再验收手机账号、同步、安装、离线、下载及 iOS。未开放正式注册或上线。

### 08:20 · 前一阶段的本机与 USB 验收

接续任务 `integration`，本地会话 `01a27f91-d7e1-71d3-b932-23e115b8f9c7`，使用 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18`，基线 `054a6535d1bc218534666481871adea77d0c60c7`。上轮已收尾，无暂存或未提交变更。08 时前（洛杉矶）复核主仓库仍在 `721b798`，上轮 `main.sha` 3/3 一致，42205 健康。保留原预览及全部数据。

隔离验收目录 `/tmp/lexi-m2-018.xJHCkr`。使用独立源码副本和空测试库，不改正式库或三册 CSV。以下时间按洛杉矶记录。

**本机 HTTPS 业务检查和 Android Chrome 访客学习通过。** 当时尚未完成真实公网、手机登录与同步、iOS 和真人审校。保留原本机预览 42205，它对应上一轮已验收的 0.18.0，不含本次文案和运维更改。

| 环境 | 已验证 | 仍待验证 |
|---|---|---|
| Mac Chrome 159.0.8154.60，本机 TLS 代理 + 两份独立浏览器上下文 | 改用生产配置先于构建的顺序。HSTS、静态联系方式、拒绝无邀请码注册、有效邀请注册、Secure/HttpOnly/SameSite、AI 筹备模式阻断、独立登录、SW 断网重开与刷新续答、重连后版本 0 → 1、一次作答、另一会话导出逐字段一致、改密使旧会话返回 401、退出清除 Cookie。两次独立演练通过，末次构建 `sA9wMW4dtkJLh_PtN0bCk` | 临时证书仅在测试进程信任。不能据此推断公网受信任证书、真实手机离线或跨设备同步可用 |
| ZTE 8012N，Android 10，用户新装 Chrome 138.0.7204.45，USB 回环 HTTP 42224，构建 `2pu8l7nlgAHmwwv5W3jzt` | 首次作答 allocate 正确。首次尝试点击下一题时进入统计，所点区域靠近底部导航，原因未确定。重新打开首页还差 5 词，再进学习从 resilient 续答。把目标滚到导航上方后完成 resilient、glimpse、deliberate、vivid、retain，本轮 5/5，重开首页显示 6/6、100%、已学 6 词 | 只使用访客。还需在真实 HTTPS 复验底部触点、邀请码注册、登录、安装、离线重开、补传、另一台设备同步、下载与次日复习。未清除测试端口的浏览器数据，避免误删其他记录 |
| 同机百度与系统浏览器 | 两者均实测显示修订后的提示。原版与本次均未能进入练习。提示建议升级或使用新版浏览器，保留原浏览器待同步记录 | 不能视为旧内核支持。Chrome 是本次在该机实测可学习的浏览器 |
| 临时公网 | 前两次见下文，第三次先启动健康的隔离源再用默认协议创建 Quick Tunnel，客户端成功注册，两个公共 DNS 仍返回 NXDOMAIN，常规 HTTPS 请求超时，临时库账户数为 0。三次尝试均已关闭。Mac 上签名客户端验证了部署模板，目标域名命中 127.0.0.1:3100，其余域名命中 404 | 需要可解析且获授权的测试域名。未改真实 DNS、安装常驻服务或发布主站 |

**本地回归**　独立目录 `final` 在写入任何临时公网配置前，357 项单测 0 失败 0 跳过、生产构建 54/54、类型检查、API、wordbooks、content、quality、模拟 AI 通过。Chrome 通过 browser-compat、public-auth-ops、integration-v017、integration-v018。清理旧联测未使用的形参后重新运行 lint、类型检查和 integration-v018 通过。macOS 两份 plist 语法、备份脚本语法及隧道配置检查通过。未重复上轮全部浏览器或跨版本测试。复跑隔离 HTTPS 见[部署手册第 3 节](../DEPLOY.md)。回环 42219–42225 和手机 USB 映射均已释放。不涉及真实学习数据变更或正式备份。

**本机材料**　工作树 `data/m2-018/evidence/` 下有实机截图，`chrome-resume.png`、`chrome-return-study.png`、`chrome-final.png` 和 `chrome-final-app.png` 分别记录续学、第二题、本轮与今日完成。均未上传。离线工作台 `data/m2-018/review/index.html`、压缩包 `data/m2-018/lexi-0.18-review.zip` 和摘要 `data/m2-018/SHA256SUMS` 只保存在本机。7 个工具重新生成，逐字节匹配上轮验收版，断网 Chrome 点击 7 个入口均可加载，首页 320、390、1280 宽无溢出。重建时将 `tools/review-kit/index.html` 与七个生成器产出的同名 HTML 平铺至同一私有目录。盲测只提供 content-trial.html，先收独立匿名答卷。三册各 50 词的原句、第二例句、选项仍待人工意见。没有替换正式材料。

### 08:06 · 构建对照、手机与临时域名

- 从前次原版终验复制构建产物，在 `42221` 仅启动时提供 HTTPS 源与测试联系方式。实测 `/privacy` 返回 200，但缺少 HSTS，仍提示未配置联系方式。独立归档 `054a653`，用锁文件离线安装后先写测试配置再构建，54/54，`dTJHV2_Atza3RpXmRScdP` 产物两项均存在。没有把配置文件、域名和测试邀请码写入 Git。
- 用户同意仅短时试用 Quick Tunnel。复用本机已有的 Cloudflare 签名客户端（2026.12.0），HTTP/2 和 QUIC 各一次，独立空库、邀请码、AI 筹备模式，本机校验通过再放行。两次连接均注册成功，但 DNS 查询（Cloudflare、Google）均为 NXDOMAIN，Mac 常规请求连接超时，手机提示无法打开，第二次对临时主机的边缘诊断为 HTTP 530 Origin DNS error，未收到公网业务请求。两条连接、入口、后端均已结束。不能据此声称公网可用，也不能推出自有域名的命名隧道不可用。
- 用户在手机解锁并确认界面读取助手安装后，ZTE 8012N（Android 10，720×1600）在专用回环端口 42224 的 0.18.0 原版上复测。百度 12.3.0.11 可见旧内核提示，缺失 AbortSignal.timeout、structuredClone、replaceAll 与 ES2020 部分语法，学习页不出题，账号页关闭提示后仍在检查登录。系统浏览器 BrowserV7.7.20210417 同样缺前两项，学习页停在准备中，隐私页可读。当时设备尚未安装 Chrome，后续新安装的实测见上表。USB 转发和临时服务已撤，未登录私人账号。iOS 设备未检出，宿主机缺少 simctl。仅兼容提示有实测证据。

当前见 [0.18.0 本机验收与预览](#v018-final)、[浏览器与打印](#v018-browser)、[升级与恢复](#v018-accepted)。历史进度见 [0.17.0 验收](#v017-final)、[0.16.0 验收](#v016-final)、[0.15.0 验收](#v015-final)、[0.14.0 验收](#v014-final)、[0.13.0 验收与限制](#v013-final)、[0.11.0 验收与预览](#v011-final)及[完整回归](#v011-regression)。前期 WIP、试合并及旧版本记录仅用于追溯。

## v0.7.0 正式集成结果

2026-12-13（洛杉矶）已在 `codex/integration-v0.7` 完成本地集成与回归。继续工作请复用 `/Users/lanmao/.codex/worktrees/integration-v0.7/lexi-study`，运行 `git status -sb -uall` 和 `git log -6 --first-parent --oneline` 核对最新保存点。[正式集成验收](#正式集成分支的补充验收)包含自动化命令、Chrome 实测和服务状态。

- 两个开发分支均从 `e40dab0` 开始。[离线学习](offline-study.md) 的 `1421c42` 和[账号导出](account-export.md) 的 `3ef95c8` 分别由 `1efd8a9` 和 `e26f7aa` 合入。复核同步模块冲突解决结果，保留同一待传队列、账号级上传锁、整批确认以及导出前后两次校验。
- 复用前序集成分支的已提交历史。正式分支在 `ad1449b` 合并丢失响应的重试测试 `cf417e8` 与前序保存点 `892f3a0`，包含登录过期和跨页退出两项修复。自动化记录保存于 `6fed191`。74 项测试全部通过，三套浏览器脚本通过，其中补传与下载联测连续通过两轮。
- 主目录仍为 `main` 的 `e40dab0`。主目录原有两份 CSV 和未跟踪脚本的状态、SHA-256 与下表一致，暂存区为空。未修改正式数据库、重建主目录产物、切换主站、推送、发布或删除工作目录。

## 前序记录 · codex/integration

以下第 1 至 6 节记录前序窗口在 `codex/integration` 上的合并、故障复现与修复。其收尾提交 `892f3a0` 已纳入正式集成分支。历史测试数和端口状态仅对应当时的现场。

2026-12-13（America/Los_Angeles）。集成聊天 `01a26e6f-be67-75e3-b6fb-e67102ecdce9`，任务 `integration`。从主目录 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 的已提交 `main` 基线 `e40dab080811ae91fad8b0fefae8405fab900bda` 创建并挂接 `/Users/lanmao/.codex/worktrees/integration/lexi-study`，分支 `codex/integration`。恢复用 `git log -5 --oneline --first-parent`、`git status -sb -uall` 和 [中断接手说明](../RECOVERY.md)。

## 本轮开工与主目录保护

- 开始时本聊天没有附件，Git 未列出本轮集成 worktree。第一次只读核对时账号导出尚在开发，等到两个窗口都更新并提交最终报告、两个任务目录干净后才从基线创建独立 worktree，并在这里按提交重新读取两份报告。额外的 `codex/coordination-review` 是另一个窗口的独立审阅记录，不用于合并。
- 两个任务 worktree 均在 `/Users/lanmao/.codex/worktrees/<任务代号>/lexi-study`，共同基线为 `e40dab0`。按 `codex/offline-study`（`1421c42`）再 `codex/account-export`（`3ef95c8`）的顺序审阅、测试、合并。两者都改动了 `HANDOFF.md` 和 `lib/account-sync.ts`，重点复验离线补传和导出。本节描述开工现场，最终结果见下方第 6 节。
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

### 5. 另一标签页退出后同步清除账号界面

- 在 `2168439` 上使用审阅分支 `770f4e2` 的扩展脚本（临时副本 `cross-tab-export.mjs --prepared`）复现。导出进行时另一标签主动退出，原标签等候游客昵称输入框 10 秒超时。退出依次清除两个存储键，第一次通知启动的刷新在第二次通知后被复用。响应被识别为旧账号而丢弃，界面未及时切回游客。
- 在 `lib/account-sync.ts` 单独处理活动账号变化。收到通知后读取最新活动账号，让旧请求失效，退出时立即切回游客，切换到新账号时等旧请求结束后重新查验。保留按账号存放的离线内容和队列。扩展 `tests/offline-study-browser.mjs`，确认退出后另一账号页隐藏导出和旧状态，新账号登录后实际下载仅含新账号进度。
- 修正后 73/73、lint、构建、临时 API 均通过。3896 隔离 Chrome 连续三轮通过审阅脚本的断网、并发与下载途中跨页退出。扩展后的离线学习和原 PWA 测试也通过，SW 原样恢复。数据目录为临时根目录下的 `build-logout/`、`verify-logout-db/`、`logout-db/` 和 `logout-extra-db/`。服务已停止。跨页退出修复与浏览器回归保存于 `b6609d8`。

### 6. v0.7.0 最终验证与交接

- 本地版本按本轮新增功能统一到 0.7.0，更新 README 和 PLAN。package.json 与锁文件仅改根项目版本，依赖及 SQLite 结构未变。Node 22.24.0、npm 10.9.9、Next 16.5.1，`npm test` 73/73、`npm run lint`、`npm run build`（TypeScript 和 33 项页面生成）、`npm run test:api`、`npm run test:wordbooks`、`npm run test:ai` 全部通过。词书为 Git 基线中的两本各 50 词，未评估主目录的未提交修订。AI 仅用本地模拟响应。API 仅给临时库做备份校验，未访问正式数据或生成正式备份。
- 在 127.0.0.1:3896 用临时根目录 `build-final/` 构建、`final-db/` 跑服务。Chrome 159.0.8154.59 按下列流程串行回归通过，另跑临时 `export-smoke.mjs` 检查断网时没有发起导出请求。下载内容、跨页退出、账号恢复显示、主动更新、断网重开、只缓存公开资源均通过。账号页 320/390/1280px、离线练习 320px 和更新提示 390px 检查通过。截图在 `screens/final/` 和 worktree 被忽略的 `data/pwa-test/`。模拟额度不足，未测真实磁盘耗尽、手机实机、Safari、系统安装、真实 AI 或公网。
- 另一个聊天在本轮进行中从 `2168439` 建立 `codex/integration-v0.7`，独立目录为 `/Users/lanmao/.codex/worktrees/integration-v0.7/lexi-study`。本聊天未写入该目录，未合并其分支。额外从 `cf417e8` 读出 `tests/offline-export.test.ts`，仅把临时副本的导入路径指向本集成目录，使用内存 SQLite 独立运行 1/1 通过。已提交但响应丢失的答案在再次导出时仅计一次。该检查独立于上面的 73 项。如后续沿用并行分支，须核对已经纳入 `b6609d8` 及本轮最新保存点。
- 已用 `git diff --check`、分支祖先关系、`git status -sb -uall`、`git diff --cached`、`git worktree list` 和 `shasum -a 256` 复核。两个任务 worktree 干净。主目录有原来的未提交工作，且 3000 与 3462 仍从该目录运行，为保持现场本轮仅交付隔离集成分支。`main` 仍为 `e40dab0`，暂存区空，两个 CSV 与一个未跟踪脚本的状态和哈希均与开工一致，三个路径相对基线没有集成差异。
- 本轮 3896 服务已停止，未停止 3000、3462 或离线任务 3847。无本轮长操作。临时根目录保留测试记录与临时数据，仅清理了两份 git archive 临时副本可再生成的 node_modules 与 .next。所有 worktree 保留，未推送、发布或配置远程。收尾前轮数本地记录估计 70，低于预警。后续可在手机与 Safari 上做实机验证。

#### 复验方法

以下示例使用正式集成分支 `codex/integration-v0.7` 中的三个测试脚本。示例端口为 3896，实际收尾复验使用 3897。执行前确认目录未被其他服务使用、端口空闲。只使用临时账号，浏览器采用全新配置文件，避免与原服务共用 Cookie。手动预览分别访问 `http://127.0.0.1:3896/wordbooks` 和 `http://127.0.0.1:3896/account`。脚本结束后停止该测试服务。

```sh
export TMP_ROOT="$(mktemp -d /tmp/lexi-integration.XXXXXX)"
export LEXI_DATA_DIR="$TMP_ROOT/database"
export LEXI_APP_ORIGIN=http://127.0.0.1:3896
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN"
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright
export LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
npm ci --offline --no-audit --no-fund
npm run build
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3896 &
server_pid=$!
# 等待 Next.js 报告 Ready 后再运行。PWA 测试会暂时更改并恢复本测试目录的 public/sw.js。
node tests/pwa-browser.mjs
node tests/offline-study-browser.mjs
node tests/offline-export-browser.mjs
kill -TERM "$server_pid"
```

## 正式集成分支的补充验收

- 2026-12-13（洛杉矶）聊天 `01a26e34-4b7b-71e2-8ba6-c1d3d7bb5173`。`main` 仍在 `e40dab0`，两个开发聊天空闲，worktree 均干净。另有正在写入的 `codex/integration` 与独立评审 `codex/coordination-review`。本轮新建并挂接 `/Users/lanmao/.codex/worktrees/integration-v0.7/lexi-study`，分支 `codex/integration-v0.7`。复用前者的已提交合并历史和修复 `2168439`，只在本轮目录写文件。中断后用 `git status -sb -uall` 和 `git log -6 --first-parent --oneline` 恢复。
- `git merge-base --is-ancestor` 证实 `1421c42` 和 `3ef95c8` 均已纳入，复查 `git show --remerge-diff e26f7aa`，共享队列与严格读取均保留。两侧差异和合入后的 `git diff --check` 通过。主目录 3 个文件 SHA-256 与上表一致，暂存为空。3000、3404、3462、3847 均有原进程，不操作。正式数据库无变更或备份。
- 开工本地轮数估计 50。测试根目录 `/tmp/lexi-v070.Kd6eUh`，暂无集成服务。下一步复查实现，补足同步及下载联测，核对并行修复后运行 v0.7.0 全套回归。

### 离线补传后确认丢失

从 `f3a04aa` 开始，独立执行 `npm ci --offline --no-audit --no-fund` 安装 357 个锁定包，已有 ESLint peer 警告。已读 Next 16.5.1 随包 PWA、public、客户端组件、Route Handler 和 connection 指南，核对准备、共享队列、上传确认、账号切换及导出逻辑。四项专项套件 13/13 通过。新增 `node --experimental-default-type=module --experimental-strip-types --test tests/offline-export.test.ts` 1/1 通过。用真实客户端存储逻辑与内存 SQLite 模拟网络，连续两次丢弃服务器确认时未下载，第三次按同一 ID 重试后导出副本与库一致，修订号、作答与答对次数均为 1。专项 ESLint、next typegen、tsc --noEmit 通过。本地估计 63，无集成服务。下一步纳入已审阅的 `b6609d8`、版本更新并回归。

### 收齐两个集成保存点

原集成聊天已结束，核对 `892f3a0` 并合入。与 `cf417e8` 只发生两份交接文档冲突。合并双方记录，保留所有同步与页面修复、0.7.0 版本号和上一轮验证边界。五份专项套件 14/14 通过。将审阅提交 `770f4e2` 的跨页下载联测整理为 `tests/offline-export-browser.mjs`，只运行两项功能已合并的路径，语法和 ESLint 已通过。下阶段在隔离环境运行完整检查和 Chrome 联测。轮数本地估计 68。

### 正式集成后的自动化验收

- `ad1449b` 以 `cf417e8` 和 `892f3a0` 为父提交。用 `git merge-base --is-ancestor` 确认两个交付提交、两个跨页修复及重试专项均在历史中。客户端、API、静态文件与 `892f3a0` 一致。新测试、记录和版本检查保留在本分支。
- `npm test` 74/74 通过，无跳过。`npm run lint`、`npm run build`（TypeScript、33/33、动态下载接口）、`npm run test:api`（临时库含备份检查，端口 52920）、`npm run test:wordbooks`（基线两本各 50 词，无重复）、`npm run test:ai`（本机模拟服务，真实调用 0 次）、`git diff --check e40dab0 HEAD` 通过。构建使用 `/tmp/lexi-v070.Kd6eUh/build`，不操作主目录。预留本机 3897 做浏览器验证。轮数本地估计 70。

### 浏览器联测与最终核对

在 `6fed191` 上使用 `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3897`，`LEXI_APP_ORIGIN` 和 `LEXI_PWA_ORIGIN` 同为 `http://127.0.0.1:3897`，`LEXI_DATA_DIR=/tmp/lexi-v070.Kd6eUh/browser-db.FvyBa1`。Chrome 159.0.8154.59 每轮独立启动，以下脚本串行执行。

| 实际命令 | 结果 |
| --- | --- |
| `node tests/pwa-browser.mjs` | 通过。安装条件、离线回退、已打开页面暂存与补传、延后及主动更新、草稿保留、待传时阻止刷新、清理自有缓存和账号隔离均通过。 |
| `node tests/offline-study-browser.mjs` | 通过。内置与自定义词书准备、模拟存储超额、断网重开、刷新续答、移除副本后保留两条记录。联网仅一次请求补传两题，普通页与离线页同时联网也只发一次。另一页退出后隐藏导出，新账号文件只含自己的进度。 |
| `node tests/offline-export-browser.mjs`（连续两轮） | 两轮均通过。断网时不下载且待传答案仍在，恢复后只发一次进度 POST。实际下载的 JSON 含导入的 12 词和一次答题，修订号与完整进度和服务器一致。延迟响应期间另一页答题会阻止旧文件，重试后两题各计一次。另一页退出也会阻止保存并隐藏导出。仅缓存 7 个公开资源，账号页 320、390、1280px 均无横向溢出。 |

- 已逐轮核对 `public/sw.js` 恢复到原 SHA-256 `9aaa4eff262d51dc1836c5d095e222aa8c9e050c5c57de491eac13ea3b330ab3`。使用 `git merge-base --is-ancestor` 复查交付提交，`git diff --check e40dab0 HEAD` 通过。两个功能 worktree 和前序集成 worktree 均干净。未合入独立协调审阅分支。
- 本轮临时服务器 3897（PID 55338）已停止，52920、3896 均无监听。临时库、日志和离线截图保留在 `/tmp/lexi-v070.Kd6eUh/`，PWA 截图在本 worktree 被忽略的 `data/pwa-test/`。没有正式库操作或正式备份。
- 主目录 3000（PID 44272）、PWA 预览 3404（42195）、离线预览 3847（47402）仍由原进程监听。开工时的旧预览 3462（38339）收尾时已无监听，退出原因未知。本轮未停止或重启它，原目录 `/private/tmp/lexi-integrated-3HkCfa/database/` 仍在。
- 本轮集成无未通过项。手机实机、Safari、系统安装、实际磁盘耗尽、真实 AI 与公网未实测。后续优先在手机上验证离线重开、系统安装与下载。离线练习限已准备词书，JSON 暂无导入恢复功能。中断后按[接手说明](../RECOVERY.md)核对本分支保存点，保留主目录未提交文件与所有 worktree。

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

<a id="v09-start"></a>

## 0.9.0 四窗口集成 · 2026-12-13（洛杉矶）

### 初始化 integration-v0.9

- 协调聊天 01a26e6f-77a8-7b41-b5eb-a648272fe22c，已挂接 /Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study，codex/integration-v0.9 从 eb807bfc03f4e55b628eebdfedbae180add282a8 干净起步。遵循 study-framework 下 docs/parallel/v0.9-prompts.md 协调段。
- 临时根 /tmp/lexi-integration-v0.9.2kUUxn，预览专用 database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 预留 http://127.0.0.1:41945。各复验用独立临时库、构建、账号和浏览器上下文。保留 3000、3847、41932、41941，主目录 e40dab0 原三项哈希与记录相同、无暂存。不开正式库，无迁移备份或推送。
- 四聊天列表均 idle，待核对最终答复、现场和报告。通过后按 C、A、B、D 独立验收准确提交，再依次合并、连通入口、交叉测试及全量回归。断线按 docs/RECOVERY.md 复用此工作树，先核对旧写入者、状态、提交、合并现场、交接、临时库与进程，保留全部文件。开工本地轮数估计 1。

### 独立审查四个已停止写入的开发分支

逐个读取最终答复、任务报告、HANDOFF、基线以来的提交，对照具名分支、原工作树、临时目录和进程。四份现场均明确收尾，git status -sb -uall 无改动，暂存和未暂存为空，merge-base 均为 eb807bf。A 保留 41941 预览 PID 65914，B/C/D 无服务。未用开发目录执行测试。

| 任务 | 聊天 | 状态 | 验收提交 | 单测通过（无跳过） | 构建页面 | 复验端口 |
|---|---|---|---|---:|---:|---:|
| content-expansion | 01a26eed-b117-7d71-a460-8fcd551ea147 | idle | `95b6e26f0da6f063ea71596db7c5be98931f38f1` | 95 | 37 | 41946 |
| word-audio | 01a26eed-5b57-7bb3-b864-e45fb7abd541 | idle | `0a1a63125033f71272cac6d4ce49324749ce597b` | 95 | 47 | 41947 |
| word-collection | 01a26eed-8a77-78a1-9402-64d9bd28e3a3 | idle | `b3b3199709323ee69a8d443bd0346b70c03fb1c5` | 93 | 38 | 41948 |
| study-planner | 01a26eed-dc3b-7491-90d3-8d3951f57896 | idle | `34b2cd9ce8667673b4b74726ce6ccf7521f2267a` | 103 | 37 | 41949 |

复验根目录下每项有完整基线差异 <代号>.diff、git archive 副本、独立 -db 与 -logs。逐个检查改动范围、数据路径、页面行为和测试，四份 git diff --check 均通过。各自 npm ci --offline、npm test、lint、build、test:api（含临时库备份）、test:wordbooks 和同名 Chrome 159 浏览器脚本均通过，41946–41949 已停。沿用锁定版本，npm 提示 ESLint 10 的既有 peer 范围警告。已读 Next 16.5.1 的导航、动态路由、组件边界与 CSS 指南。

- C 通过。8 个文件，逐题意见仅作编辑复核。检查新增五组词义、选项、原 100 条第二句，专用脚本核三册、书号、导出回导和 250 句。浏览器核下载 13590 字节、50 题 200 选项、无自动导入。须保留双书断言、另接三书注册与按 ID 匹配。专业审校待做。
- A 通过。20 个文件，按账号可见目录和来源书取词，听写 URL 使用书内序号，明选本机英语语音并在发音前复查。实测本机英美语音完成事件、停止、听写不计分、长词、切账号及归档。模拟引擎测列表迟到、异常和过期事件。未评价实际听感。
- B 通过。23 个文件，收藏和自评分字段比时间，同刻优先取消，归档隐藏且保留变更。实测筛选、撤销、存储失败模拟、旧版历史、双端断网补传、迟到操作、退出及导出与服务端一致。须合并操作白名单和游客拆包。
- D 通过。26 个文件，复习优先权只对已到期词生效，错词加 60 分钟、少练加 15 分钟，原间隔未改。拼写默认关闭，不保留输入。实测限量、下一轮、恢复默认、纠正、重练、双端及导出。B 与 D 独立处理 210000/200000 字节拆包，不能只选一边。下一步依次纳入，补混合导入和交叉测试。

### 合入 C · content-expansion 95b6e26

职场词库、100 条第二句和逐题复核记录已纳入，原两册未变，后续单独接入页面。 合并后 npm test 95/95 通过。来源 [任务记录](content-expansion.md)。

### 合入 A · word-audio 0a1a631

保留 C 和 A 在 HANDOFF 同一位置新增的两段记录。详情、发音和独立听写已纳入，待与生词本和学习过程联动。 合并后 npm test 104/104 通过。来源 [任务记录](word-audio.md)。

### 合入 B · word-collection b3b3199

并列保留 B 的交接。纳入生词本、收藏和独立自评，同步操作和导出随进度走，下一步合入 D。 合并后 npm test 111/111 通过。来源 [任务记录](word-collection.md)。

### 合入 D · study-planner 34b2cd9

交接并列保留。合并 account-sync 的 8 类操作和批量带入、study-engine 三个可选字段、服务端当前时间与收藏严格校验。复核自动合并的 sync-types、sync-engine 和 database 事务。大记录按历史、收藏、拼写拆分，超长活动按日期拆并携带对应词记录。下一步交叉验证。 合并后 npm test 128/128 通过。来源 [任务记录](study-planner.md)。

### 验证旧记录、收藏、计划和拼写的混合同步

合并节点 C 6c6c97e、A 6a32d41、B 05a4109、D 646c49b。增强 tests/study-planner-sync.test.ts，SQLite 内存库验证旧版答题 / 导入、清空、设置、拼写关停与设备迟到更新。断网队列混存收藏、自评、计划和拼写，模拟存储拒写、服务器已保存而客户端丢失回执，同批重投后仍为 6 个操作，导出等于服务端。5 本共 500 词、8 日活动、两类标记及拼写，不含词书正文的请求数据超过 500000 字节，分批均不超过 256000 字节，逐项对比通过。npm test 129/129。未更改表结构和导出版本。

### 接入第三册职场试读与按版本匹配的第二例句

保留独立的双书校验和全部历史 ID。注册 workplace 试学、下载及主动加入，首页和书架为三册布局。原两册的详情可切换原句与第二句，朗读使用当前展示句，原解析只跟原句。自测可在不创建额外记录的前提下换句。未匹配则用原句。npm test 130/130，test:wordbooks、test:content 和生产构建通过，静态输出含 /wordbooks/starter/workplace。待统一导航和实际 Chrome 复验。

### 连通 0.9.0 导航、学习过程和账号入口

桌面和移动导航加入生词本，查词保留回车点练并提供详情。首页接入生词本、拼写与焦点词，统计逐词链接到详情。详情可收藏和自评，学习室按需展开设备朗读，作答后显示详情、听写和标记，避免提前展示释义。按当前词的来源书生成跨书听写链接。保留数字键、工具自身的键盘操作及归档保护。账号页交代带入和 JSON 边界。package 与锁文件同步为 0.9.0，依赖未变。npm test 130/130、lint、生产构建 49/49 和临时库 API（59174）通过，下一步全量串行浏览器回归及交叉体验。

### 完成首轮八套浏览器回归

从 a7cda47 导出 rc1 副本，临时端口 41950，rc1-db、rc1-logs、rc1-shots。npm ci、130 项单测、lint、build 49/49、API、双书和三书校验、test:ai 本地模拟通过。Chrome 159 串行通过 content-expansion、offline-export、offline-study、pwa、study-framework、study-planner、word-audio、word-collection 共 8 套。检查 320px 详情与 390px 计划截图。每次脚本后校验 public/sw.js 与 v4 的 d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d 一致。41950 已停，下一步补四功能联合流程及真实 0.8 临时库升级试验。

### 验证 0.8.0 临时账号原地升级及待传答题

新增 tests/upgrade-v09.mjs。使用 eb807bf 和 a7cda47 两个临时构建，依次在同一回环地址 61334 运行，独立 Chrome 上下文与新建的 /tmp/lexi-upgrade-09.ya89AX。0.8 实际注册、加入日常生活并答对 kettle，断网错答 allocate，关闭旧服务。0.9 复用测试库与原浏览器，首次导出 progress 与升级前完全相同；打开详情后旧答题补传，收藏和自评写入，原书和 kettle 排期未变。再投同一旧操作后修订号不变，待传归零，导出 v1 / 进度 v2。两服务已停。测试没有读写正式库。

### 验证职场试读、手机断网与桌面自评的联合流程

新增 tests/integration-v09-browser.mjs。41952 临时库 /tmp/lexi-mixed.UuEBw9 通过 Chrome 159 宽度 320、390、1280。职场试读未入库，主动加入按上限实际出 1 题，答对 reception。手机尺寸上下文断网做收藏、自评、开启拼写、拼错、纠正共 5 条，桌面同时提交较新自评，合并后 revision 增 6、学习历史不变、原始输入未持久化。生词本到听写不另记分，桌面统计进入详情，下载文件与服务端一致，退出后私人词条不可见。已停测试服务。截图发现 320px 主题和退出标签换行，下一步优化并隔离预览 Cookie。

### 修正窄屏排版并隔离本机预览登录

避免 320px 试读主题与题号挤压、学习页退出按钮换行，长词可断行。介绍页列三本试用书。原两册填空重练第一题也优先使用第二例句。仅在显式 LEXI_ISOLATED_PREVIEW=1 且 LEXI_APP_ORIGIN 为 IPv4 本机回环时按端口区分 Cookie 名，默认登录名不变。预览使用该设置避免覆盖原服务登录，仍用独立测试上下文。npm test 130、lint、构建 49、预览模式 API 62474 及手机与桌面联合流程均通过。升级脚本新增原句切换、提前点练和不重复计分断言，待最终副本复验。

<a id="v09-final"></a>

### 0.9.0 最终验收与复验入口

**结论**　2026-12-13 洛杉矶，四项全部纳入本地集成分支，独立验收通过。初始化 e946904，分支审查 b9c2ed3，四个双亲合并见上表及保存记录。联合数据测试 d6d8ead，内容接入 b080998，入口与版本 a7cda47，首次验收 0b59808，升级与联合浏览器测试 5143bd0、7a09e1a。最终功能和测试提交为 `5a6d060a57036221c07901edf7aed1ea943763b8`。此后仅有交接文档。用 `git log -1 --first-parent --oneline` 查询包含本报告的收尾提交，`git diff 5a6d060 HEAD --stat` 可核对差异。

| 本机独立副本检查 | 结果和证据 |
| --- | --- |
| Node 22.24.0，Next 16.5.1，锁定安装 | final 副本按提交导出，npm ci --offline --no-audit --no-fund 成功。既有 ESLint 插件 peer 范围提示保留，未改依赖 |
| npm test、npm run lint、npm run build | 130/130，0 跳过，lint 通过，TypeScript 和 49/49 页面通过 |
| npm run test:api | 临时 62772，注册、登录、双会话、重复请求、跨账号权限、导出、词书版本、三书逐字节下载、页面和临时备份通过。另在 62474 验证预览模式 |
| npm run test:wordbooks、npm run test:content | 旧两册各 50 词，文件与内容 ID 不变。三册共 150 词和 250 句，保留八个内置体验词。职场书号 custom-b9b4452ef4cd2c0da9c78c9b8346c09ad669bb0664fa9cbb98b8482d31f904ff |
| npm run test:ai | 仅本地注入响应，验证未配置、权限、结构、超时与重试、限额和不改学习记录。真实请求 0 |
| 学习与内容 | study-framework、content-expansion、study-planner、word-audio、word-collection、integration-v09 全部通过。320/390/1280px、键盘与触控、读音完成与不可用、拼写纠错、归档、跨设备收藏和计划、账号隔离、真实 JSON 下载均有覆盖 |
| 离线与更新 | offline-study、offline-export、pwa 全部通过。断网重开、刷新、联网只补传一次，切换账号和下载中途变更时保护原数据。更新需用户同意，缓存不含账号页面和 API |
| 跨版升级 | tests/upgrade-v09.mjs 在 63252 用 eb807bf 与 5a6d060 轮换，使用新建的 /tmp/lexi-upgrade-09.Az1MxS。旧会话、旧书、原进度逐项一致。旧待传答案仅入账一次，提前练对不推迟复习，第二句挖空未泄漏原词，未开启拼写时无记录，导出兼容 |

**复验方法**　用 git archive 分别导出两个版本到不同 /tmp/lexi-* 目录，分别离线安装和生产构建，环境变量指向新建临时数据目录。按本文件前面的复验方法设置 LEXI_PWA_PLAYWRIGHT、LEXI_PWA_CHROME 和两个同源回环地址。在独立的 0.9 副本启动临时服务后，依次运行 `node tests/<名称>-browser.mjs`。九个名称及实际顺序为 content-expansion、integration-v09、offline-export、offline-study、pwa、study-framework、study-planner、word-audio、word-collection。PWA 只在无人使用的副本临时改写 SW。此次 41950 和所有复验端口已停，9 次 SW 恢复检查均与基线 v4 一致，SHA-256 为 `d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d`。之后在 0.9 副本运行 `LEXI_LEGACY_BUILD=<0.8临时副本绝对路径> node tests/upgrade-v09.mjs`，该脚本自行启动和关闭两个版本。日志在本次临时根 final-logs、full.log、upgrade-final.log，截图在 final-shots。不要把临时文件当作长期备份。

**本机试用**　[学习首页](http://127.0.0.1:41945/app) · [三册词书](http://127.0.0.1:41945/wordbooks) · [职场沟通](http://127.0.0.1:41945/wordbooks/starter/workplace) · [单词详情](http://127.0.0.1:41945/words/allocate?from=cet4) · [听音默写](http://127.0.0.1:41945/words/listen/cet4?item=1) · [生词本](http://127.0.0.1:41945/collection) · [拼写记录](http://127.0.0.1:41945/stats#spelling)。

- 预览由本集成目录的生产构建提供，PID 71432，仅监听 127.0.0.1:41945。实测 /、/app、/wordbooks、/wordbooks/starter/workplace、/collection、/stats、/words/allocate、/words/listen/cet4?item=1、/study、/account、/api/account 共 11 个地址均为 HTTP 200。首次预览截图脚本对“累计正确率”作精确文本匹配，未考虑同一元素内的数字，超时。按实际标签和数值重跑游客流程，职场试读、加入、答题、收藏、自评、详情、生词本、统计均通过，核实 reception 答对一次，正确率 100%。截图在本工作树忽略目录 data/preview-090。
- 使用本地临时库 `/tmp/lexi-integration-v0.9.2kUUxn/database`，日志为同级 preview.log。临时文件可能被系统清理。仅当原进程已停、端口空闲且构建和数据仍存在时，才在此工作树用下列参数重启。保留预览期间勿在原处构建或跑 SW 更新脚本。

```sh
export LEXI_DATA_DIR=/tmp/lexi-integration-v0.9.2kUUxn/database
export LEXI_APP_ORIGIN=http://127.0.0.1:41945
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN"
export LEXI_ISOLATED_PREVIEW=1
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41945
```

**原现场复核**

- 四个聊天仍为 idle，四个分支均等于已验收提交且是集成 HEAD 的祖先。开发工作树、0.8 参考工作树干净。Git 登记 17 个工作树，全部保留。开工 3847 有监听，收尾已不在监听，本窗口未启停它。3000、41932、41941 仍由原进程提供。
- 主目录 main 仍为 e40dab0。两份未暂存和一份未跟踪文件状态、SHA-256 均与开工前一致。暂存区为空。

| 主目录原文件 | SHA-256 |
| --- | --- |
| public/wordbooks/daily-life-50.csv | 86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6 |
| public/wordbooks/study-campus-50.csv | a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d |
| tests/integration-browser.mjs | 4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200 |

**限制与下一步**　未引入主目录未提交的五条修订。三册内容经过技术与编辑复核，仍需独立专业审校和学习者试做。新词上限按每台设备组题时的进度生效，直接点练和离线词书保留原行为。复习优先权未做长期效果对照。未测真实手机、Safari、操作系统安装、实际耗尽磁盘、人工评听、真实 AI 和公网。模拟写入失败时内存中的暂存内容可能在关页后丢失。未操作或备份正式数据库，未切主站、合 main、推送或发布。Git 和测试库均在本机，无远程或异地保障。优先安排语言审校和实机，随后验证账号恢复和数据恢复方案。

## 0.10.0 四窗口集成 · 2026-12-13（洛杉矶）

### 建立词舟 0.10.0 独立集成现场并固定四项审查版本

任务 integration-v0.10，聊天 01a26e6f-77a8-7b41-b5eb-a648272fe22c，工作树 /Users/lanmao/.codex/worktrees/integration-v0.10/lexi-study，分支 codex/integration-v0.10，起点 e51d8eb583ccb77ba6390f00889b4b0f1a35e996。参考树 b22f2aa 仅多协作和交接文档，带入 AGENTS、并行入口和 0.10 提示词。轮数检查确认第三次压缩标记，开工估计 1。临时根 /tmp/lexi-integration-v0.10.A6QRR5，预览 database 子目录，计划仅 127.0.0.1:41965。未启动。

四个聊天均 idle，最后回复明确停止开发写入。已对照各自报告、HANDOFF、提交历史、分支与临时目录。均为 codex/代号，原工作树在 /Users/lanmao/.codex/worktrees/代号/lexi-study，暂存、未暂存及未跟踪为空，merge-base 均为上述起点。

|代号|聊天|固定 HEAD|原临时根与服务|
|---|---|---|---|
|focus-practice|01a26f35-9eac-7e23-abb1-2c6375120218|aa423a3e16913abeb5dfaf55b5107eb6ef0fa010|/tmp/lexi-focus-practice.bu2Ta3，41961 PID 78645，临时 final|
|study-reports|01a26f35-ca37-7811-a577-745f36341401|081d933a863b87aa965c2c78fe516ec61edaa04b|/tmp/lexi-study-reports.j1mIld，41962 PID 76965，任务树|
|content-quality|01a26f35-f0e4-7f12-b4c2-0a7e72d9a0bf|ae3f898626d52ce3a130846f571754f43d060809|/tmp/lexi-content-quality.YLlJTB，41963 已停|
|mobile-offline|01a26f36-0ce7-7973-8e78-b93d8c065b50|6005bdc53707e5d441eea74e6126a1eeeec435a9|/tmp/lexi-mobile-offline.GKA8Us，41964 已停|

main e40dab0 暂存为空，两份 CSV 和一份未跟踪浏览器脚本状态及 SHA-256 与上节三项相同。3000、41932、41941 和 41945 PID 71432 保持原状。无正式数据或生产操作。下一步逐项导出固定提交，独立安装、测试、审查，再按 C A B D 合入通过的提交，统一入口和升级复验。中断按 docs/RECOVERY.md 接管本树，核实聊天、Git、未完合并、服务、临时库和日志，保留现场。

### 完成四项独立审查与旧版升级复验

基于上表完整 SHA 分别导出 git archive，逐项核对 git diff --check 和完整差异，副本及差异在临时根 A 至 D、字母.diff，日志、库和截图各自为字母-logs、-db、-shots。均独立 npm ci --offline --no-audit --no-fund、npm test、lint、生产构建、临时 API、test:wordbooks、test:content 通过。Node 22.24.0，npm 10.9.9，Chrome 159.0.8154.59，独立上下文。未共用预览或正式数据库。

|项目与文件数|单测|构建|浏览器端口 / API 端口|复核与结论|
|---|---:|---:|---|---|
|C 10|138/138|49/49|41968 / 55802|仅运行时三键查询补句，新增校验器、负例与审查记录。原三册及旧 100 句字节和编号不变，300 语境可挖空，11 对原题与建议完整且仅内存试装。构建 JS 搜到职场补句 50 条，建议句 0 条。content-quality-browser 逐词切换、原句和补句朗读事件、改名、回导、另存回落和排期通过。语言专业审核待办。|
|A 10|139/139|50/50|41966 / 56359|可见 ID 去重，歧义筛选与选项重排，按下标抵御重复作答。focus-practice-browser 实测听音、无声改文字、混合、错词重练、键盘、归档、会话失效和换号。本轮前后 revision 10 及完整进度相同，主动收藏自评才加 2。不承诺自动消除所有近义歧义。|
|B 10|139/139|50/50|41967 / 56467|本地自然日正午移位，周一到周日同期比较，区分历史去重与当前状态。无新增写接口。study-reports-browser 对照 revision 23 不变，断网操作逐字节保留，补传 25 到 26，已过期隐藏、归档恢复与跨号通过。无逐日时长或正确率推算。|
|D 14|131/131|49/49|41969 / 56608|复核排队与确认、移除副本、写入失败、焦点与更新保护。offline-store、SQLite 与 API 未改。pwa、offline-study、offline-export、mobile-offline 串行通过，使用 old9/public 真 v4 外壳，延后、主动启用、未提交表单、两笔待传与位置保持，七个公开缓存，无私人页面。每套恢复校验通过，v5 SHA-256 为 e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb。Swift WKWebView 合成离线页、键盘焦点、刷新通过。|

A 首轮临时脚本在运行中补入旧版外壳变量，读取中断导致 shell 解析失败。确认安装至内容校验通过后，用 bash -n 校验完整脚本并在同副本补跑浏览器通过。四项复测服务均停。四个固定 HEAD 复核未变，均准入，下一步逐个合并。

另从 eb807bf 与 e51d8eb 独立导出 old8 和 old9，重新安装构建，原 tests/upgrade-v09.mjs 的 0.8.0 和 0.9.0 断言通过。临时库 /tmp/lexi-upgrade-09.N6L4pK，56278，旧账号、原书、排期、旧待传去重及新增标记均通过。320×650 的导入预览初测在页面就绪前上传超时，等待就绪后在 old9 复现 80 个 w 令页面宽 1735px，待统一修复。

### 合入窗口 C 的 content-quality

固定第二亲本 ae3f898626d52ce3a130846f571754f43d060809。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。首次 merge 因仓库无默认提交身份未启动，随后以单命令方式使用基线作者，不改配置。合并状态全套单测 138/138 通过，下一步合 A。

### 合入窗口 A 的 focus-practice

固定第二亲本 aa423a3e16913abeb5dfaf55b5107eb6ef0fa010。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。合并状态全套单测 147/147 通过，下一步合 B。

### 合入窗口 B 的 study-reports

固定第二亲本 081d933a863b87aa965c2c78fe516ec61edaa04b。统计入口与其他文件自动合并，保留报告开头的 B 交接。合并状态全套单测 156/156 通过，下一步合 D。

### 合入窗口 D 的 mobile-offline

固定第二亲本 6005bdc53707e5d441eea74e6126a1eeeec435a9。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。合并状态全套单测 157/157 通过，下一步联通各页面并复测。

### 统一 0.10.0 学习入口、手机菜单与离线状态

合并提交按 C 39632ae、A e34b325、B 4ad0967、D 135b258 顺序保存。桌面增加专项与学习报告，手机保留五个直达入口，更多对话框提供专项、错题、报告、翻译和离线准备。首页、统计、错题、生词、词书、正式练习结果、报告均可进入相关路径。链接只传范围和书号，过期书号不会放宽到全账号。无声可转文字。离线徽标优先显示离线与待传。修复导入长词，320×650 复测同一 CSV 页面宽从 1735 回到 320。加入 test:quality，包与锁文件仅变主版本号和命令，依赖未变。157/157、lint、生产构建 51/51、API 58464、内容质量均通过。下一步跨模块联测和 0.9→0.10 升级。

### 验证 0.9.0 账号升级与两笔离线操作跨版本补传

从 0d4b52e 导出 rc，独立安装、157 单测、lint、构建 51、临时 API、两套词库、质量与模拟 AI 通过。41973 顺序复跑 integration-v09、focus-practice、study-reports、mobile-offline 和本机 WKWebView 通过。新增 tests/upgrade-v010.mjs 放入 rc 验证，old9 与 rc 在 59814 先后启动，使用全新 /tmp/lexi-upgrade-010.nsGOMr 和同一浏览器上下文。真实旧账号修改计划、答错 reception、收藏、自评、启用拼写并答对，再断网错答和收藏 allocate。新版首次导出逐字段一致，补传 revision 7 到 9，旧排期、错误、词书、拼写和收藏保留，重放无重复，队列清空，换句可用。旧 upgrade-v09 未改，服务已停。待补跨模块浏览器流程。

### WIP 记录手机工具菜单触发正式答题的失败用例

新增联合测试。41972 复现手机进入正式题、键盘打开更多、按 1 再退出，4 个选项均被锁定。正式学习快捷键未过滤对话框，后续断言尚未执行。下一步隔离并重跑。

### 隔离菜单与正式答题快捷键并验证四模块联合操作

修复 9ddec54 记录的问题。弹窗拦截按键冒泡，正式练习跳过导航、对话框与输入法组合。新增作答前数字、作答后 Enter 两项验证。41972 复跑 integration-v010 通过，周报进入模糊专项，刻意错选后只重练错词，正文切换职场补句，正式错误与完整进度保持在 revision 5。返回错题和限定词书，缺失书号不扩展范围。离线准备 50 词，断网重开、答对、刷新及两页补传后仅增 1，下载 JSON 和服务端一致，退出锁定，320px 实际导入 80 字母词成功。157 单测、lint、构建 51 通过。下一步全新副本执行全部回归。

### 确认词舟 0.10.0 本机完整验收并交接独立预览

<a id="v010-final"></a>

**本地验收通过**　功能与自动化测试提交 `ff6d7d1e906c19032aa01bc9f0ba1a6bff0da4cc`，先前的 WIP 已修复。四个准入提交均为本分支祖先，逐项顺序和双亲如下。各开发交接内容与分支仍保留。

|顺序|合并|第一亲本|第二亲本|核对重点|
|---|---|---|---|---|
|C|39632ae|211d20f|ae3f898|三册 150 词、300 语境、11 道候选待审|
|A|e34b325|39632ae|aa423a3|本轮练习不改正式记录，主动收藏、自评单独保存|
|B|4ad0967|e34b325|081d933|只读日周回顾、同期对比，当前建议直达专项|
|D|135b258|4ad0967|6005bdc|v5 公开外壳，按账号准备、断网恢复及补传|

**全新副本**　临时根 `/tmp/lexi-integration-v0.10.A6QRR5`，git archive 功能提交到 final，独立库 final-db，服务 41974，生产构建 ID bKojQbap2fjTb7tBb98iK。final-logs/checks 和同目录逐命令日志、final-shots 及 final/data/pwa-test 保存本机证据。npm ci --offline --no-audit --no-fund、npm test 157/157（零失败、零跳过）、npm run lint、npm run build 含类型检查及 51/51、npm run test:api 64086 通过。临时 API 涵盖注册登录、授权、跨源拦截、多会话、隔离、去重、内容版本、导出隐私和测试备份。test:wordbooks 旧双册，test:content 三册与 250 语境历史断言，test:quality 300 语境及 11 待审稿，test:ai 仅本地 HTTP 模拟均通过。真实 AI 请求 0 次。

**Chrome 159.0.8154.59 串行回归**　独立上下文，逐个运行全部 tests/*-browser.mjs。每套结束核验 public/sw.js、offline-store.js、offline-study.js、offline.html 的 SHA-256，共 56 项一致。旧 v4 脚本及两份外壳资源来自 old9/public。新 v5 与 6005bdc 相同。

|顺序与脚本|实际检查|结果|
|---|---|---|
|1 content-expansion|原词书导入、旧版内容 ID 与导出回导|通过|
|2 content-quality|50 词逐一换句，原句与补句朗读事件，另存版本回落|通过|
|3 focus-practice|听音不泄题、无声转文字、混合、错词、自评、跨页清理|通过|
|4 integration-v010|报告、专项、正式错误、改题型、离线正式作答补传、完整导出、菜单按键、320px 导入|通过|
|5 integration-v09|新词上限、手机五笔离线操作、桌面较新自评、听写与 JSON|通过|
|6 mobile-offline|150% 字号、安全区、触控、拒写、丢回执、双页与换号|通过|
|7 offline-export|未同步拦截、下载中退出或进度改变丢弃旧文件|通过|
|8 offline-study|重开、刷新、移除副本保留队列、双页补传、账号锁定|通过|
|9 pwa|真实 v4 到 v5 等待与主动更新，草稿和旧页保留，API、RSC、私有页不入缓存|通过|
|10 study-framework|计划、跨书、试读、首页和手机查词|通过|
|11 study-planner|优先顺序、计划恢复、首答及重练拼写、自选开关、同步|通过|
|12 study-reports|跨年及夏令时、本地日、空历史、归档、已过期、只读队列|通过|
|13 word-audio|本机英美声音事件、听写、模拟失败、换号|通过|
|14 word-collection|多端收藏取消、旧自评重放、同形词、跨账号导出隔离|通过|

**升级与兼容**　旧 tests/upgrade-v09.mjs 保持原样，用上文的 0.8、0.9 真实构建通过。新 tests/upgrade-v010.mjs 在 final 副本与 old9 之间再次通过，端口 65241、临时库 /tmp/lexi-upgrade-010.KgUSI6。沿用真实会话和同一临时库，首次导出与升级前相同。旧排期、错题、计划、自评、收藏、拼写及书号保留，2 条待传仅记一次，revision 7 到 9。导出 schemaVersion 1、进度 version 2。无库表、会话、同步协议、旧书 CSV、旧 100 条补句或离线存储格式改动。复测服务均已停。

**复验方法**　用 git archive 从 eb807bfc03f4e55b628eebdfedbae180add282a8、e51d8eb583ccb77ba6390f00889b4b0f1a35e996 与上述功能提交分别导出到同一新 /tmp/lexi-* 根下 old8、old9、final。每份单独离线安装并构建，独立设置临时 LEXI_DATA_DIR 和回环源。仅使用空闲端口，绝不原地改预览。新版本执行 README 验证命令。按本轮提示词设置 Chrome 和 Playwright，设置 LEXI_V4_PUBLIC 指向 old9/public。启动 final 临时 next start 后按上表串行逐个执行 node tests/名称-browser.mjs，逐项核对四个公开文件。关闭自己的测试服务后，分别在 old9、final 设 LEXI_LEGACY_BUILD 指向 old8、old9，执行 node tests/upgrade-v09.mjs、node tests/upgrade-v010.mjs。Swift 补测方法见 [移动验收](../mobile-acceptance.md)。

**独立预览与截图**　[首页](http://127.0.0.1:41965/app) 仅 127.0.0.1，PID 87111，工具会话 1635，工作目录为本集成树，.next/BUILD_ID 为 kKrmrcBcW_zzuuMUzflSo。运行日志和预览库位于上述临时根的 preview.log 和 database。15 项 HTTP 200，涵盖 /、/app、/practice、/reports、/collection、/mistakes、/stats、/wordbooks、/wordbooks/starter/workplace、/words/allocate、/study、/account、/api/account、/offline.html、/sw.js。独立 Chrome 临时账号试做职场词书两题，收藏、自评、换句、周报、混合专项、手机导航和真实浏览器断网重开均通过。截图脚本调整窄屏时曾匹配到缓存页面隐藏标题，限定可见标题复跑通过。八张原始 PNG 在本树 data/preview-0100，分别为 home、practice、workplace、reports、menu-phone、listening-phone、reports-phone、offline-phone，未纳入 Git。临时账号只用于体验验证，未使用正式用户数据。

仅当原进程已停、端口空闲且构建与临时库尚在时可从本树重启预览。服务在用时在独立副本构建与测试。

```sh
export LEXI_DATA_DIR=/tmp/lexi-integration-v0.10.A6QRR5/database
export LEXI_APP_ORIGIN=http://127.0.0.1:41965
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN"
export LEXI_ISOLATED_PREVIEW=1
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41965
```

**收尾核对与边界**　Git 登记 22 棵工作树。四聊天仍 idle，原 HEAD 和工作树干净，未停止 3000、41932、41941、41945、41961、41962。41945/app HTTP 200。main e40dab0 保留原两份未暂存 CSV 以及未跟踪 tests/integration-browser.mjs，三项 SHA-256 与本报告 0.9 末表逐一相同，暂存为空。正式库未读写、未做正式备份，未切主站、合 main、推送或发布。无远程或异地保障，临时目录可能被清理。

手机与多设备为 Chrome 窗口尺寸、触控和独立会话模拟。覆盖 320、390、740、844、1280 等宽度，包含横屏、长词、500 字符句及模拟拒写。WKWebView 使用非持久存储和合成数据复验按键、焦点及刷新，未验证系统安装、Safari、物理手机、软键盘、实际磁盘耗尽。声音核实浏览器播放事件，未人工评听。内容尚待专业审校。下一步优先试做候选、真机体验和隔离恢复演练。

<a id="v011-start"></a>

## 0.11.0 四窗口集成协调 · 2026-12-13（洛杉矶）

### 建立独立集成现场并记录首次状态

协调聊天为 01a26e6f-77a8-7b41-b5eb-a648272fe22c，任务代号 integration-v0.11。集成 worktree /Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study 已建立并挂接到本聊天，分支 codex/integration-v0.11，完整 0.10.0 基线为 85511c9620d9dae5a38ae8c0109ec16538c33c7f。首次核对时工作树干净，HEAD 等于基线。参考目录为 /Users/lanmao/.codex/worktrees/integration-v0.10/lexi-study。已带入本轮 AGENTS.md、docs/PARALLEL.md 和完整 [v0.11.0 窗口提示词](v0.11-prompts.md)，恢复说明与基线一致。后续阶段按本报告提交。

临时根 /tmp/lexi-integration-v0.11.k5BSZq 已存在，预留 127.0.0.1:41985，首次核对时未监听。需要使用时新建本任务专用数据库与日志，不复用开发窗口数据。

|窗口|代号|聊天状态与停止写入|当前 HEAD|工作树快照|临时根与服务|
|---|---|---|---|---|---|
|A|spelling-review|聊天 active，任务仍在执行|421e9d42cd7b9c3ba10cf582d3f3981a263291da|有 4 个已跟踪文件改动，未提交|/tmp/lexi-spelling-review.GyLY5A，端口 41981 当前无监听|
|B|export-check|聊天 idle，已明确停止写入|727ac225fb31e41c648bb61a4e99c8edad0793e5|干净；任务报告与 HANDOFF 已提交|/tmp/lexi-export-check.lzm1I3，PID 95847 监听 41982，检查页 HTTP 200|
|C|content-trial|聊天 active，任务仍在执行|208e46d5bc3da21e488eb804068e429a51f6f196|6 个已跟踪文件有改动，另有 1 个未跟踪浏览器测试|/tmp/lexi-content-trial.g4JAqp，端口 41983 当前无监听|
|D|restore-drill|聊天 active，任务仍在执行|5b00282bd41f29b6a4529fb956936974c128f4ae|1 个已跟踪脚本有改动，另有 1 个未跟踪操作手册|/tmp/lexi-restore-drill.A12zNe，端口 41984 当前无监听|

四个分支的 merge-base 均为指定基线。聊天状态来自 Codex 会话列表与最近任务记录，Git 状态、提交和报告路径来自各 worktree 的只读核对。A、C、D 尚未完整收尾，故此刻不锁定最终审查 SHA，不导出验收副本，不运行集成或分支复测，也不合并。先保留其本地 WIP，并等待各聊天明确停止写入。

开发窗口 D 的报告记载，先前排查时曾误向 41982 的旧 PID 94066 发送 SIGTERM。B 当前报告明确已完成验收，现由 PID 95847 监听，/account/check-export 实测 HTTP 200。该记录不证明先前没有短时中断，具体持续时间和数据影响未知。本协调窗口没有启停任何任务服务，也不修改相关工作树或临时数据。

主目录 /Users/lanmao/Documents/Codex/xingchi/lexi-study 仍在 main，保留两项修改及一项未跟踪文件。暂存区为空。当前 SHA-256 如下。

|原有文件|SHA-256|
|---|---|
|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

既有服务仍由各自进程监听：主目录 3000 PID 44272，41932 PID 60490，0.9 集成预览 41945 PID 71432，0.10 集成预览 41965 PID 87111，B 预览 41982 PID 95847。41985 未监听。以上服务均未由本协调窗口启停。未操作正式数据库、主站或正式备份，未推送、发布或删除工作树。


### 集成目录锁定依赖安装

初始化文件与本轮完整提示词已在提交 553f1b2a001b09d5db9ed19c5237317046ca3580 保存。随后仅在集成 worktree 执行 npm ci --offline --no-audit --no-fund，离线安装 357 个锁定依赖，命令退出码为 0。npm 输出既有 ESLint 10 与 Next ESLint 插件声明范围的 peer dependency 覆盖警告。安装后 Git 工作树仍干净，package.json 与锁文件未变。没有运行构建或测试，也没有在任何开发分支上执行审查和合并，因为 A、C、D 仍在运行。


### 等待期间只读状态复核 · 2026-12-13 08:42 PST

协调窗口再次读取任务聊天状态、Git 与监听端口。A、C、D 仍 active，均未明确停止写入。A 已推进到新提交 4ef4b8cc2da67851a2e3ddfaeed7edf8fca6d1cc，当前只剩浏览器测试文件未提交，41981 由 PID 691 监听。C 仍在 208e46d5bc3da21e488eb804068e429a51f6f196，有六个已跟踪改动和两个未跟踪文件，41983 未监听。D 仍在 5b00282bd41f29b6a4529fb956936974c128f4ae，有脚本改动和未跟踪操作手册，41984 未监听。B 仍 idle，HEAD 727ac225fb31e41c648bb61a4e99c8edad0793e5，工作树干净；PID 95847 的 41982 检查页继续返回 HTTP 200。四个开发分支的 merge-base 仍为 0.10.0 基线。

D 最新状态消息称浏览器回归已通过，正在复跑 API 并完善最终报告。A 已确认上轮分母失败来自夹具保留 CET4 过滤，准备改正该断言并重跑。C 仍在调整浏览器脚本选择器。上述是窗口内进度消息，不等于本协调窗口的独立审查或最终验收。集成 worktree 仍干净，无分支导出、代码审查或合并。


### 浏览器阶段进度复核 · 2026-12-13 08:46 PST

C 最新进度消息称离线盲测浏览器验收已通过，包含离线打开、键盘与触摸、跳过、双选、揭晓、JSON 回读和清空，随后开始检查候选材料边界与指定全套回归。C 的分支仍有开发文件和未跟踪测试改动，聊天 active。A 仍 active，分支在 4ef4b8cc2da67851a2e3ddfaeed7edf8fca6d1cc，仅浏览器测试文件未提交，正在处理书籍筛选条件下的断言与重跑。D 仍 active，HANDOFF、任务报告与脚本均有未提交修改，正在完成 API 复验和最终记录。41981 由 PID 691 监听，41982 由 PID 95847 监听且页面 HTTP 200；41983、41984、41985 未监听。仍未锁定最终分支提交或开始独立审查。


### 开发窗口回归状态 · 2026-12-13 08:50 PST

A、C、D 仍处于 active 状态，没有停止开发写入。A HEAD 为 1116c5c，分支仅有浏览器测试改动，最近消息指出修正分母后发现夹具会从已耗尽的结果组启动两题练习，正在改用仍有词条的结果组并重跑专项。C HEAD 仍为 208e46d，六个已跟踪文件及三个未跟踪文件有变动。窗口报告的专项 6/6、全量单测 163/163 和 lint 已通过，正在复跑最终浏览器脚本与检查截图，下一阶段尚待构建和 API 等回归。D HEAD 仍为 5b00282，HANDOFF、报告和脚本有未提交修改。最近发现之前的浏览器回归没有覆盖键盘和触屏，正在补做交互冒烟验收。

当前 41981 由 PID 691 监听，B 预览 41982 由 PID 95847 监听且页面 HTTP 200，41983、41984、41985 未监听。集成 worktree 保持干净。开发窗口自报结果仍未由协调窗口独立复验，四项准确交付提交也尚未全部固定。


### 浏览器与隔离检查的待办更新 · 2026-12-13 08:54 PST

A、C、D 的聊天与写入状态仍未收尾。A HEAD 为 0ad0ca8，仍有浏览器测试文件未提交。该窗口发现空结果组会隐藏题量输入框，现调整组选择与题量设置顺序并重跑。C 保持 HEAD 208e46d，六个已跟踪文件和三个未跟踪文件有改动。窗口报告三种屏宽、键盘、触控、导出与离线浏览器检查已通过，专项 6/6、单测 163/163、lint 已通过；正在核对生成文件并准备全套回归。D 保持 HEAD 5b00282，HANDOFF、任务报告与脚本有未提交改动，补充的键盘/触屏冒烟检查首轮失败，正在调查后重试。上述结果均尚未由协调窗口独立验证。

当前只观察到 41981 PID 691 与 41982 PID 95847 监听。41983、41984、41985 无监听。集成分支仍停留在文档保存点，没有固定四项最终提交，没有开始审查或合并。


### 阶段提交后的状态复核 · 2026-12-13 09:01 PST

A 已提交候选交付 2bf620c50452728f2b75cd5aa55a21b967af7f8d，worktree 干净，聊天仍 active，尚在核对提交基线、截图、预览和主目录保护项。41981 PID 691 仍监听，/app 实测 HTTP 200。C 已建立明确标记为 WIP 的提交 d42ce2a，worktree 当前干净，聊天仍 active，正开始全量单测、lint 与生产构建，API 和内容回归待后续。D 仍有 HANDOFF、报告和脚本改动及未跟踪操作手册，聊天 active，正在修复浏览器冒烟脚本的进程清理竞态。B 仍 idle 且干净，41982 PID 95847 的检查页实测 HTTP 200。41983、41984、41985 未监听。

A、C、D 都尚未发送最终停止写入的收尾状态。即使 A 和 C 的当前提交已在各自工作树中保存，也不据此启动审查或合并。总协调工作树仍干净，HEAD 为 ac73de1。

### 下一阶段

1. 等 A、C、D 的聊天均明确收尾并停止写入，再核对最终回复、报告、HANDOFF、分支、提交历史、工作树状态、临时库、端口和进程。
2. 固定四个完整 HEAD，确认各自与基线的 merge-base，审阅完整 diff、权限、失败路径和测试断言。每个准确 SHA 单独 git archive 到新副本，独立安装、构建、临时数据库、端口、浏览器上下文，再按提示词复跑任务测试。若 HEAD 改变则重新审阅。
3. 仅纳入通过审查的准确提交，顺序为 C、D、A、B。每次合并后复测，先更新本报告与 HANDOFF，再本地提交。协调窗口单独处理公共导航、首页、统计、周报、全局样式和版本文件。
4. 补 0.10→0.11 新建临时库升级、旧版兼容、双账号与多设备、离线补传、导出只读及 PWA/浏览器回归。开发任务全部收尾之前不启动此阶段。
5. 以功能提交另导出全新验收副本，执行通用测试、模拟 AI、内容质量、盲测生成、恢复演练和 14 套旧浏览器脚本及新增脚本。仅在确认实际 HTTP 与浏览器操作可用后提供独立预览。


### 四个开发窗口收尾复核与独立审查准备 · 2026-12-13 18:52 PST

四个开发聊天均为 `idle`。A、B、C、D 的最后交接均明确写明停止开发写入并等待协调窗口审查。各自任务 worktree 的 `git status -sb -uall` 仅显示分支，暂存、未暂存及未跟踪文件均为空。各分支相对 0.10.0 基线的 `merge-base` 均为 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`。本阶段仍未合并任何任务分支。

|窗口|任务|聊天|固定 HEAD|报告及独立复验现场|
|---|---|---|---|---|
|A|spelling-review|`01a26f99-4e13-7461-a4fc-7b54a583b8a2`，idle，已停止写入|`fd0f01ec668639d2b80a148fac2e515ed92a5df1`|任务报告与 HANDOFF 已提交，独立副本位于 `independent/A-spelling-review`；`/tmp/lexi-spelling-review.GyLY5A` 保留原演练、日志及截图|
|B|export-check|`01a26f99-7382-7f63-9e4a-704653d85fe8`，idle，已停止写入|`727ac225fb31e41c648bb61a4e99c8edad0793e5`|任务报告与 HANDOFF 已提交，独立副本位于 `independent/B-export-check`；`/tmp/lexi-export-check.lzm1I3` 保留原数据库、日志及截图|
|C|content-trial|`01a26f99-9809-7522-813c-6ea263cc147a`，idle，已停止写入|`064dd51c65261be86cacc0577c41a6b314d0eb72`|任务报告与 HANDOFF 已提交，独立副本位于 `independent/C-content-trial`；`/tmp/lexi-content-trial.g4JAqp` 保留静态工具、日志及截图|
|D|restore-drill|`01a26f99-b8e4-76d2-807f-bb583ada82ce`，idle，已停止写入|`f11a2f4f4333b3618d60a3dcf38226c45d42241f`|任务报告与 HANDOFF 已提交，独立副本位于 `independent/D-restore-drill`；`/tmp/lexi-restore-drill.HZ8D0O` 和旧演练根均保留|

四个任务 HEAD 与聊天最终交接、任务报告的固定提交一致。`git diff --check` 均通过。A、B、C 的报告记录完整单测、lint、生产构建、API、内容检查和对应浏览器专项通过。D 的报告记录两次完整合成数据恢复演练、API、内容检查及 `offline-export` 浏览器专项通过。协调窗口仍需在独立导出副本重跑各任务验收。D 的独立恢复脚本此前尝试没有形成可接受的成功复验记录，故单独恢复演练仍是准入门槛。

当前各任务端口 `41981` 至 `41985` 均无监听。A 报告提到的 PID 691 与 B 报告提到的 PID 95847 现均不存在，`41981` 与 `41982` 的 HTTP 探测失败；不据此覆盖开发窗口收尾时的历史状态。C 的离线 HTML 与截图仍在其临时根。D 的旧 `HZ8D0O` 数据目录保留，其中已有浏览器测试的 WAL/SHM 文件，本轮不复用或修改这些旧数据。下一步在本协调临时根创建新的独立合成数据库目录，以固定 D 副本、独立临时库和空闲回环端口重跑恢复脚本至少两次，并复跑 API 与 `offline-export` 浏览器脚本。

此前 D 报告的跨窗口事件仍需保留。窗口曾误向 B 的旧 PID `94066` 发出 SIGTERM。B 在开发交接时 PID 95847 的预览和页面已通过检查，但当前端口已不再监听。本报告不推断先前事件没有影响，也不推断其造成数据影响。

主目录仍在 `main`，三项未提交文件的 SHA-256 与开工值一致，暂存区为空。主目录开发服务 `3000`、旧版预览 `41945`、0.10.0 预览 `41965` 及旧预览 `41932` 继续保留。它们并非本轮测试服务。本阶段没有启停这些服务、读取正式数据库、切换主站、合入 `main`、推送、发布或删除工作树。


### D · 固定提交的独立恢复演练复核 · 2026-12-13 18:54 PST

在独立导出副本 `independent/D-restore-drill` 中核对归档标记为 `f11a2f4f4333b3618d60a3dcf38226c45d42241f`，其生产构建 ID 为 `p44QUod5_sBez_Df5DVdv`。全程使用全新本机合成临时根 `/tmp/lexi-restore-drill.j67VGk`、独立 `LEXI_DATA_DIR` 和只绑定 `127.0.0.1:41984` 的演练服务。两轮均执行在线备份、双虚构账号写入、快照复制至全新目录、停止与重启服务、重新登录、导出和 revision 对照、操作去重、恢复后备份及损坏副本拒绝。

|轮次|完整恢复核对|整轮演练|结果|
|---|---:|---:|---|
|1|273 ms|1,279 ms|通过；源/恢复备份完整性和双账号状态一致|
|2|288 ms|1,127 ms|通过；重复执行使用脚本新建目录，未覆盖前一轮|

日志为 `/tmp/lexi-restore-drill.j67VGk/restore-drill-1.log` 与 `restore-drill-2.log`。演练结束后复查 `41984` 无监听，旧任务演练根均未复用。上述仅验证此构建在本机合成数据上的流程，不代表真实数据库或异地备份已验证。

另外在同一固定副本执行 `npm run test:api`，临时 API 使用自动分配的 `127.0.0.1:51083`，脚本临时数据目录位于任务临时根的 `tmp/lexi-api-test-NVqf6q`，测试清理后没有残留。Chrome 159 的 `tests/offline-export-browser.mjs` 在新的 `/tmp/lexi-restore-drill.j67VGk/database/export-browser` 中通过。实际核验断网下载拦截、答案保留、账号导出与 revision/进度匹配、陈旧文件拒绝、重试仅计入两笔答题、仅公开缓存和跨标签退出。测试自有的 `41984` 服务已停止，端口已释放。日志分别保存在 `api.log` 与 `offline-export.log`。

**仍未完成的 D 独立复验**：还须重跑其余通用检查并完成 D 代码审查。此阶段没有合并 D 或其他分支。


### 固定四个任务提交的独立审查 · 2026-12-13

协调窗口重新读取四个开发聊天末尾记录。A 01a26f99-4e13-7461-a4fc-7b54a583b8a2、B 01a26f99-7382-7f63-9e4a-704653d85fe8、C 01a26f99-9809-7522-813c-6ea263cc147a、D 01a26f99-b8e4-76d2-807f-bb583ada82ce 均为 idle，最后交接均明确停止开发写入。任务工作树 git status -sb -uall 干净，四项任务报告和 HANDOFF 均在最终 HEAD，git diff --check 通过，merge-base 均为完整 0.10.0 基线 85511c9620d9dae5a38ae8c0109ec16538c33c7f。

|窗口|分支固定 HEAD|功能/验收提交|独立副本|独立复验结论|
|---|---|---|---|---|
|A spelling-review|fd0f01ec668639d2b80a148fac2e515ed92a5df1|ff3ec33382cedae1e0d6645cbd22797136f73916|independent/A-spelling-review，标记与 HEAD 完全相同|通过，准入|
|B export-check|727ac225fb31e41c648bb61a4e99c8edad0793e5|0c65f108371fb7fe7a62bf362a804c414ea0bf1c|independent/B-export-check，标记与 HEAD 完全相同|通过，准入|
|C content-trial|064dd51c65261be86cacc0577c41a6b314d0eb72|542e5ceba758e1c8a12d701fb19d8f0faa2e4489|independent/C-content-trial，标记与 HEAD 完全相同|通过，准入|
|D restore-drill|f11a2f4f4333b3618d60a3dcf38226c45d42241f|本分支较早功能提交 a886e03，最终固定 HEAD 含后续安全与时序复核|independent/D-restore-drill，标记与 HEAD 完全相同|通过，准入|

每个副本由准确提交 git archive 到独立目录解出，独立 npm ci --offline --no-audit --no-fund。构建目录、临时账号、数据库、Chrome 上下文、日志与端口彼此独立。Node.js 22.24.0，Chrome 159。所有独立预览只绑定 127.0.0.1，各脚本完成后确认自有端口释放。

#### C · 离线盲测

审阅完整分支 diff 共 11 个文件。生成器从现有 11 对候选和原书数据生成单一 HTML，核实十列字段与正确答案索引。题面内容和选项均先后遮蔽，答案与理由仅在揭晓界面显示；动态字符串输出已转义，文件有 connect-src 'none' 的 CSP。工具不接入应用、不进入 public、站点构建、Service Worker 或真实账号，也不使用浏览器存储。独立材料写入新的 /tmp/lexi-content-trial.*，匿名结果需由用户主动下载。构建泄漏检查扫描 989 项产物，未命中建议句、解释、理由、候选材料名或导出标记。说明明确人工意见为自选标签，程序验证不代表真人试测或专业审校。

独立命令结果：npm test 164/164，C 专项 7/7，lint、类型检查、build、API、wordbooks、content、quality、AI 注入响应均通过。生成器和构建泄漏扫描通过。Chrome 的 content-trial-browser.mjs 与旧 content-quality-browser.mjs 通过，实测离线打开、320/390/1280px、22 个题面、键盘和触控、乱序、双选、无法判断、跳过、未完成、揭晓、匿名 JSON 导出回读、清空和无外部请求。外壳四文件 SHA-256 在脚本前后相同。截图在 review-content-trial/shots/，构建与浏览器日志在该独立目录。未声称已有人类盲测。

#### D · SQLite 临时备份恢复演练

审阅完整分支 diff 共 5 个文件。路径保护只接受本任务特定形状的 /tmp/lexi-restore-drill.XXXXXX/database，核对临时根、owner、权限、真实路径、inode、硬链接数、目标空目录、未知文件和旁路 WAL/SHM；数据库、导出、恢复与备份均只针对当次生成的合成数据库。每个子进程显式设置临时 LEXI_DATA_DIR 和回环 origin，进程只由脚本自身管理。异常不输出账号、凭证、Cookie、令牌、HTTP 正文或 SQLite 数据。未改正式数据库结构、服务或备份实现。

D 固定副本使用既有隔离现场重新完成通用检查：npm test 164/164、D 专项 7/7、lint、build、类型检查、API、wordbooks、content、quality、AI 本地注入均通过。恢复演练在两个新的完整运行中分别 1,279 ms 与 1,127 ms，包括双合成账号、跨账号隔离、旧学习/错题/到期、收藏、自评、计划、拼写、归档、操作去重、独立副本完整性、恢复后再备份和损坏副本拒绝。复跑 offline-export-browser.mjs 通过，Chrome 159 验证离线下载阻止、待传队列、导出 revision、陈旧文件、重试计数、公开缓存与跨标签退出。API 测试服务自动选择 127.0.0.1:51083。两轮日志在 /tmp/lexi-restore-drill.j67VGk/，另外保留 /tmp/lexi-restore-drill.dOLmJy。没有接触用户数据库或宣称异地备份。

#### A · 拼写分组与重练

审阅完整 diff 共 9 个文件。分组数据来自持久化的最近 outcome/retry/time，不采集原始输入；按词条 ID 去重并区分不同词书版本，归档只保留历史。执行重练复用 RecallPractice initialRetry，正式答题、目标与排期逻辑未改。页面状态按账号持有，并在过期、跨标签所有者变化、离页时清除。需继续在合并后的 React/Next Activity 行为中复验导航隐藏、书籍归档和离线队列。

独立命令结果：npm test 164/164，A 专项 7/7，lint、类型检查、build、API、wordbooks、content、quality、AI 本地注入均通过。spelling-review-browser.mjs、study-planner-browser.mjs、study-reports-browser.mjs 与旧 integration-v010-browser.mjs 全部通过。截图在 review-spelling-review/shots/，旧版宽屏/窄屏以及计划、统计、语境和重练均有现场图。独立浏览器断言覆盖正式进度与导出、重练队列和离线写入。

#### B · 导出文件只读检查

审阅完整 diff 共 9 个文件。检查器对原始 JSON 严格验证 schema、版本、可选字段、账号、字段类型和关联计数，不调用会修复数据的归一化逻辑。读取限制 10 MiB，使用 fatal UTF-8，结果只保存在当前页面内存，不上传、存储或写入账号；账号不符时先返回不包含摘要的结果。异步序号及账号/访问标记前后重核避免旧读取竞态。过期、账号切换、路径隐藏和清除均有边界处理。

独立命令结果：npm test 168/168，B 专项 11/11，lint、类型检查、build、API、wordbooks、content、quality、AI 本地注入均通过。export-check-browser.mjs、offline-export-browser.mjs 和旧 integration-v010-browser.mjs 均通过，覆盖虚构/真实临时账号下载、错号隐藏摘要、损坏和警告文件、存储与 revision 不变、断网队列、跨页及跨标签清理、320/390/1280px 和触控。截图在 review-export-check/shots/。无真实用户文件外发。

#### 三项主目录文件及阶段结论

主目录仍为 main，原有两份词书 CSV 和 tests/integration-browser.mjs 未暂存，SHA-256 逐项与开工值一致，分别为 86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6、a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d、4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200。历史 3000、41932、41945、41965 和其他既有 41961 未由本协调窗口启停。独立复验服务 41981、41982、41983 与 D 的 41984/临时 51083 均已停止。

A、B、C、D 现均达到独立审查准入；接下来仍须依用户要求按 C、D、A、B 次序分别试合并，审核冲突解决及交接并运行合并态测试。以上准入结论不代表已纳入。此阶段还未修改功能分支、合入任何任务或启动 41985 新版预览。完整命令日志、独立构建和 PNG 截图保留在 /tmp/lexi-integration-v0.11.k5BSZq/；截图为独立 Chrome 实际输出。

### 按 C、D、A、B 顺序纳入 · C 预合并检查点

首项固定目标为 content-trial 的完整 HEAD 064dd51c65261be86cacc0577c41a6b314d0eb72。其独立归档、完整 diff、代码隔离检查、全量命令、生成器/泄漏扫描及两套 Chrome 脚本已通过，准入结论已在前节记录。当前集成 HEAD 为 0a7d476ff7c7cbe62c54756ed029357273ecf291，工作区干净。此提交只保存下一阶段目标与审查证据，不代表 C 已合入。接下来在本集成 worktree 中执行 --no-ff --no-commit 试合并，逐项核对 index、冲突、交接文本与 C 变更文件，然后执行合并态测试；通过后更新双方交接并作本地合并提交。任务分支与工作树保持原样。

### C content-trial 已纳入 · 2026-12-13

在已保存的 C 预合并检查点后，执行 git merge --no-ff --no-commit 064dd51c65261be86cacc0577c41a6b314d0eb72。Git 自动合并，没有冲突。合并暂存内容仅包含 C 的 11 个交付文件及其任务交接，未覆盖集成窗口的阶段报告。合并态独立测试全部通过：npm test 164/164、lint、TypeScript、生产 build、API、wordbooks、content、quality、AI 本地注入、C 专项 7/7、盲测生成、生产候选泄漏扫描，Chrome 159 的离线盲测和 content-quality-browser.mjs 均通过。41983 临时站点只绑定回环地址，测试完成后已停止且无监听。外壳四文件哈希前后保持一致。

C 的盲测工具仍只通过文档提供，未接入站点、public、Service Worker、真实账号或正式题库。候选原题及修订稿未替换。该阶段合并提交待本段和 HANDOFF 更新后创建，之后进入 D 的预合并检查。

### D restore-drill 合并冲突处理与合并态验收准备 · 2026-12-13

C 已在 1f3b6cd 纳入。D 的 no-ff/no-commit 试合并随后自动合入功能文件，但 HANDOFF.md 因双方都追加了当前窗口交接而冲突。冲突只涉及交接文档，不涉及 D 的脚本、测试或操作手册。解决时保留集成窗口当前状态、C 的完整历史和 D 的最终历史，并在文件顶部补写本阶段当前状态。原定独立 D 预合并记录提交因本地脚本引号错误未生成，错误后命令进入了 no-commit 合并；未创建合并提交、未改变任何开发 worktree 或主目录。待本节、HANDOFF 和冲突状态更新后，执行合并态全量检查、D 两轮恢复演练和 offline-export 浏览器回归，再创建 D 合并提交。

### D restore-drill 已纳入 · 2026-12-13

D 的冲突已解决，保留集成窗口当前状态、C 的历史和 D 的最终交接。第一次合并态恢复命令因遗漏 NODE_ENV=production 被 D 脚本前置条件拒绝，没有启动服务、创建账号或写入恢复库；首次失败标记保留在 merge-D/results，merge-D/logs/restore-1.log 已被成功重跑覆盖。随后修正命令环境并从全新临时根重跑。

成功合并态检查结果：npm test 171/171、lint、生产 build、TypeScript、API、wordbooks、content、quality、AI 本地注入和 D 专项 7/7 均通过。恢复演练在两个新的 /tmp/lexi-restore-drill.* 根中均通过，覆盖双虚构账号、快照、停服、恢复、重新登录、revision/导出对照、收藏、自评、计划、拼写、归档、重放去重、恢复后二次备份及损坏副本拒绝。合并态 offline-export-browser.mjs 在 41984 通过，服务完成后已停止且端口释放。日志和恢复根路径在 /tmp/lexi-integration-v0.11.k5BSZq/merge-D/。本阶段待本段和 HANDOFF 更新后创建合并提交，之后进入 A 的预合并审查。


### A spelling-review 合并态检查准备 · 2026-12-13

D 已以 c9236a5 纳入。A 的 no-ff/no-commit 合并已自动完成，没有功能文件冲突，当前只含 A 的交付文件和 HANDOFF 自动合并结果。原定 A 预合并检查点提交因本地 Python 字符串换行错误未生成，错误后命令进入 no-commit 合并，未创建 A 合并提交、未改开发 worktree 或主目录。现在补写此记录和 HANDOFF，运行合并态通用测试、A 专项和相关浏览器回归后再提交。


### A spelling-review 已纳入 · 2026-12-13

A 的 no-ff/no-commit 合并没有功能文件冲突。完成交接记录补写后，合并态测试通过：npm test 178/178、lint、生产 build、TypeScript、API、wordbooks、content、quality、AI 本地注入和 A 专项 7/7。41981 临时生产服务上串行运行 spelling-review-browser.mjs、study-planner-browser.mjs、study-reports-browser.mjs 与 integration-v010-browser.mjs，均通过，测试服务已停止且端口释放。独立截图和日志保留在 merge-A/。

A 仍只使用已保存的拼写结果，重练走 RecallPractice initialRetry；未改正式答题、目标、排期、同步协议或原始输入。归档、账号切换、离页和断网队列的边界在合并态浏览器回归中通过。本阶段待本段和 HANDOFF 更新后创建 A 合并提交，之后进入 B 预合并检查。


### B export-check 预合并检查点 · 2026-12-13

A 已以 db8ecddfa55dc53006fbaff3b02fa34251238ba4 纳入，当前工作区干净。最后一项固定目标为 export-check 的准确 HEAD 727ac225fb31e41c648bb61a4e99c8edad0793e5。B 的完整 diff、168 项独立检查、专项 11/11、真实临时账号下载、离线导出和 0.10 联合浏览器回归均已在独立副本通过。接下来执行 no-ff/no-commit 试合并，检查账号页入口、检查页、交接冲突及合并态导出回归。


### B export-check 合并冲突处理与合并态验收准备 · 2026-12-13

A 已以 db8ecdd 纳入。B 的 no-ff/no-commit 试合并在功能文件上没有冲突，HANDOFF.md 因双方都追加当前交接而产生文本冲突。解决时保留已有集成状态及四个任务的有效历史，B 的交接摘要也保留。当前尚未创建 B 合并提交，待合并态测试完成后提交。


### B export-check 已纳入 · 2026-12-13

B 的 HANDOFF 文本冲突已解决，保留集成状态和 B 的最终任务历史。合并态检查通过：npm test 189/189、lint、生产 build、TypeScript、API、wordbooks、content、quality、AI 本地注入和 B 专项 11/11。41982 临时生产服务上运行 export-check-browser.mjs、offline-export-browser.mjs 与 integration-v010-browser.mjs，均通过，测试服务已停止且端口释放。检查前后 revision、进度、待传队列和浏览器存储保持不变，错号文件没有展开摘要。B 不改变现有导出协议、同步协议或账号数据。四项开发提交现在均已按 C、D、A、B 纳入，当前合并提交待本段和 HANDOFF 更新后创建。

<a id="v011-wip"></a>

### 0.11.0 历史 WIP · 首轮升级失败，已在后续复验解决

本节保留 821717e 当时的情况。四分支均已按固定提交纳入，未暂缓任何分支。D 和 B 只有 HANDOFF 的并列增补冲突，保留了双方历史。C 和 A 自动合并。D、A 原拟另存的试合并前文档检查点因命令引号问题没有单独提交，两项都在试合并后、合并提交前补写了报告和交接。四项合并态单测依次 164、171、178、189 项通过。

|顺序|合并提交|第一亲本|第二亲本|
|---|---|---|---|
|C|1f3b6cd254629877ee8940599678212041b4f728|98aa1067e1976c3812b76a540adf677cadfe4c06|064dd51c65261be86cacc0577c41a6b314d0eb72|
|D|c9236a546890c671faa90a7ec5ad4281cd30b07f|1f3b6cd254629877ee8940599678212041b4f728|f11a2f4f4333b3618d60a3dcf38226c45d42241f|
|A|db8ecddfa55dc53006fbaff3b02fa34251238ba4|c9236a546890c671faa90a7ec5ad4281cd30b07f|fd0f01ec668639d2b80a148fac2e515ed92a5df1|
|B|327547c94858f47c449b5074ce6cf877db82a480|7878945adc429082d183b04644531ccfee70eb93|727ac225fb31e41c648bb61a4e99c8edad0793e5|

**初版公共接入**　a632fbc0da3d6b3f5e2398b67927d4b4ce5be759 增加检查页面包屑、包版本、初稿说明和 tests/upgrade-v011.mjs。本次公共接入提交漏了同步更新报告及 HANDOFF，此处补录。该提交前 189 项、lint、构建通过。锁文件顶层已经是 0.11.0，但 packages 的空键仍是 0.10.0。公共接入和升级用例仍需完善，不可作为下一轮起点。

**第一轮候选构建**　本轮临时根为 /tmp/lexi-integration-v0.11.k5BSZq。其下 final-regression/final 为 a632fbc 归档，构建 hcqeDUKDRC8UzRN_Q1JUq。初次归档旧版时填错提交末位，macOS sed 更正未成功，后改正提交号并跑通归档。首次回归使用 old8 ddeda059840e6fd75a5cbc6f8083ff44be571960、old9 b22f2aadb07fb15b7ebbe4bbf4c2a031a9ee55a0、old10 b8511a6ac87ab377164d914728192e8ad2bd1ed0。这些为旧版工作树历史提交，版本号分别 0.8.0、0.9.0、0.10.0。最终复验需按下方确定的验收提交重新导出，尤其是 v4 公开资源。

- 四份副本独立离线安装和生产构建通过。初版 0.11.0 构建 52/52，189/189 单测，跳过 0，lint、tsc、临时 API、wordbooks、content、quality、模拟 AI 通过，未调用付费服务。四专项 C 7、D 7、A 7、B 11。盲测生成成功，扫描 1018 项站点产物未见候选标记。两轮合成库恢复核对 267/265 ms，整轮 1156/1145 ms。日志在 final-regression/logs，演练根见 restore-roots。
- 当时 14 套原浏览器脚本及新增的 content-trial、spelling-review、export-check 共 17 套串行通过。逐套核对四份公开资源共 68 项一致。PWA 日志 legacyShell 为 true。截图见 final-regression/shots 和 final-regression/final/data/pwa-test。尚缺本轮跨模块联测。41985 为已停的临时回归服务，尚无交付预览。
- 升级旧脚本均和基线相同。0.8→0.9 使用 /tmp/lexi-upgrade-09.91mOW9、61523，0.9→0.10 使用 /tmp/lexi-upgrade-010.ripzLb、61574，均通过，第二段 revision 7 到 9。保留两个原脚本全部断言。
- **0.10→0.11 两次都失败。** 首次 LEXI_LEGACY_BUILD 沿用 old9，版本断言拒绝。改为 old10 后，新脚本第 93 行沿用 0.9 对职场第二句不存在的假设。0.10 已有换句，实际 1，预期 0。尚未执行到新版数据断言。外层命令无条件追加的 PASS upgrade-v011-retry 无效，已在 results 末尾追加更正。证据为 logs/upgrade-v011.log、logs/upgrade-v011-retry.log。不得据此判断数据丢失或升级成功。

**接手次序**

1. 复用原集成 worktree、分支、报告和临时根，核对所有现场。检查 compact-before-limit 的压缩完成标记。上次检查间隔超过约 10 次，发现预警时估计 84，复查 85，网关计数未知，当前无压缩接口。
2. 先修正锁文件根包版本。只改新升级脚本，保留 0.10 和 0.11 版本断言。两边都实际换句并核对内容，核对旧账号、计划、归档、拼写、收藏、自评、复习排期、待传去重和旧版下载文件在新检查页的只读结果。外层使用失败即停和成功才记 PASS。
3. 读已安装 Next App Router 的链接、客户端组件和保留状态指南，完成首页、统计、周报、桌面与手机导航、学习流程和账号入口，维持旧移动工具契约。增加 tests/integration-v011-browser.mjs 联测拼写开关、离线重练补传、正式答题不变、导出回读、错号不展开、页面离开清理和三档宽度下键盘触摸。C、D 只通过文档提供。先写报告和交接再提交。
4. 从最新功能提交另导干净副本，另用 eb807bfc03f4e55b628eebdfedbae180add282a8、e51d8eb583ccb77ba6390f00889b4b0f1a35e996、85511c9620d9dae5a38ae8c0109ec16538c33c7f 准备 0.8、0.9、0.10，明确 LEXI_V4_PUBLIC 为 e51d8eb 的 public。原 final-regression.sh 会删除旧结果、引用旧 SHA 并漏设最后一段 old10，禁止照搬运行。使用全新临时子目录、独立回环端口与临时库，跑全套、两轮恢复、逐套外壳校验、三段真实升级和所有浏览器流程。保留本次失败和成功证据。
5. 预览另建临时库和构建，41985 空闲后只绑定 127.0.0.1，验证 HTTP、浏览器及截图后提供。补全 README、PLAN、HANDOFF、完整报告和下一轮并行开发、协调、中断接手提示词。禁止合 main、动正式库、切换主站、推送、发布或删除工作树。

主目录三项 SHA-256 复查与开工表逐项相同，仍两项未暂存、一项未跟踪。3000、41932、41945、41961、41965 仍监听。没有使用正式库、切站、合 main、推送或发布。

<a id="v011-transition"></a>

### 0.11 恢复协调与升级专项

从 821717ee84d93c9b041c0417d0e3467747fdec10 干净现场接续。检测到第 7 个压缩标记（2026-12-14T04:43:13.635Z），本地估计 1、9 次。四开发分支 HEAD 未漂移，均为集成祖先且各树干净。原五个监听仍在，主树哈希一致。旧回归及失败日志保留。以下复验根为 /tmp/lexi-integration-v0.11.k5BSZq/accept.N7T92Q，所有 PASS 均要求对应进程成功退出。

- 重新归档指定 0.8、0.9、0.10 验收提交（refs），各自离线安装、构建成功。只改锁文件根包的旧版本值，三处均为 0.11.0。旧两段升级脚本与 85511c9 一致。
- 新升级脚本启用端口隔离，两端都点击换句并核对第二句。真实新增第二册后已达新词上限，第一次扩展测试误等学习页，实际按计划跳到统计页（transition.PqEGeN）。按此核对路由后通过（transition.0m52mN，临时库 /tmp/lexi-upgrade-011.aqLWzF，52029）。比较两册含归档、旧文件下载、计划、自评、错题、排期、拼写、收藏、旧账号和新页面，离线两条补传与重放后修订号 9→11，文件检查仍展示旧修订号 9，服务端进度和空队列不变。
- 该专项为复用初版构建的临时链接目录，日志有 DYNAMIC_SERVER_USAGE，页面未抛异常。待用完整独立副本复测并检查服务端日志。公共接入、联测、全量验收、预览、文档和下轮提示词尚未完成。

### 0.11 公共入口

升级专项为 692112a。阅读当前安装版 Next 链接、客户端组件和页面状态保留指南后，桌面侧栏增加拼写重练，首页与周报明确分组入口，统计顶部提供锚点，正式答题结束与填空自测提供衔接。手机沿用六项底栏、五项更多菜单，通过统计和顶部同步状态进入两项新能力。账号页导出和本机检查在窄屏分别占一行。C、D 保持站外。未修改数据、协议和外壳。

初次将结果区提示放进空队列分支，构建发现 items 作用域错误（ui/build.log）。移到本轮结果后，ui2 中 52/52 构建、lint、TypeScript、189 项单测、study-reports 与 integration-v010 两套 Chrome 复验通过，逐套外壳一致，服务端日志正常，已停止临时进程。下一步补联测并从准确提交导出验收副本。

### 0.11 联合测试初验

公共接入 614d15d。新增 tests/integration-v011-browser.mjs。两个独立 Chrome 上下文，手机用临时账号加入职场词书，正式答错后收藏、自评、开启记录、拼错后揭晓，再按书选一题断网重练。核对队列仅一条允许字段的重练，修订号 8→9，另一端重放无额外计数。去掉拼写字段后完整进度与正式答题结束时逐字节一致。真实导出文件与服务器一致，检查、离页、重进和换号隐藏均通过。覆盖周报、桌面侧栏、首页、手机统计与账号入口、键盘和触摸，320、390、1280 无横向溢出。临时账号的拼写输入原文未落入导出及存储。

首次试跑 joint.VmDFs8 用 Enter 操作了侧栏内的文字 span，未导航。改为等待首页渲染并操作链接本身，joint.h9NiNl 全流程通过，服务器无异常日志。下步从本次功能提交归档运行全套验收。轮数检查最近本地估计 25 次。

<a id="v011-regression"></a>

### 0.11 完整独立回归 · 2026-12-13

最终功能提交为 `67b59f24d38ed9c8938991f15c368c0fc87fec80`。复验根 `/tmp/lexi-integration-v0.11.k5BSZq/accept.N7T92Q` 内的 refs、legacy.sh、accept.sh、final-proof/results 和同名日志为证。原有失败证据完整保留。四份 git archive 副本分别用 npm ci --offline --no-audit --no-fund 与 npm run build 构建，使用各自临时数据和回环地址。Next 16.5.1、Node 22.24.0、Chrome 159.0.8154.59。新功能副本在 final，构建 DX5sfH8YpyJ4okTplKjXl。自动化服务用 final-proof/database，41985 回归进程已按子进程句柄停止。

|资料|准确提交|构建 ID|独立升级演练|
|---|---|---|---|
|old8|eb807bfc03f4e55b628eebdfedbae180add282a8|3iUuCnhF76ZAoip-kxk9n|0.8→0.9，/tmp/lexi-upgrade-09.C0ep5X，56094，已存与待传各一条，升级后去重、导出成功|
|old9|e51d8eb583ccb77ba6390f00889b4b0f1a35e996|Dg3vq4xMssIjnaH6fbmHZ|0.9→0.10，/tmp/lexi-upgrade-010.Hc569f，56135，修订号 7→9|
|old10|85511c9620d9dae5a38ae8c0109ec16538c33c7f|WCN4dyd-BvIz4lwlvigiQ|0.10→0.11，/tmp/lexi-upgrade-011.5328yP，56178，修订号 9→11|
|final|67b59f24d38ed9c8938991f15c368c0fc87fec80|DX5sfH8YpyJ4okTplKjXl|旧账号直接沿用，旧文件只读显示 9，重放后仍为 11，初测的服务端异常日志未复现|

三段各在目标版本目录运行原生 tests/upgrade-v09.mjs、upgrade-v010.mjs、upgrade-v011.mjs，LEXI_LEGACY_BUILD 分别指向 old8、old9、old10，使用各自全新临时库和独立上下文。旧两脚本与基线无差异。新段核对两侧换句、正式错题、计划、排期、拼写、收藏、自评、在用与归档词书、原下载文件检查、断网队列和重放。与基线对比，lib/server、app/api 和 public 无差异，导出 1、进度 2 及 SW v5 保持不变。

|检查|实际结果|
|---|---|
|通用|npm test 189/189，跳过 0。lint、tsc --noEmit、生产构建 52/52、test:api、test:wordbooks、test:content、test:quality、test:ai 均成功。API 使用临时库及 56027，AI 只用本地注入响应。四专项单独重跑 C 7、D 7、A 7、B 11 均通过，包含于 189 项内|
|内容|三册 150 词、300 个语境、11 对候选。生成 /tmp/lexi-content-trial.m4xgxv/content-trial.html，扫描 1020 项产物未见修订材料进入站点。无真人意见或替换原题|
|恢复|NODE_ENV=production、隔离预览与回环 41984，新根 /tmp/lexi-restore-drill.ae0WOB 和 /tmp/lexi-restore-drill.c9rAzK 下各用 database。双合成账号核对、备份、恢复、重登录、导出、去重、损坏拒绝、再备份通过。源备份 267/265 ms，恢复核对 270/270 ms，恢复后备份 262/263 ms，整轮 1169/1165 ms。仅适用于本机合成库|
|旧 14 套 Chrome|content-expansion、content-quality、focus-practice、integration-v09、integration-v010、mobile-offline、offline-export、offline-study、pwa、study-framework、study-planner、study-reports、word-audio、word-collection 全通过|
|新增 4 套 Chrome|content-trial、export-check、spelling-review、integration-v011 全通过。双端联合重练修订号 8→9，离线重放、错账号隐藏、离页清理、导出一致性、320/390/1280 和键盘触摸通过|
|外壳|在无人使用的 final 中串行执行全部 tests/*-browser.mjs，LEXI_V4_PUBLIC 明确为上述 old9/public，legacyShell 为 true。真实等待、延后和同意更新，v4→v5 保留离线位置与两条待传。每套前后核对 sw.js、offline.html、offline-store.js、offline-study.js，final-proof/verified 记录 18×2×4 共 144 项一致|

复验时设置 LEXI_ISOLATED_PREVIEW=1、LEXI_DATA_DIR 为独立临时目录，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41985。浏览器变量按本轮提示词，TS 脚本与浏览器入口用 node --experimental-default-type=module --experimental-strip-types，content-trial 另传 --shots 输出目录。两次演练和升级另设如上独立目录。预览副本 show 已从同一提交单独归档并离线安装构建，尚待启动、验证和截图。最近轮数检查本地估计 33 次。

<a id="v011-final"></a>

## 0.11.0 总协调验收与预览 · 2026-12-13

**本机集成验收通过。** 基线 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`，分支 `codex/integration-v0.11`，工作树 `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study` 已挂接协调聊天。全部功能和测试固定在 `67b59f24d38ed9c8938991f15c368c0fc87fec80`，独立回归证据提交 `51cb96effbdcd18cc419234ddb33a76cd8ff3c91`。其后只做文档收尾。无暂缓分支。四聊天复核仍为 idle，分支头未漂移，原任务树干净，原临时根仍在。四个合并提交的双亲已与 Git 逐项复查，见[准确双亲及历史失败记录](#v011-wip)。

|纳入顺序|开发提交 → 合并提交|独立单测与专项|审查与验收决定|
|---|---|---|---|
|C · content-trial|064dd51 → 1f3b6cd|164/164，7/7|纳入独立盲测工具。11 对、22 个题面及选项核对，离线、乱序、双选、跳过、清空和三次匿名下载通过。没有站点入口或正式替题|
|D · restore-drill|f11a2f4 → c9236a5|164/164，7/7|纳入临时库演练和手册。验证全新目标、备份时点、双账号、已处理操作、损坏拒绝和二次备份。未连接正式服务|
|A · spelling-review|fd0f01e → db8ecdd|164/164，7/7|纳入按书、题量和四种最近结果重练。开关、同形词、归档、换号和 9 条离线重练操作通过。正式答题、每日目标与排期不变|
|B · export-check|727ac22 → 327547c|168/168，11/11|纳入本机只读检查。10 MiB、UTF-8、旧可选字段、错号隐藏、过期、迟到读取、清除及离页检查通过。无文件外发、写入或自动恢复|

C 和 A 自动合并。D 和 B 只有 HANDOFF 并列更新冲突，保留双方交接。D 与 A 预合并文档提交脚本失败，均在正式合并提交前补记。初版接入 a632fbc 漏同步报告和交接，821717e 补录。D 开发期间对 B 旧预览误发 SIGTERM 的影响无法追溯，B 后续曾重启并验收通过，原端口目前未监听。演练首次漏设生产环境变量被拒后已纠正。新升级用例早期用错旧版、沿用了 0.9 的换句假设、又误判了达到上限时的跳转。原结果文件曾误记一次通过，已明确作废。独立验收按退出码记录，所有版本断言保留，结果见[完整回归](#v011-regression)。依赖离线安装存在原有 ESLint peer 警告，未调整依赖版本，lint 通过。

另在 41986 独立回环服务，用非持久 macOS WKWebView 运行 tests/mobile-offline-webkit.swift。游客和模拟离线词书通过 320、390、844、1280 宽度及 24px 根字号、长词、焦点、数字键、待传和刷新续答。前后外壳各四项一致，测试服务已停，日志在 webkit/webkit.log。此项只模拟离线状态，不涵盖 Safari 或 WebKit 的 SW 更新。

### 体验入口和重启核对

- [0.11 首页](http://127.0.0.1:41985/app) · [拼写分组](http://127.0.0.1:41985/stats#spelling) · [检查导出](http://127.0.0.1:41985/account/check-export) · [周报](http://127.0.0.1:41985/reports)。仅本机，试用账号独立。工作树不承载此服务。
- 复验根 `/tmp/lexi-integration-v0.11.k5BSZq/accept.N7T92Q` 下 show 是同一功能提交的单独归档，独立 npm ci 和生产构建 `xWJXHMHxd61pB-ff9NQj9`。PID 39141，监听 127.0.0.1:41985。数据在 show-proof/database，日志在 show-proof/server.log，端口和 HTTP 记录在 show-proof/pid、show-proof/http。不要原地重建。若临时目录已失效，另开全新目录从上述固定功能提交归档，切勿回落到项目默认数据库。
- 重新启动前须核实原进程已停、端口空闲、目录归属、临时数据库和构建 ID，禁止按历史 PID 停进程。原副本完整时可在 show 内用 NODE_ENV=production、LEXI_ISOLATED_PREVIEW=1、LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41985、LEXI_DATA_DIR 为上述绝对路径下的 show-proof/database，运行 `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 41985`。启动后重新核对 HTTP、Chrome 与 PID。
- HTTP 核实 /、/app、/stats、/account/check-export、/reports、/wordbooks/starter/workplace、/offline.html、/sw.js 均为 200。Chrome 两轮使用独立虚构账号，按 API 生成 6 词演示历史，实际选择分组、第二语境、断网重练、核对待传 1 条、联网、下载和回读 JSON、清除、打开周报。无横向溢出、页面异常或 5xx。截图中的数据仅用于展示。首次断网截图滚过提示，在第二轮页首补拍。
- 原图在 capture.Um0Wpx 与 capture.XZvRJZ。交付 PNG 在集成树被忽略的 `data/preview-0110/`，共 9 张。home、spelling、report、export 为桌面，groups-390、retry-390、offline-390、pending-390、export-390 为手机尺寸。show-proof/screens.sha 核对通过。截图和临时库未进入 Git。

### 原现场与限制

主仓库 main 仍为 `469526557661466c4006920dcb68244b6ec96af3`，暂存为空，三项原文件与开工哈希一致。

|状态|路径|SHA-256|
|---|---|---|
|未暂存|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|未暂存|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|未跟踪|tests/integration-browser.mjs|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

原监听 3000、41932、41945、41961、41965 及开发树全部保留。未操作正式数据库、切换主站、合入 main、推送或发布。没有远程仓库或异地数据库备份，系统可能回收临时目录。最近检查本地估计 52 次，压缩完成标记 7 个，网关计数未知。下轮建议按 PLAN 并行拆为专项自选重练、同账号双文件对照、离线盲测汇总和离线准备检查。真实手机、Safari、人工审校、正式恢复、真实 AI 和部署均需另行安排。

<a id="v012-start"></a>

## 0.12.0 总协调开工 · 2026-12-14

聊天 01a26e6f-77a8-7b41-b5eb-a648272fe22c，代号 integration-v0.12，从 f858dcf5ae3f665b6edb8875230f775bf84041fb 新建并挂接 /Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study，分支 codex/integration-v0.12。临时根 /tmp/lexi-integration-v0.12.nSG5p2，LEXI_DATA_DIR 为其 database，两个 origin 均为 http://127.0.0.1:41995，LEXI_ISOLATED_PREVIEW=1。尚未启动协调服务。复用参考提交 6f804a7 的[本轮提示词](v0.12-prompts.md)。

四个聊天均 idle，逐一确认最后回复停写、任务报告和 HANDOFF。各树均在 /Users/lanmao/.codex/worktrees/任务代号/lexi-study，分支 codex/任务代号，工作区及暂存干净，无未完合并。第一次固定的四项 merge-base 均等于基线，原临时根下 database 和 SQLite 文件在场。A、B 的监听指向各自临时根 final。未接管开发进程。

|窗口|聊天|固定 HEAD|原根|原服务|
|---|---|---|---|---|
|A practice-recap|01a2740f-3607-7010-9ab2-b85538e9c720|66407c75a2c01f01c44b868411373646582c923d|/tmp/lexi-practice-recap.Vl7b9f|41991 / 57662|
|B export-compare|01a2740f-8382-72b0-b3a1-2e77e615db9e|b7e6636de85355968f74baa82c71d5291a23c18b|/tmp/lexi-export-compare.rVxlWT|41992 / 56795|
|C trial-summary|01a2740f-bdc6-7aa2-8dd7-1beed84d3576|f45cc2ba4235ec21ee361aad14aa86962e4da18b|/tmp/lexi-trial-summary.Qw6c9M|41993 已释放|
|D device-readiness|01a2740f-f9e5-7432-9c78-14cda8666e97|f5ea868daad53bdb44df78d4959ccbfbd011f576|/tmp/lexi-device-readiness.pM4DHe|41994 已释放|

主仓库 main 4695265，暂存为空，[三项原文件](#v011-final)的状态及 SHA-256 与上轮相符。保留 3000、41932、41945、41961、41965、41985 和 A、B 预览。临时根可能清理，Git 与备份仅在本机。第 8 个压缩完成标记后本地估计 7 次。
当前 WIP，未审查或验收。逐项独立导出、安装、测试并审查，再按 C、A、B、D 逐个决定纳入。关注错号信息、正式成绩隔离、外壳不变和旧队列。中断先按[接手段](v0.12-prompts.md#resume)核对聊天停写、原树 HEAD、索引、未完合并、临时根、日志和进程，再继续。不得接触正式库、原地重建预览、切站、合 main、推送、发布或删除工作树。

### 四项差异审阅与 C 独立复验

临时根 audit 下保留各自全量 diff 与历史。用基线分别核对文件、删除项、断言、失败处理及修改边界。C 10 个文件，重放旧种子的题序、选项和命中计数，拒绝异常或空答卷。按完整内容去重，不推断参与人数。隔离页在取消、清空及离页时作废异步读取。A 7 个文件，按原词书、已完成题号对应词条 ID 和最新可见目录重建，保留三种原快捷操作，二次点击保护与主动标记分开测试。B 8 个文件，单份模式仍默认，两个选择位独立作废迟到读取，账号身份与无警告计数双重限制，按右减左展示，不用到期数推测变动。D 9 个文件，既有词书扫描与检查分离，键缺失、锁定、过期和消息超时均有分支。离线不能即时感知服务器撤销，键名校验不能判断同键内容静默变化。各自只涉及授权范围，未修改原测试、站点协议或依赖。

已按要求独立安装，Next 16.5.1 已读布局、导航、Link、客户端组件与 CSS 指南。reviewC 在回环 42003 通用检查全过，197/197、专项 8/8、构建 52 页。两次真实 demo 导出与合成 review 分组、8 项拒绝、清空及迟到读取、零外发，content-trial、content-quality、trial-summary 及 24 项外壳核验通过。两次扫描 1020 / 1029 项，生成根 /tmp/lexi-content-trial.7LL1jk 和 /tmp/lexi-trial-summary.JHx142。C 保持文档入口。A、B、D 待复验。开工一次 zsh 变量后接冒号导致只读 git show 参数错误，已纠正重读。

### 0.12.0 独立验收结论 · 四项均可纳入

精确 SHA 见开工表。临时根下 reviewA、reviewB、reviewC、reviewD 依次对应 42001 至 42004，各自 site、database、ref、id、results、verified、server.log、各命令日志和截图。各自独立 git archive、npm ci --offline --no-audit --no-fund，独立生产构建、账号和 Chrome 上下文。单测无跳过，lint、52 页构建、tsc --noEmit、API、wordbooks、content、quality、模拟 AI 均成功。服务均已停。

|项|单测及内含专项|构建|Chrome 复验|
|---|---|---|---|
|C|197 / 8|WjhkT1bYHPHXrJ8Z76Py7|content-trial、content-quality、trial-summary。详见上节|
|A|193 / 4|1aFzwGL0_d30EpqfJXUJK|focus-practice、word-collection、integration-v010、integration-v011、practice-recap。同形词、零可练、连点、无语音和离线重练、撤销登录、归档、换号通过。正式进度、导出和队列不变，仅手动标记 8→10|
|B|196 / 7|SbxAEO0lddhVoRJEfVu5R|export-check、offline-export、integration-v011、export-compare。实下载 0→5、换序、取消、异步读取、错误输入、过期、换号和断网对照，重连后 5→6。无附带上传|
|D|195 / 6|ytZoewqbx8PjxVbdpc0_b|mobile-offline、offline-study、offline-export、integration-v011、pwa、device-readiness。弱网延迟回执时仍待传 1，单次补传。无 SW、静默缺键、过期和换号未泄露原计数。另测 macOS WKWebView 原离线脚本|

逐套前后核对四项外壳，A 40、B 32、C 24、D 48 加 WKWebView 8 项一致。真实 v4 取自 old9/site/public。320、390、1280、键盘与触控使用 Chrome 桌面模拟。原任务历史失败已按各自报告核对，包括 A 连点、C 构建路径误报、D 静默缺键。开发聊天和提交复核未变，主目录仍一致。下一步依次 C、A、B、D。

### 0.12 纳入 C · trial-summary

双亲 0d005de24fd47c2e2a50407500eecd697acbb95b 和 f45cc2ba4235ec21ee361aad14aa86962e4da18b。自动合并，无冲突。非交接变更逐文件比对 Git blob。基于合并索引树 18a9dee11651ed4d09f20581694cbf79038bdc29 在 mergeC 独立归档复验，端口 42007。通用检查、197/197 单测、专项、52/52 页和 content-trial content-quality trial-summary 全过。外壳核验 24 项。服务已按子进程停止。下一步为A 自选重练。

### 0.12 纳入 A · practice-recap

首次合并态 mergeA 的 Python 导入将 /tmp 解析为 /private/tmp，focus-practice 的原路径断言在启动前拒绝。保留失败日志，明确指定原 /tmp 字符串，断言不变，复用未完合并重新归档。双亲 a9800027d0305e8f59632c1f1de12b4c5d1d92a1 和 66407c75a2c01f01c44b868411373646582c923d。仅 HANDOFF.md 末尾追加冲突，核实索引三方与基线后，保留协调历史和两边全部记录。非交接变更逐文件比对 Git blob。基于合并索引树 f312182351d20c89dc81f32c3f473e4e6773a78e 在 rerunA 独立归档复验，端口 42005。通用检查、201/201 单测、专项、52/52 页和 focus-practice word-collection integration-v010 integration-v011 practice-recap 全过。外壳核验 40 项。服务已按子进程停止。下一步为B 导出对照。

### 0.12 纳入 B · export-compare

双亲 d11b31f1f382147567755f8624647e7593c926df 和 b7e6636de85355968f74baa82c71d5291a23c18b。仅 HANDOFF.md 末尾追加冲突，核实索引三方与基线后，保留协调历史和两边全部记录。非交接变更逐文件比对 Git blob。基于合并索引树 4435837a5eeb4c240c4a8fbe058570e21dba0e69 在 mergeB 独立归档复验，端口 42006。通用检查、208/208 单测、专项、52/52 页和 export-check offline-export integration-v011 export-compare 全过。外壳核验 32 项。服务已按子进程停止。下一步为D 离线检查。

### 0.12 纳入 D · device-readiness

双亲 02b1642f41022aa145ec3782a462e9592fa481a9 和 f5ea868daad53bdb44df78d4959ccbfbd011f576。仅 HANDOFF.md 末尾追加冲突，核实索引三方与基线后，保留协调历史和两边全部记录。非交接变更逐文件比对 Git blob。基于合并索引树 80ac8f6153c89285a8a3dc4ccd60c0ae0e7b1898 在 mergeD 独立归档复验，端口 42008。通用检查、214/214 单测、专项、52/52 页和 mobile-offline offline-study offline-export integration-v011 pwa device-readiness 全过。外壳核验 56 项。服务已按子进程停止。下一步为公共入口、版本和两项联合测试。

### 0.12.0 公共接入与升级、联合初测

C a980002、A d11b31f、B 02b1642、D cfb282e 双亲核对通过。工作树中首页加离线与文件对照，桌面侧栏补离线准备，手机保留六项底栏和五项更多。稳定加载阶段的离线锚点，新增账号、专项和正式学习结果说明。包与锁文件根版本 0.12.0，依赖未变。编辑脚本发现两个 finish-actions 容器后中止，定位正式结果区再执行。未改旧测试。两项新脚本和公共入口已写入。

smoke1 索引 fb74dc1e3a0f77422e0e562a6f6990361381b921 独立归档安装，42012 构建、lint、类型检查、integration-v010 / v011 / v012 通过。0.11→0.12 在 /tmp/lexi-upgrade-012.6norjH 和 55836 通过。实下载旧文件与新文件比对，旧离线词书可见，两个跨版本操作 9→11 且重放不变。联合初测 320/390/1280、双端换号、断网听音重练和键盘回退、离线重新答题、刷新位置和补传 5→6。下一步从本提交独立归档复验。

<a id="v012-regression"></a>

### 0.12.0 功能提交的完整独立回归 · 通用、内容、恢复和升级

功能提交 3f1bc338c0d55898929ca4e039539cea3b6ce1d6。/tmp/lexi-integration-v0.12.nSG5p2 下 check.py、finish.py、again.py 为本次执行脚本，原始 results 逐步保留退出状态。勿在原地重跑或覆盖日志。Node 22.24.0、npm 10.9.9、Next 16.5.1。final/site 从功能提交单独归档及离线安装，构建 s9gSu-M8AUwESw_DzG4Iq。final/database、127.0.0.1:41995、独立会话与双 origin。通用 214/214，失败及跳过 0，专项 A 4、B 7、C 8、D 6 和上轮四项均单独复跑，已包含在总数中。lint、52/52 生产页、tsc、API 56273、词库、内容、质量、模拟 AI 成功。仅本地注入，未调用真实模型。npm ci 原 ESLint peer 提示未改依赖。

三册 150 词 300 语境，旧专项另覆盖原 100 条补句。11 对候选未替换。使用 /tmp/lexi-content-trial.S4ZIys 和 /tmp/lexi-trial-summary.zkhpfZ 生成独立 HTML，双扫描 1020 及 1029 项，未检出候选或汇总工具标记。两个新根 /tmp/lexi-restore-drill.XynVMC 和 /tmp/lexi-restore-drill.f8mw3M 各自 database，production，隔离 41984，仅子进程覆盖环境。双合成账号在线备份、恢复、重登录、修订与导出、损坏拒绝、去重、再备份成功，整轮 1168/1160 ms。详见 final/restore{1,2}.log。未碰正式数据。

|目标|LEXI_LEGACY_BUILD 在本根下的相对路径|旧提交与构建|结果和临时库|
|---|---|---|---|
|0.9|old8/site|eb807bfc03f4e55b628eebdfedbae180add282a8 · Q4Sp7ZrffIGNrsm2GbFCt|1 已存和 1 待传去重，/tmp/lexi-upgrade-09.GpuzMW，56338|
|0.10|old9/site|e51d8eb583ccb77ba6390f00889b4b0f1a35e996 · EHsiLKJytKxHOzCu0Tr4c|7→9，/tmp/lexi-upgrade-010.AeNDwA，56377|
|0.11|old10/site|85511c9620d9dae5a38ae8c0109ec16538c33c7f · QVaBz6xKxC54oq3eaWf3_|9→11，/tmp/lexi-upgrade-011.MQsJ6t，56633|
|0.12|old11/site|f858dcf5ae3f665b6edb8875230f775bf84041fb · qAV7gPH1UTZoGuTlt7gy9|9→11，/tmp/lexi-upgrade-012.xE6AV6，56679|

每版均从准确归档独立离线安装、生产构建。在各目标版本中执行原 upgrade-v09、v010、v011 与新 v012，逐份核对脚本。旧 v011 首次在 /tmp/lexi-upgrade-011.q9TBr1 和 56426 于第 137 行失败，恢复网络后的初始快照已经含两条排队操作。保留 final/upgrade11.log 和 FAIL 项，原版原断言新库复跑通过，见 upgrade11-retry.log。只读 SQLite 复核首次库、复跑库和新升级库的修订与唯一操作数量均为 11，allocate 答题与收藏各 1，quick_check 正常，见 final/queue-audit。与补传时序有关的可能性存在，触发条件未定。新段验证历史、归档、计划、排期、错题、收藏、自评、拼写、旧文件与新下载对照及离线词书，重放后进度不变。原 tests 文件逐个比较一致，public、lib/server 和 app/api 无差异。

<a id="v012-final"></a>

## 0.12.0 本机集成验收 · 2026-12-14

**四任务均已纳入，无暂缓。** 本机 Chrome 验收通过，最终构建原生 WKWebView 的正常可见窗口复测仍待解锁。分支 codex/integration-v0.12，目录 /Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study，聊天与四任务原现场见[开工表](#v012-start)。0.11.0 验收基线 f858dcf5ae3f665b6edb8875230f775bf84041fb，功能及测试 3f1bc338c0d55898929ca4e039539cea3b6ce1d6，升级记录 c8309be，此后只改文档。验收提交号可用 git log --first-parent --grep='close 0.12 local acceptance' -1 --format=%H 获取。

|合并|第一亲本|第二亲本（核对过的任务提交）|
|---|---|---|
|C a9800027d0305e8f59632c1f1de12b4c5d1d92a1|0d005de24fd47c2e2a50407500eecd697acbb95b|f45cc2ba4235ec21ee361aad14aa86962e4da18b|
|A d11b31f1f382147567755f8624647e7593c926df|a9800027d0305e8f59632c1f1de12b4c5d1d92a1|66407c75a2c01f01c44b868411373646582c923d|
|B 02b1642f41022aa145ec3782a462e9592fa481a9|d11b31f1f382147567755f8624647e7593c926df|b7e6636de85355968f74baa82c71d5291a23c18b|
|D cfb282e80d3c120aae59b82919793135216b4c53|02b1642f41022aa145ec3782a462e9592fa481a9|f5ea868daad53bdb44df78d4959ccbfbd011f576|

C 自动合并。A、B、D 仅交接末尾冲突，双方记录均保留。审查、各阶段单测、失败及复跑见前文。四开发聊天最后仍 idle，HEAD 未变。主目录 main 469526557661466c4006920dcb68244b6ec96af3 暂存为空，三项原文件 SHA-256 与[上轮](#v011-final)相同，详见临时根 main.sha。保留旧版及各开发树，原 3000、41932、41945、41961、41965、41985、41991、41992 仍监听。没有访问正式库、改主站、合 main、推送或发布。

### 最终浏览器结果

- [独立检查与升级](#v012-regression)之后，在 final/site 用 LEXI_V4_PUBLIC=/tmp/lexi-integration-v0.12.nSG5p2/old9/site/public 和提示词指定的 Chrome 与 Playwright，依次运行原 18 套 content-expansion、content-quality、content-trial、export-check、focus-practice、integration-v010、integration-v011、integration-v09、mobile-offline、offline-export、offline-study、pwa、spelling-review、study-framework、study-planner、study-reports、word-audio、word-collection，再运行 practice-recap、export-compare、trial-summary、device-readiness、integration-v012。23/23 Chrome 159.0.8154.59 全通过。各套前后 sw.js、offline.html、offline-store.js、offline-study.js 逐项比对，共 184 项一致。PWA 实测 legacyShell true，v4→v5 延后与主动更新保留位置和两条待传答案。
- 新联合测试覆盖正式记录、勾选重练、听音回退、断网重开与刷新续答、设备检查、补传和去重 5→6、两次真实下载、双端对照与跨标签换号。原有收藏、自评、拼写、计划和排期测试保留。C 真实演示导出 2 次，合成审阅、拒绝 8 类坏文件、迟到读取、清空、下载回读通过，无联网或持久化。证据在 final/results、verified、各套同名日志及 /tmp/lexi-trial-summary.zkhpfZ/browser-1wQbj9。只在文档给出[离线汇总](../trial-summary.md)入口。
- D 独立和合并态均用原生 macOS WKWebView 原脚本通过。最终功能副本运行原脚本及独立端口重试，/wordbooks 在 hidden 状态停在加载提示。提高可见度、短时保持唤醒仍失败，系统报告锁屏。额外封装初次试图预检已被展示服务占用的端口，已改用 42017 等独立端口，未影响预览。最后仅在临时 frames.swift 为隐藏文档用 16ms 定时器提供动画帧，所有原断言保留，42024 通过游客、320/390/844/1280、24px 字号、长词、焦点、按键、暂存与刷新续答。见 final/webkit.log、wk-*.log。此项限定为模拟帧调度下的原生引擎复验。解锁后可在独立端口对 final/site 用 tests/mobile-offline-webkit.swift 原样再跑。未验真实手机、Safari 或系统安装。

### 独立预览和接手

- 仅限本机 [学习首页](http://127.0.0.1:41995/app)、[自选练习](http://127.0.0.1:41995/practice?scope=all)、[双文件对照](http://127.0.0.1:41995/account/check-export)、[设备检查](http://127.0.0.1:41995/wordbooks#offline)。另行归档构建在 /tmp/lexi-integration-v0.12.nSG5p2/show/site，构建 ID Cv8gnaAF00QbTJZUiFyzO。构建预检端口 42015，运行时两个 origin 均为 http://127.0.0.1:41995。PID 77164 的 cwd、监听和打开文件已核对，库在 /tmp/lexi-integration-v0.12.nSG5p2/database。show/live.pid、live.log、http-verified、capture.log、capture、screens.sha 保留。原回归临时服务均停。
- 首次 HTTP 检查循环误用 zsh 的 path 变量影响 curl 查找，改用 endpoint 与绝对命令重测。首页、/app、/practice?scope=all、/account/check-export、/wordbooks、/stats、/reports、/offline.html、/sw.js 均 200。展示服务再独立跑通 integration-v012，临时账号及模拟数据，截图 9 张在本树忽略目录 data/preview-0120，含桌面及手机尺寸，核对哈希。预览禁止原地构建。若重启，先核对原进程已停、目录、ID、端口和独立数据库。使用 NODE_ENV=production、LEXI_ISOLATED_PREVIEW=1、上述双 origin 和 LEXI_DATA_DIR 的绝对路径，在 show/site 运行 node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 41995。若临时文件已失效，重新独立导出并建临时库。
- 保存仅在本机，临时根可能被回收。后续先用[真机清单](../device-readiness.md)与独立人工审校验证。没有组织真人审阅、替换题目、真实 AI、正式库恢复或异地备份。下一步基于验收提交准备并行建议，用户自行开窗。本地估计 72 次，8 个已确认压缩标记，网关计数未知。

首次写入交接时脚本文本编码失败，已重新写入并检查 UTF-8。

<a id="v013-start"></a>

## 0.13.0 · 2026-12-14 · integration-v0.13 开工

聊天 01a27478-4392-7f32-a888-baf50bccdd0e，已新建并挂接 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study，分支 codex/integration-v0.13，从 fc1a4f97e0a3a66d369a71d769f63f03d7c88787 开始。参考树 d30f61c 的[六段原任务](v0.13-prompts.md)及并行说明已带入。独立根 /tmp/lexi-integration-v0.13.4ad741，展示库 database，双 origin 设 http://127.0.0.1:42035，LEXI_ISOLATED_PREVIEW=1。开工未启服务。Node 22.24.0，npm 10.9.9。只用隔离库及模拟 AI。

四个最终答复均明确停写，D 原聊天 01a27541-8231-7f53-a0d4-3b8e2c15fbbd 中断，取接替窗口结论。核对任务报告、HANDOFF、各自 /Users/lanmao/.codex/worktrees/代号/lexi-study 和 codex/代号，分支提交与聊天一致，共同基线已查，无未提交、未跟踪或未完合并，临时 database 下 SQLite 与 WAL 均保留。42031–42035 空闲，保留开工时看到的 3000、41961 和其余现场。

|窗口与报告|交付 HEAD|停写聊天|开发临时根|
|---|---|---|---|
|A [collection-filter](collection-filter.md)|997dec4c7fbff5c9ca2a19f33f446f4e62aa128b|01a27541-2876-76c0-8d88-efc2ebaec7ca|/tmp/lexi-collection-filter.gR1uUG|
|B [report-overlap](report-overlap.md)|2910a000ebdebc76b3396b16ebfdbc0662500ea0|01a27541-439f-7f23-bb2b-33afc9d52e1f|/tmp/lexi-report-overlap.xHI0Pn|
|C [review-packet](review-packet.md)|ee89c574a1b78bec97831f3f403c269077d5867d|01a27541-60ce-7f70-975a-56d68374eb32|/tmp/lexi-review-packet.hzwwNg|
|D [queue-observer](queue-observer.md)|4d034b291e53fc18fa4956b12723089a0ce104ac|01a2755f-39e8-7d31-8bae-ff229feb2dcf|/tmp/lexi-queue-observer.dDnMpu|

主目录 main 4695265 只读，原有两项修改、一项未跟踪，索引为空。核验清单 main.sha 如下。

```text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
```

先审四个准确提交并独立复验，再按 C、A、B、D 逐项核对合并态。重点查只读、换号、离线回执、跨周、打印和升级时序。未验阶段均为 WIP。中断先核对状态、索引、MERGE_HEAD、日志和子进程，保留所有现场。

<a id="v013-review"></a>

### 独立审阅与复验

完整 diff 保存在临时根 A.diff 至 D.diff。无越界文件、原测试改动、额外依赖、数据库协议或外壳变更。四个任务各自从上表精确 HEAD 归档到 review字母/site，独立 database、账号、端口、浏览器与截图。开工本树离线安装成功，四份归档也均离线安装，沿用原 ESLint peer 提示。各自 npm test 零失败零跳过、专项单测、lint、生产构建 52/52、tsc --noEmit、API、词书、内容、质量和本地模拟 AI 全部通过。review.log、各目录 results、verified 和逐项 .log 为本轮新证据。独立阶段 LEXI_V4_PUBLIC 来自 old9/site/public（e51d8eb583ccb77ba6390f00889b4b0f1a35e996），四份外壳每套前后对照基线。

|任务|独立端口及构建|单测（含专项）|实际串行 Chrome 顺序|外壳核对|
|---|---|---|---|---|
|C|42063 utik3fl3TCCSBY3f_3_Hs|223（9）|content-quality、content-trial、trial-summary、review-packet|32|
|A|42061 nrF_B35T9trbYTGVCmWiG|219（5）|word-collection、focus-practice、practice-recap、integration-v012、collection-filter|40|
|B|42062 qumIMIVMJlxpUcSAwUZWp|219（5）|study-reports、study-planner、integration-v010、integration-v012、report-overlap|40|
|D|42064 CVIt59kXu0pJz_HoLQk3Y|221（7）|device-readiness、mobile-offline、offline-study、offline-export、integration-v012、pwa、queue-observer|56|

- C 校验 128 KiB、UTF-8、摘要与封闭字段、两组各 11 对两轮的计数守恒、交叉分配和重复键。展示端只保留审阅计数，换文件或离页取消异步读取。独立工具根见 reviewC/toolpaths。实走演示导出、汇总和合成审阅，异常文件、清空、隐私及构建隔离均通过。额外逐页核对三份各 6 页 A4 的边距、题号及人工判断/备注同页，见 print.log。仅文档入口，无真实审校结论。
- A 同一筛选集合先按 ID 验证再抽题，分页不截断，失效词书不扩大范围。复用专项会话，换号、离页及新增干扰词书后归档会清理。本机实测同形、100 题上限、无语音、弱网及双标签。回合不写进度，显式收藏和自评正常保存。保守清理会在无关在用词书减少时结束本轮。
- B 依周报日期上限用本地日历枚举，按 ID 取三组，详情关闭预取。跨年、闰日、时区、缺失日期、归档、键盘展开焦点、无新增请求及换号均验证。断网的一条记录只补传一次，无法推断历史正确率。
- D 用准备区现有快照验键与元数据，展开时复核归属与键集，数量冲突或回执未确认时明示未知。操作正文只查必要字段是否存在，明细不查词书内容。实测双账号双标签、迟到回执、拒读、坏键、重复上线、过期、布局、展开前后存储和服务端不变。离线时异端变化要等本机感知。

通过后决定四项均进入集成，无暂缓。以下合并只在协调分支进行，每步从暂存树独立导出，复验通用和该项全部专项后才提交。

### 合并 C · review-packet

第一亲本 d47e3e7e2086f4e7519382c0db0a319461006152，第二亲本 ee89c574a1b78bec97831f3f403c269077d5867d。自动合并，未冲突。逐项比对暂存文件与交付，复验树 5e950595aa68b31ba8163370055938caa4cbec05，mergeC/site，端口 42073，构建 94WhYkyOrfnCmFCE87OQe。通用九项通过，单测 223/223，专项和 content-quality content-trial trial-summary review-packet 通过。主目录哈希一致。

### 合并 A · collection-filter

第一亲本 2ba38c34d4aaa22632ae907b92774a137e9dc9ac，第二亲本 997dec4c7fbff5c9ca2a19f33f446f4e62aa128b。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 0fbe14a8aa929430b26f9a11c08b838663b87a47，mergeA/site，端口 42071，构建 DgZ0PNRiYrDPhqhoAkPv6。通用九项通过，单测 228/228，专项和 word-collection focus-practice practice-recap integration-v012 collection-filter 通过。主目录哈希一致。

### 合并 B · report-overlap

第一亲本 c501a9f5c935c8446cc07a8997846f27d7965212，第二亲本 2910a000ebdebc76b3396b16ebfdbc0662500ea0。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 d7e32a390cfda004c41c800855dc14ecf089e91e，mergeB/site，端口 42072，构建 5PIHYxTHE5WnxUybHZgYe。通用九项通过，单测 233/233，专项和 study-reports study-planner integration-v010 integration-v012 report-overlap 通过。主目录哈希一致。

### 合并 D · queue-observer

第一亲本 42a0c4c1521e7d71f915efb24a53ff1008422e7e，第二亲本 4d034b291e53fc18fa4956b12723089a0ce104ac。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 b421d1c8dacec8e57aeceab70c92fd327d269886，mergeD/site，端口 42074，构建 9EQGUMdwTPJm6Zg1SZXnt。通用九项通过，单测 240/240，专项和 device-readiness mobile-offline offline-study offline-export integration-v012 pwa queue-observer 通过。主目录哈希一致。

<a id="v013-feature"></a>

### 公共入口、版本和跨模块初验

核对四次合并的两个亲本及开发分支，未改原测试。阅读 Next 随包导航与 CSS 指南。落地页增加三个学习入口，学习首页、桌面提示与移动端更多菜单沿用原链接，增加用途说明。统计、结课、报告建议及账号导出区可返回对应流程。C 继续独立。应用包、锁文件顶层和 packages[""] 同为 0.13.0，未替换依赖中的引擎范围。

初验使用 smokesite/site（暂存应用树 e4fdab2fc801cb2ea98dfb032a7e2b3501c27bce，42076），把新脚本单独放入此临时副本。integration-v013-browser 实测两端、两标签、两账号，筛选返回、三组词条、断网两类操作、补传与重放、两份实下载对照修订 6→8、换号拒绝均首跑成功。320/390/1280、键盘触控与 7 张截图见 smokesite/joint-1。

upgrade-v013 从固定 0.12 构建 IbRAOCmdkyAOP1_ZuHV9E 的旧账号生成词书、归档、计划、拼写、收藏与实下载，再准备离线书、断网答题和收藏。两服务关闭时只读核对本脚本新建的 SQLite 快照，联网前再核对服务端。新版本补传、重放、对照下载与停服后逐 ID 查账均通过，9→11，/tmp/lexi-upgrade-013.R2WCGR，63573。初验结论不代替从本提交重新导出的整套验收。

<a id="v013-regression"></a>

### 从功能提交重新导出的完整验收

功能与测试 46f37cc59f579b9d324879fe61b0b10f2304d241。临时根 /tmp/lexi-integration-v0.13.4ad741 的 check.py、finalbuild.py、regression.py 和日志为实际现场。勿在原地重复构建。按下表逐个 git archive，独立 npm ci --offline --no-audit --no-fund 和生产构建。final/site 端口 42036，final/database。npm test 240/240，跳过与失败 0，单独运行 A/B/C/D 及 content-quality、content-trial、trial-summary、restore-drill（均包含在 240 中）。npm run lint、npm run build 52/52、node node_modules/typescript/bin/tsc --noEmit、test:api 49603、test:wordbooks、test:content、test:quality 和仅本地注入的 test:ai 均通过。三册 150 词、300 条语境，11 对待审材料未替换。临时工具目录见 final/toolpaths，三种构建隔离扫描 1026、1035、1035 项通过。

|版本与归档|提交|构建 ID|
|---|---|---|
|0.8 history8|eb807bfc03f4e55b628eebdfedbae180add282a8|pwQjITSZ-Rn04-JSlPzi8|
|0.9 history9|e51d8eb583ccb77ba6390f00889b4b0f1a35e996|QY8R7HC10klS1zNxHMvi7|
|0.10 history10|85511c9620d9dae5a38ae8c0109ec16538c33c7f|hRWpE91Mff4LWeqKY0NVz|
|0.11 history11|f858dcf5ae3f665b6edb8875230f775bf84041fb|xgzAgQEOv9ygJkP4ptGAa|
|0.12 history12|fc1a4f97e0a3a66d369a71d769f63f03d7c88787|C7ebCXsn9WLFpIWcsehJ8|
|0.13 final|46f37cc59f579b9d324879fe61b0b10f2304d241|c060xxWHmllinKscZYs5Q|

每段单独子进程从目标归档运行 tests/upgrade-v0版本.mjs，显式 LEXI_LEGACY_BUILD 为上一行归档的 site 绝对路径。逐一与最终归档比对脚本字节，旧断言原样保留。五段均首跑通过，本轮未触发历史回执竞速。日志 final/upgrade9.log 至 upgrade13.log。

|真实版本升级|本段隔离数据库根|回环端口|实测|
|---|---|---|---|
|0.8 → 0.9|/tmp/lexi-upgrade-09.1K7YvK|49990|保留已答题与排期，补传一项并去重|
|0.9 → 0.10|/tmp/lexi-upgrade-010.Cxph24|50039|7→9，实测新增语境|
|0.10 → 0.11|/tmp/lexi-upgrade-011.ftzouM|50082|9→11，实下载、双语境|
|0.11 → 0.12|/tmp/lexi-upgrade-012.hTE7pw|50136|9→11，同账号两文件与设备|
|0.12 → 0.13|/tmp/lexi-upgrade-013.F5MBPE|50187|9→11，断网初始快照、两类操作重放、停服查账|

恢复脚本 scripts/verify-restore-drill.mts 独立 production 子进程两次均使用 41984，根分别 /tmp/lexi-restore-drill.gL9FVR 与 /tmp/lexi-restore-drill.0ZPMJy 下的 database。两次合成账号、在线备份、独立恢复、登录、导出、排期、归档、去重、拒绝损坏、再备份通过，整轮 1213、1202 ms。未操作正式数据库，无实际用户数据恢复或异地备份结论。

<a id="v013-browser"></a>

### 合并双亲及完整浏览器验收

|顺序|合并|第一亲本|经复验的第二亲本|
|---|---|---|---|
|C|2ba38c34d4aaa22632ae907b92774a137e9dc9ac|d47e3e7e2086f4e7519382c0db0a319461006152|ee89c574a1b78bec97831f3f403c269077d5867d|
|A|c501a9f5c935c8446cc07a8997846f27d7965212|2ba38c34d4aaa22632ae907b92774a137e9dc9ac|997dec4c7fbff5c9ca2a19f33f446f4e62aa128b|
|B|42a0c4c1521e7d71f915efb24a53ff1008422e7e|c501a9f5c935c8446cc07a8997846f27d7965212|2910a000ebdebc76b3396b16ebfdbc0662500ea0|
|D|25e5e43b464df534524e43c9cf18ad00c116f7a5|42a0c4c1521e7d71f915efb24a53ff1008422e7e|4d034b291e53fc18fa4956b12723089a0ce104ac|

四次合并脚本 merge.py，证据 merges.log。review 与 merge 目录分别为各任务复验与每次暂存树复验，所有结果均已保留。最终归档逐文件比对基线 tests/ 通过。以下按执行顺序列出 28 套 Chrome 159.0.8154.59，各自独立上下文，全部首跑退出 0。旧 23 套在先，新增 5 套在后。final/results 与各同名 .log、截图目录为证。

1. content-expansion、content-quality、content-trial、device-readiness、export-check、export-compare、focus-practice、integration-v010。
2. integration-v011、integration-v012、integration-v09、mobile-offline、offline-export、offline-study、practice-recap、pwa。
3. spelling-review、study-framework、study-planner、study-reports、trial-summary、word-audio、word-collection。
4. collection-filter、report-overlap、review-packet、queue-observer、integration-v013。

final/verified 前 224 行逐套按顺序重算四文件 SHA-256，全部一致，之后为原生复验独立记录。LEXI_V4_PUBLIC 为 history9/site/public，PWA 真实旧壳升级、保留副本与待传、延后更新、原位置续练和缓存边界通过。D 的 20 个操作区间无额外副作用，联合测试保留三组词条、断网两类补传、去重及跨账号拒绝。三个工具在 /tmp/lexi-content-trial.ZX6UUI、/tmp/lexi-trial-summary.XzMSaj、/tmp/lexi-review-packet.8qUasb。离线演示导出与合成审阅、三类扫描、A4 三份共 18 页和页边距、题号与人工判断同页检查通过，见 final/review-packet.log、print.log。未做真人盲测或实体打印。

### WKWebView 检查边界

regression.py 已完成 28 套后，额外系统状态查询把字典当数组读取导致 KeyError。随后 native.py 单独读取正确字段并编译仓库原版 Swift，42036 初跑时系统在控制台且锁屏，WebKit 报 hidden、complete、无页面 JS 错误，游客页停在打开学习空间并超时。native.log、final/webkit.log 与失败行保留。重新归档的 draw（42037）仅触发原生绘制也未使页面可见。

在临时 draw/fixture.swift 中仅让测试窗口向 WebKit 报告可见并记录 visibility，所有原断言保留，未改变系统锁屏、应用、仓库原脚本、JS 帧调度或进度。原生引擎在 draw 构建和 final 原构建独立回环 42038 各自通过，见 offscreen.log、limited.log 和 final/webkit-surface.log。覆盖游客、长词和语境、320/390/844/1280、24px、键盘、焦点、暂存与刷新续答。此为强制测试窗口可见下的有限检查，原样脚本解锁复验结果另记。不能据此推断 Safari、真实手机或 WebKit Service Worker 已验收。

### 独立 0.13 展示

单独 git archive 46f37cc 至 show/site，离线安装，构建 zFPOx4NM76g-Mva0AeqsN。仅 127.0.0.1:42035，PID 35842，双 origin 同址，LEXI_ISOLATED_PREVIEW=1，实际库 /tmp/lexi-integration-v0.13.4ad741/database。show/http.log 的 /、/app、/reports、/collection、/wordbooks、/account/check-export 均 200。原样再跑 integration-v013-browser 通过，生成 7 张演示数据截图。展示期间不重建，不在此服务运行修改外壳的测试。临时根可能被系统清理。

<a id="v013-final"></a>

## 0.13.0 本机验收与交付 · 2026-12-14

四项均纳入，无暂缓。协调在 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study 的 codex/integration-v0.13 从 fc1a4f97e0a3a66d369a71d769f63f03d7c88787 开始。功能与测试提交 46f37cc59f579b9d324879fe61b0b10f2304d241。首份验收记录保留锁屏限制。解锁后复验通过，最终基线用 git log --first-parent --grep="confirm unlocked 0.13 acceptance" -1 --format=%H 查询。所有后续提示词仅写文档。

[四个停写聊天、任务根和主目录哈希](#v013-start) · [逐项复验](#v013-review) · [功能与初验](#v013-feature) · [五段升级、通用和双恢复](#v013-regression) · [合并双亲、完整浏览器与展示服务](#v013-browser)。仅协调树有合并提交。四次合并态单测分别为 223、228、233、240；A、B、D 只有 HANDOFF 追加冲突，双方原文均已核对保留。

最终构建 240/240、52/52、28 套串行 Chrome、224 项 Chrome 外壳哈希、三工具生成与隔离、五段实升、两次合成恢复均通过。原版 Swift 初跑时锁屏超时，保持锁屏期间已用临时可见窗口完成同一原生引擎的有限复验。解锁后原版复测通过，见[解锁复验](#v013-unlocked)。无手机实机、Safari、真人内容审校、实体打印、真实 AI、正式恢复、异地备份或线上验证结论。保持代码、临时库、验收证据与主目录三项原文件分开。复验 PID 见各临时子目录 *.pid，均已结束，仅保留 show/server.pid 35842（42035）。旧 3000 和 41961 保持原样。未操作正式库、切站、合 main、推送、发布或移除工作树。

当前 [首页](http://127.0.0.1:42035/app) · [生词本](http://127.0.0.1:42035/collection) · [周报](http://127.0.0.1:42035/reports) · [离线准备](http://127.0.0.1:42035/wordbooks#offline)。本地展示库只用合成账号。真实浏览器截图在本树 data/preview-0130，原图保留在 /tmp/lexi-integration-v0.13.4ad741/show/shots-integration-v013。独立清单从[文档](../review-packet.md)进入，离线文件不进入站点。下一步先做真人盲测和手机连续学习验证，另备下一轮可复制提示词。

### 首次交接记录（原生解锁复验前）

本机验收初始记录 d3fc49ef9f81ae272b03d3ef33424b04c94e8403。仅文档后续，下一轮[提示词](v0.14-prompts.md)位于 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study/docs/parallel/v0.14-prompts.md。用户自行开窗，四项为 mistake-filter、due-breakdown、example-review、import-overlap。总协调 integration-v0.14 只在四份明确停写后审阅。中断复用原工作树。没有启动任何下一轮任务。

Chrome 断网验证本树 data/parallel-014/index.html，在 320、390、1280 宽度无横向溢出。模拟剪贴板五项任务和五个代号接替文本逐一匹配六段原文与十份 txt，拒绝权限时自动展开选中全文。看 copy-test.log。该复制页、预览截图与构建都是本地生成物，不随 Git 归档，完整文字在仓库 Markdown。收尾核对主目录三项原 SHA-256、四个开发头与验收祖先，展示实际目录和回环监听。原生检查两轮等候桌面仍锁屏，未保留等待进程。原版解锁后可从 46f37cc 归档再跑 tests/mobile-offline-webkit.swift，仍须独立端口和库。

协调停止开发写入。保留 42035 预览及所有已有工作树、分支、失败日志和临时数据。

<a id="v013-unlocked"></a>

### 解锁后完整验收 · 2026-12-14

收尾复查发现桌面已解锁。复用 final/site 原生产构建 c060xxWHmllinKscZYs5Q 与原版 tests/mobile-offline-webkit.swift 编译得到的 final/wk，端口 42036。确认 Swift 源文件与 0.12 基线及最终归档逐字节相同。没有临时窗口改动、动画帧替代或测试断言变更。重试前、运行时和退出后都为控制台会话且未锁屏。首轮锁屏失败仍保留，最终原版复测退出 0。

证据为 native-unlocked.log、final/webkit-1797304901.log、final/results 与 final/verified。原生游客词书、长词和长句、320/390/844/1280、24px 字号、键盘 1、焦点、待传与刷新续答全部通过。原脚本仅对本地合成练习模拟断网，不包含 Safari、手机系统安装或 WebKit 的真实断网服务工作线程验证。测试服务随脚本结束，42035 展示保留。

本提交为最终完整验收基线，替代解锁前 d3fc49e 的临时交接基线。此前提示词材料在下一文档提交统一切换，未启动下一轮任务。

<a id="v014-start"></a>

## 0.14.0 · integration-v0.14 · 2026-12-14 洛杉矶

协调聊天 01a27478-4392-7f32-a888-baf50bccdd0e。全新工作树 /Users/lanmao/.codex/worktrees/integration-v0.14/lexi-study 已挂接，codex/integration-v0.14，固定验收基线 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4，初始无任何修改或未完合并。参考树 135365be0d547dbe39737bbf1f0817a16e162799 的[六段提示词](v0.14-prompts.md)及[并行入口](../PARALLEL.md)已带入，修正基线后文档指向。开工轮数本地记录估计 2，复查 8。唯一协调窗口，无委派。

临时根 /tmp/lexi-integration-v0.14.7UuWfB，展示库在 database。双 origin 均为 http://127.0.0.1:42105，LEXI_ISOLATED_PREVIEW=1。启动时 42101–42105 无监听。原 3000、41961、42035 的监听 PID 分别为 44272、78645、35842，已核对目录，全部保留。主目录 /Users/lanmao/Documents/Codex/xingchi/lexi-study，main 4695265 无暂存。只读散列记录在 main.sha。

~~~text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
~~~

核对最近聊天、附件、worktree、报告、交接、实际数据库文件及进程。四条聊天均 idle，最终回复 completed 且明确停写，未见接替。各树路径为 /Users/lanmao/.codex/worktrees/任务代号/lexi-study，分支 codex/任务代号，均无暂存、未暂存和未跟踪项。原临时库各自存在于下列根的 database，未读账号内容。

|窗口和代号|聊天|锁定的提交|原临时根|
|---|---|---|---|
|C example-review|01a27805-d117-7811-bfef-56646fb1dcd0|b4b7f692cd49214fa99d93345734878a61469ab5|/tmp/lexi-example-review.bCWSY5|
|A mistake-filter|01a27804-ea33-7730-ae96-77b84bf3f63f|44f57bae7edc1559925819f43b57b46f1dc44bfe|/tmp/lexi-mistake-filter.qAkdsJ|
|B due-breakdown|01a27805-a360-7e61-9cc0-8f78f1a7d673|b94adf6aaca017aa709bd721e680e012bc841435|/tmp/lexi-due-breakdown.ljEZZH|
|D import-overlap|01a27805-fe96-7f52-a042-bec688126fa2|e6007604e84d33622995f87f7766e9558edc8ddd|/tmp/lexi-import-overlap.dMWxNi|

WIP，未审阅或合并。下一步分别复核基线、差异和断言，重新归档复跑通用及专项，再依表逐个合并与验证，接入公共入口和 0.14.0 联合及升级测试，独立终验和展示。重点检查账号切换、只读边界、离线补传、打印隔离与旧版断言。中断后先确认本聊天停写，查 git status -sb -uall、git log -5 --first-parent、MERGE_HEAD、暂存、进程及日志，复用本树和临时根。禁止丢弃现场、操作正式库、切站、合 main、推送或发布。

<a id="v014-review"></a>

### 逐项代码审阅

已离线安装协调依赖 357 项，沿用现有 ESLint peer 提示，未改依赖。读 Next 16.5.1 的布局、Link、导航与预取、客户端边界与 CSS 指南。首次查状态误用 zsh 的 path 变量，已在新 shell 复查。首份报告写入的 Markdown 围栏被 shell 解析，现从 main.sha 补回原哈希。临时复验脚本首次防误用检查匹配到旧表格，限定 v014-start 后四个锁定项后才执行。没有误测旧任务。

共同祖先均为 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4。所有 HEAD 比共同祖先的完整补丁和逐文件 SHA-256 在临时根的任务名.diff 及任务名.sha。均通过 git diff --check，原有测试、依赖、公共入口、排期、接口、账号协议、题库和外壳均无改动。HANDOFF 均为基线尾部纯追加。

- C 从 bd8b23b 至 b4b7f69 共 6 个提交，10 个文件。固定 CSV 与补句源哈希，以书 ID、词 ID、拼写、行号和唯一语境交叉核验。重号、缺行、并发覆盖、非空目录在生成前或独占写入时拒绝。只读模板、脚本、打印样式及工具说明独立。测试逐字对照 150 题并排除 11 份改稿，另验字符处理、页面网络记录和构建标记。正式题库变化后需要重新复核哈希。
- A 从 784ae88 至 44f57ba 共 10 个提交，7 个文件。在用目录按 ID 取交集，失效选择维持空集。12 条分批和焦点回退，离页、过期、换号清除。两条原练习链接始终使用全部待巩固词。检查联动、跨书同形、正式消错、专项不消错、延迟回执和完整下载等断言。原生下拉值由 selectOption 选定，另验 Tab、Enter 和触摸。
- B 从 e979ae6 至 b94adf6 共 6 个提交，8 个文件。只从 reviewPlan 的 due 取有序集合，再扣除 batch。按未来到期点与本机零点较早者刷新，焦点和可见性回归时重算。归档历史隐藏词面，原拼写组件仍有账号守卫。检查闰日、跨年、夏令时、同刻、批量边界、正式作答、跨标签和进度快照。
- D 从 442097e 至 e600760 共 7 个提交，8 个文件。沿用原文件解析与导入调用，只在有效预览主动展开时读取在用词书元数据及内容。原行号、大小写空白归一、来源名称和 ID 去重单独处理。换文件或换号失效版本号，拒绝迟到读取。测试覆盖异常编码、重复与超量、双账号、归档、只读与重复提交回执。确认之前无上传，保留同形异义。

四个锁定头分别从 Git 对象导出到 reviewC、reviewA、reviewB、reviewD，各自新建 site、database、依赖、临时账号与浏览器上下文。v4/public 只取 e51d8eb583ccb77ba6390f00889b4b0f1a35e996。脚本 check.py 每套前后核对四个文件，失败保留日志。WIP，待全部通过后再合并。

### 分支交付逐项独立复验

按锁定提交逐文件比对归档与实际参与复验的修改项。每份均执行 npm ci --offline --no-audit --no-fund、npm test、单独专项、npm run lint、npm run build、node node_modules/typescript/bin/tsc --noEmit、npm run test:api、test:wordbooks、test:content、test:quality、test:ai，仅本机模拟。四份均生产构建 52/52，无跳过。证据在各子目录 results、verified、构建 id、各同名日志和 shots-*。各套均使用独立浏览器上下文。四个 SHA-256 每套执行前后均与未改动的外壳比对。

|任务|目录及回环端口|构建 ID|总单测 / 本项|串行 Chrome|哈希数|
|---|---|---|---|---|---|
|C · example-review|reviewC / 42113|lE_SBJP7WxLsP5foh5CEq|249 / 9|content-quality content-trial trial-summary review-packet example-review|40|
|A · mistake-filter|reviewA / 42111|rWClxYWsF0WKFfEDNlUOh|245 / 5|study-framework word-collection collection-filter focus-practice integration-v013 mistake-filter|48|
|B · due-breakdown|reviewB / 42112|ypc1xuaxUG3RwyWqvfhCH|246 / 6|study-planner study-reports report-overlap integration-v013 due-breakdown study-framework spelling-review|56|
|D · import-overlap|reviewD / 42114|QqxXs3wQvfzeW4W2rTfqU|245 / 5|study-framework content-expansion collection-filter integration-v013 import-overlap|40|

C 的四个工具均另建专用新根并通过隔离扫描，见 reviewC/toolpaths。已在本轮 PDF 上复算审校清单 18 页和第二例句五种范围 108 页的题号、语境、页边距和记录栏，见 reviewC/print.log。四项均可纳入。下一步从当前 HEAD 逐项合并，未通过暂存树复测不得提交合并。

### 合并 C · example-review

第一亲本 3cff685dc7d912e69c0f471e9c1a989ad3c2342d，第二亲本 b4b7f692cd49214fa99d93345734878a61469ab5。自动合并，未冲突。逐项比对暂存文件与交付，复验树 603135fc85fa8541f8b04b8554be37b17e3d7036，mergeC/site，端口 42123，构建 WKtvJ7srzvri5vYCypyel。通用九项通过，单测 249/249，专项和 content-quality content-trial trial-summary review-packet example-review 通过。主目录哈希一致。首次在临时根运行协调脚本时，报告使用相对路径，复验通过后写文档前停止，见 merges.log。已从原树核对原暂存树、MERGE_HEAD 和双方交接，在正确目录续写与提交，未重复合并。

### 合并 A · mistake-filter

第一亲本 eddc3d2cc0cb08349e2276f5fe2dcbac19e230e3，第二亲本 44f57bae7edc1559925819f43b57b46f1dc44bfe。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 ea7cc87462f293711a339aa9f1db7d58d0db4d3b，mergeA/site，端口 42121，构建 ecq5WK2_zUzFebjtbrg0E。通用九项通过，单测 254/254，专项和 study-framework word-collection collection-filter focus-practice integration-v013 mistake-filter 通过。主目录哈希一致。

### 合并 B · due-breakdown

第一亲本 a86e42f8ac0b74375b96deabce71a3af82fb6247，第二亲本 b94adf6aaca017aa709bd721e680e012bc841435。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 99ab9716342a362bd67d44f080f1c55a79eb03a3，mergeB/site，端口 42122，构建 to9gspVZkMWwEZFmdH7Vs。通用九项通过，单测 260/260，专项和 study-planner study-reports report-overlap integration-v013 due-breakdown study-framework spelling-review 通过。主目录哈希一致。

### 合并 D · import-overlap

第一亲本 73b71c280408a3ef06b0717a51ef0e57e008ca3d，第二亲本 e6007604e84d33622995f87f7766e9558edc8ddd。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 e83bd2e16b294a94cad5a717a811a73c7b407282，mergeD/site，端口 42124，构建 rHbsTvbHqiLY6tri3b9Vs。通用九项通过，单测 265/265，专项和 study-framework content-expansion collection-filter integration-v013 import-overlap 通过。主目录哈希一致。

<a id="v014-feature"></a>

### 0.14.0 协调接入与初测

公共介绍页、首页、桌面侧栏、手机更多菜单和原词书与统计入口提示已接入。保留原手机六个底栏入口、五个工具与练习方式。新增复习日历片段 #review，直接访问等待账号加载后再定位。结课保留巩固全部和专项，另提供筛选入口。工作表仅从文档进入。包文件与锁文件顶层及内部根均为 0.14.0，依赖无改动。

原 integration-v013-browser.mjs 将体验版 0.13.0 写死，协调仅调整此处为从同目录归档的 package.json 读取期望版本并全字匹配。0.13 原脚本另在基线构建运行，新 integration-v014-browser.mjs 独立锁定 0.14.0。所有原升级脚本保持字节一致。历史验收版本已分别安装和生产构建，见 histories.log。WIP，待实际运行初测和完整验收。

初验归档 smoke1/site，暂存树 426ad1dc5b63a4945b956396fc6ba5d7669dc29c，42146。lint、构建、tsc、integration-v014、v013、v010 全部通过。0.13 原版脚本已在 history13 原样通过。probe13 另按 9ebcbd5 归档，与 smoke1 完成实升，临时库 /tmp/lexi-upgrade-014.baFGpM，52126。停服且未恢复网络时为 9，补传两项和重复提交后为 11，停服核对每个 ID 只存一条。新联合测试用独立账号与设备、双页互通验证导入前零写、导入和错误作答分两次、两个同形 ID 分开，离线答对和收藏各入账一次，5→6→7→9。实际下载与两周分组、换号清理均通过。

截图复查 1280×900 侧栏底部账号卡首屏仅显示上半部。短桌面隐藏原有装饰提示，侧栏仍可滚动。补充账号卡位置、首页锚点和桌面导入预览的键盘定位断言。待 smoke2。

第二份归档 smoke2/site，索引 4efa11bae52a344c29ea1d51396dad9e0ae23ebb，端口 42147，构建 rd1nIYaKLqYbSwra4MyDo，lint、类型、52 页、升级和三套联测均通过。桌面 1280×900 账号卡可见，日历锚点及导入页当前导航项正确。PASS offline baseline, prepared copy, two distinct operation IDs persisted exactly once /tmp/lexi-upgrade-014.74tW0W。两次初测均已停服。下一步从该功能提交重新导出 final 与 show，完整运行后再作验收结论。

|窗口|合并提交|第一亲本|第二亲本|
|---|---|---|---|
|C|eddc3d2cc0cb08349e2276f5fe2dcbac19e230e3|3cff685dc7d912e69c0f471e9c1a989ad3c2342d|b4b7f692cd49214fa99d93345734878a61469ab5|
|A|a86e42f8ac0b74375b96deabce71a3af82fb6247|eddc3d2cc0cb08349e2276f5fe2dcbac19e230e3|44f57bae7edc1559925819f43b57b46f1dc44bfe|
|B|73b71c280408a3ef06b0717a51ef0e57e008ca3d|a86e42f8ac0b74375b96deabce71a3af82fb6247|b94adf6aaca017aa709bd721e680e012bc841435|
|D|0fe785603b6e109ff102080c950df1c21b7e3e3d|73b71c280408a3ef06b0717a51ef0e57e008ca3d|e6007604e84d33622995f87f7766e9558edc8ddd|

<a id="v014-regression"></a>

### 从功能提交独立归档的终验

功能与测试 6b7292308a33ba1b59484dc5558d8b49575a9430。每版按下表准确提交 git archive，独立 npm ci --offline --no-audit --no-fund 和 npm run build。历史安装、生产构建及原升级脚本哈希见 histories.log。旧端口只用于各归档的隔离环境，真正升级另分配回环端口。总临时根 /tmp/lexi-integration-v0.14.7UuWfB。

|版本|归档|准确提交|构建 ID|
|---|---|---|---|
|0.8|history8/site|eb807bfc03f4e55b628eebdfedbae180add282a8|vagyzX2UDAaTiMDSXsxfU|
|0.9|history9/site|e51d8eb583ccb77ba6390f00889b4b0f1a35e996|8QfuyajlIdMcxXl51PqWy|
|0.10|history10/site|85511c9620d9dae5a38ae8c0109ec16538c33c7f|-iz83RpuKH2usfknDysZe|
|0.11|history11/site|f858dcf5ae3f665b6edb8875230f775bf84041fb|vpk3_wn2uxsXL08pcuIj-|
|0.12|history12/site|fc1a4f97e0a3a66d369a71d769f63f03d7c88787|eizmFs277DvGxdMfUwpkU|
|0.13|history13/site|9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4|oTH9I0cAgETHSF18g9PV_|
|0.14|final/site|6b7292308a33ba1b59484dc5558d8b49575a9430|k506NzYcIVAYeA-Quq0q6|

final/site 唯一测试服务 42106，启动 PID 78759，独立 final/database。npm test 265/265，失败、取消和跳过均为零。单独复跑四项新测试、content-quality、content-trial、trial-summary、review-packet 与 restore-drill。npm run lint、npm run build 52/52、node node_modules/typescript/bin/tsc --noEmit、npm run test:api（临时 60028）、test:wordbooks、test:content、test:quality 和纯模拟 test:ai 均通过。依据 final/results、finalbuild.log 及各项原始日志。

四工具分别执行 node --experimental-default-type=module --experimental-strip-types scripts/build-工具名.mts --out 新根。盲测执行 scripts/verify-content-trial-build.mts，另三项生成器加 --check-build。扫描 1028、1037、1037、1037 项通过，见 final/isolation*.log。150 词、300 句及 11 份候选不变。按 content-trial、trial-summary、review-packet、example-review 顺序，以下为本轮生成的工作目录。

~~~text
/tmp/lexi-content-trial.FkXDUx
/tmp/lexi-trial-summary.wurH2d
/tmp/lexi-review-packet.NI3HDG
/tmp/lexi-example-review.1eDA8X
~~~

独立展示另行从同一功能提交导出 show/site，构建 Rq5dEBI_7Ytgk61UUPjYs，待启用。WIP，当前浏览器和后续阶段查看 regression.log、final/results、final/verified 与进程归属。不能重复执行历史现场脚本。

### 使用说明与计划

更新 README 的本机使用流程、同形词比较规则、错题筛选与全量按钮范围、到期批次口径、工作表文档入口和验收方法。PLAN 按已纳入范围更新，保留真机、审校和恢复边界。独立展示端口预留 42105，服务实际情况以后续记录为准。

### 首轮完整回归发现的兼容问题

6b72923 的 final/pwa.log 在第 213 行等待“本页还有已填写的内容”超时。原版外壳升级到 v5、保留两项待传及原练习位置已通过，四文件均已恢复，失败日志保留。对照导入流程，D 在选择后清空 file input 以允许重新选择同一文件。React 受控字段可能让 value 与 defaultValue 相等，更新提示只对比这两个值会漏掉仍在内存中的文件和名称。保留原检测并让导入表单显式报告未保存状态，覆盖读取中、预览、手填名称、来源与授权。取消和提交后清除，页面、SW 和离线协议保持原有更新行为。新增联测检查标记建立与释放，原 pwa-browser 未改。另修复 README 工具列表一处换行。待从独立归档重验。首轮 final、show、histories 和所有证据保留。

### 修正提交前的隔离复验

首轮完整归档保留于 final，首轮失败结果为 FAIL pwa 1。专项修订归档 fix/site，暂存树 b38531c37b62159d6ca858d0271f6208f5737d03，端口 42148，构建 -eXoeUfs-283NiWxHG2w6。lint、类型、生产构建、原 PWA、integration-v014 和 import-overlap 均复跑通过，24 次哈希核对一致。未更改原 PWA 脚本或 public 文件。旧 show 仅构建未启动。

本次修正提交取代 6b72923 作为实际功能提交。终验从头独立导出至 /tmp/lexi-integration-v0.14.7UuWfB/accepted，复用父目录的保护清单，所有代码、历史构建、数据库及输出均新建。双 origin 预览仍为 127.0.0.1:42105，展示数据仍只在 /tmp/lexi-integration-v0.14.7UuWfB/database。

<a id="v014-browser"></a>

### 原版与新增串行回归

在修正提交的 accepted/final/site 临时归档使用隔离环境，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 为 http://127.0.0.1:42106，LEXI_DATA_DIR 为 /tmp/lexi-integration-v0.14.7UuWfB/accepted/final/database，LEXI_ISOLATED_PREVIEW=1。LEXI_PWA_PLAYWRIGHT 为 /Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright，LEXI_PWA_CHROME 为 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome。LEXI_V4_PUBLIC 为 /tmp/lexi-integration-v0.14.7UuWfB/accepted/history9/site/public。命令为 node --experimental-default-type=module --experimental-strip-types tests/名称-browser.mjs。每套单独上下文，日志按同名查找。截图按脚本分别保存在 accepted/final/shots-*、归档内 data 或独立工具的 browser-* 目录。先按文件名运行基线 28 套，再串行执行新增的 5 套。

1. collection-filter、content-expansion、content-quality、content-trial、device-readiness、export-check、export-compare。
2. focus-practice、integration-v010、integration-v011、integration-v012、integration-v013、integration-v09、mobile-offline。
3. offline-export、offline-study、practice-recap、pwa、queue-observer、report-overlap、review-packet。
4. spelling-review、study-framework、study-planner、study-reports、trial-summary、word-audio、word-collection。
5. mistake-filter、due-breakdown、example-review、import-overlap、integration-v014。

Chrome 159 共 33/33 通过。逐套核对 public 下 sw.js、offline.html、offline-store.js 和 offline-study.js 共 264 次，均与功能提交相符。外壳写入只在无人使用的归档。内容工具依次提供 --shots 新目录、--root 汇总根 --trial 盲测根、--root 清单根 --trial 盲测根 --summary 汇总根，以及 --root 第二例句工作表根。演示答卷、匿名汇总、打印及空数据和异常路径见对应日志。三份清单 18 页，工作表 75、25、5、1、2 页共 108 页。逐页 PDF 文本与几何核验检查题号、空白栏和页边距，工作表另查原句、第二句原文和标题，见 accepted/final/print.log。没有实体打印或真人教学审校。

xcrun swiftc tests/mobile-offline-webkit.swift 编译原文件。测试前后均在控制台、未锁屏。原版 WKWebView 通过游客、长词和语境、320/390/844/1280、24px、键盘、焦点、本地暂存和刷新续答，外壳另核 8 次。未注入窗口可见性或调度补丁，原版未在成功时输出 document.visibilityState。没有补充脚本替代原版。该用例只模拟本机离线练习，不含 Safari、实机、系统安装或 WebKit 的真实 SW 断网。详见 accepted/regression.log、accepted/final/webkit.log 和 accepted/final/verified。

<a id="v014-accepted"></a>

### 修正提交的独立完整终验

本节替代之前的首轮候选结果。最终功能与测试提交 **1fbd4312c4338c09e10281cbe76e3322daa84dc0**，终验目录 /tmp/lexi-integration-v0.14.7UuWfB/accepted。首轮 6b72923 的问题与日志完整保留，第一轮 32 套 Chrome 通过，仅 pwa 失败。该轮原生、PDF、恢复和六段升级均通过，见临时根 final/results。修正后重跑的原版 PWA 覆盖更新提示、导入文件、草稿和换号。第二轮全部从准确 Git 对象重新归档后离线安装和生产构建，沿用上文通用命令。每个版本独立依赖与 .next。历史构建表以此为准。

|版本|accepted 子目录|提交|实际 BUILD_ID|
|---|---|---|---|
|0.8|history8/site|eb807bfc03f4e55b628eebdfedbae180add282a8|dVGtnqMn2Ocm9VWuf3OCH|
|0.9|history9/site|e51d8eb583ccb77ba6390f00889b4b0f1a35e996|Zpc0Fhm0R0S9giWo4PpDk|
|0.10|history10/site|85511c9620d9dae5a38ae8c0109ec16538c33c7f|xKcZmeNI1aP7Z60_uXM_Z|
|0.11|history11/site|f858dcf5ae3f665b6edb8875230f775bf84041fb|12zp5rtKuhSUpWfx2i1kk|
|0.12|history12/site|fc1a4f97e0a3a66d369a71d769f63f03d7c88787|dvGK2VzFzGlJxfQFH_-1i|
|0.13|history13/site|9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4|cyLg_y1vKUcYFQCl0eseX|
|0.14|final/site|1fbd4312c4338c09e10281cbe76e3322daa84dc0|cFSjn3xCsiiA5jPZy8CE7|

终验服务 127.0.0.1:42106，PID 83247，已结束。临时 API 端口 63324。265/265 项单测，0 失败、0 跳过，另按四项任务及五个原专项分别复跑。lint、52/52 页、tsc、API、wordbooks、content、quality、纯本地模拟 AI 通过。包版本与锁文件内外均为 0.14.0。三册 150 词及 300 条语境，11 份改稿仍为候选。四工具生成、隔离扫描 1028、1037、1037、1037 项通过。四个工具的新根如下，按盲测、汇总、清单、第二例句顺序列出。

~~~text
/tmp/lexi-content-trial.lKs0J7
/tmp/lexi-trial-summary.E3AVMg
/tmp/lexi-review-packet.Wpltaz
/tmp/lexi-example-review.11qTpd
~~~

最终联合测试使用独立上下文、两账号和两个标签。先查 5 条历史操作，导入预览及取消零写入，显式导入至 6，答错新词至 7，保留同拼写的旧词记录。按词书和自评筛选、复习日历、跨词书正式答对与收藏，断网保持 2 条，联网至 9，重放修订不变。两周三组按词条 ID 核验，前后实下载和换号隔离通过。见 accepted/final/integration-v014.log。原版 PWA 核对 v4 到 v5 更新、延后启用、已准备副本和待传、草稿、取消与确认刷新、缓存范围。见 accepted/final/pwa.log。

### 六段实升与隔离恢复

每段在目标版本的 site 目录执行对应升级脚本，用 ACCEPTED_ROOT 表示独立验收根的绝对路径，显式指定上一版的生产目录。以下为 0.13 → 0.14 的复验方式。只在新归档和独立测试环境内使用，不复用展示目录或已有数据库。

~~~bash
LEXI_LEGACY_BUILD="$ACCEPTED_ROOT/history13/site" node --experimental-default-type=module --experimental-strip-types tests/upgrade-v014.mjs
~~~

各段分别使用全新临时库，先停旧服，再用原库和同一回环端口启动新版。五份旧脚本与目标提交、0.13 基线逐字节比对一致。每段前后对两个版本分别按各自提交核对外壳，六段成功记录共 96 次，另核对首次失败段 16 次，总计 112 次。见 accepted/regression.log、各归档 upgrade-sha 和 accepted/final/upgrade9.log 至 upgrade14.log。五段首跑通过，下表列出六段成功运行的临时根。

0.10 → 0.11 首次在 /tmp/lexi-upgrade-011.8wHjlv、端口 65076 失败。原 upgrade-v011.mjs 第 134 行先恢复网络，第 135 行取初始导出。第 137 行比较旧进度时，实际快照已多出 allocate 作答与收藏。补传和取快照有先后竞速。该轮总进程返回 1，保留 final outstanding [11]、FAIL upgrade11 1、原库和 accepted/final/upgrade11.log。使用相同 0.10、0.11 构建和原断言，另开全新库及端口独立重试，修订从 9 到 11，两条操作各入账一次。见 accepted/retry.log、accepted/final/upgrade11-retry1.log 和 accepted/final/results 末行。历史脚本的竞速仍可能重现。

|版本|临时根|回环端口|结果|
|---|---|---|---|
|0.8 → 0.9|/tmp/lexi-upgrade-09.TiLfDC|64995|原答题与排期保留，补传一条并去重|
|0.9 → 0.10|/tmp/lexi-upgrade-010.VQLGgF|65025|7→9，切换职场第二句|
|0.10 → 0.11|/tmp/lexi-upgrade-011.yYTuik|65296|原样重试通过，9→11，实下载、归档与双语境|
|0.11 → 0.12|/tmp/lexi-upgrade-012.mNbXmy|65110|9→11，导出对照和设备检查|
|0.12 → 0.13|/tmp/lexi-upgrade-013.xuXi3N|65152|9→11，停服前后查账及重放|
|0.13 → 0.14|/tmp/lexi-upgrade-014.hesQaq|65204|9→11，旧账号、真实下载、备好的词书、导入对照与新筛选，断网快照和逐 ID 查账|

最后一段在离线状态下停服查到修订 9、两 ID 均为 0，核对新版初始导出与旧实下载，再恢复网络。答案与收藏分别入账，重放后仍为 11。终止测试子进程后再只读查账，两 ID 各一条，完整进度与 API 一致。只验证合成账号及本机版本升级。

分别用 NODE_ENV=production 的独立子进程运行 node --experimental-default-type=module --experimental-strip-types scripts/verify-restore-drill.mts，两次均使用新建私有目录，先备份再从新目录恢复。两合成账号验证登录、导出、归档、排期、拼写、自评、拒绝损坏、去重与再次备份。见 accepted/final/restorepaths、restore1.log 和 restore2.log。

1. /tmp/lexi-restore-drill.X6ZWUE/database，端口 41984，全程 1223 ms。
2. /tmp/lexi-restore-drill.vLEHAf/database，端口 41984，全程 1124 ms。

<a id="v014-final"></a>

## 0.14.0 四任务本机验收完成 · 2026-12-14

在 /Users/lanmao/.codex/worktrees/integration-v0.14/lexi-study 的 codex/integration-v0.14 从 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 开始。四项均已纳入，无暂缓，双亲与变更见[协调接入](#v014-feature)。最终功能提交 1fbd4312c4338c09e10281cbe76e3322daa84dc0。本次完整验收提交按 git log --first-parent --grep="accept 0.14 after draft fix" -1 --format=%H 查询。后续仅交接提示词及文档。首轮 PWA 失败、修正前后日志、旧版工具与工作树全部保留。三次 HANDOFF 末尾追加冲突均核对三方后保留双方。

[停写与现场](#v014-start) · [独立复验和合并](#v014-review) · [首轮与修复](#v014-regression) · [最终浏览器、打印与原生](#v014-browser) · [最终归档、升级与恢复](#v014-accepted)。实际终验结果与构建编号以 accepted 为准。

独立 git archive 1fbd4312c4338c09e10281cbe76e3322daa84dc0，离线安装并生产构建 QMCYYfKogUHQ6CEiNXSga。保留 /tmp/lexi-integration-v0.14.7UuWfB/accepted/show/site 的 Next 展示 PID 84780，仅 127.0.0.1:42105，双 origin 相同，LEXI_ISOLATED_PREVIEW=1，已核验实际数据库 /tmp/lexi-integration-v0.14.7UuWfB/database/lexi.sqlite。展示在独立浏览器重跑联合测试成功，外壳八次一致。accepted/show/http.log 核对 /、/app、/wordbooks、/wordbooks/import、/mistakes、/stats、/reports、/account/check-export、/sw.js 和 /manifest.webmanifest 均 200。入口为[学习首页](http://127.0.0.1:42105/app)、[导入词书](http://127.0.0.1:42105/wordbooks/import)、[错题本](http://127.0.0.1:42105/mistakes)和[复习日历](http://127.0.0.1:42105/stats#review)。只在本机试用。测试截图在本树 data/preview-0140，原图在 accepted/show/shots-integration-v014。逐一查看 8 张 PNG，含 1280px 首页、320px 及 390px 导入、390px 错题、到期明细、断网作答后、两周对照及换号。首页侧栏账号卡完整显示。截图使用临时账号，首次访问的学习进度可能不同。展示、数据库、截图和其他临时文件未进 Git，系统可能清理临时根。使用前请再次确认监听、进程目录和 HTTP。

当前仅限 Chrome 桌面与模拟窄屏、原生 WKWebView 有限检查、合成账号与临时库。未验实际手机、Safari、系统安装、真人审校、实体打印、真实 AI、正式数据库恢复、异地备份、HTTPS 或公网。未操作正式库、切站、合 main、推送、发布或删除工作树。后续优先真机连续学习及人工审校，下一轮只写提示词。

<a id="v015-start"></a>

## 0.15.0 开工 · 2026-12-15

当前协调任务 integration-v0.15，聊天 01a27850-e9fe-7652-9708-c4948cd849b7。目录 /Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study，分支 codex/integration-v0.15，基线 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a。临时根 /tmp/lexi-integration-v0.15.WXvx1s，展示库在该根 database，预留 127.0.0.1:42115，尚未启动。主库工作区原三文件哈希记录于临时根 main.sha。未改主目录，保留 3000、41961、42035、42105。

[任务和接手](v0.15-prompts.md)来自上一轮文档，用户已要求制定并自动并行。A、B、C 分别独立执行，D 由协调者在 book-topics 树独立完成。四任务均从同一提交开始。先完成各任务并停写，再核验 C、A、B、D 精确提交，独立复验和逐项合入，最后执行联合、升级、全量回归和独立展示。此时尚无代码验收。测试只用临时数据。

### 历史基线已就绪

协调根 histories.log 和 history8–history14 分别从下列提交 git archive，独立离线安装和生产构建。使用各自临时数据。原 0.14 浏览器脚本原样在 42144 通过，含草稿标记、正式作答、离线补传与换号。保留全部旧服务。A、B、D 已明确停写，尚未审差异、测试交付或纳入。0.14 目录后续 2040069 仅文档，沿用原验收点 ef184a1。下一步四任务均停写后查验并复跑。

- 0.8 归档 eb807bfc03f4e55b628eebdfedbae180add282a8，构建 hhf-RxKwapEX4j-wCia4v。

- 0.9 归档 e51d8eb583ccb77ba6390f00889b4b0f1a35e996，构建 owCilh9ujjt_iYmowp1if。

- 0.10 归档 85511c9620d9dae5a38ae8c0109ec16538c33c7f，构建 u4jianrKc8gMyFjo3MuqA。

- 0.11 归档 f858dcf5ae3f665b6edb8875230f775bf84041fb，构建 R8I-9Q5Sw6t5uDil2hy0h。

- 0.12 归档 fc1a4f97e0a3a66d369a71d769f63f03d7c88787，构建 _4Ma8ipUx7zxK11gHV2ZT。

- 0.13 归档 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4，构建 3fhhrq0LwYK-n4VotNwSW。

- 0.14 归档 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a，构建 2PfEDiM1Ne_lXz-Hq2UEB。

<a id="v015-review"></a>

### 逐项代码审阅与独立复验

完成 C（choice-review）文档收尾提交 049db88 后，四个锁定头共同基线均为 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a，主仓库三份受保护文件 SHA-256 一致。所有补丁（choice-review.diff、mistake-practice.diff、weekly-books.diff、book-topics.diff）均通过 git diff --check 且无越界改动，HANDOFF 均为基线尾部纯追加，原有测试、依赖、公共入口、排期、接口、账号协议、题库与外壳均无变更。

- C 从 f9f13d5 至 049db88 共 5 个提交，11 个文件。固定三册 CSV 哈希，按 D/S/W 行号与 choiceOrder(word.id) 实际作答顺序生成离线单 HTML，题面与答案核对页分别挂载并校验打印分页、手写栏与 A4 边距，排除 11 份改稿与站点产物标记。
- A 从 9368fff 至 1c898ec 共 4 个提交，7 个文件。从全部筛选命中可练在用错题开练内存不计分专项，在用全目录供干扰项、仅目标限筛选；跨标签消错或归档失效立即中止，主动收藏与自评独立保存，返回保留原筛选和批次。
- B 从 c2144e2 至 0c82455 共 4 个提交，10 个文件。沿用 reportHistory 真实日历日期按词条 ID、当前书名和在用目录分组展开每周练习，全周总计只计一次，归档及未知历史只列合计不泄露内容，共用列表保持只读且零额外请求。
- D 从 1127c5a 至 eb7fe32 共 4 个提交，7 个文件。按原有 unit 与搜索、状态筛选取交集并保留原书顺序，改条件重置分批上限，换页/换号/过期清空，保持整书导出与原有学习范围不变。

四个锁定提交分别 git archive 到 reviewC、reviewA、reviewB、reviewD，离线安装并执行 npm test、专项单测、lint、52/52 生产构建、tsc、五项 test:*（模拟 AI）及串行 Chrome 159（每套前后核对外壳 4 文件 SHA-256）。

|任务|精确 HEAD|目录及端口|构建 ID|总单测 / 本项|串行 Chrome|哈希数|
|---|---|---|---|---|---|---|
|C · choice-review|049db88a973da39bd21cf90d5c447be539a2a18b|reviewC / 42113|NqhI9mXCZXB_WZH5HQEgr|272 / 7|content-quality content-trial trial-summary review-packet example-review choice-review|48|
|A · mistake-practice|1c898ec0173a8e3807e4e9bf378daed2768e013b|reviewA / 42111|0Ps9AMz2VaNAmBwtTwAhW|270 / 5|mistake-filter collection-filter focus-practice practice-recap integration-v014 mistake-practice|48|
|B · weekly-books|0c8245565a77c5e5a8742ba7b70c9b8bf8b60c30|reviewB / 42112|d96T81MD1-hkk2tYzzQdE|270 / 5|study-reports report-overlap study-planner due-breakdown integration-v014 weekly-books|48|
|D · book-topics|eb7fe32702400d00777cfec42e3ecd9338153c8d|reviewD / 42114|FYoh8RmjprnhVNnVZrqGG|272 / 7|study-framework content-expansion content-quality word-audio import-overlap integration-v014 book-topics|56|

reviewC 的五项离线工具均生成到新建目录（/tmp/lexi-content-trial.qgfCKw、/tmp/lexi-trial-summary.srY5ST、/tmp/lexi-review-packet.cmyOwS、/tmp/lexi-example-review.qlyFmh、/tmp/lexi-choice-review.UYPHcC）并通过隔离扫描与 278 页（18 + 108 + 152）A4 PDF 核验（最小边距 13.90 mm）。四项均可纳入，下一步按 C、A、B、D 逐项合并与暂存树复测。

### 合并 C · choice-review

第一亲本 3ea0076989e4dfd421bc22a2390a34c6953c1242，第二亲本 049db88a973da39bd21cf90d5c447be539a2a18b。自动合并，未冲突。逐项比对暂存文件与交付，复验树 d41d11d9a7a41870de936f5bcae7b4b9bd8de4d2，mergeC/site，端口 42123，构建 vvjw0s6GmlwCB4XPHczsF。通用九项通过，单测 272/272，专项和 content-quality content-trial trial-summary review-packet example-review choice-review 通过。主目录哈希一致。

### 合并 A · mistake-practice

第一亲本 3dede929bd30a46917f03b8dbbc9063504c4760d，第二亲本 1c898ec0173a8e3807e4e9bf378daed2768e013b。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 dc31a474620feae8b1ab8dba6f0c974cb36e9e34，mergeA/site，端口 42121，构建 6KZC6US8_eTvYZh5Vp80t。通用九项通过，单测 277/277，专项和 mistake-filter collection-filter focus-practice practice-recap integration-v014 mistake-practice 通过。主目录哈希一致。

### 合并 B · weekly-books

第一亲本 78b63481df18551ecbe0ff8db2e5c593c39537c9，第二亲本 0c8245565a77c5e5a8742ba7b70c9b8bf8b60c30。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 eeab357610e59c7d1c346f64283ca0fba77e653c，mergeB/site，端口 42122，构建 aaBH9t8Xi4K988vPjVzpC。通用九项通过，单测 282/282，专项和 study-reports report-overlap study-planner due-breakdown integration-v014 weekly-books 通过。主目录哈希一致。

### 合并 D · book-topics

第一亲本 a267b3052fcbe72b799ecdb98310db1a8ea937f7，第二亲本 eb7fe32702400d00777cfec42e3ecd9338153c8d。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 e7ef9a1b89cc379f5e7d057ee089cc53fd306f1e，mergeD/site，端口 42124，构建 WKNbBHrlQLUpZQPvxRY_0。通用九项通过，单测 289/289，专项和 study-framework content-expansion content-quality word-audio import-overlap integration-v014 book-topics 通过。主目录哈希一致。



<a id="v015-feature"></a>

### 0.15.0 协调接入与初测

公共介绍页、首页、桌面侧栏、手机更多菜单和原词书、错题与学习报告提示已接入，包文件与锁文件顶层及内部根均为 0.15.0，依赖未变动。新增联合流程 tests/integration-v015-browser.mjs 与升级脚本 tests/upgrade-v015.mjs；原 tests/integration-v014-browser.mjs 仅将页脚版本改为读取同目录 package.json 版本并全字匹配。

|窗口|合并提交|第一亲本|第二亲本|
|---|---|---|---|
|C|3dede929bd30a46917f03b8dbbc9063504c4760d|3ea0076989e4dfd421bc22a2390a34c6953c1242|049db88a973da39bd21cf90d5c447be539a2a18b|
|A|78b63481df18551ecbe0ff8db2e5c593c39537c9|3dede929bd30a46917f03b8dbbc9063504c4760d|1c898ec0173a8e3807e4e9bf378daed2768e013b|
|B|a267b3052fcbe72b799ecdb98310db1a8ea937f7|78b63481df18551ecbe0ff8db2e5c593c39537c9|0c8245565a77c5e5a8742ba7b70c9b8bf8b60c30|
|D|5ecdf7d7a65c50c58ef5bb3a4b47b903c0f1a0c3|a267b3052fcbe72b799ecdb98310db1a8ea937f7|eb7fe32702400d00777cfec42e3ecd9338153c8d|

从暂存树 fa69215a0e1d08e9f155434000e840eb0d433bc8 独立归档 smoke1/site，端口 42118，构建 c6eh7DhPsm_vIQCBIjkc2。全量单测 289/289、四项专项、lint、build（52/52）、tsc、五项 test:*（模拟 AI）、integration-v015、integration-v014 与 0.14→0.15 升级（/tmp/lexi-upgrade-015.TUq4QF，端口 55511，离线暂存 2 条在停服期保持 9，重连补传至 11）全部通过。逐张查验 smoke1/shots-integration-v015 下 8 张 PNG，1280px 侧栏账号卡、320/390px 布局与焦点环完整可见，无截断或溢出。下一步从本次功能提交重新独立导出执行全量回归与预览。

<a id="v015-regression"></a>

### 首轮独立归档终验与测试定位修正

首次功能提交 6bd67350b58f929cc8ebc60ee7526f28c5b5e628 从独立归档导出至 final/site（端口 42116，构建 DbWxurwOtuCTuC6SyjMih）。289/289 全量单测、10 套专项单测、lint、52/52 生产构建、tsc、五项 test:*（模拟 AI）、五项离线工具（/tmp/lexi-content-trial.fKYuGS、/tmp/lexi-trial-summary.y2cqQk、/tmp/lexi-review-packet.3ih8My、/tmp/lexi-example-review.fLk1gQ、/tmp/lexi-choice-review.psbNgo）隔离扫描、原版 WKWebView（未锁屏、无补充补丁）、278 页 A4 打印核验、两轮恢复演练（/tmp/lexi-restore-drill.1NJeSU 与 /tmp/lexi-restore-drill.I0Oi3i，41984）及 7 段真实升级（0.8→0.9 至 0.14→0.15，含首次通过的 0.10→0.11）均通过。

38 套串行 Chrome 中 37 套通过，仅 tests/integration-v010-browser.mjs 第 108 行失败（final outstanding ['integration-v010']）：因任务 D 在词书详情页新增主题筛选 `<select aria-label="按主题筛选">`，Next.js 16 `<Activity mode="hidden">` 在从 `/wordbooks/<id>` 客户端跳转 `/practice` 后保留了旧路由隐藏 `<select>` 在 `<main>` 中，导致旧脚本 `main.locator("select")` 触发 Playwright strict mode 冲突。产品页面与可见元素行为正常，本次将 tests/integration-v010-browser.mjs 第 108 行定位收窄为 `main.locator("select:visible")` 作为新的候选功能提交；首轮 final 全部目录与失败日志完整保留。下一步从新功能提交导出至 accepted-final 重新运行全量终验，再单独导出 show/site 启用 42115 预览。

### 次轮终验记录与 v0.10 快捷卡片定位修正

8cbdfe9206e254f2beb4b9f69cc38ab97416b721 从独立归档导出至 accepted-final/site（端口 42116，构建 2XxvvbNcsRH2IyZFdSKcW）。289/289 单测、10 专项、lint、52/52、tsc、五项 test:*、五项离线工具（/tmp/lexi-content-trial.ATAVvQ、/tmp/lexi-trial-summary.vEOWVb、/tmp/lexi-review-packet.9YN2CE、/tmp/lexi-example-review.rifvQQ、/tmp/lexi-choice-review.N2AuIK）隔离扫描、37/38 套 Chrome、278 页 A4 打印、两轮恢复（/tmp/lexi-restore-drill.DbSiTz、/tmp/lexi-restore-drill.K4xM3e）及全部 7 段升级（含首次通过的 0.10→0.11）均通过。

integration-v010 越过第 108 行后在第 113 行超时：首页 `/reports` 快捷卡片文案在 0.15 已更新为“周报 · 按词书回看与两周对照”，不再包含旧定位字串“每日回顾与周报”。另原版 WKWebView 因当前 Mac 控制台锁屏（CGSSessionScreenIsLocked: True、document.visibilityState === "hidden"）超时（FAIL webkit 1）。保留 final 与 accepted-final 全部现场与失败日志。已将 tests/integration-v010-browser.mjs 第 113 行改为 `.study-shortcuts a[href='/reports']` 并在 accepted-final/site（临时回环 42119，库 /tmp/lexi-v010-check.*，已停止释放）定向跑通完整 v0.10 脚本，提交为新的候选功能基线。下一步从新提交独立导出到 accepted-v2 执行全量回归，并单独构建 show/site 启用 42115 预览。

<a id="v015-browser"></a>

### 38 套串行 Chrome 与打印核验（accepted-v2）

从最终候选功能提交 **13342a2b1495de631166eb75366c2641b36e9abf** 独立导出至 `/tmp/lexi-integration-v0.15.WXvx1s/accepted-v2/site`，端口 `127.0.0.1:42116`，生产构建 `Z5blSSt1AG3c1y7_6CMoI`。`npm test` 289/289（0 失败、0 跳过）、10 套专项、`npm run lint`、52/52 页面构建、`tsc --noEmit`、`test:api`（临时端口 60422）、`test:wordbooks`、`test:content`、`test:quality` 与模拟 `test:ai` 通过；`package.json` 及 `package-lock.json` 顶层与内部根均为 `0.15.0`。

五项离线工具均输出至全新目录并通过构建隔离扫描（`1026` / `1035` / `1035` / `1035` / `1035` 项）：

~~~text
/tmp/lexi-content-trial.6LAjAc
/tmp/lexi-trial-summary.inMHjO
/tmp/lexi-review-packet.t0vUvk
/tmp/lexi-example-review.bJFNNL
/tmp/lexi-choice-review.02NhkS
~~~

Chrome 159.0.8154.59 串行通过全部 **38/38** 套浏览器脚本（33 基线 + `mistake-practice`、`weekly-books`、`choice-review`、`book-topics`、`integration-v015`），每套执行前后核对 `public/{sw.js,offline.html,offline-store.js,offline-study.js}` 共 304 次一致，加上失败的 `webkit` 前后共 312 行记录于 `accepted-v2/verified`。32 份基线浏览器测试与 `history14` 逐字节一致，仅 `integration-v014-browser.mjs` 读取包版本、`integration-v010-browser.mjs` 收窄第 108 行 `select:visible` 及第 113 行 `.study-shortcuts a[href='/reports']`。`pdf.sh` 核验盲测清单 18 页、第二例句 108 页与选择题题面及答案 152 页（合计 278 页，最小边距 13.90 mm）全部通过。

<a id="v015-accepted"></a>

### 恢复演练、七段升级、42115 预览与锁屏 WKWebView 待补测

- **两轮恢复演练**：均使用 `NODE_ENV=production` 在 `41984` 端口通过，见 `accepted-v2/restorepaths`：`/tmp/lexi-restore-drill.zFd8mP/database`（1198 ms）与 `/tmp/lexi-restore-drill.zRCtvz/database`（1090 ms）。
- **七段真实升级**：各历史版本分别来自固定提交（0.8–0.14 构建 `hhf-RxKwapEX4j-wCia4v`、`owCilh9ujjt_iYmowp1if`、`u4jianrKc8gMyFjo3MuqA`、`R8I-9Q5Sw6t5uDil2hy0h`、`_4Ma8ipUx7zxK11gHV2ZT`、`3fhhrq0LwYK-n4VotNwSW`、`2PfEDiM1Ne_lXz-Hq2UEB`）。`0.8→0.9`（62276，`/tmp/lexi-upgrade-09.XUwnqa`）、`0.9→0.10`（62308，`/tmp/lexi-upgrade-010.l9jcgm`）、`0.10→0.11`（62358，`/tmp/lexi-upgrade-011.BGQf7w`）、`0.12→0.13`（62443，`/tmp/lexi-upgrade-013.0Bv0Sa`）、`0.13→0.14`（62496，`/tmp/lexi-upgrade-014.mhy8ZI`）均首跑通过。`0.11→0.12` 首跑 `/tmp/lexi-upgrade-012.nQIMj5`（62402）与 `0.14→0.15` 首跑 `/tmp/lexi-upgrade-015.An9UIv`（62564）因离线开关与即刻同步时序竞态失败（保留原日志与原库）；使用同一组构建与原样脚本在全新临时库重试 `upgrade12-recheck`（62677，`/tmp/lexi-upgrade-012.RZnVhl`）与 `upgrade15-recheck`（62723，`/tmp/lexi-upgrade-015.YNG5Gd`）均通过，停服查账及重放去重 9→11。
- **原版 WKWebView 暂未通过（系统锁屏）**：`xcrun swiftc` 编译 `tests/mobile-offline-webkit.swift` 通过，但测试前后控制台均处于锁屏状态（`CGSSessionScreenIsLocked: True`），WebKit 报告 `document.visibilityState === "hidden"` 导致 `/wordbooks` 水合超时（`accepted-v2/webkit.log`）。未篡改原脚本或跳过检查；待桌面解锁后在 `accepted-v2/site` 原样补跑并完成最终验收提交与 `v0.16-prompts.md`。
- **0.15.0 本机预览已启用**：从 `13342a2b1495de631166eb75366c2641b36e9abf` 另行导出至 `/tmp/lexi-integration-v0.15.WXvx1s/show/site`，生产构建 `6Kp8-Olbf9IowNMcDzyTj`。首次启动 PID `40005`（`LEXI_ISOLATED_PREVIEW=1`，双 origin `http://127.0.0.1:42115`，打开 `/private/tmp/lexi-integration-v0.15.WXvx1s/database/lexi.sqlite`），11 路静态/页面路由 HTTP 200（`show/http.log`），在 `42115` 复跑 `integration-v015-browser.mjs` 通过，前后 8 次外壳 SHA-256 一致；8 张截图保存在 `data/preview-0150/` 并逐张复核无误。

<a id="v015-unlocked"></a>

### 桌面解锁后原版 WKWebView 复验通过

桌面控制台解锁后，未改动代码或脚本，直接在 `/tmp/lexi-integration-v0.15.WXvx1s/accepted-v2/site`（精确构建 `Z5blSSt1AG3c1y7_6CMoI`、端口 `127.0.0.1:42116`、`LEXI_DATA_DIR=/tmp/lexi-integration-v0.15.WXvx1s/accepted-v2/database`）补充执行原版 `tests/mobile-offline-webkit.swift`：

- 复验前后均核实 `ioreg` 控制台未锁屏：`Console, lock flag [(True, False)]`。
- 保留原锁屏失败日志 `accepted-v2/webkit.log`（`FAIL webkit 1`）不覆盖；新编译输出 `accepted-v2/wk-unlocked` 与日志 `accepted-v2/webkit-unlocked.log`、`accepted-v2/results` 记录 `PASS swift-unlocked 0` 与 `PASS webkit-unlocked 0`。
- 原版脚本通过 WebKit offline shell（320/390/844/1280 视口、根字号 16/24px、访客长词、键盘 1 键作答、焦点、本地暂存与刷新续答），输出 `PASS WebKit offline shell, local fixture, 1 key, focus, storage and reload. No SW, Safari or device claim.`；执行前后 4 项外壳 SHA-256 另核 8 次（`accepted-v2/verified` 合计 320 行）。复验结束后 `42116` 已停止释放，主仓库三份受保护文件 `main.sha` 校验通过。
- 边界说明：本检查仅代表 macOS 本机 WKWebView 有限离线外壳检查，不能代替真实 iOS/Android 手机、Safari、PWA 系统安装或真实 Service Worker 断网场景。

<a id="v015-final"></a>

## 0.15.0 四任务本机验收完成 · 2026-12-15

在 `/Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study` 的 `codex/integration-v0.15` 从固定基线 `ef184a180ec9339e1d7cc4a8fedac6f072e17b3a` 开始。C（`choice-review`）、A（`mistake-practice`）、B（`weekly-books`）、D（`book-topics`）四项已全部纳入，无暂缓，合并提交与双亲关系见[协调接入](#v015-feature)，三次 `HANDOFF.md` 末尾追加冲突均核对三方后保留双方原文。

最终功能与测试提交为 **`13342a2b1495de631166eb75366c2641b36e9abf`**；本次完整验收提交可通过 `git log --first-parent --grep="accept 0.15.0 after unlocked webkit" -1 --format=%H` 查询。各阶段首轮与次轮证据（`smoke1`、`final`、`accepted-final`、锁屏 `accepted-v2/webkit.log`、`upgrade12`/`upgrade15` 首跑失败日志及 `history8–history14` 独立构建）均完整保留在 `/tmp/lexi-integration-v0.15.WXvx1s`。

- `accepted-v2/site`（`13342a2`，`BUILD_ID` `Z5blSSt1AG3c1y7_6CMoI`）：289/289 单测、10 套专项单测、`lint`、52/52 生产构建、`tsc --noEmit`、`test:api`（端口 60422）、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`、5 项离线工具及隔离扫描（`1026`/`1035`×4）、**38/38** 串行 Chrome（含 304 次外壳 SHA-256 核对，另加 `webkit` 前后各 8 次共 320 行记录于 `accepted-v2/verified`）、278 页 A4 打印核验（18 + 108 + 152 页，最小边距 13.90 mm）、两轮合成 SQLite 恢复演练（41984）、0.8 → 0.15 全部七段升级（`upgrade12`/`upgrade15` 初次竞态失败，同批构建全新库原脚本重试通过），以及解锁后的原版 WKWebView 有限复验全部通过。另在 `history14/site` 原样通过 `tests/integration-v014-browser.mjs`。
- **0.15.0 本机独立预览**：`show/site`（同一 `13342a2` 独立导出，构建 `6Kp8-Olbf9IowNMcDzyTj`）原守护进程 PID `40005` 因宿主会话重启退出后，已从同一不变的 `show/site` 目录按 `LEXI_ISOLATED_PREVIEW=1`、双 origin `http://127.0.0.1:42115`、`LEXI_DATA_DIR=/tmp/lexi-integration-v0.15.WXvx1s/database` 重新拉起，现由 PID **`61140`** 监听 `127.0.0.1:42115`。已核验 `lsof` 工作目录为 `/private/tmp/lexi-integration-v0.15.WXvx1s/show/site`、打开 `/private/tmp/lexi-integration-v0.15.WXvx1s/database/lexi.sqlite`，且 `/`、`/app`、`/wordbooks`、`/wordbooks/import`、`/mistakes`、`/stats`、`/reports`、`/account`、`/account/check-export`、`/sw.js`、`/manifest.webmanifest`、`/api/account` 共 12 路路由全部返回 HTTP 200（`show/http-recheck.log`）。主要试用入口：[学习首页](http://127.0.0.1:42115/app)、[错题筛选专项](http://127.0.0.1:42115/mistakes)、[学习报告](http://127.0.0.1:42115/reports)、[我的词书](http://127.0.0.1:42115/wordbooks) 与 [账号与同步](http://127.0.0.1:42115/account)。8 张独立截图保存于本树 `data/preview-0150/`。
- **当前实际边界**：本机仅验证桌面 Chrome 159（含模拟窄屏/触控）、macOS WKWebView 有限离线外壳、合成账号与临时库。尚未完成真实 iOS/Android 手机全流程、Safari 浏览器、PWA 系统安装、专业真人内容审校、实体打印、真实 AI 模型调用、正式数据库恢复、自动异地备份、HTTPS 或公网部署；未修改 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 主目录、正式库、主站 3000 及历史预览服务，也未推送或合并 `main`。下一步仅按本次验收提交编写 0.16.0 提示词，不代开窗口。

<a id="v016-start"></a>

## 0.16.0 开工 · 2026-12-15

当前协调任务 `integration-v0.16`，目录 `/Users/lanmao/.codex/worktrees/integration-v0.16/lexi-study`，分支 `codex/integration-v0.16`，固定基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48`。协调临时根 `/tmp/lexi-integration-v0.16.TmMfY9`，展示库在该根 `database`，预留 `127.0.0.1:42155`，尚未启动。主仓库受保护三文件哈希记录于 `/tmp/lexi-integration-v0.16.TmMfY9/main.sha`（3/3 OK），未改主目录，完整保留 `3000`、`41961`、`42035`、`42105` 与 `42115`（当前运行 PID `67115`）。

根据用户确认“路线 1”启动 0.16.0 四任务并行开发（任务说明见 [0.16.0 提示词](v0.16-prompts.md)）：`install-banner`（42151）、`book-mastery`（42152）、`review-ledger`（42153）、`browser-compat`（42154）。四项独立工作树均已从 `851b5aed6ff184561f7f253d6b2956f8304b1f48` 挂接；待四项均明确收尾并停写后，按 C、A、B、D 顺序独立归档复验并合并。此时尚无 0.16.0 代码验收。

### 历史基线已就绪

协调根 `histories.log` 与 `history8–history15` 已分别从固定提交 `git archive`，独立离线安装与生产构建；各历史升级脚本（`tests/upgrade-v09.mjs` 至 `tests/upgrade-v015.mjs`）均与目标基线逐字节一致。原 `tests/integration-v015-browser.mjs` 已在 `history15/site` 原样通过，前后 8 次外壳 SHA-256 一致。

- 0.8 归档 `eb807bfc03f4e55b628eebdfedbae180add282a8`，构建 `lGdNYkeCYGLReiArqlkB6`。
- 0.9 归档 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`，构建 `LERHaWLhnU9KtL7YRs0bE`。
- 0.10 归档 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`，构建 `jpKvoqbNiOtjmtfI-_mw-`。
- 0.11 归档 `f858dcf5ae3f665b6edb8875230f775bf84041fb`，构建 `UVTXoihN9llt3AEExDJqL`。
- 0.12 归档 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`，构建 `gskEH-HiZ1lOBpn-CVej4`。
- 0.13 归档 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4`，构建 `BYaC2dZ9vCH7LydV4HQjE`。
- 0.14 归档 `ef184a180ec9339e1d7cc4a8fedac6f072e17b3a`，构建 `53WFEGlhnTnn8-HiydhtA`。
- 0.15 归档 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，构建 `pTwG-yWfJDT7-bZoQEzpF`。

<a id="v016-review"></a>

### 逐项代码审阅与独立复验

四个锁定头共同基线均为 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，主仓库三份受保护文件 SHA-256 核对 3/3 OK。四份差异（`install-banner.diff`、`book-mastery.diff`、`review-ledger.diff`、`browser-compat.diff`）均通过 `git diff --check`，均在各自授权范围且 `HANDOFF.md` 均为基线尾部纯追加，未改动依赖、题库、排期、同步协议或外壳。

- **C (`review-ledger`, `97cf393d32629475b384aa0e3ba775b361c6da23`)**：新增 `tools/review-ledger/`、`scripts/build-review-ledger.mts`、`docs/review-ledger.md`、`tests/review-ledger.test.ts` 与 `tests/review-ledger-browser.mjs`（及报告/HANDOFF）；校验三册正式 CSV 与两份第二例句 JSON 共 5 项 SHA-256，生成严格 CSP（`default-src 'none'`、`connect-src 'none'`）单文件离线 HTML，支持匿名单份导出/导入与多份汇总及显式分歧标记、零持久化零改写正式词库。
- **A (`install-banner`, `6f9aea96da8cab2fd141c041efa80156a08b5087`)**：仅修改 `components/pwa-register.{tsx,module.css}` 并新增 `lib/install-banner.ts` 与测试；窄屏下隐藏冗余副标题保持单行紧凑且保留 `>= 44px` 安全触控目标与 `sessionStorage` 会话关闭，不改动离线、更新或 `canRefresh()` 草稿保护规则。
- **B (`book-mastery`, `b25ecb18cf3c454c0b07cbb7d79267738c6f67f2`)**：仅修改 `components/study-stats.{tsx,module.css}` 并新增 `lib/book-mastery.ts`、`components/book-mastery/` 与测试；按真实 `word.id` 汇总各在用词书已学/未学/待巩固/到期/收藏与熟悉度分布，支持分批展开与键盘焦点保持，严格隔离已归档词书且查看零写入。
- **D (`browser-compat`, `536ee054b85877012ccb58e8b8653d19888c71c5`)**：仅在 `app/layout.tsx` 最小挂载 `<BrowserCompatNotice />`，新增纯 ES5 语法前置探针 `lib/browser-compat.ts` 与测试；现代浏览器零 DOM 零 CLS 零请求，不将 CSP `EvalError` 误判为旧语法，缺失接口或不支持 `?.`/`??` 时即时呈现中文升级提示并支持安全关闭。

四个锁定提交分别 `git archive` 至 `reviewC`、`reviewA`、`reviewB`、`reviewD` 独立离线安装、构建并通过通用检查、专项单测与对应串行 Chrome 159（每套前后核对四外壳 SHA-256）：

|任务|精确 HEAD|目录及端口|构建 ID|总单测 / 本项|串行 Chrome|哈希数|
|---|---|---|---|---|---|---|
|C · review-ledger|97cf393d32629475b384aa0e3ba775b361c6da23|reviewC / 42153|J-wCYhkpo4TvOgx0j1KCh|296 / 7|content-quality content-trial trial-summary review-packet example-review choice-review review-ledger|56|
|A · install-banner|6f9aea96da8cab2fd141c041efa80156a08b5087|reviewA / 42151|cr-tBYrfZGFsO60T1DGaq|292 / 3|pwa offline-study offline-export mobile-offline integration-v015 install-banner|48|
|B · book-mastery|b25ecb18cf3c454c0b07cbb7d79267738c6f67f2|reviewB / 42152|wicug_cIOlzF9TBhBV9cB|293 / 4|study-framework study-planner due-breakdown spelling-review weekly-books integration-v015 book-mastery|56|
|D · browser-compat|536ee054b85877012ccb58e8b8653d19888c71c5|reviewD / 42154|nYvKQ8qF4X8dIqEX1NYBo|297 / 8|study-framework pwa mobile-offline device-readiness integration-v015 browser-compat|48|

`reviewC` 全部六项离线工具均生成到各自新建目录（`/tmp/lexi-content-trial.nTclOY`、`/tmp/lexi-trial-summary.KyPMMj`、`/tmp/lexi-review-packet.47ZOEz`、`/tmp/lexi-example-review.UM4ys6`、`/tmp/lexi-choice-review.lFZzEG`、`/tmp/lexi-review-ledger.iSuoZv`）并通过隔离扫描与全部四套 A4 PDF 打印核验（盲测清单 18 页、第二例句 108 页、选择题 152 页、审校记录汇总 79 页；见 `reviewC/print.log`）。四项均无未解决项（`pending []`），临时服务均已释放，下一步按 C、A、B、D 顺序逐项合并与暂存树复验。

### 合并 C · review-ledger

第一亲本 1fd86915c8e964fdb451196842bbaaff035004fe，第二亲本 97cf393d32629475b384aa0e3ba775b361c6da23。自动合并，未冲突。逐项比对暂存文件与交付，复验树 0ce901f5195518605de08ef28fdbe2bb514684ff，mergeC/site，端口 42163，构建 pKElBlOJ0fbqZ5A2jnbvc。通用检查通过，单测 296/296，6 项离线工具扫描与全部 4 套 PDF 打印核验通过，专项和 content-quality content-trial trial-summary review-packet example-review choice-review review-ledger 通过（首次因 `note.py` 相对路径报错暂停于提交前，已在原暂存树与 `MERGE_HEAD` 核对后直接补写提交，未重复合并）。主目录哈希一致。

### 合并 A · install-banner

第一亲本 714c98667e27698c98506b90ab536a38a9b3ae70，第二亲本 6f9aea96da8cab2fd141c041efa80156a08b5087。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 359ced322f58a1cd0353c4fb994c99d5906712fb，mergeA/site，端口 42161，构建 ydPzzU5wLmnqlT8_h7j2-。通用九项通过，单测 299/299，专项和 pwa offline-study offline-export mobile-offline integration-v015 install-banner 通过。主目录哈希一致。

### 合并 B · book-mastery

第一亲本 07e92239ab04beb7896ebfe56f3712f5d7d2008a，第二亲本 b25ecb18cf3c454c0b07cbb7d79267738c6f67f2。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 439d99ac3a089b2e39276776f99580c1a534fc12，mergeB/site，端口 42162，构建 3Nk5sp2IC_fVaNIU0GNP0。通用九项通过，单测 303/303，专项和 study-framework study-planner due-breakdown spelling-review weekly-books integration-v015 book-mastery 通过。主目录哈希一致。

### 合并 D · browser-compat

第一亲本 ccad4ddd92c3c4e58bc8d119edd1972b376cefc1，第二亲本 536ee054b85877012ccb58e8b8653d19888c71c5。仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。逐项比对暂存文件与交付，复验树 3b677463e8a6ae0dcde8f21f06e1b5524dffb5f3，mergeD/site，端口 42164，构建 x8x5hbGHsCLepmWOEeqYT。通用九项通过，单测 311/311，专项和 study-framework pwa mobile-offline device-readiness integration-v015 browser-compat 通过。主目录哈希一致。

<a id="v016-feature"></a>

### 0.16.0 协调接入与初测

已接入 `package.json` 与 `package-lock.json` 顶层及内部根 `0.16.0` 版本（依赖未变），调整 `components/app-shell.tsx`（`/stats` 与 `/wordbooks#offline` 提示）与 `components/landing-page.tsx` 对应链接文案；新增联合浏览器脚本 `tests/integration-v016-browser.mjs` 与升级脚本 `tests/upgrade-v016.mjs`；原 `tests/integration-v015-browser.mjs` 仅第 66 行改为动态读取同目录 `package.json` 版本号并全字匹配，其余 37 份基线浏览器脚本及全部旧升级脚本保持字节一致。

|窗口|合并提交|第一亲本|第二亲本|
|---|---|---|---|
|C|714c98667e27698c98506b90ab536a38a9b3ae70|1fd86915c8e964fdb451196842bbaaff035004fe|97cf393d32629475b384aa0e3ba775b361c6da23|
|A|07e92239ab04beb7896ebfe56f3712f5d7d2008a|714c98667e27698c98506b90ab536a38a9b3ae70|6f9aea96da8cab2fd141c041efa80156a08b5087|
|B|ccad4ddd92c3c4e58bc8d119edd1972b376cefc1|07e92239ab04beb7896ebfe56f3712f5d7d2008a|b25ecb18cf3c454c0b07cbb7d79267738c6f67f2|
|D|b2b9443ef145ae19759b5298f7697c4d253a4562|ccad4ddd92c3c4e58bc8d119edd1972b376cefc1|536ee054b85877012ccb58e8b8653d19888c71c5|

首轮初验归档 `smoke1/site`（暂存树 `ed0a1e5b46586c690cfd33fe5fed8203d55a10c2`，42158，构建 `D8qw_dHpy2vp2dV5QvXmL`）通过 `npm test` 311/311、4 项专项单测、`lint`、`build`、`tsc`、五项 `test:*`（模拟 AI）及 `integration-v016`、`integration-v015`、`install-banner`、`book-mastery`、`browser-compat` 5 套 Chrome，并已逐张核查 `smoke1/shots-integration-v016/` 下 8 张 PNG；该轮 `upgrade-v016.mjs` 因使用精确名称 `"职场沟通"` 未匹配到 `"职场沟通 50 词（原创测试）"` 而超时（保留日志）。修正 `tests/upgrade-v016.mjs` 匹配正则后于 `smoke2/site`（暂存树 `b882ab6851fbfd84a8d3249c93fae4def9251a14`，42159，构建 `qSnwCoP8S1AqBlH6qAZOi`）复验通过 `0.15 → 0.16`（`/tmp/lexi-upgrade-016.6iZzQy`，64942，离线账本 9，补传去重后 11）与 `integration-v016`。下一步从本次候选功能提交独立归档执行 `accepted-final` 43 套全量终验与独立展示。

<a id="v016-browser"></a>

### 43 套串行 Chrome、解锁 WKWebView 与打印核验（accepted-final）

从最终候选功能提交 **`1b5ff59887e22e5a46bde1d24a02a20026a704d1`** 独立导出至 `/tmp/lexi-integration-v0.16.TmMfY9/accepted-final/site`，端口 `127.0.0.1:42156`（测试后已释放），生产构建 `_W3Cbboi1Cs1jOHLcrWM5`。`npm test` **311/311**（`0` 失败、`0` 跳过），14 套专项单测日志全数通过且均 `fail 0`（`install-banner` 3、`book-mastery` 4、`review-ledger` 7、`browser-compat` 8、`mistake-practice` 5、`weekly-books` 5、`choice-review` 7、`book-topics` 7、`content-quality` 8、`content-trial` 7、`trial-summary` 8、`review-packet` 9、`example-review` 9、`restore-drill` 7），`npm run lint`、52/52 页面构建、`tsc --noEmit`、`test:api`（临时端口 `65189`）、`test:wordbooks`、`test:content`、`test:quality` 与本地模拟 `test:ai` 通过；`package.json` 及 `package-lock.json` 顶层与内部根均为 `0.16.0`。

六项离线工具均输出至各自新建私有目录并通过构建隔离扫描（`content-trial` 及 `isolation` 为 `1093` 项，其余五项及联合扫描为 `1102` 项）：

~~~text
/tmp/lexi-content-trial.w19OEO
/tmp/lexi-trial-summary.aOlMsM
/tmp/lexi-review-packet.MBDm3B
/tmp/lexi-example-review.9rmQ25
/tmp/lexi-choice-review.VkR09o
/tmp/lexi-review-ledger.3gsA5m
~~~

- **43/43 串行 Chrome 与解锁 WKWebView**：Chrome `159.0.8154.60` 串行通过全部 **43/43** 套浏览器脚本（38 基线 + `install-banner`、`book-mastery`、`review-ledger`、`browser-compat`、`integration-v016`）；37 份基线浏览器脚本与 `history15` 逐字节一致，仅 `tests/integration-v015-browser.mjs` 第 66 行改为动态读取同目录 `package.json` 版本号并全字匹配。另在桌面解锁状态下（测试前后 `ioreg` 均核实 `Console, lock flag [(True, False)]`）原样通过 `tests/mobile-offline-webkit.swift` 有限检查，输出 `PASS WebKit offline shell, local fixture, 1 key, focus, storage and reload. No SW, Safari or device claim.`；Chrome 与 WKWebView 前后核对 `public/{sw.js,offline.html,offline-store.js,offline-study.js}` SHA-256 共 **352** 行记录于 `accepted-final/verified`（`344 + 8`），`accepted-final/results` 共 **92** 行全部为 `PASS`。
- **357 页 A4 打印核验**：`accepted-final/print.log` 核验盲测清单 18 页（`all 1..18`）、第二例句工作表 108 页（`all 75` + `campus 25` + `topic 5` + `last 1` + `fifth 2`）、选择题工作表 152 页（题面 `75+25+5+1+2` + 答案 `30+10+2+1+1`）与审校记录汇总工具 79 页（`draft-single` 18 + `summary-conflict` 2 + `summary-revise-conflict` 2 + `summary-all` 51 + `summary-topic` 5 + `summary-empty` 1）全部通过，合计 **357** 页，最小边距 `13.83 mm`。

<a id="v016-accepted"></a>

### 恢复演练、八段升级与 42155 本机预览

- **两轮恢复演练**：均使用 `NODE_ENV=production` 在 `41984` 端口通过，见 `accepted-final/restorepaths`：`/tmp/lexi-restore-drill.8BGUX5`（`aaafaaca`，全流程 `1245 ms`）与 `/tmp/lexi-restore-drill.toMi0t`（`daaaaaaa`，全流程 `1118 ms`）。
- **八段真实升级全部首跑通过（零重试）**：各历史版本来自固定提交归档 `history8–history15`（构建 `lGdNYkeCYGLReiArqlkB6`、`LERHaWLhnU9KtL7YRs0bE`、`jpKvoqbNiOtjmtfI-_mw-`、`UVTXoihN9llt3AEExDJqL`、`gskEH-HiZ1lOBpn-CVej4`、`BYaC2dZ9vCH7LydV4HQjE`、`53WFEGlhnTnn8-HiydhtA`、`pTwG-yWfJDT7-bZoQEzpF`），全部一次性通过（`upgrade-sha` 前后 8 行一致，`final outstanding []`）：
  - `0.8→0.9`：`/tmp/lexi-upgrade-09.J7dWCx`，端口 `51444`。
  - `0.9→0.10`：`/tmp/lexi-upgrade-010.phWf0x`，端口 `51477`，revision `7 → 9`。
  - `0.10→0.11`：`/tmp/lexi-upgrade-011.1FDdod`，端口 `51508`，revision `9 → 11`。
  - `0.11→0.12`：`/tmp/lexi-upgrade-012.zfKdiM`，端口 `51533`，revision `9 → 11`。
  - `0.12→0.13`：`/tmp/lexi-upgrade-013.sqhL0c`，端口 `51559`，revision `9 → 11`。
  - `0.13→0.14`：`/tmp/lexi-upgrade-014.oiVt24`，端口 `51593`，revision `9 → 11`。
  - `0.14→0.15`：`/tmp/lexi-upgrade-015.6oOVh6`，端口 `51641`，revision `9 → 11`。
  - `0.15→0.16`：`/tmp/lexi-upgrade-016.YHyt2B`，端口 `51693`，revision `9 → 11`。
- **0.16.0 本机独立预览已启用**：从 `1b5ff59887e22e5a46bde1d24a02a20026a704d1` 另行独立导出至 `/tmp/lexi-integration-v0.16.TmMfY9/show/site`，生产构建 `pKHgzRxJ1PFJ3RvejnqUo`。以脱离宿主会话的独立子进程启动 `127.0.0.1:42155`（`PID 18327`、`PPID=1`、`STAT=Ss`，记录于 `show/server-live.pid`；`LEXI_ISOLATED_PREVIEW=1`、双 origin `http://127.0.0.1:42155`、`LEXI_DATA_DIR=/tmp/lexi-integration-v0.16.TmMfY9/database`），已核验 `lsof` 工作目录 `/private/tmp/lexi-integration-v0.16.TmMfY9/show/site` 与打开 `/private/tmp/lexi-integration-v0.16.TmMfY9/database/lexi.sqlite`。12 路路由（`/`、`/app`、`/wordbooks`、`/wordbooks/import`、`/mistakes`、`/stats`、`/reports`、`/account`、`/account/check-export`、`/sw.js`、`/manifest.webmanifest`、`/api/account`）全部返回 HTTP 200（`show/http.log`），在 `42155` 实跑 `tests/integration-v016-browser.mjs` 通过，四项外壳哈希 `show/shell.sha` 一致；8 张截图保存在本树 `data/preview-0160/`（`v016-home1280.png`、`v016-mastery1280.png`、`v016-install-app390.png`、`v016-install-study390.png`、`v016-stats-mastery320.png`、`v016-offline390.png`、`v016-compat-legacy320.png`、`v016-compat-legacy1280.png`）并已逐张核查无误。

<a id="v016-final"></a>

## 0.16.0 四任务本机验收完成 · 2026-12-16

在 `/Users/lanmao/.codex/worktrees/integration-v0.16/lexi-study` 的 `codex/integration-v0.16` 从固定基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48` 开始。C（`review-ledger`）、A（`install-banner`）、B（`book-mastery`）、D（`browser-compat`）四项已全部纳入，无暂缓，合并提交与双亲关系见[协调接入](#v016-feature)，三次 `HANDOFF.md` 末尾追加冲突均核对三方后保留双方原文。

最终功能与测试提交为 **`1b5ff59887e22e5a46bde1d24a02a20026a704d1`**；本次完整验收提交可通过 `git log --first-parent --grep="accept 0.16.0" -1 --format=%H` 查询。各阶段证据（`history8–history15`、`reviewC/A/B/D`、`mergeC/A/B/D`、`smoke1`、`smoke2` 与 `accepted-final`）均完整保留在 `/tmp/lexi-integration-v0.16.TmMfY9`。

- **核心指标**：`accepted-final/site`（`1b5ff59`，`_W3Cbboi1Cs1jOHLcrWM5`）完成 311/311 单测、14 套专项单测、`lint`、52/52 页面构建、`tsc --noEmit`、`test:api`（65189）、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`、6 项离线工具及隔离扫描（`1093`/`1102`×5）、**43/43** 套串行 Chrome 159、解锁状态下的原版 `tests/mobile-offline-webkit.swift`（共 352 行外壳校验一致）、**357** 页 A4 PDF 核验（18 + 108 + 152 + 79 页，最小边距 `13.83 mm`）、2 轮合成 SQLite 恢复演练（`41984`），以及 0.8 → 0.16 全部 8 段升级首次运行通过；并在 `history15/site` 原样通过未经修改的 `tests/integration-v015-browser.mjs`。
- **本机预览与现场保护**：[0.16.0 学习首页](http://127.0.0.1:42155/app) 现由脱离宿主进程 `PID 18327`（`PPID=1`，`STAT=Ss`）持续提供；完整保留 `3000`、`41961`、`42035`、`42105`、`42115` 既有服务与 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 主仓库（`main.sha` 3/3 OK），未推送或合并 `main`。
- **当前实际边界**：本机仅验证桌面 Chrome 159（含模拟窄屏/触控与模拟旧浏览器缺失接口）、macOS 解锁 WKWebView 有限离线外壳、合成账号与临时库。尚未在真实安卓/iOS 设备（如 ZTE 8012N / 百度 Chromium 76、RMX5062 Chrome 138、iOS Safari）重新实测，也未完成 PWA 系统安装、专业真人内容审校、实体打印、真实 AI 模型调用、正式数据库恢复、自动异地备份、HTTPS 或公网部署。[下一轮 0.17.0 分工与接手](v0.17-prompts.md)已基于本次验收提交 `46d3795d906b7dd9eb1d630f2ba20fdf03c45dac` 编写就绪，**尚未创建 0.17.0 工作树、分支或窗口**。

<a id="v017-start"></a>

## 0.17.0（公网发布准备 M1）开工 · 2026-12-16

当前协调任务 `integration-v0.17`，目录 `/Users/lanmao/.codex/worktrees/integration-v0.17/lexi-study`，分支 `codex/integration-v0.17`，固定基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`（在 `0.16.0` 验收提交 `46d3795d906b7dd9eb1d630f2ba20fdf03c45dac` 基础上仅追加 `docs/parallel/v0.17-prompts.md` 与文档索引，运行代码完全等价）。协调临时根 `/tmp/lexi-integration-v0.17.PBSsKs`，展示库在该根 `database`，预留预览端口 `127.0.0.1:42185`，尚未启动。主仓库受保护三文件哈希记录于 `/tmp/lexi-integration-v0.17.PBSsKs/main.sha`（3/3 OK），未改主目录，完整保留 `3000`、`41961`、`42035`、`42105`、`42115` 与 `42155`（PID `18327`）。

按用户最新确认，优先推进“公网发布准备 M1”（并优先面向 **Mac mini + Cloudflare Tunnel** 部署方式；此前 [v0.17-prompts.md](v0.17-prompts.md) 中的功能体验草案仅保留作后续阶段参考，不再为该四项建树）。已从固定基线串行挂接四棵独立开发树并启动并行实现与验收：

- A `public-auth-ops`（端口 `42181`，目录 `/Users/lanmao/.codex/worktrees/public-auth-ops/lexi-study`，分支 `codex/public-auth-ops`）：在线改密、可选邀请码注册与服务端 CLI 管理员重置口令；
- B `public-security-edge`（端口 `42182`，目录 `/Users/lanmao/.codex/worktrees/public-security-edge/lexi-study`，分支 `codex/public-security-edge`）：IP + 账号双层限流、生产安全响应头与 `/api/health` 探针；
- C `public-launch-pages`（端口 `42183`，目录 `/Users/lanmao/.codex/worktrees/public-launch-pages/lexi-study`，分支 `codex/public-launch-pages`）：AI 公开状态开关（`auto` / `coming-soon` / `hidden` / `enabled`）与公开 `/privacy` 隐私数据说明页；
- D `public-ops-kit`（端口 `42184`，目录 `/Users/lanmao/.codex/worktrees/public-ops-kit/lexi-study`，分支 `codex/public-ops-kit`）：生产备份校验/轮转脚本与 Mac mini Cloudflare Tunnel + Linux 迁移通用部署模板与手册（`docs/DEPLOY.md`）。

待四项均明确收尾并停写后，按 `C → A → B → D` 顺序独立归档复验并合并。此时尚无 `0.17.0` 代码验收。

<a id="v017-review"></a>

### 0.17.0 基线复核与四分支独立归档复验

四个分支均已明确停写并提交收尾（共同基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`，`git diff --check` 全部 0 异常），主仓库三份受保护文件 SHA-256 核对 `3/3 OK`；`public-security-edge` 文档与交接已补齐并提交为 `5c6b36e82892a23534e5d9597ef938843e23cacd`。另有 `0.16.0` 基线 `history16/site`（构建 `1NU0g6AwJS4LdGIbVU2_g`）在 `127.0.0.1:42187` 原样通过 `tests/integration-v016-browser.mjs`，端口已释放。

|任务|精确 HEAD|归档目录 / 端口|构建 ID|总单测 / 专项|独立核验项|外壳 SHA-256|
|---|---|---|---|---|---|---|
|C · public-launch-pages|`7852eb31208cb5e3bd297debbf3190eae6edbab2`|`reviewC` / `42188`|`KYPVqP269hP0HBciaWSOj`|314 / 3|`lint`、`53/53`、`tsc`、`test:api`（`61216`）、`wordbooks/content/quality/ai`、`public-launch-pages-browser`、`integration-v016-browser`|8/8 OK|
|A · public-auth-ops|`9b4c3b3c93f731a2414be41758a9ddb6d7768e18`|`reviewA` / `42189`|`m6_9Mx4qSOHFF4H1hRS-b`|315 / 4|`lint`、`52/52`、`tsc`、`test:api`（`49161`）、`wordbooks/content/quality/ai`、`public-auth-ops-browser`、`offline-export-browser`、`export-check-browser`、`integration-v016-browser`|16/16 OK|
|B · public-security-edge|`5c6b36e82892a23534e5d9597ef938843e23cacd`|`reviewB` / `42190`|`eYZbJuuzm1N4pVYG3zbQU`|317 / 6|`lint`、`53/53`、`tsc`、`test:api`（`51446`）、`wordbooks/content/quality/ai`、`public-security-edge-browser`、`pwa-browser`（`LEXI_V4_PUBLIC`）、`offline-study-browser`、`browser-compat-browser`|16/16 OK|
|D · public-ops-kit|`190af77b1c27911374b22b7c4eca05691cdab41b`|`reviewD` / `41984`|`3dnKC7xh2IjeOX2yXcV8D`|318 / 7|`lint`、`52/52`、`tsc`、`test:api`（`51724`）、`wordbooks/content/quality/ai`、`deploy/.env.production.example` 存在且零真实密钥/域名、`bash -n`、`plutil -lint`、`restore-drill.test.ts`（7/7）、`verify-restore-drill.mts`（`/tmp/lexi-restore-drill.M6vAQ3/database`、`aadaaaba`、`1109 ms`）|未变更|

四项复验全部一次性通过且临时端口（`42187–42190`、`41984`）均已释放。下一步按 **C → A → B → D** 顺序逐项 `git merge --no-ff --no-commit` 并导出暂存树独立复验后提交，再在协调接入阶段补齐 `app/api/account/route.ts` 限流、`aiHidden` 运行时导航隐藏与页脚/账号说明 `/privacy` 入口。

<a id="v017-feature"></a>

### 0.17.0 协调接入与初测

已按 **C → A → B → D** 完成四项双亲合并（每次均先导出暂存树执行离线安装、`npm test`、`lint`、`build`、`tsc --noEmit` 复验；`mergeD` 另含 `test:api` 与 `tests/backup-ops.test.ts`），无任何代码冲突（仅 A/B/D 在 `HANDOFF.md` 末尾追加位置保留双方原文）：

|窗口|合并提交|第一亲本|第二亲本|暂存树构建 ID|单测|
|---|---|---|---|---|---|
|C|4846c58a7db20476511a659c9c0da0db34853c3d|66613d0a02cd4836857f2f46bd94db4b1c9dae4f|7852eb31208cb5e3bd297debbf3190eae6edbab2|i4dRf3feczaHJCJB4SuXB|314/314|
|A|b196ade80f54095f413a5fe8bc9d387307743f0b|4846c58a7db20476511a659c9c0da0db34853c3d|9b4c3b3c93f731a2414be41758a9ddb6d7768e18|DO9M6AR_gWJcjIJ_K6CR-|318/318|
|B|d62c5b8a83b81269ab3fc1050d0736caa57f9a33|b196ade80f54095f413a5fe8bc9d387307743f0b|5c6b36e82892a23534e5d9597ef938843e23cacd|mG6pndK8cYe8syXdPHTNT|324/324|
|D|5b590207d7d172713efe1427fabbd0f169f9b27a|d62c5b8a83b81269ab3fc1050d0736caa57f9a33|190af77b1c27911374b22b7c4eca05691cdab41b|LF-T-UcVBhAc9ToiessBs|331/331|

协调接入改动范围：

- 统一 `package.json` 与 `package-lock.json` 顶层及内部根为 `0.17.0`（依赖零增减）；
- 在 `app/api/account/route.ts` 注册（`account-signup`）、登录（`account-login`）与改密（`account-password`）入口接入 `enforceRateLimit`（IP + 账号双层限流，超限返回 `429` + `Retry-After`），在 `lib/server/database.ts`（`replacePasswordAndRevokeSessions`）与 `lib/server/public-auth.ts`（`resetUserPassword`）同步清理对应 `acct:*` 限流计数（保持 `clearedAttempts` 仅统计 `auth_attempts`、表不存在时安全跳过且不改变 `user_version=1`）；
- 在 `GET /api/account` 仅当 `readAiPublicMode() === "hidden"` 时返回 `publicConfig.aiHidden = true`，经 `lib/sync-types.ts`、`lib/account-sync.ts` 与 `components/app-shell.tsx` 动态隐藏桌面侧栏与移动端“更多”菜单中的 `/ai-practice` 入口；
- 在 `components/app-shell.tsx` 页脚（保留独立 `<span>体验版 0.17.0</span>` 元素）、`components/landing-page.tsx` 页脚、`components/account-page.tsx` 右侧说明卡接入 `/privacy` 公开链接并补充 `app/globals.css` 换行与链接样式，同步更新 `docs/DEPLOY.md` 与 `0.17.0` 实装边界对齐；
- 仅修改 `tests/integration-v016-browser.mjs` 第 121 行动态读取 `package.json` 版本号（其余 42 份基线浏览器脚本及所有旧升级脚本保持字节一致），新增 `tests/public-integration.test.ts`（3 项单测）、联合浏览器脚本 `tests/integration-v017-browser.mjs` 与实升脚本 `tests/upgrade-v017.mjs`。

首轮初验归档 `smoke1/site`（暂存树 `tree.sha`，端口 `42191`，构建 `lqJzRUtHzC6OHPpEzex98`）通过 `npm test` **334/334**、`public-integration.test.ts` **3/3**、`lint`、`54/54` 构建、`tsc --noEmit`、五项 `test:*`（模拟 AI）及 `integration-v017`、`integration-v016`、`public-auth-ops`、`public-security-edge`、`public-launch-pages` 5 套 Chrome，并已逐张核查 `smoke1/shots-integration-v017/` 下 8 张 PNG；`upgrade-v017.mjs` 首跑在 `snapshot(0)` 遇 `setOffline(true)` 后浏览器异步补传竞态失败（`1 !== 0`，保留日志）。在 `tests/upgrade-v017.mjs` 断网后补充等待页面进入离线状态与网络探测断言后，于 `smoke2/site`（暂存树 `a191b0871ed0afd565738ec0c90a18e8123bc7e1`，端口 `42191`，构建 `sTEYSunYIFj2AgnHu89bs`）复验通过 `npm test` **334/334**、`lint`、`54/54` 构建、`tsc`、`0.16 → 0.17` 升级（`/tmp/lexi-upgrade-017.nAYIZ7`，`revision 9 → 11`）及 `integration-v017`（四外壳 SHA-256 全部 `OK`）。下一步从本次候选功能提交独立归档执行 `accepted-final` 47 套全量终验与 `42185` 独立展示。

<a id="v017-browser"></a>
### 2026-12-16 · 0.17.0 最终全量回归与浏览器/打印核验（`accepted-final`）

从候选功能提交 `ee102eb848c8f7e3636c71e74c4585d57dcdb8a3` 独立归档至 `/tmp/lexi-integration-v0.17.PBSsKs/accepted-final/site`（生产构建 `mB_dCC7nb_NGOenfFJFfv`，`54/54` 静态/动态页面，临时端口 `127.0.0.1:42186` 测后已释放，`results` 共 `106` 行：其中 `104 PASS`，另 `2` 行为 `0.10→0.11` 与 `0.11→0.12` 历史未改脚本首跑偶发 `setOffline(true)` 异步补传竞态，紧随其后的 `recheck` 均一次通过）：

- **自动化单测、专项与检查**：`npm test` **334/334**（`0` 失败、`0` 跳过）；**19 套**专项单测全通过（`backup-ops` 7、`book-mastery` 4、`book-topics` 7、`browser-compat` 8、`choice-review` 7、`content-quality` 8、`content-trial` 7、`example-review` 9、`install-banner` 3、`mistake-practice` 5、`public-auth-ops` 4、`public-integration` 3、`public-launch-pages` 3、`public-security-edge` 6、`restore-drill` 7、`review-ledger` 7、`review-packet` 9、`trial-summary` 8、`weekly-books` 5，均 `fail 0, skipped 0`）；`npm run lint`、`npm run build`（`54/54`）、`npx tsc --noEmit`、`test:api`（临时端口 `55486`）、`test:wordbooks`、`test:content`、`test:quality` 与本地模拟 `test:ai` 全通过。
- **6 项离线文档与审校工具**：独立生成至 `/tmp/lexi-content-trial.RCpLRb`、`/tmp/lexi-trial-summary.KBj39g`、`/tmp/lexi-review-packet.J20to0`、`/tmp/lexi-example-review.J7Xzi8`、`/tmp/lexi-choice-review.jOMcwY`、`/tmp/lexi-review-ledger.Gb0hgH`，6 轮隔离扫描全部通过（`1129` / `1138` 项）；A4 打印核验合计 **357 页**（`18 + 108 + 152 + 79` 页，最小边距 `13.83 mm`）。
- **47/47 串行 Chrome 与解锁 WKWebView**：Chrome `159.0.8154.60` 串行全通过 **47 套**浏览器测试——42 套与 `history16/site` 逐字节一致的原版基线脚本、`integration-v016`、`public-auth-ops`、`public-security-edge`、`public-launch-pages`（独立新鲜库 `/tmp/lexi-launch-pages.XXXXXX/database`）及 `integration-v017`（公共 `42186` 共享进程仅抬高服务侧阈值 `LEXI_RATE_LIMIT_SIGNUP_MAX=500` / `LOGIN=500` / `PASSWORD=500` / `PROGRESS=1000`）；桌面解锁状态下（测前/测后 `Console, lock flag [(True, False)]`）原样通过 `tests/mobile-offline-webkit.swift`（`PASS WebKit offline shell, local fixture, 1 key, focus, storage and reload. No SW, Safari or device claim.`）；`accepted-final/verified` 共 `384` 行（`376 + 8`）全数匹配仓库四外壳 SHA-256。

<a id="v017-accepted"></a>
### 2026-12-16 · 0.17.0 运维模板校验、SQLite 恢复演练与 9 段升级

- **部署模板与脚本校验**：`bash -n deploy/macos/backup-and-sync.sh` 与两份 macOS LaunchAgent `.plist` `plutil -lint` 全通过；`deploy/.env.production.example` 仅含占位变量，无真实密钥或域名。
- **两轮正式风格恢复演练**：`NODE_ENV=production` 于独立端口 `41984` 连跑 2 轮 `npx tsx scripts/verify-restore-drill.mts` 全通过（`/tmp/lexi-restore-drill.VtVaSV` 标签 `aaaaaaad` 耗时 `1235 ms`；`/tmp/lexi-restore-drill.zAPgqN` 标签 `afcaaaca` 耗时 `1105 ms`，`41984` 测后释放）。
- **0.8 → 0.17 全部 9 段真实升级**：独立构造历史版本并依次实升，`upgrade9`（`0.8→0.9`）、`upgrade10`（`0.9→0.10`）、`upgrade11-recheck`（`0.10→0.11`）、`upgrade12-recheck`（`0.11→0.12`）、`upgrade13`（`0.12→0.13`）、`upgrade14`（`0.13→0.14`）、`upgrade15`（`0.14→0.15`）、`upgrade16`（`0.15→0.16`）与 `upgrade17`（`0.16→0.17` 首次即过，临时库 `/tmp/lexi-upgrade-017.aIb9if`，`revision 9 → 11`）全部通过，`upgrade-sha` 176 行基线完全一致。

<a id="v017-final"></a>
### 2026-12-16 · 0.17.0 独立预览上线与核图验收

- **独立展示进程**：从功能提交 `ee102eb848c8f7e3636c71e74c4585d57dcdb8a3` 归档至 `/tmp/lexi-integration-v0.17.PBSsKs/show/site`（构建 `8YsMSJ46D2xGaMog-8_Yp`），由脱离会话的独立守护进程 **`PID 84261`**（`PPID=1`、`STAT=Ss`、`next-server v16.5.1`，`show/server-live.pid` = `84261`）监听 **`http://127.0.0.1:42185`**，启用 `LEXI_ISOLATED_PREVIEW=1`、`LEXI_DATA_DIR=/tmp/lexi-integration-v0.17.PBSsKs/database`、`LEXI_AI_PUBLIC_MODE=coming-soon`。
- **路由与现网复测**：`/`, `/privacy`, `/app`, `/wordbooks`, `/wordbooks/import`, `/mistakes`, `/stats`, `/reports`, `/account`, `/account/check-export`, `/sw.js`, `/manifest.webmanifest`, `/api/account`, `/api/health` 共 **14 路全部 HTTP `200`**（`show/http.log`）；对 `42185` 实跑 `tests/integration-v017-browser.mjs` 通过，四外壳 SHA-256 `4/4 OK`。
- **验收截图（8 张已逐张核查）**：保存在 `data/preview-0170/`（`v017-landing-390.png`、`v017-privacy-320.png`、`v017-privacy-1280.png`、`v017-account-password-390.png`、`v017-account-password-1280.png`、`v017-ai-coming-soon-390.png`、`v017-ai-hidden-nav-1280.png`、`v017-home-1280.png`），均清晰完整、无错位与横向溢出。
- **未宣称与待办边界**：主仓库 `main`（`721b798`）及已有预览 `3000`/`41961`/`42035`/`42105`/`42115`/`42155` 均未改动；尚未合入 `main`，尚未在真实 Mac mini + Cloudflare Tunnel 域名、真实 Android/iOS HTTPS 浏览器完成实机闭环测试，亦未完成真人词书内容审校与真实 AI 模型联调。

<a id="v018-start"></a>
## 2026-12-16 · 0.18.0 体验与数据安全完善并行开窗

- **共同基线**：`b636391d406d3fb5dba91eb5be01177a6de7570f`（`0.17.0` 验收提交）。
- **协调临时根**：`/tmp/lexi-integration-v0.18.A8d39j`（主仓库受保护文件 `main.sha` `3/3 OK`；保留 `3000`、`41961`、`42035`、`42105`、`42115`、`42155`、`42185`）。
- **四项并行分工**：
  - 窗口 A `export-restore-preview`（端口 `42201`，`/Users/lanmao/.codex/worktrees/export-restore-preview/lexi-study`）：`/account/check-export` 导出 JSON 只读恢复预检与冲突预览（零写入）。
  - 窗口 B `study-shortcuts-mobile`（端口 `42202`，`/Users/lanmao/.codex/worktrees/study-shortcuts-mobile/lexi-study`）：`/app` 移动端首屏快捷入口密度、46px 安全触控与底栏/更多交互优化。
  - 窗口 C `content-patch-preview`（端口 `42203`，`/Users/lanmao/.codex/worktrees/content-patch-preview/lexi-study`）：三册 150 词与 11 候选审校修订对照离线单 HTML 预览包与补丁草案工具（6 源文件 + 5 源文件双锚定 SHA-256，严禁自动改写正式库）。
  - 窗口 D `offline-quota-guard`（端口 `42204`，`/Users/lanmao/.codex/worktrees/offline-quota-guard/lexi-study`）：`/wordbooks#offline` 本机存储占用估算、高占比/受限安全引导与待同步队列保护。
  - 协调窗口 `integration-v0.18`（预览端口 `42205`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`）：四项独立归档复验、按 `C → A → B → D` 暂存复验合并、`0.18.0` 公共集成、52 套 Chrome 159、7 项离线工具、WKWebView、恢复演练与 10 段升级回归。

<a id="v018-review"></a>
### 2026-12-16 · 四分支停写审阅与独立归档复验（`history17` 与 `reviewC/A/B/D`）

确认 A、B、C、D 全部停写、无未提交改动、共同基线均为 `b636391d406d3fb5dba91eb5be01177a6de7570f`、无越界改动且四外壳 SHA-256 与基线完全一致后，在 `/tmp/lexi-integration-v0.18.A8d39j` 完成独立归档复验（端口 `42207–42211` 测后均已释放）：

- **`history17`（`b636391d406d3fb5dba91eb5be01177a6de7570f`，构建 `aqTGS-UvrQPmTpqyRZK-z`，端口 `42207`）**：原版 `tests/integration-v017-browser.mjs` 一次通过。
- **C `content-patch-preview`（`658b4a845fcac60098ed328e0cf24e0c3be6f5a4`，`reviewC`，构建 `cRHB7g8wGLlsGH3pyQ5k3`）**：`npm test` **343/343**、`content-patch-preview.test.ts` **9/9**、`lint`、`54/54` 构建、`tsc`、五项 `test:*`（模拟 AI）全通过；全部 **7 项**离线工具（含新增 `content-patch-preview` 产出 `/tmp/lexi-content-patch-preview.xKKNJf/content-patch-preview.html`）独立生成、7 轮 `--check-build` 隔离扫描（`1138` 项）与 7 套离线浏览器脚本（含 `content-patch-preview-browser.mjs` A4 PDF `76/7/2` 页、最小边距 `[14.02, 14.04, 13.83, 138]` mm）全通过，外壳 `4/4` 一致。
- **A `export-restore-preview`（`5dd0822eab8ff9ebdf5d28b8c89e8505db01da81`，`reviewA`，构建 `5rrTc43iuwpKPd3dtx3PP`，端口 `42209`）**：`npm test` **338/338**、`export-restore-preview.test.ts` **4/4**、通用检查全通过；串行 Chrome 159 通过 6 套脚本（`export-restore-preview`、`export-check`、`export-compare`、`offline-export`、`queue-observer`、`integration-v017`），`24/24` 行外壳 SHA-256 一致。
- **B `study-shortcuts-mobile`（`e9fc3613a0cc52e69bd086c9464ff3a308d146ab`，`reviewB`，构建 `zY_bWvB3dpC2jwFItHUZg`，端口 `42210`）**：`npm test` **338/338**、`study-shortcuts-mobile.test.ts` **4/4**、通用检查全通过；串行 Chrome 159 通过 11 套脚本（`study-shortcuts-mobile`、`study-framework`、`study-reports`、`mobile-offline`、`install-banner`、`integration-v010`/`v012`/`v014`/`v015`/`v016`/`v017`），`44/44` 行外壳 SHA-256 一致。
- **D `offline-quota-guard`（`55bd605a72da37ee68323eb1d0f0423c986909e5`，`reviewD`，构建 `CCr0lwW-pEQ3VnI2tUUES`，端口 `42211`）**：`npm test` **340/340**、`offline-quota-guard.test.ts` **6/6**、通用检查全通过；串行 Chrome 159 通过 7 套脚本（`offline-quota-guard`、`offline-study`、`offline-export`、`mobile-offline`、`device-readiness`、`queue-observer`、`integration-v017`）及独立副本 `reviewD-pwa` 中的 `pwa-browser.mjs`（`LEXI_V4_PUBLIC=/tmp/lexi-integration-v0.18.A8d39j/v4pub/public`），`28 + 4` 行外壳 SHA-256 一致。

四项全部符合准入条件，现按 **C → A → B → D** 顺序执行暂存树复验与双亲合并。

- **已纳入 C · `content-patch-preview`**：第一亲本 `899e98f0c61b6fc369deb3d47ce9e04c54ae5191`，第二亲本 `658b4a845fcac60098ed328e0cf24e0c3be6f5a4`，暂存树 `080c048442d8a4919ae57da0f94b8af4d0c61379`；归档 `mergeC/site`（构建 `qzBChIcYh1vkhjLSA4zN9`）通过 `npm test` **343/343**、专项单测、`lint`、`54/54` 构建与 `tsc --noEmit`（`main.sha` `3/3 OK`）。下一步为 A。

- **已纳入 A · `export-restore-preview`**：第一亲本 `b51eb7492e2eeb5f047a73107a0022021623ed91`，第二亲本 `5dd0822eab8ff9ebdf5d28b8c89e8505db01da81`，暂存树 `fb521f84a5481cc195dd76ea47930058fefb75d9`；归档 `mergeA/site`（构建 `sk9nF4F8GgXbCCkfgsQNi`）通过 `npm test` **347/347**、专项单测、`lint`、`54/54` 构建与 `tsc --noEmit`（`main.sha` `3/3 OK`）。下一步为 B。

- **已纳入 B · `study-shortcuts-mobile`**：第一亲本 `ba8bd7d76709fef00df6993d094200725727dac1`，第二亲本 `e9fc3613a0cc52e69bd086c9464ff3a308d146ab`，暂存树 `eedabc598b1cb9fbb1c562cd93dcec86c7de4387`；归档 `mergeB/site`（构建 `tTjhGZtRfGlP-FSN43b9H`）通过 `npm test` **351/351**、专项单测、`lint`、`54/54` 构建与 `tsc --noEmit`（`main.sha` `3/3 OK`）。下一步为 D。

- **已纳入 D · `offline-quota-guard`**：第一亲本 `d36c785b708c6fe503ff394f630b8a79aa614ad1`，第二亲本 `55bd605a72da37ee68323eb1d0f0423c986909e5`，暂存树 `97593e7e48da131e6923ec304cfa113e43abd046`；归档 `mergeD/site`（构建 `_JtDKczk_wLOs22IxLRq-`）通过 `npm test` **357/357**、专项单测、`lint`、`54/54` 构建与 `tsc --noEmit`（`main.sha` `3/3 OK`）。下一步接入 0.18.0 公共入口、联合与升级测试。

<a id="v018-feature"></a>
### 2026-12-16 · 0.18.0 公共入口、联测、升级测试与候选功能基线

完成 `package.json` 与 `package-lock.json`（顶层与 `packages[""]`）升级至 `0.18.0`，将 `tests/integration-v017-browser.mjs` 第 205 行调整为动态读取 `package.json` 版本号（保留其余 46 套基线脚本与 `history17` 逐字节一致），并新增 `tests/integration-v018-browser.mjs` 与 `tests/upgrade-v018.mjs`。

`smoke1` 归档（`f4aa8aa2ccd788ed003acfa03fa2fcc3bbdc2ce0`，构建 `rW3t3XFofy1oti5-kSneu`，端口 `42212`）通过 `npm test` **357/357**、`lint`、`54/54` 构建、`tsc`、五项 `test:*`（模拟 AI）、`content-patch-preview` 离线生成（`/tmp/lexi-content-patch-preview.bLybCg/content-patch-preview.html`）与隔离扫描（`1138` 项）+ 浏览器/PDF 核验、`export-restore-preview-browser`、`study-shortcuts-mobile-browser`、`offline-quota-guard-browser` 与 `integration-v017-browser`；仅新写 `tests/integration-v018-browser.mjs` 出现两次脚本时序定位问题（`smoke1` 第 153 行错等 `**/stats` 与 `smoke2` 第 162 行在 `useAccountSync` 完成前读取 `<select>`）。修正异步等待、折叠态 Tab 校验与 `/words/resilient` 差值后，于 `smoke2/site`（暂存树 `d15cdf7039a511cef2b0c34339483fa2ff0fcf6b`，端口 `42212`，构建 `F6nhyoCIv2W_WfV7Bz9ic`）复验全部通过：`npm test` **357/357**、`lint`、`54/54` 构建、`tsc`、五项 `test:*`、`integration-v018-browser`（四外壳 SHA-256 全部 `OK`，8 张 `v018-*.png` 截图已逐张核查）、`integration-v017-browser` 与 `upgrade-v018`（`0.17 → 0.18`，`/tmp/lexi-upgrade-018.y6zwtt`，`revision 9 → 11`），`42212` 已释放。下一步从本次候选功能提交独立归档执行 `accepted-final` 52 套全量终验与 `42205` 常驻预览。

<a id="v018-browser"></a>
### 2026-12-16 · 0.18.0 最终全量回归与浏览器/打印核验（`accepted-final`）

从候选功能提交 `bfa43fe22a19f950afd6d6babdd41079978e8e96` 独立归档至 `/tmp/lexi-integration-v0.18.A8d39j/accepted-final/site`（生产构建 `2KFU2nIX9rUTSjeZizc3P`，`54/54` 静态/动态页面，临时端口 `127.0.0.1:42206` 测后已释放，`results` 共 `118` 行：其中 `116 PASS`，另 `2` 行为 `0.11→0.12` 与 `0.12→0.13` 历史未改脚本首跑偶发 `setOffline(true)` 异步补传竞态，紧随其后的原脚本 `recheck` 均一次通过）：

- **自动化单测、专项与检查**：`npm test` **357/357**（`0` 失败、`0` 跳过）；**23 套**专项单测全通过（在 `0.17` 19 套基础上新增 `export-restore-preview` 4、`study-shortcuts-mobile` 4、`content-patch-preview` 9、`offline-quota-guard` 6，全部 `fail 0, skipped 0`）；`npm run lint`、`npm run build`（`54/54`）、`npx tsc --noEmit`、`test:api`（临时端口 `53563`）、`test:wordbooks`、`test:content`、`test:quality` 与本地模拟 `test:ai` 全通过。
- **7 项离线文档与审校工具**：独立生成至 `/tmp/lexi-content-trial.9ojbXT`、`/tmp/lexi-trial-summary.UyZLJk`、`/tmp/lexi-review-packet.kM6FQU`、`/tmp/lexi-example-review.VFJDbe`、`/tmp/lexi-choice-review.239VEb`、`/tmp/lexi-review-ledger.uaO2tp`、`/tmp/lexi-content-patch-preview.cCCpQX`，7 轮隔离扫描全部通过（`isolation.log` 覆盖 server `1055` + public `13`，其余 6 项均扫描 `1138` 项）；A4 PDF 几何核验合计 **442 页**（`review-packet` `18` + `example-review` `108` + `choice-review` `152` + `review-ledger` `79` + `content-patch-preview` `85` [76+7+2]，最小边距 `13.83 mm`）。
- **52/52 串行 Chrome 与解锁 WKWebView**：Chrome `159.0.8154.60` 串行全通过 **52 套**浏览器测试——`history17` 46 套原版逐字节一致基线脚本、`integration-v017`（仅第 205 行改为动态读取 `package.json` 版本号）、`export-restore-preview`、`study-shortcuts-mobile`、`content-patch-preview`、`offline-quota-guard` 与 `integration-v018`（`public-launch-pages` 使用独立新鲜库 `/tmp/lexi-launch-pages.XXXXXX/database`；`42206` 共享进程按测试环境配置 `LEXI_RATE_LIMIT_SIGNUP_MAX=500` / `LOGIN=500` / `PASSWORD=500` / `PROGRESS=1000`）；桌面解锁状态下（测前/测后 `Console, lock flag [(True, False)]`）原样通过 `tests/mobile-offline-webkit.swift`（`PASS WebKit offline shell, local fixture, 1 key, focus, storage and reload. No SW, Safari or device claim.`）；`accepted-final/verified` 共 `424` 行（`52 × 8 + 8`）全数匹配仓库四外壳 SHA-256。

<a id="v018-accepted"></a>
### 2026-12-16 · 0.18.0 运维模板校验、SQLite 恢复演练与 10 段升级

- **部署模板与脚本校验**：`bash -n deploy/macos/backup-and-sync.sh` 与两份 macOS LaunchAgent `.plist` `plutil -lint` 全通过。
- **两轮正式风格恢复演练**：`NODE_ENV=production` 于独立端口 `41984` 连跑 2 轮 `npx tsx scripts/verify-restore-drill.mts` 全通过（`/tmp/lexi-restore-drill.lt9ENd` 标签 `abafaaac` 耗时 `1189 ms`；`/tmp/lexi-restore-drill.k0HhLY` 标签 `aacaaaad` 耗时 `1088 ms`，`41984` 测后释放）。
- **0.8 → 0.18 全部 10 段真实升级**：依次在历史独立构建上实升，`upgrade9`（`0.8→0.9`）、`upgrade10`（`0.9→0.10`）、`upgrade11`（`0.10→0.11`）、`upgrade12-recheck`（`0.11→0.12`）、`upgrade13-recheck`（`0.12→0.13`）、`upgrade14`（`0.13→0.14`）、`upgrade15`（`0.14→0.15`）、`upgrade16`（`0.15→0.16`）、`upgrade17`（`0.16→0.17`，`/tmp/lexi-upgrade-017.0RrDlQ`，`revision 9 → 11`）与 `upgrade18`（`0.17→0.18` 首次即过，临时库 `/tmp/lexi-upgrade-018.JVL7QC`，`revision 9 → 11`）全部通过，`upgrade-sha` `192` 行基线完全一致。

<a id="v018-final"></a>
### 2026-12-16 · 0.18.0 独立预览上线与核图验收

- **独立展示进程**：从候选提交 `bfa43fe22a19f950afd6d6babdd41079978e8e96` 归档至 `/tmp/lexi-integration-v0.18.A8d39j/show/site`（构建 `RZNoNJyXMdspPtRxPIb1c`），由脱离会话的独立守护进程 **`PID 17967`**（`PPID=1`、`STAT=S`、`next-server v16.5.1`，`show/server-live.pid` = `17967`）监听 **`http://127.0.0.1:42205`**，启用 `LEXI_ISOLATED_PREVIEW=1`、`LEXI_DATA_DIR=/tmp/lexi-integration-v0.18.A8d39j/database`、`LEXI_AI_PUBLIC_MODE=coming-soon`。
- **路由与现网复测**：`/`, `/privacy`, `/app`, `/wordbooks`, `/wordbooks/import`, `/mistakes`, `/stats`, `/reports`, `/account`, `/account/check-export`, `/sw.js`, `/manifest.webmanifest`, `/api/account`, `/api/health` 共 **14 路全部 HTTP `200`**（`show/http.log`）；对 `42205` 实跑 `tests/integration-v018-browser.mjs` 通过，四外壳 SHA-256 `4/4 OK`。
- **验收截图（8 张已逐张核查）**：保存在 `data/preview-0180/`（`v018-app-390.png`、`v018-app-390-collapsed.png`、`v018-app-320-24px.png`、`v018-app-1280.png`、`v018-quota-390.png`、`v018-quota-1280.png`、`v018-restore-390.png`、`v018-restore-1280.png`），均清晰完整、无错位与横向溢出。
- **未宣称与待办边界**：主仓库 `main`（`721b798`）及已有预览 `3000`/`41961`/`42035`/`42105`/`42115`/`42155`/`42185` 均未改动；尚未合入 `main`，尚未完成真实 Mac mini + Cloudflare Tunnel 域名实切、Android/iOS HTTPS 真机闭环测试（M2）、真人词书审校与真实 AI 模型接入（M3）。
