# C4-A-01 · 隔日三词复习交付记录

2026-12-30：候选 `136f417` 已通过独立只读验收及 CI，并按 C4-A-01-RELEASE-R2 发布至访客分支 `m21-study`；公网功能回路和资源核对完成。下方保留候选阶段原始记录，本轮发布事实见文末。未启动 B/C 或其他项目任务。

## 基线与保护

主仓 main@67e084e76fa55eb56c1e0821e4ff4380f18c453b，沿迁移时12个未提交文件增量完成。未reset、回退、应用恢复补丁或改写集成树原有AGENTS/HANDOFF。迁移原快照与责任入口备份分别保留在本次交接目录。没有操作真实学习数据、账号production或线上数据库。

## 行为与范围

- 首页显示实际1–3个隔日待巩固词，0个隐藏。取原有已排序且受reviewLimit约束的跨书到期批次，再筛上次作答早于本地今天、仍mistaken且今天未答的不同ID；排除手动移出及只在归档书中的词。共享词先去重，筛选不改变SRS或存储协议。
- 隔日入口使用正式作答流程，保存的深潜偏好继续保留，不能绕进另一套评分。题型与既有重测/巩固继续复用。
- 答前小舟只提供本地提示，不给详情链接、自由模型回答或答前工具；得到回复后标为辅助。迟到回复不能污染下一卡。提示、拼错后改对、自评、重测、巩固不虚增首次独立答对数，每词仅一次正式SRS记录。
- 结果明确显示“本组首次独立答对 N / M 词”，保留逐词回顾、结算后不计分自测及设计13样式。

代码涉及首页与样式、学习页、请求模式识别、跨书计划、巩固模式识别、轮内辅助标记、小舟上下文及答前保护；新增回归位于 study-planner、study-round 和 m21-companion 三份测试。无依赖、版本、数据库结构或服务端接口变更。

## 实际验证

隔离目录：/var/folders/cp/szmpplnn4h5fmv702rpywpm40000gn/T/lexi-phase4-candidate-btx7o_h9。所有重检查通过mac-heavy排队；浏览器使用本机访客Pages Worker、隐私配置、合成昨日学习记录，未调用真实AI。

| 检查 | 结果 |
|---|---|
| next typegen、tsc --noEmit --incremental false | 通过 |
| npm run lint -- --max-warnings=0 | 通过，0警告 |
| npm test | 572/572通过，非历史567项结果 |
| 三模块定向测试 | 38/38通过 |
| TZ=Asia/Shanghai / America/Los_Angeles 计划测试 | 各10/10通过 |
| 23:58错题、次日00:07/00:08 | 到期前排除、到期时纳入；日期由测试构造，非真实隔日留存 |
| 0/1/3/4、批次上限、优先级、当天已答、移出/归档 | 单测通过 |
| npm run test:pages | Worker + 临时PostgreSQL权限/会话/同步/重放/导出/失败关闭通过 |
| npm run build | 55页通过 |
| npm run build:pages -- --guest（公开联系地址） | 45页访客包通过 |
| 共享浏览器首页→学习→结算→首页 | 4候选取3；独立1+提示1+自评1显示1/3，各词attempts只增加1；随后剩1词可练 |
| 390×844日夜 | 题卡与结果无横向溢出，已截图；1280×800夜间首页另有截图 |
| 单词结果、连点、自测与重入 | 1/1正确；双击只写一次；结算自测显示答案并返回后正式进度逐字节不变；当天重入为空；首页0词隐藏 |

首次类型检查发现旧现场缺少WordItem类型导入，已补齐后重跑全部门禁通过。浏览器探针曾因页面尚在水合和测试按钮名称过时未命中；校正等待与“查看本轮结果”定位后完成上述回路，不把探针失败计为产品通过或另一次正式作答。

## 证据与复现

本机证据根：data/phase4a-20261229.LZTG1rAo/（Git忽略，不随站点上传）。

- log/targeted-tests.log、log/candidate-gates.log：实际命令结果。
- proof/tested-source-sha256.json：14个改动代码/测试文件与已测试隔离副本逐字节一致。
- proof/browser-mixed-round.json：3词混合结果、每词次数和保存的深潜偏好。
- proof/browser-checks.json、shots/01…08：检查范围与8张日夜/窄屏截图。

复现：启动隔离访客包，使用新隐私浏览器，种入合成昨日mistaken且已到期的词；首页点击隔日复习。分别独立答对、问小舟后答对、自评“太简单”，查看本组1/3结果。正式数据只写入该隐私浏览器，不能种入真实学习环境。临时服务43141及本轮浏览器页已关闭。

## 未完成门槛

