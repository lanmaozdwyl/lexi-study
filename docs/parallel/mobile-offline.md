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
