# 窗口 A · 单词详情、发音与听写

2026-12-13（洛杉矶），任务 `word-audio`，原聊天 `01a26eed-5b57-7bb3-b864-e45fb7abd541`。阶段结果按时间追加，最新状态见文末。

- 独立目录 `/Users/lanmao/.codex/worktrees/word-audio/lexi-study`，分支 `codex/word-audio`，起点 `eb807bfc03f4e55b628eebdfedbae180add282a8`（已验收 0.8.0）。任务原文在 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study/docs/parallel/v0.9-prompts.md`。
- 已核对附件、所有 worktree、分支、暂存区与未提交文件。此前无同名任务，从固定提交创建并挂接，初始工作区干净。主目录 e40dab0 的两份 CSV 和未跟踪 tests/integration-browser.mjs 原样保留，参考目录 ddeda05 干净。保留 3000、3847、41932。Git 未能自动推断作者，每次提交临时沿用基线作者，不改变配置。
- 隔离根目录 `/tmp/lexi-word-audio.DP5YFH`（mktemp），LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均用 `http://127.0.0.1:41941`，仅绑定 IPv4 回环。浏览器另开独立上下文，用临时账号、本目录构建。无正式数据库操作或备份。
- 恢复时按 [恢复文档](../RECOVERY.md) 核对附件、`git worktree list --porcelain`、`git status -sb -uall`、`git diff`、`git diff --cached`、`git log -6 --oneline`、本报告和 HANDOFF。复查端口和临时目录，确认旧窗口停写后复用现场。轮数约每 10 次复查，本地估计到 80 先保存 WIP 与交接，再按技能检查真实压缩条件。

## 初始化 · 进行中

- 目前只新增本报告和更新 HANDOFF，开工本地轮数估计 2。41941 空闲，没有本任务进程、功能改动或测试结果。
- 下一步安装锁定依赖，阅读 Next.js 本版指南。依次完成可见词条详情与返回练习、可复用本地发音组件、独立听写、生产回归与浏览器验收。每步保存两份记录和本地提交。
- 边界为 app/(workspace)/words/、components/word-audio/、独立工具、CSS Module 与专项测试。为从原书进入详情并能准确返回，唯一既有组件改动限定为 components/wordbook-detail.tsx 的入口。复用 recall 规则，不写进度、排期和拼写记录。收藏、学习室联合入口、主导航、版本、依赖调整和公共文件留给协调或对应窗口。

## 一、独立详情 · 逻辑检查通过

- 初始化保存点 `663a447`。npm ci 安装锁定依赖，出现既有 ESLint 同级依赖警告，未改锁文件。已读 Next 16.5.1 动态路由、loading、客户端、导航、查询参数、CSS Module 与 Activity 状态保留指南。
- 新增 words/[wordId] 页面与 loading、word-audio/word-detail 及样式、lib/word-audio-detail.ts、tests/word-audio-detail.test.ts。词书详情仅增加入口，归档书隐藏。只在客户端读当前空间，按可见词条 ID 查原句、复习与错题状态。来源参数只匹配实际包含它的书。访问标记失效或切换时清除词卡。
- 协调建议在统一导航时将 app-shell.tsx 的 /words/ 面包屑改为“单词详情”，当前未匹配路由默认显示“账号与同步”。本窗口不改主导航。专项 2/2、next typegen、tsc --noEmit、npm run lint 和 diff 检查通过。尚未运行服务。下一步做发音与语音缺失反馈，浏览器留到完整流程验收。轮数本地估计 14。

## 二、本地发音 · 逻辑检查通过

- 详情保存点 `674b2a5`。Chrome 159 隔离空白页实际枚举到英美本机声音，听感尚未验证。新增 lib/word-audio.ts、components/word-audio/pronunciation-controls.tsx、对应 CSS Module 和 tests/word-audio.test.ts，调整详情组件及排列。
- 浏览器仅选择声明 localService 为 true 的英语音色，点播时再核对，不传给默认或远端语音。优先用本机默认或常见朗读音色，按实际标签注明缺失口音。监听 voiceschanged、定时重读及手动检测。连续播放取消上一条，忽略过期事件，隐藏、离页、换账号或声音设置变化即停止。
- 对接接口 `<PronunciationControls word={word.word} sentence={word.context} />`，来自 `@/components/word-audio/pronunciation-controls`。省略 sentence 只显示单词朗读。onWordPlayed 在单词完整播放后通知。集成时按账号和词条给父级设置 key，账号或可见性失效时卸载控件。未改学习室。
- 专项累计 6/6、tsc --noEmit、npm run lint 和 diff 检查通过。模拟覆盖旧回调、连续切换、停止、播放异常及音色丢失，不代表真实听感。未启动本地服务。下一步独立听写。