1. 另一独立验收者尚未对候选作出结论；本回执只报告实现者检查。候选提交/CI结果随后补录。
2. 未发布m21-study、未进行本轮公网复核；当前线上仍是设计13。按任务第7步，候选先交验，得到验收结论与发布指令后才更新访客站。
3. 真实隔日留存、实体手机、真人审校和真实AI未测，不作通过声明。这些不是本轮工程候选前置。

下一步限于独立验收、必要返修及获准后的访客发布/公网核对；C4-A-01尚未结案，F3-X-01和F4-A-01继续等待。

## 候选保存与远端CI

代码候选 [136f417](https://github.com/lanmaozdwyl/lexi-study/commit/136f417f28dcfb743cc7ccc332d00ff3d77730b7)已推送origin/main；[CI 52680572659](https://github.com/lanmaozdwyl/lexi-study/actions/runs/52680572659)成功，13步全部通过。后续本地交接文档提交不改变该代码候选。独立验收与发布仍待，不把CI通过当作上线。

## C4-A-01-RELEASE-R2 · 访客发布与公网复核 · 2026-12-30

- **前置与发布**：独立只读验收无阻断，定向38/38、双时区各10/10及[候选CI 52680572659](https://github.com/lanmaozdwyl/lexi-study/actions/runs/52680572659)通过。实际产品提交 `136f417f28dcfb743cc7ccc332d00ff3d77730b7` 已发布为 Preview / m21-study / `819b39a3-da12-4c66-b282-9817841b930d`；[访客入口](https://m21-study.cizhou-ag3.pages.dev/app)与[固定部署](https://819b39a3.cizhou-ag3.pages.dev/app)。部署列表确认原账号Production仍为 `89acafb4-7b70-438e-95b7-4906c9c2dfc6`，未操作账号站、线上数据库、凭据或真实学习数据。
- **发布包与回退**：候选包941文件、84,523,842字节，规范化清单SHA `e53a978e4943b357d1bde8e3c5e6efef25e7f5a2f333e41af6d569d00f167152`。历史32项词书导出资源被Worker的shellAsset重写，不能从公网原路径恢复；保留原受阻证据后，按R1从精确 `67e084e` 源码和相同锁文件隔离构建一次。完整回退包942文件、84,522,554字节，清单SHA `42531c8b0c7500c6d8458815bf76325ef9e87d14a5dfd474818ccd57483bfbd9`，Turbopack多一个CSS分块已由总控R2独立核准，未删减文件。Worker SHA `745d94588373db38623db98c767c0ac74cebb6c9d548d4dcce5b258824d663e3`、659项固定资源、路由和响应头与历史一致，全部43份HTML的75项JS/CSS引用存在。回退位置为本机证据根的 `release/rollback-67e084e`，只允许回退m21-study；本轮未触发回退。
- **公网资源与接口**：`npm run check:public -- https://m21-study.cizhou-ag3.pages.dev --guest`通过。固定部署与公开别名均确认health为ok/guest/database:disabled、account:null/guestOnly:true/aiHidden:true且无Set-Cookie；app、study、各31项核心JS/CSS逐字节匹配候选。`/wordbooks/official-cet4`按Worker规则与cloud-item.html一致。
- **公网学习回路**：共享Chrome152、390×844 CSS视口，Incognito加当前标签页内的合成Storage隔离层；原浏览器存储SHA全程一致。合成昨日4词取3：figure独立、movement小舟本地提示后答对、wave自评，结算1/3，三词各只增加1次attempt；figure双击未重记。回首页剩sailor一词，完成显示1/1，再回首页0词隐藏。结算自测显示答案并返回，正式进度原文及SHA前后均为 `6756e29d243cecb1e23c24a8bc2b9175f685c2d8c2d9e005f7adfd91b347e182`。日夜题卡与结算无横向溢出，8张截图已保存。
- **诊断与边界**：应用运行时错误0；期间一次首页RSC后台预取出现net::ERR_CONNECTION_CLOSED，原URL单次重试200且9914字节及SHA匹配候选，未中断学习回路、无未恢复资源失败。保留CSS预载警告及导航取消HEAD记录，不把首轮诊断写成零控制台报错。浏览器时钟未改，只构造昨日时间戳；真实隔日留存、实体机、真人体验、安装、真实AI均未测。测试标签页已关闭，mac-heavy租约已释放；历史回退构建临时目录已清理。
- **证据与同步保护**：本机忽略目录 `data/phase4a-20261229.LZTG1rAo/release/`：package-verification.json、cloud-before-r2.json、cloud-after.json、public-verification.json、check-public.log、public-browser-summary.json、public-browser-evidence.json、screenshots/。集成树原AGENTS +26 / HANDOFF +30原文、二进制补丁及SHA另存integration-protection/；两分支无损同步与推送结果以git-sync.json和ci-final.json记录为准。data/不随代码提交或站点上传。
