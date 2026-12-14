# 0.12.0 窗口 A · practice-recap

2026-12-14（洛杉矶）。本轮在专项结果按词条和结果选词，换题型再练。只动 components/focus-practice/、专项组题逻辑、两份新增专项测试及本报告与 HANDOFF。公共入口、版本、原测试、协议及 SW 保持原样。

## 现场及恢复

- 聊天 01a2740f-3607-7010-9ab2-b85538e9c720，已挂接 `/Users/lanmao/.codex/worktrees/practice-recap/lexi-study`，分支 `codex/practice-recap`，固定基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。参考树 integration-v0.11 的后续文档 6f804a7 提供本轮提示词。
- 全新任务。核对聊天、附件、工作树、分支、报告、暂存、未暂存、历史、临时根和进程，无同代号旧现场。建树后分支和 HEAD 符合，干净，无合并。开工轮数本地估计 1，80 预警，无自动压缩接口。
- 临时根 `/tmp/lexi-practice-recap.Vl7b9f`，LEXI_DATA_DIR 为 `/tmp/lexi-practice-recap.Vl7b9f/database`，日志在 logs，截图在 shots。LEXI_ISOLATED_PREVIEW=1，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41991。开工端口空闲，未启动服务。保留 3000、41932、41945、41961、41965、41985 和其余服务。
- 恢复前先确认原聊天停写，核对附件与 git worktree list --porcelain。复用上述目录、临时根和暂存，查 git status -sb -uall、git diff、git diff --cached、git log -3 --oneline、报告末尾与本树 HANDOFF。核对监听、工作目录、子进程、数据和构建后再续，不覆盖在用构建。临时根可能回收，禁止退回默认库。不涉及正式数据或备份。
- 主树 main 4695265 暂存空。下列三项只读核对，保持原状。

|文件|状态|SHA-256|
|---|---|---|
|public/wordbooks/daily-life-50.csv|未暂存|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|未暂存|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs|未跟踪|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

## 1 · 初始化，WIP

只建立报告与交接。待离线安装、阅读本版 Next 指南和源码、基线复测三个重练入口。重点防范同形词混选、跨账号残留、无声及干扰项不足、离线误写。后续分阶段验证逻辑、交互、双账号双标签服务端和队列对照，再跑通用九项和五套浏览器。均未验收。

## 2 · 0.11 基线复测

- 初始化 4c2d7cb。npm ci --offline --no-audit --no-fund 添加 357 包，原有 ESLint peer 警告，未改依赖。读 Next 16.5.1 已安装的 use client、CSS Modules 指南，检查专项逻辑、组件、单测和浏览器脚本。生产构建 BJH2Ud1pM9IbMrI_kfnVj 52/52。专项单测 9/9。
- Chrome 159 隔离上下文跑原 focus-practice-browser，全通过。错词与揭晓词分别重练，服务端 revision 10 不变，收藏自评另加 2。额外用访客 3 题逐题揭晓后点整轮重练，校验每题进度从 0 再计、相同三个词和第 1 次重练结果。证据 logs/base-*、shots/base。已核实测试进程 53267 的工作目录、回环和临时库后从本窗口原句柄结束。
- 下一步只在本轮结果组件保存勾选，筛选跨组保留。重练从当前可见词和原词书中按本轮已答词条 ID 取交集，复用原干扰项和混合出题。旧快捷重练继续沿用原逻辑。新功能未验收。
- 保存本节时临时命令变量重名，首次读作者失败，Git 拒绝提交。保留暂存并按固定 SHA 重新核对作者和文件后重试，未改全局配置。

## 3 · 重练组题和单测

- 在 lib/focus-practice.ts 增加 recapCards 与 retrySelected。只接受已完成轮次，按词条 ID 和当前词书取交集，预览与开练复用 prepareCards。干扰项来源沿用全部在用词，题型、题序、选项和进度重新生成，混合首题是文字题。没有可练题时不创建新轮次。
- 新增 tests/practice-recap.test.ts 4 项。两套专项合跑 13/13，组件与逻辑专项 ESLint、tsc --noEmit 通过（logs/logic-*）。涵盖同形词、越界 ID、归档、模拟释义冲突造成部分或全部不足、再次重练、无声转文字和原数据保持。轮数最近本地估计 17。接下来接入结果页，浏览器及全量回归未验。

