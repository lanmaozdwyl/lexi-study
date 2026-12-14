# 0.12.0 窗口 D · device-readiness

## 现场与接手 · 2026-12-14 洛杉矶

- 聊天 `01a2740f-f9e5-7432-9c78-14cda8666e97` 已挂接 `/Users/lanmao/.codex/worktrees/device-readiness/lexi-study`。分支 `codex/device-readiness`，固定基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。完整任务见 `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study/docs/parallel/v0.12-prompts.md` 中窗口 D。只在此窗口执行。
- 临时根 `/tmp/lexi-device-readiness.pM4DHe`，LEXI_DATA_DIR 指向其 database，日志在 logs。LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41994`，LEXI_ISOLATED_PREVIEW=1。只用独立依赖、构建、回环、临时账号和浏览器上下文。临时目录可能由系统清理。
- 接手前确认本聊天已停写，再核对附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、未完合并、本文件末段、HANDOFF、监听归属和临时目录。保留原树、暂存及证据，禁止按旧 PID 停服务或覆盖在用构建。仅本地提交，不合 main 或发布。
- 只在原离线准备区增加只读检查和重查。范围为 offline-books 组件与专用样式、components/device-readiness/、lib/device-readiness.ts、两项专项测试、docs/device-readiness.md、此报告和本树 HANDOFF。保持公开外壳、同步存储协议、页面、版本和依赖原样。风险包括跨账号陈旧状态、检查副作用，以及把支持、连接或本地确认误报为断网可用或同步完成。

## 1 · 现场初始化，WIP

- 已读主树、0.11 参考树交接与规则、验收和 D 提示。附件原为空，近期聊天、工作树、分支、报告和 /tmp 无旧任务。主树 main 4695265 暂存为空，原两份 CSV 与未跟踪的 tests/integration-browser.mjs 只核对 SHA-256，依次为 `86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6`、`a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d`、`4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200`。参考树 6f804a7 干净。
- 新树基线和分支已核实，起始无暂存、改动或未完合并。41994 空闲，未启动服务。原 3000、41932、41945、41961、41965、41985 及其他服务保留。未接触正式库，无正式数据变更或备份。开工轮数本地估计 1，预警 80。
- 本阶段仅报告与交接。下一步离线 npm ci、读安装版指南与现有离线实现和测试。功能、专项和通用检查均待验。用独立无人使用的生产归档复跑六套 Chrome，每套前后比对四份外壳。验证账号隔离、存储、位置、待同步、服务端进度与请求，保留日志截图，另列真机清单。

## 2 · 只读信号与显示规则，页面待接入

- 初始化 b47f4b6 后执行 npm ci --offline --no-audit --no-fund，357 包，原 ESLint peer 警告保留。已读安装版 Next 16.5.1 客户端边界、CSS Modules 和 PWA 指南，以及 offline-books、offline-store、pwa-register、SW、同步状态、手机验收和现有 mobile-offline 测试。
- 新增 lib/device-readiness.ts 和 tests/device-readiness.test.ts。只复用控制中 SW 的 CHECK_OFFLINE_STUDY 只读消息，不注册、不打开缓存、不请求网络。超时、换控制器、回复不可识别按未知。显示函数只接收匿名状态和数字，未确认时遮蔽本数及待传，在线与待传为独立行。
- 专项 6/6、两文件 ESLint 通过。首次在新树构建前 tsc --noEmit 找不到 PageProps 与 LayoutProps，执行安装版 next typegen 后 tsc 通过。见 logs/ci.log、unit1.log、typegen.log。轮数本地估计 16，未启服务。下一步接入现有准备区，复核原操作和只读边界，补生产浏览器实测。

## 3 · 设备面板，浏览器验收 WIP

- 在 e4c2775 上修改 components/offline-books.tsx、offline-books.module.css，新增 components/device-readiness/device-check.tsx。原准备区追加键盘可用的折叠按钮、六行状态、针对性建议与主动重查。原失败区的联网重试改标“重新确认并同步”，原同步行为保留，检查按钮只查本机。
- 沿用原副本快照和现有事件。检查只取汇总，账号切换重建面板，读取前后核对离线访问标记，待传条数不能确认时不报零。复用控制器只读消息，只有最近一次请求可更新页面状态，任何 SW 回复都不携带或写回账号信息。断网无法即时获知远端会话撤销。
- 首次组件 lint 对 effect 清理中递增 ref 有警告，改为比对本次 Promise，清理时置空。相关 lint 零警告、tsc 和生产构建通过，见 logs/ui-build.log。未启服务，轮数本地估计 24。下一步在独立生产归档实测界面副作用、异常和原流程，最后全量复验。

## 4 · 暴露一次不必要的账号缓存读取，修正待复跑，WIP

- 647d938 全新归档 first 独立安装构建 eXBbjsY1EgI8Hr6rXGh3X。v4/public 从 e51d8eb583ccb77ba6390f00889b4b0f1a35e996 归档，v4.sha 和 shell.sha 分开保存。下列脚本只在临时库用合成账号，服务直接启动并检查父子句柄、工作目录和 127.0.0.1:41994。
- 新增 tests/device-readiness-browser.mjs，原脚本未改。probe1、probe2 在游客和已准备检查后，模拟仅临时浏览器缺少离线脚本时均失败。重查改变原准备按钮就绪状态，Preparation 重绘经 useStoredProgress 额外读取一次本账号缓存。未写入、未发起请求。两轮文件外壳前后 16 项均一致，子进程已停。
- 把原进度取数和选择项投影上移到 AccountBooks，检查触发的重绘无需读取缓存、词书或队列正文。原审计断言保留，失败信息只记键前缀。相关 lint 与 tsc 通过，浏览器尚未复验。下一步从新提交独立构建复跑。

## 5 · 新浏览器专项跑通，通用与旧套件待验

- 802e5fd 导出 second，独立安装与构建 YFFepB3Sg-Hdc6eSa8pNV。probe3 已通过原失败项和超时，窄屏自动滚动时捕获四条原词书详情 GET。probe4 先滚动至按钮并等预取结束，保持实际点击零请求断言，后在 CSV 夹具导入超时，截图显示还未选中文件。probe5 改等同步徽标和文件名，已走通弱网，随后三行“未知”同时出现导致严格定位失败。改为先等文案出现，再逐项比对三行数组。
- probe6 使用本次脚本和 second 通过。Chrome 159.0.8154.59，12 个展开或重查区间内零页面请求、导航、异常调用或存储变化。临时夹具在区间前后读取 localStorage、sessionStorage、缓存清单及响应摘要、队列、含选择位置的完整副本，登录时另用测试请求核对服务端进度摘要与修订号。检查期间只允许本地访问标记的 getItem，不允许缓存、操作或词书正文的 getItem，不允许注册、更新、权限或空间探测和写入。
- 模拟缺脚本仅由测试夹具删除临时浏览器里的一项，检查不补缓存。超时、缺 SW、拒读、跨页锁定期间迟到回复、确认过期、换账号均通过。离线后 1 笔待传，原修订号 1；模拟弱网扣住真实 POST 回执，服务端 2、本机仍待传 1，释放后归零且仅一次 POST，副本位置一致。键盘、触控、320/390/844 横屏/1280、24px 根字号、80 字母词已测。截图 11 张见 probe6/device-readiness-shots。probe3 至 probe6 各前后四项外壳一致，41994 子进程已停。轮数本地估计 46。
- 下一步从本次修订的精确提交重新归档，在无人使用的副本完成通用命令、六套串行 Chrome、可用的原 WKWebView 脚本与文档。iOS Safari 和 Android 真机未测。

## 6 · 正式独立回归通过，待补清单

- 固定功能与测试 `de223a38e0e8f8a3022007bf4fbb0311c3c01942`。git archive 到临时根下 accept，npm ci --offline --no-audit --no-fund（原 ESLint peer 提示）、Node 22.24.0、Next 16.5.1、macOS 26.5.1。独占构建 `Hk6LcQHm55eIFRPSCkeco`，通用日志与执行结果在 accept-proof。只读日志汇总有一次 zsh 把等号当命令展开，改为引号后重读，验收进程不受影响。
- npm test 195/195，无跳过。node --experimental-default-type=module --experimental-strip-types --test tests/device-readiness.test.ts 6/6（包含在 195 内）。npm run lint、npm run build 52/52、node node_modules/typescript/bin/tsc --noEmit 通过。npm run test:api 使用脚本自有 59663 临时库，含临时备份。npm run test:wordbooks、test:content、test:quality 通过，三册 150 词、300 个语境及 11 个候选。npm run test:ai 只用本机注入模拟，真实调用零次。
- 独占 41994，生产构建下串行执行 node --experimental-default-type=module --experimental-strip-types tests/名称-browser.mjs。LEXI_PWA_PLAYWRIGHT 为 `/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`，LEXI_PWA_CHROME 为 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`，LEXI_V4_PUBLIC 为临时根 v4/public。Chrome 159.0.8154.59，六套退出码全为 0。见 accept-browser/results、各套同名日志与 verified。每套前后逐一校验 sw.js、offline.html、offline-store.js、offline-study.js，共 48/48 与基线一致。单独复核旧 v4 四项亦一致。
- mobile-offline 覆盖双标签、拒写、3 本 11 词、长词、大字和混合待传。offline-study 覆盖断网重开、位置、移除和换号。offline-export 覆盖双端 JSON 下载与过期响应。integration-v011 联测修订号 8→9。pwa 在无人使用的 accept 内旧外壳升级 v4→v5，legacyShell 为 true，等待及主动启用、草稿、位置和两条待传均通过。device-readiness 复现阶段 5 的全部通过结果，截图见 accept-browser/device-readiness-shots。
- 另运行原 tests/mobile-offline-webkit.swift，xcrun swiftc 输出在临时根 webkit-check。非持久 macOS WKWebView 通过游客提示、合成词书、长词、焦点、模拟断网和刷新续答，外壳前后 8/8。见 accept-webkit，未覆盖新检查按钮。两次直接启动的 Next 子进程均已按句柄停妥，API 已停。最近轮数本地估计 53。下一步单独核对 WKWebView 新面板，写实测与真机清单。