## 三、独立听写 · 逻辑检查通过

- 发音保存点 `757e586`。详情切换听写时收起词头与例句，保留口音和速度，完整播放单词后开放输入。只在本轮 React 状态中核对，可重听、提示、纠错、揭晓和再练。不会写选择题、同步、拼写统计或排期。
- 新增 components/word-audio/dictation.tsx 及样式、lib/word-audio-dictation.ts、tests/word-audio-dictation.test.ts，调整详情布局与焦点。调用 lib/recall.ts 的 matchesSpelling，提示按英文字母计数。专项累计 8/8、tsc、lint 通过。增加可选 round 参数，重新开始时销毁上一轮播放，口音与语速保留。本地轮数估计 24。下一步生产回归及浏览器验收，尚未启动预览。

## 四、生产验收 · 进行中

- 听写保存点 `b16b324`。初次 npm test 94/94，lint、构建 46/46、临时库 API（65203，已结束）、test:wordbooks 及 test:ai 本地模拟通过。日志在隔离根目录。未使用真实模型或正式库。
- 下一步在 127.0.0.1:41941 启动本目录生产构建，检查真实本地语音事件、仅在线声音/无 API/异步变化模拟、键盘触屏、跨页切换和 320/390/1280px 布局。

- 本任务生产服务已启动，41941 PID 64118。首轮 Chrome 159 读取到 Samantha、Daniel，真实 Daniel 单词朗读及听写播放收到结束事件，0.8× 选择保留。独立 Chrome 进程使用 --disable-speech-api 确认两个 API 均不可用且页面有提示。尚未人工评估声音。新增 tests/word-audio-browser.mjs，准备复测完整流程及模拟语音列表变化与失败。

- 第一次脚本在词书页匹配到了同名标题，提前检查地址失败。改为等待实际详情路由。重跑通过。真实 Chrome 159.0.8154.59 收到美式 Samantha、英式 Daniel 及原句朗读完成事件，重播、停止、键盘听写、返回原书、进入单词练习及历史展示通过。无 API 进程通过不可用提示和手动揭晓。模拟列表迟到、缺口音、仅远端、连续播放、拒绝过期事件、异常和离页停止通过。320/390/1280px 初验无横向溢出。浏览器上下文已关闭，41941 保留。下一步长词与临时账号回归。

## 五、自定义词与账号隔离 · 回归通过

- 生产浏览器首个保存点 `9acd44b`。扩展 tests/word-audio-browser.mjs，临时账号通过实际界面导入 80 字母和带撇号短语，检查重试揭晓前后的服务器进度、跨页归档恢复、退出和另一账号。前一阶段脚本预留的 randomUUID 导入有 lint 未使用警告，本阶段用于生成一次性测试凭据。轮数本地估计 37。
- 独立 Chrome 脚本全部通过，测试服务器使用 /tmp/lexi-word-audio.DP5YFH/database。临时账号经界面导入两条自编测试数据，模拟发音校验文本、完成听写，核对操作前后 /api/progress 的 progress 完全一致。另一页实际归档、恢复、退出、创建新账号并刷新。旧声音停止，旧词与听写草稿不再显示。80 字母详情和答案 320/390/1280px 均无横向溢出。脚本未观察到页面异常或外部请求。未在手机实机与 Safari 验收。

## 六、听写地址与长词可读性 · 已通过

- 从 `59a9728` 复查发现内置词 ID 等于拼写，若听写保留 /words/allocate，桌面地址栏会提示答案。新增本任务内的 /words/listen/[bookId]?item=序号，按当前可见词书验证序号，进入时只带口音与速度，刷新重开空白一轮。原 /words/[wordId] 及返回原书路径不变。收紧长词字号和错误恢复体验，增加地址、刷新与页面退出测试。
- 停止仅本轮 41941 生产预览（PID 64118），重建后再启动。其余服务和正式数据库不动。

- 已实现独立听写路由与 loading。新增 findDictation、useVoiceSettings 和序号/越界/归档测试，沿用发音组件，听写只传词书 ID、序号、口音和语速。返回详情时带回设置。超 18 个字符的词头缩小至 24–32px。补齐重开一轮、地址无答案与两页切换断言。准备复跑全部检查。
- 专项 9/9，npm test 95/95，lint、生产构建 47/47、临时 API（52433 已退出）、test:wordbooks、模拟 test:ai 和完整 word-audio-browser.mjs 再次通过。新版预览 41941 PID 65914，沿用本任务临时数据库。地址栏与页面无原词，刷新未保留答案或草稿。下一步跑基线学习浏览器脚本与交接检查。轮数本地估计 48。