## 4 · 结果页与触控初验

- 逻辑提交 e03d8cf。修改 components/focus-practice/training.tsx 与 practice.module.css。结果计数直接筛选，复选框可点单词，按题号和释义标识。选中、筛选和题型仅在结果组件。切换筛选保留选择，全部清空含隐藏项。默认看中文选英文，显示可练题量，重练前再次读取当前账号与进度。沿用原会话结束和语音回退，旧三个快捷入口不受勾选影响。
- 首次触控测试 logs/ui-smoke.log 失败，单词标签的伪元素遮挡复选框，320px 已选数量换行。取消覆盖层，改用关联标签和独立 44px 区域，调整小屏两行排布，按原句柄停止 54044 后重建。logs/ui2-* 及 shots/ui2 下 320、390、1280px 初验通过，键盘空格和触控勾选后混合单题从第 1 题开始。13/13、专项 ESLint、tsc 和 52 页构建通过。
- 当前本树构建 AejKCDrq_mpptgRgNNLN7、127.0.0.1:41991，PID 54237，供隔离复测。最近轮数本地估计 27。待双账号双标签、异常边界、依赖回归和全量验证。

## 5 · 连点复现，WIP

- 结果页 ef65a8d 后新增 tests/practice-recap-browser.mjs。隔离 Chrome 的三类结果、跨组清空、双标签独立选择、同形词及三个宽度通过。新脚本 ESLint 通过。
- 断网双击重练失败，首题进度为 1。logs/recap-1.log 与 logs/recap-events.log 记录第一次点击重练，第二次同位置点击穿透到新题的揭晓按钮。保留失败用例。已核实并从句柄停 54237。下一步修正快速连点，再复验断网、主动写入、身份与归档。

## 6 · 修正连点与断网复测

- 67c9627 的重现用例保留。仅当新一轮首题尚未作答，拦截浏览器给出的多击事件（detail 大于 1），避免第二次点击揭晓或选择。普通点击和键盘不受此判断影响。
- 13/13、专项 ESLint、tsc、52 页构建及新增 Chrome 初版通过。证据 logs/guard-*、logs/recap-2.log、shots/recap-2。断网完成混合、听音转文字、再次文字重练，双标签独立勾选。两个临时账号完整进度和导出（除导出时间）一致，revision 分别保持 8、0，待传为空，浏览器没有提交学习操作。
- 自有回环 41991，构建 mg2imQv0xZMwXW4i_ERlr，PID 55085。待补非空队列、实际可练数量变化、归档和身份检查。

## 7 · 隔离和数据边界

- 修复提交 42778d8。扩展 tests/practice-recap-browser.mjs。首测 logs/recap-3.log 误认为归档并恢复后当前词书不变。核对 lib/book-management.ts 第 22 行，归档当前书切换到 daily。已断言原书 ID、恢复状态、daily 和其余完整进度，不改原逻辑。
- logs/recap-4.log、shots/recap-4 复跑通过。账号一断网取消收藏、自评认识后，对照两标签待传键及内容，选词重练期间两条完全一致。联网操作 ID 与两条队列逐项对应，服务端仅目标词两个字段和修订号 8→10 变化。详情返回、整轮、重选、确认退出及刷新清除勾选，无新增写入。归档和恢复 10→12，外加同形词释义冲突测试书 12→13，选 2 仅可练 1，选 1 且可练 0 时禁用。复练后仍为 13。撤销会话、同号重登、另一标签退出及换号后均无旧选择。另一账号在独立上下文也做单题听力，完整进度、导出及修订号 0 保持，队列为空。
- 已复查专项 ESLint、diff、库路径，停本窗口 55085。近次轮数本地估计 41。接下来从本节提交归档独立复跑所有通用及专项验收。

## 8 · 固定提交独立回归

- 功能和测试固定为 `0cf39a1262bbca9c6f92113331d3831408fafd73`。git archive 归档在 `/tmp/lexi-practice-recap.Vl7b9f/final`，未覆盖在用构建。Node 22.24.0，Next 16.5.1，锁定离线安装 357 包，保留原 ESLint peer 提示。生产构建 LZvdgT1xHjEjbjtM9Uawo。
- logs/final/source、results 及对应日志。npm test 193/193，0 跳过。单跑 practice-recap 4/4、focus-practice 9/9，npm run lint、npm run build 52/52、node node_modules/typescript/bin/tsc --noEmit、npm run test:api（临时库，回环 57439）、test:wordbooks、test:content、test:quality、test:ai 均通过。AI 只用本机模拟响应。外壳四文件哈希前后一致。下一步在同一归档串行复验五套 Chrome。