## 7 · WKWebView 新面板与静默移除补测，WIP

- 2fe250c 已存阶段 6。另从原非持久 WKWebView 测试的初始化部分通过标准输入编译临时 guest-check，未改原脚本。accept-webkit-guest/guest.log 记录游客展开六行、重查与收起，320/390/844/1280 和 320 根字号 24px 下无横溢，按钮至少 44px。游客本数及队列均未知，前后 localStorage 与 sessionStorage 相同。外壳前后 8/8。未测 Safari 或 WebKit 断网导航。
- 进一步用 probe7 让测试夹具在同一文档静默移去一份临时副本。原 de223a3 因未通知准备区刷新，重查仍报 1 本，扩展用例失败。上一阶段验收仅适用于当时场景。本次改为只遍历键名，比对当前账号缓存键存在性、当前副本键集合与待传条数，前后核对离线访问标记。摘要失配时隐去旧数字和旧入口，未重新读入词书或缓存正文。多个检查重叠时仅最新回报更新界面，独立准备动作仍可使用自身验证结果。
- 已保留原审计并加入缺键与恢复断言，相关 lint 和 tsc 通过。probe7 前后外壳一致，服务已停。轮数本地估计 59。下一步从本提交导出新目录完整复跑，按新结果交接。

<a id="device-final"></a>

