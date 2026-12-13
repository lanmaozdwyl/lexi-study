# 词舟 0.10.0 · 窗口 D · mobile-offline

2026-12-13（洛杉矶）。目标为手机操作、离线准备与恢复体验。阶段按时间追加，以末条为准。

## 现场与恢复

- 聊天 `01a26f36-0ce7-7973-8e78-b93d8c065b50`，本窗口独立执行。工作树 `/Users/lanmao/.codex/worktrees/mobile-offline/lexi-study`，分支 `codex/mobile-offline`，固定基线 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。提示词在 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 D。
- 临时根 `/tmp/lexi-mobile-offline.GKA8Us`，LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41964`，LEXI_ISOLATED_PREVIEW=1。测试仅回环、独立构建及临时账号和上下文。保留日志和截图供复查，临时目录可能被系统回收。
- 中断时先按参考目录 docs/RECOVERY.md 确认原窗口停止写入，查附件、`git worktree list --porcelain`、`git status -sb -uall`、两侧 diff、未跟踪和合并现场、`git log -8 --oneline`、本树 HANDOFF、此报告、临时库及 `lsof -nP -iTCP:41964`。恢复同一分支和临时根，保留所有现场。不得覆盖运行中的构建。按 compact-before-limit 检查轮数，预警先做 WIP 交接再按技能处理。
- 仅改离线准备和提示、离线外壳及必要的 SW 缓存版本、相关测试与验收文档。保留 offline-store.js、账户协议、SQLite、排期和公共界面。正式数据、主站、依赖、全局配置和其他窗口不动。无正式库操作或备份，不合 main、不推送或发布。

## 01 · 初始化

已读入口、交接及 0.9 验收记录，检查聊天和附件、17 个原工作树、分支、历史、临时根、监听和任务记录。无同名任务或合并现场。新树已挂接，分支、基线和干净状态验证通过。main e40dab0 两个未暂存 CSV 和未跟踪的 integration-browser.mjs 仅核哈希，与集成报告一致，暂存区空。参考树 b22f2aa 干净。3000、41932、41941、41945 保留。开工本地轮数估计 2。41964 未启用。

下一步依次在基线生产构建复现窄屏，优化准备状态、离线续答和更新提示，专项回归并写设备清单。验收包括 npm test、lint、build、test:api、test:wordbooks、test:content，临时副本串行 pwa、offline-study、offline-export、mobile-offline 浏览器验证和 SW 前后哈希。未做的设备验收单列。

## 02 · 基线实测

初始化 c395d94。锁定安装 npm ci --offline --no-audit --no-fund 成功，357 包，既有 ESLint peer 警告。已读 Next 16.5.1 的客户端边界、CSS Modules、PWA 和 public 指南，以及离线、PWA 旧报告及 0.9 复验方法。npm run build 49/49 通过。临时运行 41964，Chrome 159 触屏模拟复现横屏拦截、链接点按范围小、缺少汇总与键盘断点，见[复现记录](../mobile-acceptance.md)。该测试服务已停。轮数本地估计 17。Playwright 的 WebKit 二进制缺失，计划用本机 WKWebView 检查。下一步改离线准备和网络/更新提示，然后处理独立离线页及 SW v4 → v5 和测试。

## 03 · 准备和提示（开发验证中）

按可用副本 wordId 去重，逐本显示位置。未确认服务器可见、已有其他页副本时不覆盖。按当前账号只读统计已落盘的总数和答案数。本页额外未确认操作另提示。PWA 提示放入页面顶部正常文档流，支持稍后再打开，刷新前检查持久队列、同步状态和表单。组件初次 tsc、准备面板 lint 通过。下一步重建及复测横屏、旧脚本兼容。

两组件及 CSS Module 复测通过。node_modules/.bin/eslint 和 npm run build 49/49 成功。相同 Chrome 159 流程中，选择字号 16px，选择、打开、移除高 46px，740×320 的按钮中心命中自身。见 panel.log、shots/panel-320.png、shots/panel-landscape.png。旧独立页的键盘问题仍可复现，下一步处理。服务已停。此阶段未改 SW，未跑改写 SW 的脚本。

## 04 · 独立页和升级验证（开发验证中）

接续 6928f28。保持原 owner、快照、操作 ID、Web Locks 和服务端确认校验。更新静态 HTML 与练习脚本，SW 仅改 v4 到 v5。加入 1–4、Enter、焦点、长词换行、安全区及队列反馈。PWA 单测检查缓存版本和外壳探测。浏览器升级用 e51d8eb 的 v4 字节和临时副本，核对延后再打开、跨页草稿、刷新保护及无关缓存。下一步专项单测、三套原浏览器脚本和新增手机回归。

专项命令 `node --experimental-default-type=module --experimental-strip-types --test tests/{offline-study,offline-export,pwa-foundation}.test.ts` 13/13，ESLint、生产构建通过。独立临时根 check/，从本分支导出并放入本阶段离线和测试文件，独立安装及构建。LEXI_V4_PUBLIC 指向从基线 git archive 提取的 legacy/public，串行运行 node tests/{pwa,offline-study,offline-export}-browser.mjs（逐项），全部通过，41964 已停。初版更新脚本现限定临时路径，旧版 SW 准确 SHA-256 为 d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d。真实 v4 外壳到 v5、旧标签草稿、待传阻止刷新、稍后再查看、取消/确认、无关缓存、七项白名单、重连单次提交、账号和导出通过。每套前后四文件 shasum -a 256 -c check-hash 均一致。见 check-*.log、check-shots/、check/data/pwa-test/。轮数本地估计 30。下一步扩大手机专项和本机 WebKit 检查，再用准确代码提交导出全新副本回归。

## 05 · 手机专项（WIP）

接续 8dc9bdd。新增 tests/mobile-offline-browser.mjs。首跑 mobile1 使用 80 字母单词与 500 字符极端例句，导入预览页点击勾选超时，见 mobile1-mobile-offline.log、mobile1-shots/mobile-failure.png。导入页属于公共页面，暂不改。改用键盘建立测试数据，继续在离线功能上做触屏验收。

mobile2 改为键盘建数据后，调用 CDP 模拟安全区、切换视口和刷新后，读权限失败测试曾读到“在线”。安全区验证后主动释放 CDP 会话，重新设置断网，再断言 navigator.onLine 为 false 及页首“离线”。mobile3 的退出已成功，断言误等注册按钮，实际保留“已有账号”选择。改为核对退出成功消息。mobile4 的 Chrome 159 专项全部通过。登录过期时保留同一操作 ID 及副本，原账号重登后补传，退出再换号无法看到旧内容，返回原账号续答。两页各反复发 online，扣住真实回执核实待传仍为 2，单次 POST，服务端每题各一次。错误回执后原 ID 重试不增计数。长词 80、例句 500、答案 100，320×640 根字号 24px、390×844、740×320、844×390、1280×900、模拟 34px 底部及 16px 左右安全区。断网重开，拒绝读、拒写、模拟额度不足和位置写入失败均通过。脚本每次在 check 副本运行并核验四文件哈希，服务均已停止。日志及截图 mobile1 至 mobile4。轮数本地估计 40。下一步 WebKit 与最终回归。

## 06 · 本机 WebKit 兼容性

接续 54328f5。Playwright 自带的 webkit-2336 未安装，改用现有 macOS 26.5.1、Xcode Command Line Tools 的 WKWebView，测试脚本 tests/mobile-offline-webkit.swift 仅作本机专项，无项目依赖。初次和第二次隐藏窗口在加载界面超时（visibilityState 为 hidden），改为不接收鼠标的测试窗口。第三次把含滚动条的 innerWidth 与文档宽度硬比，实际滚动条占 17px。第四次测得 320 窗口中 clientWidth 和 scrollWidth 都是 303，第五次改以 clientWidth 为准。webkit5.log 通过游客入口、列表、80 字母、500 字符、四个宽度、24px 根字号、模拟按键、焦点、待传和刷新续答。只用非持久环境和合成数据、模拟 navigator.onLine，未做 WebKit SW 离线或真实设备验收。测试服务已停。下一步核对状态边界并在全新副本完成最终回归。

## 07 · 旧版作答与混合队列（验证中）

接续 d5d7ea2。增强升级测试，在 v4 实际断网作答，连同在线页另一条答案带到 v5，核对首个未答词和服务端计数。另用词书选择操作和答案复核待传分类。下一步在 check 临时副本顺序复验。

extended 两套回归通过。v4 外壳答过 allocate 后同时保留在线页 vivid，主动升级前后两条记录和副本不变。v5 断网刷新从 resilient 继续，联网后 allocate 两次独立作答、vivid 一次。词书偏好加一条答案共 2 条，两个界面都明确只有 1 条答案。两脚本 ESLint、前后哈希通过。服务已停。

## 08 · 最后复核（验证中）

接续 0cb7720。核查到单有词书偏好时页首曾沿用答题同步完成提示。按批区分是否含答案，纯偏好回到空队列提示。页面未确认记录超过持久项时即使断网也提醒保留本页。调整反馈滚动，短反馈尽量与下一步同屏，长按 Enter 不连续触发。下一步重跑专项及在最终副本全验。

feedback 阶段构建、专项 ESLint、offline-study 和 mobile-offline 串行通过，偏好单独提交后显示“本机暂无待同步记录”。查看截图时发现横竖屏切换后 Chrome 偶发残留上一帧局部像素，截图前等两次绘制帧。最终复验将从本提交导出全新临时副本 final，重装依赖后复跑全部要求。41964 已停止。轮数本地估计 61。

## 09 · 最终独立副本验收及交接

**已完成本窗口开发与本机验收，提交本节后停止开发写入，等待总协调窗口独立审查。** 日期为 2026-12-13（洛杉矶）。[手机与浏览器验收清单](../mobile-acceptance.md) 记录设备矩阵、复现步骤、截图、真机待办及临时复验命令。阶段标题里的 WIP 和验证中均为历史状态。

| 保存点 | 提交 |
| --- | --- |
| 初始化 | `c395d942bc018477d84ecddcc60cf8973510b76e` |
| 窄屏复现 | `0ce05494b5216dba84521626b88f7c44c18c78c9` |
| 离线准备与 PWA 提示 | `6928f2838b75b3bf989c4ef5377571491894aaa8` |
| 独立页与 SW v5 | `8dc9bdd3985c84cf5fd4ad152f31540e098109f5` |
| Chrome 手机专项 | `54328f597aa5774dc5e9ebc862805d9aa4738af5` |
| WKWebView 专项 | `d5d7ea243463314251a4232571c279e09464d12e` |
| 旧版作答与组合队列 | `0cb77200de9a05ac9c3703bc3d562d2f3346a05f` |
| **最终代码与测试** | `b617267f0a1f9b049979802301efa743c2fca97f` |

含本文的最后一次保存仅涉及本报告、验收清单和 HANDOFF。完整交付提交用 `git rev-parse codex/mobile-offline` 查询，`git diff b617267 HEAD --stat` 验证交接差异。分支基线经 git merge-base 核对为 e51d8eb。基线以来只动两个指定组件及 CSS Module、public/offline.html、offline-study.js、sw.js、tests 下两份 PWA 测试和两个新增手机专项、三份文档。原账号 API、存储模块、同步和排期、SQLite 表、共享布局、导航、词书内容、依赖、版本标记 0.9.0 保持原状。

### 复验结果

测试由 b617267 的 git archive 全新导出至 `/tmp/lexi-mobile-offline.GKA8Us/final`。Node 22.24.0、npm 10.9.9、Next 16.5.1，独立生产构建。各临时账号使用全新的 Chrome 上下文或临时配置。临时库沿用本窗口 database，API 脚本独立创建并移除测试库。最终记录见临时根 final-rev、final-*.log、final-shots/ 及 final/data/pwa-test/。

| 检查 | 实际结果 |
| --- | --- |
| npm ci --offline --no-audit --no-fund | 成功，357 包，原 ESLint 插件 peer 范围警告仍在 |
| npm test、专项单测 | 131/131，跳过 0，离线学习、离线导出与 PWA 单独复跑 13/13 |
| npm run lint、npm run build | 通过，含 TypeScript、49/49。工作树在无服务使用时重新构建也通过 |
| npm run test:api | 127.0.0.1:63696，通过注册登录、会话和跨账号、同步去重、授权、导出、词书编辑、临时库备份等 |
| npm run test:wordbooks、npm run test:content | 双册 100 词，三册 150 词、250 句可填空，文件哈希、内容编号、回导均通过 |
| pwa-browser | Chrome 159.0.8154.59 安装条件无错误。v4 实际离线外壳带答题位置升级、稍后再查看、另一标签主动启用、无强制刷新、旧草稿和待传保护、手动取消及确认、无关缓存保留通过 |
| offline-study-browser | 断网新标签、刷新续答、移除仍保留两条、普通页和离线页同时联网只发一次 POST、换号锁定通过 |
| offline-export-browser | 断网拦截导出，恢复后实下 JSON 与服务端修订号和完整进度相符。下载中新增作答或退出时拦截过时响应通过 |
| mobile-offline-browser | 手机尺寸与触控、长文本、数字键和焦点、大字与安全区模拟、下载等待、拒读拒写、位置恢复、多页延迟回执、错误回执重传、过期再登录与混合队列通过 |
| mobile-offline-webkit.swift | macOS 原生 WKWebView 复跑通过。仅覆盖游客与合成词书离线页，详见清单 |

四套 Chrome 脚本按表中顺序串行执行。补充 390px 顶部提示截图时，首次临时脚本在另开页面后退出，未取得有效诊断。改在新文档内直接验证 window.opener 为空，实际另开练习、原页作答、联网清零并关闭提示通过，见 notices2.log。最终截图核对时校验器先漏掉基线表头的 shots 子目录，修正后 29 个截图引用均存在，复验命令通过 zsh -n 语法检查。

### 缓存和隔离

仅在无人预览的 check 与 final 临时副本运行写 SW 测试。每套浏览器脚本运行前后比对以下 SHA-256，最终副本与工作树也一致。LEXI_V4_PUBLIC 指向 legacy/public，安装的 v4 worker 字节与 e51d8eb 完全一致，旧 HTML 和练习脚本也按原版哈希校验。升级测试覆盖旧静态外壳及其作答，在线应用使用 D 分支生产构建。完整旧应用升级属于协调验收。

| 文件 | 最终 SHA-256 |
| --- | --- |
| public/sw.js | `e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb` |
| public/offline.html | `38b78a834ff5b33ef256818352ccb5429ec2ef6f4be00a5053946549545ad8a1` |
| public/offline-study.js | `80168d4dcf1b0471bef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2` |
| public/offline-store.js | `12bf9255a93c49d68390cd88325fdf7d29c07b2dbd3fb53e419cabcc00b8f450`，与基线相同 |

SW 仅递增到 lexi-pwa-public-v5。仅预装通用 HTML、两个公开脚本和四个图标，无私有页面、账号 API、词书题库或 RSC。私人数据仍由原先按账号隔离的本机存储管理。主目录 e40dab0 原两处 CSV 未暂存、integration-browser.mjs 未跟踪，前后三项哈希与 0.9 记录一致，暂存区仍空。参考树 b22f2aa 干净，原 SW 哈希未变。

### 运行状态、限制和下一步

- 本任务 41964、临时 API 63696、测试浏览器和 WebKit 已停止，无保留预览、后台任务或待提交源码。仅绑定过 127.0.0.1。保留工作树、临时根及测试证据。原有 3000、41932、41941、41945 仍由原进程监听，未启停其他服务。未操作或备份正式库，无局域网或公网开放，无合并、推送或发布。收尾前本地轮数估计 71，未到 80 次预警。
- 未验证真实 Safari、iOS 和 Android 手机、系统级安装、实际低空间、系统字体和软键盘。Chrome 断网重开使用同一上下文新标签。无 Web Locks 的浏览器仍依赖既有服务器操作 ID 去重，不能承诺只发一次请求。所有页面关闭时需下次打开再同步。完全断网时不能即时发现登录过期。清理浏览器数据仍可能丢失未传内容。
- 协调窗口请按本分支最后文档提交独立导出、复查并重跑，保留 v5 及旧版本真实断言。关注公共导入预览的超长无空格文本溢出和共享同步徽标的离线文案，详见设备清单。后续如再改公开外壳，协调窗口须同时处理缓存版本与测试。此分支停止开发写入。