## 9 · 窗口 A 本机验收通过，待协调审查

**2026-12-14（洛杉矶），本节提交后停止开发写入。** 实施与测试固定在 `0cf39a1262bbca9c6f92113331d3831408fafd73`，其后 5fc451c 和本节只更新记录。交接 SHA 取 `git rev-parse codex/practice-recap`。本树与独立归档的 5 个产品和测试文件已逐一 cmp 一致，另两项变动为本报告与 HANDOFF。沿用基线作者。

### 实际验证

- 同一 final 副本，Chrome 159.0.8154.59，串行通过 focus-practice、word-collection、integration-v010、integration-v011、practice-recap。logs/final/results、各 *-browser.log 与 verified 留证。逐套前后校验 sw.js、offline.html、offline-store.js、offline-study.js 共 40 项全一致。未跑改写外壳的更新脚本。原专项英美本地语音完成事件通过，未人工评听。
- 复验第 7 节全部行为，含键盘和触屏模拟、320/390/1280px、同形词独立勾选、无语音、断网、双账号、双标签、过期、归档与重练。双账号正式进度、修订号、导出内容（剔除生成时间）逐字段核对，非空待传队列按键和值核对。勾选和专项结果无持久写入。实测鼠标双击及 65 毫秒间隔同位置两次触控，四种视口首题进度仍为 0。logs/final/two-taps.log。
- 额外用临时访客 100 词夹具，320px 键盘完成 100 题，触屏点末词，脚本勾满百词，混合重练从 1/100 开始，访客进度未变。logs/extra-100.log。另用全新访客验 5 题三组结果，勾两词混合练习，未写访客记录。logs/final/preview.log。
- shots/final 共 40 张及 shots/extra 共 8 张 PNG，校验清单 logs/final/shots.sha。推荐查看 shots/extra/preview-1280.png、words-390.png、hundred-320.png 和 shots/final/practice-recap 下的 empty-320、limited-390、offline-390。原失败日志保留。手机为 Chrome 模拟，未验真机、Safari 或离线重新打开专项页面。

### 预览与接手

- 本机[专项练习](http://127.0.0.1:41991/practice?scope=all) HTTP 200。保留唯一自有服务，PID 57662，前台会话 11685，127.0.0.1:41991，归档 `/tmp/lexi-practice-recap.Vl7b9f/final`，构建 LZvdgT1xHjEjbjtM9Uawo，实际打开 `/tmp/lexi-practice-recap.Vl7b9f/database/lexi.sqlite`，日志 logs/verify-server.log。工作树不承载该服务，未保留测试脚本进程。临时路径可能被系统回收，切勿按历史 PID 操作或在用重建。
- 新浏览器可直接按上面链接练全部在用词，先完成一轮，点结果数字筛选，勾选后换题型。混合按原规则从文字题开始，只有一个词时只出文字。无声时点击“改用文字练习（本题及后续）”。保留原三个快捷重练和重新选词。页面显示原 0.11.0，公共版本由协调窗口统一维护。
- 协调复验请从固定提交另行导出干净副本，使用独立空闲回环、临时库、隔离配置与本轮指定的 LEXI_PWA_PLAYWRIGHT 和 LEXI_PWA_CHROME。执行第 8 节命令，启动生产服务。将 LEXI_PWA_SHOTS 和 LEXI_INTEGRATION_SHOTS 设为各套独立截图目录，依次执行 `node --experimental-default-type=module --experimental-strip-types tests/<名称>-browser.mjs`。保留本树及临时根。服务重启仅在确认自身原实例已结束、端口空闲、目录和库一致后按开工环境从 final 运行 `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 41991`。
- 收尾复查主树仍为 4695265，暂存为空，原三项 SHA-256 与开工一致。旧服务均保留。未接触正式库，未切站、合 main、推送、发布或调付费模型。临时数据与图像未提交。轮数本地估计 52，未到 80 预警，网关实际计数未知。下一步由协调窗口按准确分支头独立审查和回归，再决定是否纳入。
