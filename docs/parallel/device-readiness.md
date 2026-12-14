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