## 8 · 最终本机验收与交接 · 2026-12-14 洛杉矶

**窗口 D 已完成本机验收，停止开发写入，等待协调窗口独立审查。** 功能与测试固定为 `d87f5018005c8e5342ca59053ce66bda37fb2a45`，最后一次提交仅增补[设备检查与真机复验单](../device-readiness.md)、本报告和 HANDOFF。用 `git rev-parse codex/device-readiness` 取得含收尾文档的准确提交。基线、分支、工作树、聊天和临时根见首节。

### 最终证据

- 从该功能提交单独导出临时根下 final。独立安装和生产构建 `G5QF2ZNFiG868wGAN_bsg`。保持 0.11.0 包版本，由协调窗口处理公共入口及版本。环境和命令同阶段 6，LEXI_DATA_DIR 为 `/tmp/lexi-device-readiness.pM4DHe/database`。两个 origin 同为 `http://127.0.0.1:41994`，LEXI_ISOLATED_PREVIEW=1，未开放其他地址。只读核对 0.11 参考树仍干净。
- final-proof/ref、results 和各命令日志记录 npm ci 离线完成，npm test 195/195、专项 6/6、lint、构建 52/52、tsc --noEmit、临时 API 61867、wordbooks、content、quality、模拟 AI 全部通过。API 脚本自建临时库与临时备份，未触碰正式库。仅使用本机模拟响应，未调用真实模型。
- final-browser/results、verified、同名日志记录 device-readiness、mobile-offline、offline-study、offline-export、integration-v011、pwa 六套串行通过，退出码均为 0。原五套断言保留。仅在无人使用的 final 归档执行外壳升级测试，LEXI_V4_PUBLIC 指向 `/tmp/lexi-device-readiness.pM4DHe/v4/public`。legacyShell 为 true，v4→v5 保留两条待传、草稿和位置。shell.sha 逐套前后 48/48 一致，v4.sha 复查一致，任务树公开文件与基线相同。
- 新专项 13 个检查区间全部通过，包含旧版失败的静默缺键场景，失配后隐去数字和旧链接，恢复键后重查可见。无意外 getItem、页面请求、导航、注册、更新或写入。存储、缓存、队列、位置和登录态服务端进度不变。原定时和切网同步照常运行。模拟断网待传 1，延迟原 POST 回执期间浏览器在线仍待传 1，服务端修订 1→2，收到回执后待传归零，无重复提交。
- final-browser-webkit 和 final-browser-guest 分别保存原离线脚本与额外游客面板检查。均退出 0，外壳前后各 8/8 一致。WKWebView 只验证本机游客展开、重查、收起与布局，以及合成样本的离线模拟和刷新续答，未验证该环境真实断网 SW 重开。
- 截图清单 final-screens.sha 共 40 项已核对。11 张专项目录为 final-browser/device-readiness-shots，包括 device-320.png、device-prepared.png、device-pending.png、device-delayed.png、device-denied.png、device-expired.png、device-switched.png、device-unsupported.png、device-guest.png、device-large.png 和 device-landscape.png。其他截图在 final-browser 下原套件目录与 final/data/pwa-test。证据、临时库和构建不进入 Git。
- 浏览器触控、根字号和网络异常均为模拟。iOS Safari、Android 真机和主屏模式、真实存储回收及系统软键盘仍待实机验收，真机表格留空。检查不会向服务器重新验证登录，也不能验证未发送事件的同键正文变化。已知会话失效或数据不可读时不显示旧账号状态。
- 41994 各轮只按直接子进程句柄收尾，结果文件中的 143 记录测试结束后主动停止 Next。已确认本任务服务和临时 API 均未监听，无在跑长检。原 3000、41932、41945、41961、41965、41985 保留。主目录三项 SHA-256 与开工一致，未复制或暂存。无正式库操作、切站、合 main、推送或发布。轮数最近本地估计 65，未到预警。
- 下一步由协调窗口核对交付 HEAD、对比固定基线、另建独占归档与临时库复验后决定纳入。执行入口为 `/wordbooks#offline`。启动时先查端口归属和构建 ID，再带上述环境从未被使用的独立生产副本运行 `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41994`。本窗口未保留运行预览。
