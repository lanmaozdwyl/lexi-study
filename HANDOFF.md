# 词舟项目交接


> 当前责任入口（2026-12-29 迁移）：[项目主线](t3-thread://v2/fcca2bda-5b81-4289-96c8-ff104eadceeb/mcp:launch:62ae162091d660408dd8e9a4e35bba0522f9cc5c48a9e90f8f6f4601aab60ad2)。旧窗口已收起，历史责任与证据保留；不再向旧窗口派工。当前仅续作 C4-A-01，随后按 C4-A-01 → F3-X-01 → F4-A-01 串行门槛推进。
## M21 第一阶段修复与账号站排查 · 2026-12-29

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。从 `fa5ec4f` 接续到本地代码 `2263026`，修复密钥和研习记录的账号隔离、小舟作答前提示、设计 12 窄屏成句、语音列表延迟加载。文件范围为组件、相关客户端库、回归测试和[集成记录](docs/parallel/integration.md#m21-phase1)。原有协作文档的未提交改动单独保留。
- **实际验证**　隔离构建 55/55 页。工作树与隔离副本均依次通过单测 557/557、Pages 两组检查、TypeScript 和零警告 lint。本地 API、模拟 AI、双标签页切号与迟到批改、三种浏览器引擎的日夜学习流程通过。夜间 360 像素宽的 `character` 课在 Chrome 从 4 行减为 3 行，模拟键盘后可点核对按钮。
- **依赖与下一步**　账号站及原部署固定地址的健康检查仍为 503。本机配置的 Supabase 项目域名在两个公共解析器均为 `NXDOMAIN`。需先只读核对项目状态和生产绑定，确认暂停后须另获恢复授权。实体手机键盘、安装、真实断网和朗读听感仍待验。待总控复核本地提交。未推送、部署、更换密钥或改动线上数据库，公网站点仍沿用上次版本。

## M21 访客版已上线 · 2026-12-28

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。已将网站代码 `6fc1962` 同步到 GitHub，发布至 [词舟访客版](https://m21-study.cizhou-ag3.pages.dev/app)。随后补充公网检查脚本、测试、README 和[集成记录](docs/parallel/integration.md#m21-github-preview)。
- **实际验证**　Cloudflare 预览分支 `m21-study` 对应 `6fc1962`，生产部署仍为 `5cc1274`。19 项公网检查通过。独立 Chrome 手机视口从首页进入首题，查词、答题和重新打开后保留一次记录均通过。单测 541/541。原有 AGENTS、HANDOFF 增量单独保留。
- **边界与下一步**　访客版不提供账号同步和离线词书。原内测站上线前后均返回数据库健康检查 503，需独立查明服务状态后再验账号流程。实体手机安装、真实断网和朗读听感仍待设备验收。未修改 main 或默认分支，未替换原站、迁移或恢复数据。

## M21 访客版构建 · 2026-12-28

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。从已推送的 `508b64e` 接续。修改 Pages 构建、访客 Worker、页面提示、专项测试和[集成记录](docs/parallel/integration.md#m21-guest-build)。
- **状态与验证**　访客学习在隔离副本跑通。两套 Worker、539 项单测、Next 55 页、访客 Pages 45 页、类型和零警告 lint 通过。390 像素宽浏览器从首页进入首题，查词、答题、模拟断网和重新打开记录通过。原内测站发布前两次数据库健康检查返回 503，原因未确认。
- **下一步**　只向独立的 Pages 预览分支发布访客包并核对公网可用性。账号服务、真实设备听感与安装另验。保留默认分支、main、原站数据和原有未提交修改。

## 离线准备指引与 v7 升级 · 2026-12-28

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，接续 `8abadf0`。修改离线空页、安装提示和缓存版本，更新对应测试与[集成记录](docs/parallel/integration.md#m21-offline-v7)。布局和数据协议不变。
- **状态与验证**　从“我的词书”点“离线包管理”，到账号页的“离线学习”选书。v4、v5、v6 分别升至 v7，待传答案、位置及草稿保留。新账号断网重开可见新版指引，未见原账号数据。隔离单测 539/539、类型、零警告 lint、Next 55 页、Pages 本地演练 45 页、Worker 与 PostgreSQL 通过。临时服务已停，证据在本机 `data/m21-forms-offline-20261228-054323/`。
- **边界与下一步**　仅候选分支本地保存。原有未提交的 AGENTS 与 HANDOFF 增量分别为 26、30 行，保持独立。由设备协调方另验实体手机上的朗读听感、安装和真实断网，未合入 main、推送或部署。

## 词形查词与朗读 · 2026-12-28

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，接续 `45e46a2`。修改动词义选择、课堂快捷查词与朗读传参，补充查词、发音、阅读测试及[集成记录](docs/parallel/integration.md#m21-form-playback)。
- **状态与验证**　`rewound` 归到 `rewind`，单词读词头，句子保留过去式。修正 `tore` 混入“眼泪”义及课堂丢失词形提示和朗读信息。隔离运行 `npm test` 539/539、Next 构建 55 页、类型、零警告 lint、API 和五份 Chrome 专项均通过。录得的是模拟语音接口接收的文本。
- **下一步**　单独改正离线空页和安装提示的旧路径。已提取本次修改前的 v6 离线资源，供升级验证。真机、实际听感和真实模型均未测。

## 离线学习与升级恢复 · 2026-12-28

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，基线 `6c53042`。更新 README、四份离线浏览器脚本与[集成记录](docs/parallel/integration.md#m21-forms-offline)。原有两份文档的本地增量单独保留。
- **状态与验证**　隔离生产构建、临时库、合成账号。离线单测 20/20。Chrome 实跑离线准备、重开续答、双页补传、换号隔离、导出保护、存储受限以及旧版升级，均通过。改正失效的脚本入口、词书和计数，未改离线运行逻辑。临时端口 64443 已释放。
- **下一步**　核对 `rewound` 等词形的词头、释义和朗读，复验课堂查词与阅读点词。设备由协调方处理，本轮结果不含真机断网或安装。

## 第十七轮 Android 真机复验 · 2026-12-27

- **负责人及范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。候选 `dc06532`。仅更新本交接、[集成记录](docs/parallel/integration.md#m21-android-dc06532)和[手机验收表](docs/mobile-acceptance.md#candidate-f29359a-mobile)，保留原有未提交内容。
- **状态与实际验证**　中兴 ZTE 8012N 已连接但锁屏。Android 访客 7 项及授权 HTTPS 10 项均未执行，均为 0 通过、0 失败。隔离构建 55 页，14 个入口及 46 个静态资源通过本机核对。临时服务和本次设备会话已释放。
- **下一步**　机主解锁并留出手机后，核对候选差异，用新访客先测横屏问答、成句纠错和末格按钮，再补首页与原机输入法。仅使用临时账号，在获授权的 HTTPS 环境另验登录、离线恢复及安装，真实模型仍需专门授权。

## 第十七轮候选收口 · 2026-12-27

- **负责人**：Mac 集成窗口；候选收口已完成，当前停止写入。
- **分支 / worktree**：`codex/integration-v0.18`；`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`；候选头 `70a4d49`，上一候选头 `0dbd16b`。不切换分支、不 pull。
- **文件范围**：仅接入 `dbb8890` 的 `content/ai-course-lessons.json` 与 `tests/ai-course-corpus.test.ts` 两处改动，并更新本交接和 [第十七轮候选收口记录](docs/parallel/integration.md#m21-seventeenth-candidate)。没有合并整个 `codex/deep-study-corpus`，没有改 `main`。
- **状态与依赖**：`dbb8890` 与候选历史分叉较大，整条分支会删除日夜界面、交接文档和大量已有测试，因此采用无冲突的最小 cherry-pick。`tell` 新例句已接入，深潜语料查重豁免已移除。
- **实际验证**：`npm test` 538/538、语境审计、第十七轮深审计、Next 55 页构建（`BUILD_ID=SqTVjfPz72Hsc2D9wdfJF`）、Pages 45 页、类型检查、零警告 lint、API、AI 本地注入响应、Worker + PostgreSQL 和 Chrome 深潜研习回归均通过。真实模型没有调用。候选隔离目录为 `/tmp/lexi-m21-r17-final.B8Iqh1`，浏览器端口 43020 已释放。
- **未验证项与下一步**：实体设备 physical `0/7`，真实 Android/iOS HTTPS、PWA 安装、真实语音听感、专业真人审校和真实模型质量仍未验证。执行手机验收时按 [候选 `f29359a` 手机验收表](docs/mobile-acceptance.md#candidate-f29359a-mobile)逐项记录登录、日夜、小舟、查词/词形、报告、离线恢复、语音、PWA、真实模型和系统回收。后续整合者先核对候选 diff、冲突和未提交 `AGENTS.md` / `HANDOFF.md`，再按用户授权决定是否合入 `main`。不要 push 或 deploy。

## 第十七轮词书与小舟本地交接 · 2026-12-27

- **负责人**：Mac 集成窗口（当前协作由主智能体维护）；整合者接手前先读本条、`AGENTS.md`、本文件和 `docs/parallel/integration.md#m21-seventeenth`。
- **分支 / worktree**：`codex/integration-v0.18`；`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`；基线 `162bcff118db5b1f3171b9d5c3d8907209b99746`。保持当前分支，不切换、不 pull。
- **文件范围**：第十七轮内容与验证涉及 `content/` 11 份语料、`lib/learner-gloss.ts`、`lib/word-audio.ts`、`lib/dictionary-search.ts`、`lib/companion-dictionary.ts`、`lib/verb-forms.ts`、`scripts/audit-context-senses.mts`、`components/article-reader.tsx` 以及对应的单测和浏览器脚本。文档更新为 `README.md`、`docs/VERIFY.md`、`docs/parallel/integration.md`、`docs/parallel/workbuddy-coordination.md` 和本交接条目。`AGENTS.md` 的既有未提交修改保持不动。
- **状态**：本地内容、查词精确义项、文章读者朗读和第十七轮回归已完成。中考全册 1,601 词、另七册各前 1,700 词、小舟前 255 词均已核对，审计指标和浏览器结果见集成记录。当前变更尚未合入 `main`，尚未推送或部署。
- **依赖与边界**：保留现有未提交工作和用户预览，不关闭其他窗口。设计侧锁定版本 `162bcff` 的设备清单为空，实体设备记录为 physical `0/7`。真实 Android/iOS HTTPS、PWA 安装、真实语音听感、专业真人审校和真实模型质量均待独立验收。
- **实际验证**：隔离目录 `/tmp/lexi-m21-r17-TAx6YBrr`。`npm test` 538/538、Next 55 页构建（`BUILD_ID=i0Zwc3GddvMI-QUxkDTo-`）、Pages 45 页、类型检查、零警告 lint、API、AI 本地注入响应、Pages Worker + PostgreSQL 均通过。Chrome 19 套串行脚本，以及 Firefox/WebKit 日夜读页均通过。端口 `43003–43009` 已释放。
- **下一步**：整合者先运行 `git status -sb`、`git diff --check` 和范围脚本，核对内容与文档差异、链接和冲突，再决定是否需要本地提交。未经明确授权不要合入 `main`、push 或 deploy。若新增测试，沿用 `mac-heavy` 单浏览器批次和临时库，完成后更新本条与集成记录。

## 2026-12-27 · 修复安卓横屏问答与成句遮挡，首轮真机已执行

- **负责人和范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。从 `6e8028f` 接入候选 C（`47b6792`）的五文件补丁，更新小舟问答、成句区定位、读页测试及三份交接文档。103 课、判分、输入法逻辑和存储未改。
- **使用与状态**　新预览 `http://127.0.0.1:42990/app` 使用独立临时访客。横屏键盘展开后可回看原句、继续提问和关闭问答。成句时优先保留当前词格，空间足够时一并显示纠错提示和核对按钮。原 42980 为旧版。未合入 `main`、推送或部署。
- **实际验证**　旧版复现 53.5 像素可见高度下的问答遮挡。修复版 Next、Pages 构建及两端三引擎日夜读页均通过，另过 Chrome 小舟与成句回归、529 项单测、类型、零警告 lint 和临时 API。八个入口均指向本次构建。详见[集成与实机记录](docs/parallel/integration.md#design12-android-layout)。
- **下一步**　ZTE 8012N 已在旧版执行 01–07，06 失败，05、07 有遮挡。候选 A、C 已分项抽测。本条所在提交待设计窗口按[七项清单](docs/parallel/integration.md#design12-android)复验并留证，先做 06、05、07。真人连续使用、系统回收恢复和英语听感待验。

## 2026-12-26 · 设计 12 补充修复小舟长回答首行

- **负责人和范围**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，基线 `fdabed8`。本次只更新小舟短屏样式、读页回归及两份交接文档。保留已有预览和 56 行未暂存内容。
- **状态**　修复 Firefox 在可用高度 235 像素时裁切长回答首行的问题。新预览 `http://127.0.0.1:42980/app` 使用独立临时访客。原 42970 仍为前一版。可在 `/study/dict-internationalization?track=normal` 打开小舟问「词根」。
- **实际验证**　增强后的读页测试在旧版复现，修复版通过 Next 三引擎及 Pages 的 Firefox 日夜回归。两端构建、`npm test` 529/529、类型、零警告 lint 和临时 API 通过。核对设计侧记录，文字首行可见性从 224/240 升到 240/240。详见[首行复验](docs/parallel/integration.md#design12-reply-235)。
- **下一步**　[Android 验收](docs/parallel/integration.md#design12-android)仍为 0/7，设计窗口待设备空闲、解锁后再做，实测补丁时单列版本与第 06 项结果。本轮未操作设备、真实数据或其他工作树，未推送、部署或合入 `main`。

## 2026-12-26 · 设计 12 已接入，Android 真机待验

- **负责人和工作树**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。本条所在提交即真机候选，基线 `f87a8ca`，设计交付 `9386e68`。本机临时预览为 `http://127.0.0.1:42970/app`，下方 42960 为上一版。
- **范围与状态**　接入横屏首页、问答原句定位、深潜查词与译文草稿、三步批注和收卷陪练。六个组件文件及一个读页测试与交付逐字节一致。第十六轮语料、103 课、输入法防误跳、判分及存储保持原样。另更新五份交接与使用文档。未推送、发布或合入 `main`。
- **实际验证**　`npm test` 529/529，类型检查、零警告 lint、语境审计、两端构建、临时 API、模拟 AI、Worker 与原有 45 组浏览器检查通过。三引擎在 Next 和 Pages 通过日夜读页，Next 上 103 课合计 618 次完整流程、3,708 个状态，18 组模拟键盘与 WebKit 快速提交 40/40 通过。详见[集成验收](docs/parallel/integration.md#design12-integration)。
- **依赖与下一步**　设计窗口预检遇到 `DEVICE_IN_USE / Not dispatched`，七项真机测试均未执行。设备空闲并解锁后，由设计窗口按 [Android 验收安排](docs/parallel/integration.md#design12-android)核对同版隔离访客，先做约 10 分钟操作检查，再做 20–30 分钟真人连续使用。实机键盘、语音听感与真人长时体验待验，未调用真实模型。集成窗口按结果复核，不抢占其他设备会话。

## 2026-12-26 · M21 第十六轮词书与小舟已在日夜版验收

- **负责人和工作树**　Mac 集成窗口，`codex/integration-v0.18`，基线 `1ab2afe`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。只纳入六份语料、审计脚本、三份测试和五份文档，保留已有协作入口的未提交改动。
- **范围与状态**　八册按默认顺序各前 1,600 词覆盖 7,216 个不同词，12,800 个题位全数通过单空还原和听写检查。小舟覆盖各前 240 词，可试 `jelly` 的两次追问，以及 `during` 和 `if` 的同句不同提示。本机临时数据预览为 `http://127.0.0.1:42960/app`。下方旧端口和任务表均为历史快照。
- **实际验证**　`npm test` 529/529、类型检查、零警告 lint、语境审计、Next 与 Pages 构建、临时 API、模拟 AI、Worker 和 45 组浏览器检查通过。另测六个共用原句的目标词与四条答后译文。7,440 次本地问答未调用网络，默认词序与答案位置不变。详见[第十六轮验收](docs/parallel/integration.md#m21-sixteenth)。
- **依赖与下一步**　真机预检超时，已撤销临时转发。手机输入法、真实模型与专业审校待验。独立日夜前端第五轮未合入。第十七轮先复核 21 句听写与小舟 96 组提示缺口。主仓库新增一处版本号读取改动，连同两份 CSV 和未跟踪脚本按[主分支合入清单](docs/parallel/integration.md#m21-main-preflight)保护。动 `main`、推送或发布须用户授权。

## 2026-12-25 · 日夜界面已接入本地集成线

- **负责人和工作树**　Mac 集成窗口，`codex/integration-v0.18`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。在第十五轮语料 `6eba74b` 上应用独立前端 `431692d` 的交付补丁，无需重复合入。
- **范围与状态**　接入首页、词书、背词问答、三步深潜及配套资源与测试。76 个文件与交付版本一致，语料和判分引擎沿用集成线。当前本机临时数据预览为 `http://127.0.0.1:42950/app`。旧端口与下方任务表均为此前快照。
- **实际验证**　集成后 `npm test` 527/527，类型和静态检查通过。相同构建输入的隔离副本通过 Next 55 页、Pages 45 页、API、模拟 AI、Worker 和 45 组浏览器检查。详见[日夜界面验收和发布前检查](docs/parallel/integration.md#m21-day-night-integrated)。
- **依赖与下一步**　优先真机复核输入法、横屏和长时间阅读，专业语言审校、真实模型与公网发布均未执行。推送或动 `main` 前须用户授权。先保留主仓库两份已改 CSV、未跟踪的浏览器脚本及 5 个独有提交的交接记录，再按[合入清单](docs/parallel/integration.md#m21-main-preflight)复核。

## 2026-12-25 · M21 第十五轮词书和小舟已完成

- **负责人和范围**　Mac 集成窗口，`codex/integration-v0.18`，基线 `704ba51`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。本次只纳入八份语料、审计、测试和交接。开工时已有的协作文档改动仍独立保留。
- **状态**　八册各前 1,500 词共 6,845 个不同词条，12,000 个题位均可单空还原及听写。小舟覆盖各前 225 词。可用 `dodge` 复验提示、双例追问和翻译，用 `apple` 与字母 `f` 复验四条例句切换。
- **实际验证**　原界面下 `npm test` 525/525，类型、静态检查、语境审计、两端构建、临时 API、模拟 AI、Pages Worker、12 组浏览器回归通过。6,960 次本地问答零联网，默认词序和答案索引不变。详见[第十五轮验收](docs/parallel/integration.md#m21-fifteenth)。
- **下一步**　日夜界面单独整合和验收。第十六轮先处理第 1,501–1,600 位中的 3 条挖空异常和 19 条听写不合格句，再补小舟第 226–240 位。实体手机、人工听评和专业审校待做，真实模型未调用。

## 2026-12-25 · M21 第十四轮已在本地集成，日夜前端已试合

- **负责人和工作树**　Mac 集成窗口，`codex/integration-v0.18`，基线 `e781291`，`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`。本条更新了此前快照中第十四轮和设计 11 的状态。
- **范围与状态**　六份语料、语境审计、回归测试及交接文档已更新。八册各前 1,400 词共 6,462 个不同词条，小舟覆盖各前 210 词。日夜前端 `431692d` 只在隔离副本与本轮语料组合验收，未正式合入。未改动主仓库、设计工作树或真实学习数据。
- **实际验证**　集成版与日夜试合版 `npm test` 分别为 523/523 和 525/525。类型、静态检查、Next 与 Pages 预览构建均通过，Chrome 回归共 50 个脚本与环境组合通过。6,480 次本地问答未发出网络请求，默认词序与答案索引未变。详见[第十四轮验收及本机预览记录](docs/parallel/integration.md#m21-fourteenth)。
- **依赖与下一步**　先复核第 1,401–1,500 位的听写句及第 211–225 位的提示。日夜版待核对真机键盘和阅读体验，真实模型与专业语言审校尚未验证。推送、合入 `main` 或发布前须获得用户授权。

## 2026-12-25 · 合入 WorkBuddy 协调看板、验收文档治理与深潜聚焦竞态并发复验

从 `05ff219` 合入 GitHub 远端分支 `origin/workbuddy/coordination-board`（`83ad8d0`，5 个提交），工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。未推送、未动 `main`、未触碰前端设计窗口 `codex/cizhou-day-night-ui`（`f6a260f`）。

- **聚焦守卫融合与回归断言**　在 [ai-course-room.tsx](components/ai-course-room.tsx) 解决唯一合并冲突，统一使用 `slotFocusTimerRef`（重置/卸载/`enterStage` 入口均清理），融合「焦点已在任意词格内则跳过」「IME 合成态及 100ms 守卫期不抢焦」「首格未挂载时最多 10 次 × 40ms 重试」三重保护；收编 [m21-consolidation-browser.mjs](tests/m21-consolidation-browser.mjs) 新增的 `stageFocusRace` 浏览器回归断言。
- **文档治理与看板同步**　合入 [VERIFY.md](docs/VERIFY.md)（补充 `--preview` 与 macOS **521/521** 基线）、4 份面向未来的旧脚本指引修正（`CONTENT-REVIEW.md`、`content-trial.md`、`mobile-acceptance.md`、`parallel/content-trial.md`）及 [workbuddy-coordination.md](docs/parallel/workbuddy-coordination.md)（已同步第十三轮 `05ff219` 完成状态与本次 Mac 并发复验结果）。
- **Mac 实测验收**　`git diff --check`、`npx tsc --noEmit` 零错误、`npm run lint -- --max-warnings=0` 零警告、`npm test` **521/521** 通过、`audit-context-senses.mts --pending` 通过（前 1,300 词 `6,069` 去重词 / 小舟 `1,413` 组提示 / `caseCandidates: 0`）；Next **55 页**与 Pages **45 页**（`--preview`）构建通过。在 Next `:42900` 与临时 Pages `:42912` **并发运行** Chrome 回归：`m21-consolidation`（含 `stageFocusRace`）两端均连续 **3/3 次通过**，另通过 `m20-learning`、`m21-study`、`m201-companion`、`study-shortcuts-mobile`。临时 `:42912` 已退出，`:42900` 保持运行。

详见[WorkBuddy 看板合入与并发复验记录](docs/parallel/integration.md#m21-workbuddy-sync)。远端 `origin/codex/integration-v0.18` 仍停在 `e43e192`，待用户确认后推送。

## 2026-12-25 · M21 第十三轮本地验收完成 · 八册前 1,300 词、小舟前 195 词、音标统一与深潜词格聚焦守卫

本轮基线为 `e43e192`，工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。四路并行编辑稿件（词书 A1/A2/A3、小舟 B）与集成修正（18 个已有标注词）已合并，同时修复两处代码细节。前端视觉窗口 `codex/cizhou-day-night-ui`（`f6a260f`）与 `/Users/lanmao/Documents/Codex/设计探索/词舟-01` 保持只读未动，未合并主分支、推送、发布或操作真实用户数据。

- **默认词书与听写**　八册各前 1,300 个学习位置共 **10,400** 题，跨册去重为 **6,069** 词（较前 1,200 词新增 **442** 词）、去重听写 **5,633** 句（净增 **445** 句）。补齐 **401** 个本句义（保留 279 条原句、改写 122 条，含 `pierce`、`detest`、`magnify` 挖空修复、20 条听写不合格句替换、全部复用句拆分，以及 `spade`、`intercourse`、`hibernate`、`hysterical`、`din`、`rudimentary` 等不适于学习或存在事实/拼写错误的原句改写），另修正 **18** 个已有标注词（补齐 `clone`、`terrorist`、`dissatisfy`、`resultant`、`besiege`、`inundate` 的线索与英文解释；重写 `christmas`、`italy`、`used`、`learned`、`province`、`abstract` 共用句并保留 `/juːzd/`、`/lɜːnd/`、`/ˈæbstrækt/`；升级 `excite`、`madame`、`madam`、`biscuit`、`granny`、`pearl` 旧式音标并统一 `pearl` 为简体中文）。全库有首选译文词条增至 **10,136 / 14,936**（净增 **146**，突破一万词，待补 **4,800**）。**28,032** 个默认学习位置顺序及 **14,936** 个词条的正确选项位置与基线完全一致（**0 移位、0 改位**）。
- **离线小舟与双义隔离**　[companion-supplements.ts](lib/companion-supplements.ts) 改为按 `(wordId, context)` 双键索引，彻底避免同一词条的基础义与进阶义互相覆盖（例如 `dict-company` 在中考第 184 位的「公司，企业」基义与进阶「陪伴」义共存）。本轮新增 **95** 组提示与 **190** 条双语补例（含 `dict-company` 基义），并补齐 `dict-fulfil` 第二例（共新编 191 条）。默认前 195 词去重为 **1,394** 词，连同 20 个进阶用法（`dict-novel`、`dict-company` 重合）合计 **1,413** 组提示、**2,616** 条补例。断网实测 **1,560** 个题位、**6,000** 次问答（第 31–195 词 **1,320** 个题位验证连续双例追问），联网请求为 **0**。
- **音标统一与聚焦竞态修复**　前 1,300 词题卡与查词旧式音标归零，`reviewed-phonetics.json` 增至 **5,438** 对（较上轮 +407，全用 Unicode `ɡ`，无 ASCII `g`），中文索引命中的 **20,738** 行原音标 **0 失配**。[ai-course-room.tsx](components/ai-course-room.tsx) 为 `enterStage(2)` 的 40ms 自动聚焦定时器增加 `slotFocusTimerRef` 清理及「若焦点已在词格内则跳过」守卫，彻底消除并发负载下的聚焦竞态。
- **本地验收**　`npx tsc --noEmit` 零错误，`npm run lint -- --max-warnings=0` 零警告，`npm test` **521/521** 通过（新增 `dict-company` 双义独立提示单测并升级 `m201-sense`、`m21-content`）；`audit-context-senses.mts --pending` 通过；`test:api`、`test:ai`、`test:pages` 全部通过；Next 生产构建 **55 页**与 Cloudflare Pages 本地演练构建 **45 页**通过；**319** 条新编英文例句与 100,331 条词典原句及既有素材查重 **0 重复、0 跨词共用**；动词变形回归（128 原形回退、232 非歧义、104 独立优先、92 歧义）**0 报错**。Chrome 回归：Next `:42900` **8 组**（`m21-consolidation` 连跑两次均通过、`m20-learning`、`m21-study` 含 `company`/`learned`/`abstract`、`m21-pronunciation`、`m201-companion`、`study-cues`、`study-shortcuts-mobile`）与临时 Pages `:42912` **3 组**（`m21-consolidation`、`m20-learning`、`m21-study`）全通过。临时 `:42912` 已退出，`:42900` 已重启至第十三轮产物并保持运行。

详见[第十三轮集成记录](docs/parallel/integration.md#m21-thirteenth)。本机编辑稿与深度验收报告保存在 Git 已忽略的 `data/m21-thirteenth/`。

下一轮（第十四轮）可继续推进八册第 1,301–1,400 词（新增 **393** 词，合计 **6,462** 词）：缺 **355** 个本句义、**130** 个首选译文，**22** 条听写不合格首句及 `deceive` 挖空待修；小舟第 196–210 词需 **96** 组新提示及 `cricket`、`rub`、`census` 第二例；新段题卡与查词分别有 **307**、**322** 个旧式音标待统一。

## 2026-12-25 · M21 深潜研习三关交互、IME 防误跳、词舟书页版式与百词多义课（103 词）集成验收

在 `5db781d` 基础上（分支 `codex/integration-v0.18`），先后完成单焦点三关深潜研习重构（`ed33e98`）、四层 IME 词格防误跳守卫与词舟原创「潮汐书页 × 夜航电台」版式（`ba5f018`），并以 fast-forward 无冲突合入窗口 3 `codex/deep-study-corpus`（`c5832f4`）扩编的 **103 词**精校深潜语料：

- **单焦点三关沉浸式「深潜研习」**（[ai-course-room.tsx](components/ai-course-room.tsx)、[ai-course-engine.ts](lib/ai-course-engine.ts)、[ai-course-store.ts](lib/ai-course-store.ts)）：由 `普通模式` 切至 `深潜研习` 后进入独立三关闯关流——① 语境英译中红绿对比批改与重做闭环；② 另一高频义项情景对话回应（3 选 1）；③ 逐词横线字母数中译英成句。配备四层 IME 防误跳守卫（`compositionstart/end`、`isComposing`/`keyCode === 229`、100ms 延迟保护标志、非空词尾空格才跳格），避免拼音选词内部空格误跳下一格。配套独立 **「航行手札」**（词义手札、5 项能力维度与 6 类错题锚点）及页内 BYOK AI 实时批改配置。
- **词舟原创书页研习版式**（`ba5f018`）：重构为「潮汐书页 × 夜航电台」双态 editorial 视觉，兼容 390px 窄屏与 1280px 宽屏深浅色无横向溢出。
- **百词多义深潜语料扩编**（`c5832f4`，[ai-course-lessons.json](content/ai-course-lessons.json)、[ai-course-corpus.test.ts](tests/ai-course-corpus.test.ts)）：精校课程由 20 词扩至 **103 词**（新增 83 词，**100% 覆盖** `content/polysemy.json` 全部 100 个多义词），共 206 条互斥独立例句，且与 `polysemy.json` 无新增重叠（保留基线 `dict-tell`）；新增 5 项语料完整性单测（3 选 1 情景反馈、`zhToEn` 4–11 词格、`keyTerms` 对齐与离线判题、句子互斥查重）。
- **本地验收**：`npx tsc --noEmit` 零错误，`npm run lint -- --max-warnings=0` 零警告，`npm test` **520/520** 通过；`scripts/audit-context-senses.mts --pending` 通过（`38,846` 词位、`14,936` 词条、前 1,200 词 `5,627` 去重词等不变量保持不变）；Next 生产构建 **55 页**与 Cloudflare Pages 本地演练构建 **45 页**通过；Next 隔离预览 `:42900` 10 个路由 HTTP 200，**5 组** Chrome 回归（`m21-consolidation`、`m20-learning`、`m21-study`、`m201-companion`、`study-shortcuts-mobile`）及新增词 `charge`/`spring` 390px 抽检全通过；Pages `:42912` 回归通过 `m21-consolidation` 与 `m20-learning`（首次并发负载下 `m21-consolidation` 在 `compositionend` 焦点断言处出现偶发竞态，系 `components/ai-course-room.tsx:294` `enterStage(2)` 的 40ms 自动聚焦定时器晚触发，单跑重试即通过，未改动代码，后续可按需加聚焦守卫）。临时 `:42912` 已关闭，`:42900` 保持运行供本机体验。
- **并行状态与边界**：前端设计窗口分支 `codex/cizhou-day-night-ui`（`f6a260f`）与 `/Users/lanmao/Documents/Codex/设计探索/词舟-01` 未被本分支改动，正等待 `设计11/计划与契约.md`（完成后可直接提取本分支已合入的 103 词深潜语料）。仅提交本地分支 `codex/integration-v0.18`，未合并 `main`、未推送、未发布线上、未操作真实用户数据。

详见[深潜研习三关与百词多义课集成记录](docs/parallel/integration.md#m21-deep-study-103)。

## 2026-12-24 · M21 对标词灵双轨道（普通模式 / AI 小课）、一词多义拓展与中译英造句批改已落地验收

在 `071ed28` 基础上（分支 `codex/integration-v0.18`），完整对标词灵（ClingWord）官网的双轨道学习机制，补齐「一词多义 / 熟词生义直出」「普通模式 vs AI 小课双轨道切换」「中译英 / 自由用词造句主动输出」与「背词页内一键接入 AI 模型实时批改」：

- **双轨道模式切换（`普通模式` vs `AI 小课`）**（[study-ai-lesson.ts](lib/study-ai-lesson.ts)、[study-ai-step.tsx](components/study-ai-step.tsx)）：宽屏直接在背词页顶栏一键切换（手机端收在「学习设置」顶部，消除窄屏横向溢出）。`普通模式` 保持纯离线零成本卡片流（认词 → 常见搭配 + 另一常用义 → 轮内换句填空/拼写巩固，也可按需点开「用这个词中译英造句 →」）；`AI 小课` 在认词后自动展开多义拓展与「中译英造句 / 自由造句」输出环节。
- **一词多义 / 熟词生义拓展**（[polysemy.ts](lib/polysemy.ts)、[polysemy.json](content/polysemy.json)）：精校 **100 个高频多义词、242 组跨义项双语例句与搭配**（如 `pupil` 学完小学生即展示「瞳孔 · dilated pupils」，`tell` 学完讲述即展示「分辨，辨别 · tell A from B」，覆盖八册 489 个对应题位），并自动联动既有 20 个进阶义、415 条对照次例句与 4,519 条语境标注，按 `meaningKeys` 自动过滤当前卡已考义项，只展示**不重叠的另一常用义**。
- **中译英 / 造句批改与页内一键接 AI**：优先抽取与首句不重复的同义项双语补例生成中译英题；点背词卡右上角「接入 AI 模型实时批改」即可在页内弹窗一键配置 **DeepSeek / 硅基流动 SiliconFlow / OpenRouter / Groq / OpenAI / 本机 Ollama**（密钥仅存用户本地浏览器直连，与 `/ai-coach` 共用 `lexi-byok-ai-v1`），提交后实时返回 0–100 评分、错因诊断与地道英文改写；未配 AI Key 时自动提供离线词形检测与参考句对齐批改，离线也能跑通完整流程。
- **本地验收**：`npm test` **511/511** 通过，TypeScript 零错误，ESLint 零警告；Next 55 页与 Cloudflare Pages 45 页构建通过；Next 与 Pages Chrome 浏览器回归（含 `pupil`/`tell` 多义展示、双轨道切换、离线中译英及模拟 BYOK AI 95 分实时批改，以及 `m20-learning` 320/390/1280px 首屏预算检查）全部通过。未合并主分支、推送或发布。

详见[双轨道 AI 小课与多义词集成记录](docs/parallel/integration.md#m21-dual-track)。

## 2026-12-23 · M21 多阶巩固与高频双语搭配已落地并本地验收

本轮基线为 `6ab698b`，工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。借鉴词灵（ClingWord）「眼熟不等于会用、认识也要巩固、搭配随词落地」的核心学习闭环，在不破坏既有 6 种题型、SRS 记忆算法与同步协议的前提下，为背词室补齐轮内多阶巩固与直出双语高频搭配。

- **轮内三阶巩固引擎**（[study-consolidation.ts](lib/study-consolidation.ts)、[study-round.ts](lib/study-round.ts)）：新词默认走 **三阶巩固**（第 1 遇语境初识 + 搭配 → 隔 3 题第 2 遇换句填空 → 隔 3 题第 3 遇拼写输出），优先抽取小舟同义项双语补例或词典同义项次例句作为全新巩固语境；支持在「学习设置」一键切换 `三阶巩固 / 二阶巩固 / 单轮`（`lexi-study-consolidation-v1`）。点「太简单」或「跳过本词巩固」可跳过后续巩固，高稳定度熟词复习（`stability >= 7` 且非错词）与纯拼写/单字直达模式自动减负为单阶；巩固卡不重复写入正式 SRS 作答记录与正确率，结算页单独展示巩固通过次数与深化词数。
- **双语高频搭配体系**（[collocations.ts](lib/collocations.ts)、[collocations.json](content/collocations.json)）：为八册各前 35 词及示范词共 **279 个开篇核心词** 编写 **837 条精校中英双语搭配**；其余词条自动按「精校搭配 → 学习指南搭配 → 本句线索 → 去噪过滤后的词库搭配」四级兜底，过滤 `address on` / `minute of` 类碎片。答完任意题（包括答对或点「认识」）后直接在反馈区下方展示可点读的「常见搭配」条，移动端 390px 采用单行横向滑动保持首屏高度。
- **本地验收**：`npm test` **509/509** 通过，TypeScript 零错误，ESLint 零警告；Next 55 页与 Pages 45 页构建通过；Chrome 回归 **Next 20/20 组、Pages 15/15 组**全通过（含新增 [m21-consolidation-browser.mjs](tests/m21-consolidation-browser.mjs) 完整验证 1→2→3 阶升级、换句填空、拼写输出、太简单跳过、常见搭配展示与模式切换，以及 `m20-learning` 390px 首屏预算检验）。未合并主分支、推送或发布。

详见[多阶巩固与搭配集成记录](docs/parallel/integration.md#m21-consolidation)。

## 2026-12-23 · M21 第十二轮本地验收完成 · 八册前 1,200 词、小舟前 180 词与词书外词形四例全覆盖

本轮基线为 `5505829`，工作树是 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支是 `codex/integration-v0.18`。四路并行稿件与集成修复已合并。前端视觉仍由另一窗口负责，本轮未修改页面样式、主分支、线上资源或真实用户数据。验收仅使用临时访客和隔离数据目录，未执行真实数据库备份或迁移。

- **默认词书**　八册各前 1,200 个学习位置共 9,600 题，跨册去重为 5,627 词（较前 1,100 词新增 405 词）、去重听写 5,188 句。补齐 367 个本句义和目标段 147 个首选译文（全库净增 149 个有首选译文的词条，达到 9,990 / 14,936），修复 19 条不适合听写的首句以及 `kilo`、`minute` 的挖空问题，拆分 49 组与前文共用的例句并同步 `minute`、`present` 的进阶基准句，补齐 `X-ray`、`VCD`、`beancurd`、`gramme`、`rape`、`rehabilitate`、`capillary` 的语境线索与英文解释。28,032 个默认学习位置顺序和 14,936 个词条的正确选项位置均未变化。
- **离线小舟**　新增 97 组提示、194 条双语补例与 14 条原题优化，并补齐 `system`、`novel`、`stripe` 的第二例句。默认前 180 词（1,299 词）与 20 个进阶用法（其中 `novel` 在四级第 177 位重合）现有 1,318 组提示、2,425 条补例。本地断网完成 1,440 个题位、5,520 次问答（其中第 31–180 词 1,200 个题位完成双例追问），联网请求为 0。可用 GRE 默认第 171 词 `hover` 验证提示、蜻蜓和直升机两次举例及最后回到蜂鸟原题的译文。
- **词形与音标**　补齐此前遗留的 22 个纯词典词形的全部 66 条次例句，实现全库 121 个词书外独立词形 100% 四例可练习；另新增 20 个高频独立变形词（11 个仅总词典、9 个词书内，如 `including`、`according`、`earlier`、`interested`、`supposed`、`armed`、`fixed`、`concerned` 等）的查词指南与 73 个例句标注，42 词共 168 个例句位置全部通过查词、小舟问答、单空、听写与切句验证。前 1,200 词的 318 个题卡旧式音标与 339 个查词旧式音标全部归零，音标校订表达 5,031 对，词典可带入练习的次例句增至 369 词、1,086 条。

**本地验收**　`npm test` 505/505 通过（含修复 `tests/retention-target.test.ts` 的日期时钟基准及新增第十二轮单测）、TypeScript 零错误、ESLint 零警告；`test:api`、`test:ai`、`test:pages` 全部通过；Next 生产构建（55 页）和 Cloudflare Pages 本地演练构建（45 页）通过；Chrome 回归通过 Next 19/19 组、Pages 14/14 组；409 条新编或改写英文例句与 100,331 条词典原句及既有素材查重为 0 重复。临时服务已全部停止，未合并主分支、推送或发布。

详见[第十二轮集成记录](docs/parallel/integration.md#m21-twelfth)。本机编辑稿、开工基线和验收日志保留在 Git 已忽略的 `data/m21-twelfth/`。全库还有 4,946 个词条缺首选译文，姓氏 `Cance` 仍缺可靠读音。手机真机、专业语言审校和真实模型仍待单独验证。

下一轮（第十三轮）可继续按默认顺序处理八册第 1,201–1,300 词（新增 442 词，合计 6,069 词），补齐 401 个本句义、140 个首选译文，修订 20 条不适合听写的首句及 `pierce`、`detest`、`magnify` 的挖空问题；小舟第 181–195 词需 94 组新提示及 `company`、`fulfil` 的第二例句；新段题卡与查词分别有 356 个和 375 个旧式音标标记待统一。

## 2026-12-22 · M21 第十一轮本地验收完成 · 八册前 1,100 词、小舟前 165 词和词形联动

本轮基线为 `ff50c74`，工作树是 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支是 `codex/integration-v0.18`。三路稿件已集成。前端视觉由另一窗口负责，本轮未修改页面样式、主分支、线上资源或真实用户数据。验收使用临时访客和独立测试目录，没有执行真实数据库备份或迁移。

- **默认词书**　八册各前 1,100 个学习位置共 8,800 题，跨册去重为 5,222 词、4,776 个听写句。补齐 317 个本句义和 102 个首选译文。题卡、查词和小舟均按本句取义。28,032 个默认学习位置顺序未变，14,936 个词条的正确选项位置未变。
- **离线小舟**　新增 101 组提示和 206 条补例。默认前 165 词和 20 个进阶用法现有 1,221 组提示，合计 2,228 条补例。本地断网完成 5,040 次问答。可用四级默认第 160 词 `slice` 验证提示、面包和梨两次举例及最后回到原题的黄瓜译文。
- **词形与发音**　58 个独立词形共 232 句，含复查时增加的 14 个关联词形。49 个已在词书中，9 个只在总词典。新增 8 个缺失的词形映射，14 个变形各配两条专属例句。重点复查 `borne`、`lain`、`lied`、`founds`。选中 `learned` 的第二句时，音标切换为 /ˈlɜːnɪd/，第四句恢复 /lɜːnd/。本机 Daniel 与 Samantha 已分别试听，其他声音和在线整句效果仍以语音引擎为准。

**本地验收**　12 月 21 日，503 项单测及临时 API、模拟 AI、Pages Worker 和本地 PostgreSQL 检查均通过。Next 构建生成 55 页，Pages 构建生成 45 页，分别通过 19 组和 14 组 Chrome 回归。12 月 22 日，核对了 24 个非文档文件，暂存版和工作区都与验收清单一致。本工作树复验 57 项相关测试、类型检查、ESLint、全库语境检查和 5,040 次离线问答，全部通过。临时服务已停，未合并主分支、推送或发布。

详见[第十一轮集成记录](docs/parallel/integration.md#m21-eleventh)。本机编辑稿、开工基线、验收日志及语音样本在 Git 已忽略的 `data/m21-eleventh/`。全库还有 5,095 个词条缺首选译文，另有姓氏 `Cance` 缺可靠读音。真实手机、专业语言审校和真实模型仍待单独验证。

下一轮可按默认顺序处理第 1,101–1,200 词，补 367 个本句义、147 个首选译文，修订 19 个不适合听写的句子及 `kilo`、`minute` 的填空。小舟第 166–180 词还需 97 组新提示和 3 条第二例。新增 405 个不同词条中，题卡与查词分别有 317 个和 338 个旧式音标标记，继续逐句核对。

## 2026-12-21 · 八册前千词、小舟前 150 词和独立词形已在本地验收

工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支为 `codex/integration-v0.18`，本轮从干净提交 `cefbd91` 继续。三路并行稿件已合入，当前改动集中在词书语境、本地小舟素材、读音与词形回归。前端视觉仍由另一窗口负责，本轮没有改视觉组件。

八册各前 1,000 词共 8,000 个位置，跨册去重为 4,881 个词条。第 901–1,000 段新增 351 个前 900 词没有出现过的词条。开工统计的 334 个本句义、104 个首选译文和 22 条听写不合格首句都已处理。现在八册前千词的每个位置都有本句义、英文解释、译文、统一音标、单一挖空和逐句听写入口。合并听写按英文去重为 4,409 句。自动避相邻相似线索使中考第 978、979 题互换为 `baby`、`pupil`，这是本轮唯一记录的默认题序变化，答案索引没有变化。

小舟覆盖每册前 150 词和 20 个熟词进阶用法，共 1,120 组提示。本轮新增 100 组提示和 206 条补充例句。断网完成 1,200 个位置、4,560 次本地问答，960 个位置验证了第二条例句追问。44 个独立词形共有 176 个例句位置，10 个在词书内，34 个只在总词典练习。新增 `compliment` 与 `complement` 的读音和词义辨析，动词变形回归覆盖 121 个词根、216 个变形。

本地检查结果如下。 `npm test` 498 项通过，TypeScript、隔离源码 ESLint、Next 55 页构建、Pages 45 页构建、API、模拟 AI、Pages Worker 和本地 PostgreSQL 均通过。Next Chrome 19 组、Pages Chrome 14 组通过。未调用真实模型，临时服务已停止。

本轮已补强 `scripts/audit-context-senses.mts`，后续运行时会校验填回目标词后完整恢复原句，并按默认前千词统计去重听写。检查报告和并行稿件在被 Git 忽略的 `data/m21-tenth/`。当前工作树尚未推送或发布，未改真实用户数据，也未执行数据库备份，因为本轮只修改静态内容与测试代码。

下一步可继续处理全库剩余 5,197 个缺首选译文的词条，优先做专业审校和手机语音复测。视觉设计、真实设备、真实模型和线上部署需要相应窗口另行验收。

## 2026-12-20 · 八册前 800 词、小舟第 106–120 词和查词音标已在本地验收

在 `codex/integration-v0.18` 从 `13b8fd7` 继续。三路稿件已合入。补齐 317 个本句义和 99 个首例译文缺口。默认前 800 词共 6,400 个位置、4,198 个不同词条，首例均能挖一个空并单独听写。自动精简后全部 28,032 个位置的编号和顺序未变，答案位置未变。全库有首例译文的词条达到 9,522 个，还有 5,414 个缺译。

小舟新增 107 组提示、216 条双语补例。禁网复测每册前 120 词，共 960 个位置、3,600 次本地回答。可试中考默认第 107 词 `cause` 的提示、连续两例和原句翻译，或查 `impact` 第一、第四句的名词和动词重音。查词与例句读音逐一比对，前 800 词的旧式音标标记已清零。补了 15 个多读音词的 60 条逐句标注和 50 个动词原形的追问材料。试听 Daniel 和 Samantha 后为其中 6 个词加了本机辅助拼读。手机、其他声音和专业语言审校仍待验证。

495 项单测、TypeScript、隔离源码 ESLint、Next 与 Pages 构建、API、模拟 AI、Pages Worker 与本地 PostgreSQL 通过。Chrome 回归最终通过 Next 19 组、Pages 14 组。易混词用例曾从错题页返回后超时，增加焦点与列表状态检查后，两套环境分别连过 5 次。临时服务已停。未改前端设计或真实学习数据，未调用真实模型、合并主分支、推送或发布。详情见[第八轮验收](docs/parallel/integration.md#m21-eighth)，基线、素材和检查记录保留在本机忽略目录 `data/m21-eighth/`。

下一轮可并行处理第 801–900 词的 305 个本句义、96 个译文和 18 条听写不合格的首句，小舟第 121–135 词的 100 组新提示与 `triumph`、`gradual` 的第二例句，以及下一段题面的 255 个旧式音标和查词时优先命中的 40 个独立变形词。姓氏 `Cance` 仍缺可靠读音。

## 2026-12-20 · 八册前 700 词、小舟第 91–105 词和词性重音已在本地验收

在 `codex/integration-v0.18` 从 `e04d5af` 继续。三路已收尾。八册默认前 700 词去重共 3,861 个，补齐 382 个本句义、116 个首例译文缺口。修订了 94 条早期首句后，5,600 个位置的首例都能挖空、单独进入逐句听写。精简后全部 28,032 个位置的编号和顺序与基线一致。小舟新增 108 组提示和 221 条补充例句。禁网复测前 105 词共 840 个位置、3,120 次本地回答，网络请求为 0。

新增 32 个多读音词的 128 条逐句标注。可试六级默认第 99 词 `delegate` 的提示、两次追问和整句翻译，或从词典第二句进入听音默写再返回。全库有 113 个词条的 331 条次例句可带入练习。用本机 Daniel 和 Samantha 各试听了 20 个样本。设备列表为空，手机实听和其他语音引擎待核。

492 项单测、TypeScript、隔离源码 ESLint、API、模拟 AI、Pages Worker 与本地 PostgreSQL、Next 和 Pages 构建均通过。Chrome 回归通过 Next 19 组和 Pages 14 组。临时服务已停。未改视觉设计或真实学习数据，未合并主分支、推送或发布。基线、编辑稿和检查记录保留在本机忽略目录 `data/m21-seventh/`。详见[第七轮验收记录](docs/parallel/integration.md#m21-seventh)。

下一轮候选为第 701–800 词的 317 个本句义和 99 个译文、小舟第 106–120 词的 107 组新提示及 2 条第二例句，以及旧式音标复核。前 700 词有 899 个词条含旧音标记号，建议先核前 105 词中的 164 个。八册仍有 5,515 个词条缺首例译文，姓氏 `Cance` 读音未定。

## 2026-12-20 · 八册前 600 词、小舟第 76–90 词及变形词读音已在本地验收

在 `codex/integration-v0.18` 从 `1f8d190` 继续。三路已收尾。本轮补齐 389 个本句义、119 个首选例句译文缺口。按新用户默认顺序，各册前 600 词去重共 3,463 个，均有本句义、译文、音标和挖空练习。精简后的 28,032 个位置和顺序逐项比对无变化。小舟新增 105 组提示、214 条补充例句，覆盖每册前 90 词和 20 个熟词进阶用法。第 31–90 词可连续追问两条例句。禁网验证 2,640 次回答，网络请求为 0。

校对 96 个独立变形词，其中 65 个为词书外词条。核对 19 个多读音词的 76 条例句。可试考研第 79 词 `deficit` 的两次追问，查 `led` 与 `LED`，切换 `bowed` 的第一、第二句，或从中考 `read` 的第二句进入听音默写后再返回。合计 80 个词的 234 条次例句可带入练习，单词朗读根据当前音标做有限适配。实际试听了本机 Daniel、Samantha 的两组样例，未逐一核听其他设备或在线服务。

490 项单测、TypeScript、隔离源码 ESLint、API、模拟 AI、Pages Worker 与本地 PostgreSQL、Next 与 Pages 构建均通过。Chrome 回归覆盖 Next 19 组、Pages 14 组，查词重试用例固定请求先后顺序后各连过三次。临时服务已停。沿用另一窗口负责视觉设计的分工。本轮未改动真实学习数据、合并主分支、推送或发布。详见[第六轮验收记录](docs/parallel/integration.md#m21-sixth)。

下一轮候选为第 601–700 词的 382 个本句义和 116 个译文、小舟第 91–105 词的 108 组新提示和 5 条已有词的第二例句，以及多音词重音和手机端实际发音复核。八册共 9,296 个词条的首选例句已有译文，余 5,640 个。姓氏 `Cance` 的读音仍待核。详细结果和编辑稿保留在本机忽略目录 `data/m21-sixth/`。

## 2026-12-20 · 八册前 500 词、小舟第 61–75 词及多音词、易混词已在本地验收

在 `codex/integration-v0.18` 从 `e8882a8` 继续。三路并行编辑因额度中断后，已恢复稿件、补全并复验。八册默认前 500 词涉及 3,046 个不同词条，均有本句义、译文、音标和挖空练习。精简后全队列的 28,032 个位置逐项比对无变化。小舟的专门提示覆盖各册前 75 词和 20 个进阶用法，第 31–75 词均可连问两条例句。新增 8 组易混词，现有 40 组、160 题。复核 48 个重点词的 192 条例句，补充 46 个词的动词用法。

联调可试六级第 74 词 `pitch` 的两次追问，`bow` 第二、第四句切换，中文反查「争吵」及 `breath / breathe` 辨析。小舟禁网测试共 2,160 次本地回答，网络请求为 0。485 项测试、TypeScript、隔离源码 ESLint、API、模拟 AI、Pages Worker 与本地 PostgreSQL、Next 与 Pages 构建及 14 + 10 组浏览器回归均通过。临时服务已停。未改前端视觉或真实学习数据，未合并主分支、推送或发布。

八册首选例句已有译文的词条共 9,170 个，仍缺 5,766 个。姓氏 `Cance` 的读音待核。后续可补第 501–600 词的 389 个本句义和 119 个译文、第 76–90 词的 105 组小舟提示，并核查 `bowed` 等独立词条和实际发音。详见[第五轮验收记录](docs/parallel/integration.md#m21-fifth)。本地编辑稿与日志留在已忽略的 `data/m21-fifth/`。

## 2026-12-20 · 八册前 400 词、小舟第 46–60 词和词书音标已在本地验收

在 `codex/integration-v0.18` 从 `4508c92` 接续。新用户按默认顺序学每册前 400 词，去重后的 2,580 个词条都有本句义、译文、音标和挖空练习。八册默认队列的 28,032 个位置逐项比对无变化。小舟覆盖前 60 词和 20 个进阶用法，第 31–60 词均可连问两条例句。八册 14,936 个不同词条中，14,935 个有音标。保留姓氏 `Cance` 的原学习编号，读音待核。查词和练习均已复验，查词可试 `theatre`，切换例句可试 `refund`，连续追问可试雅思第 56 词 `prey`。

477 项测试、类型检查、隔离源码 ESLint、API、模拟 AI、Pages Worker、Next 和 Pages 两套本地构建及 13 + 9 组浏览器回归通过。八册前 60 词的 480 个位置在禁用网络的问答检查中完成了 1,680 次本地回答。临时服务已停。未改前端视觉、真实学习数据或线上环境，未推送或发布。

八册已有 9,054 个词条提供首选例句译文，剩余 5,882 个。按当前顺序，第 401–500 词有 444 个本句义和 111 个译文缺口，第 61–75 词还有 113 组专门提示待编。下一轮可从这两批和多音词的其他例句入手。独立总词典的其余条目、专业审校、逐词试听与真机仍需另行核验。详见[第四轮验收记录](docs/parallel/integration.md#m21-fourth)。

## 2026-12-20 · 八册前 300 词、小舟连续追问和大小写复核

在 `codex/integration-v0.18` 接续 `dfe6e05`。各册默认前 300 词共 2,035 个不同词条，均有本句义、译文、音标和挖空练习。八册默认保留的 28,032 个位置逐项比对无变化。小舟的专门提示和例句覆盖每册前 45 词和 20 个进阶用法，第 31–45 词每题可连问两条新例句。复核 286 条大小写线索，修正专名误配、读音和 5 条短语释义截断。保留旧学习编号。联调可用雅思第 43 词 `embark`、托福第 215 词 `aged` 和 `PhD` 的查词页。

473 项测试、类型检查、隔离源码 ESLint、API、模拟 AI、Pages、两套构建和 Next 13 组、Pages 9 组浏览器回归通过。临时服务已停。未修改前端视觉、真实用户数据或线上环境，未推送。全库 14,936 个词条中，8,864 个已有首选例句译文，6,072 个仍待补。按当前顺序，下一批第 301–400 词有 528 个本句义缺口和 142 个译文缺口。第 46–60 词还有 115 个词条需要专门提示。全库仍有 455 个词条缺音标，可从后续批次中的高频词开始复核。详见[本轮验收与工作范围](docs/parallel/integration.md#m21-third)。

## 2026-12-20 · 八册前 200 词、小舟追问与拼写巩固已在本地验收

在 `codex/integration-v0.18` 接续 `f42e161`，先以 `18e2e5a` 补齐 661 个本句义缺口。各册默认前 200 词顺序不变，共 1,428 个不同词条，均有本句义、译文和挖空提示。小舟专门提示和补充例句已覆盖各册前 30 词与 20 个熟词进阶用法。拼写时看额外字母后答对或拼错再改对，余题足够且开启「错词本轮重测」时会再练一次，重测不重复写成绩。设计窗口可用雅思 `present` 验证从提示到追问的完整流程。

468 项测试、类型检查、隔离源码 ESLint、API、模拟 AI、Pages、两套构建和 Next 12 组、Pages 7 组浏览器回归均通过。临时服务已停，未动视觉设计、真实学习数据或线上环境，未推送。全库 8,577 个词条的首选例句已有译文，仍有 6,359 个待补。下一批建议优先审校各册第 201–300 词，并扩展第 31–45 词的小舟提示。详见[本轮验收](docs/parallel/integration.md#m21-next)。

## 2026-12-19 · M21.1–M21.3 本地验收完成

在 `codex/integration-v0.18` 接续 `3fe366e`。小舟现在可按当前题给提示、讲本句义、补充同义项例句和接续追问。八册默认各前 100 词共 760 个不同词条已有译文和本句义，中考 1,601 词均有首选例句译文。自动精简会保留已核对的进阶用法，新增 8 道熟词僻义题，跨书沿用同一条学习记录。前端只传递答题状态和当前译文，视觉设计仍由独立窗口负责。

464 项测试、类型检查、隔离源码 lint、API、模拟 AI、Pages、两套构建和 Next 12 组、Pages 7 组浏览器回归通过。临时服务已停。未动真实学习数据，未推送或发布。全库还有 6,527 个词条缺首选例句译文，建议优先处理每册第 101–200 词，继续审校专名和多义词。新界面联调可沿用四级 `movement` 和跨书 `address` 样题。详见[验收记录与联调步骤](docs/parallel/integration.md#m21)。

## 2026-12-19 · 前端设计已另开项目，本窗口暂停视觉改动

设计窗口在独立目录做原型和小舟形象。本窗口以 `codex/integration-v0.18` 的 `22a6661` 为代码基线，负责学习逻辑、题库、小舟问答和回归验证。已核对原型样题与本地真实数据，相关 73 项测试通过。建议先补小舟的提示和补充例句，再按默认学习顺序补译文。本轮仅记录[分工、样题和验收条件](docs/parallel/integration.md#design-worksplit)，没有改产品或发布。

## 2026-12-19 · 八册补句与小舟微表情已在本地验收

小舟在 `52da178` 增加六种静态可辨的反馈，背词页只保留一个入口。随后补齐 1,451 条双语例句和本句义，八册 14,936 个去重词条现均有例句，8,169 个首选例句有译文。英文短语整段高亮，完整释义在详情内按需展开。446 项测试、Next 和 Pages 两套本地构建及 26 + 16 组浏览器回归通过。未发布，未改账号或学习记录。下一步宜优先人工审校低频词、旧拼法和多义词，再考虑剩余 6,767 条旧例句的译文与真机复测。详见[本轮记录](docs/parallel/integration.md#study-originals)。

## 2026-12-19 · 无例句题面与横屏选择题已在本地验收

从 `a355407` 继续。没有例句时直接显示已有的英文释义，无可用挖空位置时仅本题改用「看中选英」。拼写题先隐藏可能泄露答案的英文释义。五种横屏尺寸下，40 个选择与自评场景均能在首屏看到四个选项。详见[词典线索与横屏验收](docs/parallel/integration.md#study-dictionary-cues)。

类型检查、零警告 lint、443 项单测、模拟 AI、Pages 测试、两套生产构建通过。Next 21 组、Pages 14 组本地浏览器回归通过。预览服务已停止，临时副本与测试库已清理。未访问实际账号、推送或发布。下一步在真机复核键盘、旋屏、系统大字和语音。没有语料的词仍需单独补充和审校例句。

## 2026-12-19 · 手机输入与横屏已在本地验收

从 `b275b7f` 接续。拼写提示跟随输入框，横屏用两栏，在键盘上方保留检查、提示和看答案。笔记保存、键盘选词、字号放大与旋屏都做了浏览器复核。类型检查、零警告 lint、440 项单测、模拟 AI、Pages 测试和两套生产构建通过。Next 20 组、Pages 13 组浏览器回归通过。详见[手机输入验收](docs/parallel/integration.md#study-mobile-input)。

未推送、未发布。设备面板没有列出可用设备，软键盘、浏览器自动平移和大字号为模拟测试，真机体验仍待核对。下一步是精简无例句词条的题面。

## 2026-12-19 · 背词页长词、判题和夜间阅读已在本地验收

在 `codex/integration-v0.18` 接续 `953fd91` 和 `c79942c`。长词拼写格和已输入字母计数、短屏纠错排版、听音和看义选词揭晓、查词卡深浅色均已调整。八册各前 15 题在三个手机尺寸下做了 720 次判题抽测，未见滚屏、选项区移动或操作遮挡。另测了 14,936 个词头的窄屏排版。测量范围及截图见[长词与夜间阅读记录](docs/parallel/integration.md#study-modes-ui)。

类型检查、零警告 lint、440 项单测、模拟 AI、Pages 测试和两套生产构建通过。Next 19 组、Pages 12 组本地浏览器回归通过。临时服务已停止，隔离副本及测试库已清理。未改用户数据、推送或发布。下一步在手机真机复核软键盘、横竖屏和系统大字号。

## 2026-12-19 · 深入学习与本轮结果已在本地验收

接续题卡 `953fd91`。深入学习可原地换例句、查词和回到题卡，同一题收起后保留笔记草稿。本轮结果先显示成绩、待巩固词和练习，统计等链接收入「更多练习与记录」。类型检查、lint、440 项单测、AI 模拟、Pages 测试和两种生产构建通过，Next 18 组、Pages 12 组本地浏览器回归通过。详见[第二阶段记录](docs/parallel/integration.md#study-review-ui)。接着复核长词拼写和其他题型的窄屏显示。未推送、未发布或真机验收。

## 2026-12-19 · 背词题卡已在本地验收

接续 `1d8760a`，已调整六种练习的题面、发音、例句、选项、反馈和切题动画。手机将查词、主题和账号收至「…」，横屏看句选义可并排读例句、选答案。保留单个小舟、原有词序和计分。类型检查、lint、440 项单测、AI 模拟和 Pages 测试通过。本地生产构建分别通过 Next 16 组、Pages 10 组浏览器回归。详见[本轮验收记录](docs/parallel/integration.md#study-ui)。下一阶段整理「深入学习」和本轮结果。未推送、未发布，未做真机验收。

## 2026-12-19 · 小舟停靠和随题问答已在本地验收

在 `codex/integration-v0.18` 接续 `be43f38`。学习页宽度达到 1200 像素时，小舟松手后自动停到题卡旁，问答在同侧优先利用空白。窄屏仍保留一个工具栏入口。草稿和对话随当前词、例句、题型和账号隔离。未作答时小舟和题卡遵循同一套单词显示规则，主动查词仍可看释义。

单测 440/440、lint、类型、Next.js 与 Pages 本地构建、两套浏览器回归及本地模拟接口均通过。见 [交互验收和截图位置](docs/parallel/integration.md#boat-followup)。本地端口 42611 和 42612 已关闭。没有推送或部署，未访问用户账号或真实模型。仍需在手机真机上复核软键盘和旋转。

## 2026-12-19 · M20.1 本地整改和单一伴学形象已验收

在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 的 `codex/integration-v0.18` 分支从 `3852120` 接续。按用户最新要求，伴学全站只用戴纸船帽的「小舟」，移除旧四套角色与选择器。宽屏默认可拖动，手机只显示一个入口。打开问答可查当前词、词形和例句，短屏和横屏能看到新回复的第一行。

四级默认第 7 题和独立练习均为名词 `Polish`「波兰语」，切换标注过的例句时解释和伴学提示同步变化。320 × 660 的第 1 题选项和移出按钮完整可见。拼写首答只计独立答对，改对或多看字母再答对单列，保留一次学习记录和短时复习。达标后从词书可直接加练，进度不足 1% 时显示 `<1%`。详见[本轮集成记录](docs/parallel/integration.md#m201)。

ESLint、类型检查、435 项单测、八册核查、本地 API、模拟 AI、Pages Worker 检查及两套构建通过。隔离 Next 26 组、Pages 10 组浏览器检查通过，其中两组涉及注册的 Next 脚本在独立临时数据库复跑通过。所有本轮服务已停止。未合并 main、推送、更新内测站、迁移数据库或修改真实学习记录，未创建真实数据库备份。

下一步可在真机核对系统键盘和朗读，按[语境核查记录](docs/parallel/m201-sense.md)复查 304 个大小写候选和 1,451 个无例句单词。未验证真实模型。旧版本记录中的形象切换及 M20 问题仅供追溯。

## 2026-12-19 · M20 实际使用验收

基于 `31fa48f` 完成本地浏览器验收。四级 15 词和雅思拼写加练 5 词完成后刷新，累计保持 20。切到 GRE 后，四级错词 adult 约 10 分钟后自然到期，首页自动提示，跨书复习完成后待复习归零。ESLint、412 项单测和 5 组浏览器脚本通过。已更新设备检查脚本、README 和设备说明中的旧入口。仅使用独立访客和临时测试数据，未改应用逻辑、现网或用户学习记录，未发布。

**建议先修三项再更新内测站。** 四级默认第 7 个新词 polish 的选项缺少例句中的「波兰语」，提示后拼对仍计入首答正确，短屏横向伴学弹窗出现回复不可见。另有达标后选书多一步、进度显示取整与词典混义问题。没有可用手机，实际系统键盘与触控、真实模型尚未验证。详见[使用验收和复现步骤](docs/parallel/m20-acceptance.md)。本轮预览服务已停止。

## 2026-12-19 · M20 三阶段已完成本地集成与回归

当前工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。从 `421d105` 和上次保留的 11 份草稿接续。下方 M19 复核中的学习记录、出题与进度、手机首屏、动效问题已在本地修复。首页、学习、词书、统计和工具箱共用导航。词书详情仅恢复本书包含的移出词，共用的词条 ID 在各书同步生效。学习计划恢复默认时采用新用户的每日 15 词，已有目标保持不变。

已通过 ESLint、类型检查、412 项单测、本地 API、模拟 AI、Pages Worker 和临时数据库检查。Next 与 Pages 预览均构建成功，Next 上 20 组浏览器回归、独立公开页面检查和 Pages 本地预览 6 组复测通过。截图保存在本机 `data/m20/local/`，详见[本轮集成记录](docs/parallel/integration.md#m20)。

仅保存本地版本，未合入主分支、推送或发布。上次线上核对为 M19。本次未修改用户数据库、线上配置或账户数据，未执行数据迁移或备份。下一步建议在真机上体验连续答题、换书和伴学对话，尤其检查长例句与系统大字号组合，然后决定是否更新内测站。

## 2026-12-19 · 词舟界面与学习流程复核，M20 未发布

本轮只核查与记录。线上访客界面与 M19（`5cc1274`）一致。集成分支上次记录为 `8cce721`，其后中断的 M20 有 8 处已跟踪文件改动和 3 个新文件，均保留在工作树中，尚未提交为产品版本。主仓库 `main` 的改动与本轮无关，未动。

**下次先修学习记录与出题，再处理首屏和动效。** 已复现末题移出后重复计首答、隔题撤销沿用下一词判定、出题预览与实际不一致、精简进度和可加练数不一致。M20 缩短了首页，手机学习和选书仍需先滚动，部分动画在生成的页面中没有对应关键帧。建议保留现有工具箱方案，修正上述问题后再验收。详见[复现步骤及验证范围](docs/parallel/integration.md#m20-audit)。

## M18 + M19 · 记忆健康曲线、ClingWord 风格主页、3D 词书分级乱序与可选择伴学小人 · 2026-12-19 UTC

在 M17 线上验证提交（`2da48d0`）基础上完成两阶段迭代：
- **M18**（代码提交 `71ecc76`）：新增 `lib/memory-health.ts`（复用 `lib/study-engine.ts` 精确指数保持率公式 `Math.exp(Math.log(0.9) * (elapsedDays / Math.max(0.5, stability)))`）、`components/memory-health-panel.tsx` 与 `memory-health-panel.module.css` 并接入 `/stats`，展示预估保持率、中位稳定度、四层稳固分布（遗忘高危 / 初学强化 / 巩固加深 / 长期稳固）与 30 天遗忘曲线（含 `85% / 90% / 95%` 目标线与预测触发日）。
- **M19**：学习 ClingWord 主页、立体词书、动态微交互与随身问答小人体验，并按需求补齐难度分级、自动去低阶简单词与分层乱序背诵：
  - 难度分级与乱序精简引擎：扩展 `lib/official-catalog.ts`（`Lv.1–Lv.8`、`CEFR`、星级、`englishTitle`、`defaultSkipFloor`、`lowerTierMaskFor`、`lowestTierIndex`）；新增纯函数 `lib/study-deck.ts` 与客户端 Hook `lib/use-study-deck.ts`（避免服务端路由引入 `useSyncExternalStore`），向后兼容扩展 `lib/study-planner.ts`、`lib/study-engine.ts`、`lib/study-insights.ts`；默认开启「分级乱序 + 自动精简简单词」（实测雅思 `5,040 → 3,309` 词、GRE `7,504 → 6,356` 词、中考 `1,601` 词完整受保护且已学到期词永不被自动隐藏），并支持 `移出简单词` 与撤销、随时恢复及重新洗牌。
  - 3D 词书与主页工作台：新增 `components/book-cover-3d.tsx`、`components/book-switcher-drawer.tsx`、`components/dashboard-cling.module.css`、`components/study-deck-controls.module.css` 与 GPU 动效关键帧（`app/motion.css`）；重构 `components/dashboard.tsx` 为双栏工作台（左侧 3D 当前词书展示与切换入口、右侧四卡 KPI + 每日语境阅读/顺序快捷条 + 四维看板 `01 学习节奏 / 02 记忆曲线 / 03 稳固分布 / 04 能力诊断`）；升级 `components/wordbook-library.tsx`、`components/wordbook-detail.tsx` 与 `components/study-room.tsx`。
  - 可选择伴学小人问答：新增 `lib/companion-personas.ts`（`舟小鸮 / 词小灵 / 墨小猫 / 星小柴` 四套形象、状态持久化与学习上下文广播）、`lib/companion-ask.ts`（离线词典/变形还原/词根/搭配/易混词速答 + 已配置 BYOK Key 时自动直连 AI 追问）、`requestByokCompanionAnswer`（`lib/byok-ai.ts`），升级 `components/study-companion.tsx` 并新增挂载于 `components/app-shell.tsx` 的 `components/floating-companion.tsx`（桌面可拖动/锁定，移动端 `<= 820px` 自动隐藏小锁按钮确保零 `< 44px` 触控冲突）。
- **验证**：`npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（`399/399` 单测全过）、`npm run build`（`54/54` 静态页面）、`test:api`/`test:ai`/`test:pages`、本地 Next `42218` 全部 `16/16` 套浏览器回归（`m19` 至 `product-foundation`）+ `public-launch-pages-browser.mjs`（隔离端口 `42220`）、`LEXI_SUPPORT_CONTACT="lanmaowyl@163.com" npm run build:pages`（`654` 份产物，最大 `1,792,204` 字节 `< 25 MiB`，`0` 符号链接/源码/路径泄露）、本地 Wrangler `42219` 全部 `13/13` 路由 HTTP `200` + `16/16` 套浏览器回归及 `m19-*.png` 截图复检均已通过。已部署至 Cloudflare Pages `cizhou`（提交 `5cc1274` / Production Deployment ID `89acafb4-7b70-438e-95b7-4906c9c2dfc6`，预览 `https://89acafb4.cizhou-ag3.pages.dev`）；`check:public --wait`、`/api/health`（`database: "ok"`）、`13/13` 路由 HTTP `200`、线上 `/app`（`52,019` 字节）/`/stats`（`52,320` 字节）/`/wordbooks`（`78,755` 字节）/`/study`（`53,242` 字节）逐字节一致，及线上只读 `m19`/`m18`/`m17`/`m5`/`product-foundation` 全部通过。详情见[集成记录](docs/parallel/integration.md#m2-018)。

## M17 · 生词本助记笔记、Anki/CSV 导出与可打印默写纸 · 2026-12-19 UTC

在 M16 线上验证提交（`230e0d6`）基础上打通笔记沉淀与离线带走闭环：升级 `lib/word-notes.ts` 为引用稳定缓存快照（`readAllWordNotes` + `EMPTY_WORD_NOTES`）；扩展 `lib/collection-filter.ts` 支持 `notesOnly`、`notedCount` 与笔记全文搜索（兼容原调用）；新增纯函数导出引擎 `lib/wordlist-export.ts`（UTF-8 BOM + RFC 4180 + 公式注入中和且兼容 `/wordbooks/import` 的 `.csv`、严格 3 列 `#separator:tab` Anki `.tsv`、三模式纯文本复制及安全文件名）与可打印默写纸弹窗 `components/wordlist-export.tsx`（`双语对照 / 遮盖释义默写 / 看中写英默写` + `@media print` 白底双栏排版）；将 `我的笔记` 标签页、笔记条、导出/默写纸弹窗与逐句听写/拼句入口接入 `/collection` 与 `/mistakes`。`tsc --noEmit`、`npm run lint`（0 错 0 警告）、`391/391` 项单测、`next build`（`54/54` 静态页面）、`test:api`/`test:ai`/`test:pages`、本地 Next `42218` 全部 `15` 套核心与公网页面回归、`build:pages`（`647` 份产物、最大 `1,792,204` 字节 `< 25 MiB`、零符号链接与路径/密钥泄露）、本地 Wrangler `42219` 11 路由 `200` + `14` 套回归及 `m17-*.png` 截图目检均已通过（旧版 `collection-filter-browser.mjs` 因使用已下线演示词 ID `"allocate"` 提交 `/api/progress` 返回 HTTP `400`，未改动）。详情见[集成记录](docs/parallel/integration.md#m2-018)。已部署至 Cloudflare Pages `cizhou`（提交 `52be102` / Deployment ID `20d5fe84-49c9-47d4-bb49-c93fa0608f49`）；`check:public --wait`、`/api/health`（`database: "ok"`）、10 个核心路由 HTTP `200`、线上 `/collection`（`51,786` 字节）与 `/mistakes`（`51,492` 字节）逐字节一致及 `m17`/`m16`/`m15` 三套线上只读浏览器回归全部通过。下一步推进 M18。

## M16 · 沉浸阅读语境挖空精读与朗读变速 · 2026-12-19 UTC

在 M15 线上验证提交（`65260ac`）基础上完成 `/read` 主动精读闭环：新增纯函数挖空引擎 `lib/article-cloze.ts`（按 `mistaken → in-book → favorite → new-dict → learned` 选词，优先单次出现词与跨句分散，选项全小写防首字母泄题、排除简单屈折干扰项，支持中文提示、薄弱空定向重测与换一组新空）；升级 `components/article-reader.tsx` 与 `article-reader.module.css` 接入 `0.8× / 1× / 1.15×` 朗读变速、“语境挖空”模式（期间禁用“朗读全文”防漏音，键盘 `1-4 / H / 左右 / Enter / Escape`，`sourceKey` 隔离切换重置）、标点簇绑定行内空位及右侧查词卡易混词辨析与短句听写联动，练习全程不改动 `lexi-study-progress-v2`。`tsc --noEmit`、`npm run lint`（0 错 0 警告）、`386/386` 项单测、`next build`（`54/54` 静态页面）、`test:api`/`test:ai`/`test:pages`、本地 Next `42218` 全部 `14` 套浏览器回归、`build:pages`（`645` 份产物、最大 `1,792,204` 字节 `< 25 MiB`、零符号链接与路径/密钥泄露）、本地 Wrangler `42219` 11 路由 `200` + `13` 套浏览器回归（含深色模式计算背景断言）及 `m16-*.png` 截图目检均已通过。详情见[集成记录](docs/parallel/integration.md#m2-018)。已部署至 Cloudflare Pages `cizhou`（提交 `b4a3919` / Deployment ID `f20a9a9b-a671-4551-b8e3-9b7704908e22`）；`check:public --wait`、`/api/health`（`database: "ok"`）、8 个核心路由 HTTP `200`、线上 `/read` 与 `build/pages/read.html` 逐字节一致（`57,321` 字节）及 `m16`/`m15`/`m6` 三套线上只读浏览器回归全部通过。下一步推进 M17。

## M15 · 盲听隐私修正与逐句听写 · 2026-12-18 UTC

在 `6c21459` 基础上完成 M15 收口：修正 `/listen` 盲听仍会泄露词形、音标与 `MediaSession` 元数据的问题（改为“听一听，这是哪个词？”占位、隐藏单词详情、当前词收藏标注、`第 N 词 · 盲听中` 队列标签及“轻触偷看 / 重新遮盖”），并修正 `membership.json` 弱网加载失败时误报空词表的问题（支持重试与“重新加载词书”恢复）；新增每轮 `5` 句纯本机语音逐句听写 `<SentenceDictation />`（支持常速 `1` 与 `0.72` 慢放、逐词 `漏写 / 写错 / 多写` 对照、首字母提示与“只重听这 N 句”针对性重练），并在 `/words/[wordId]` 提供紧凑入口。`tsc --noEmit`、`npm run lint`、`381/381` 项单测、`next build`（`55/55` 路由）、`test:api`/`test:ai`/`test:pages`、本地 Next `42218` 的 `12 + public-launch-pages` 套浏览器回归、`build:pages`（`646` 份产物、最大 `1,792,204` 字节、零路径/密钥泄露）及本地 Wrangler `42219` 11 路由 `200` + `12` 套浏览器回归全部通过；`m15-*.png` 截图目检正常。详情见[集成记录](docs/parallel/integration.md#m2-018)。已部署至 Cloudflare Pages `cizhou`（提交 `b7caac1` / Deployment ID `0ea6304f-8477-422e-9e28-9f544d211a5c`）；`check:public --wait`、`/api/health`（`database: "ok"`）、8 个核心路由 HTTP `200`、线上 `/listen` 与 `build/pages/listen.html` 逐字节一致（`52,937` 字节）及 `m15`/`m14`/`m8` 三套线上只读浏览器回归全部通过。下一步推进 M16 沉浸阅读语境挖空精读。

## M14 · 易混词语境辨析 · 2026-12-18 UTC

M13 已上线（`ee475c5` / `60416518`），正式站通过独有词弱网重试、跨书进度、双语检索与原句重组回归。M14 新增 `/confusables`，可从单词详情打开某组，或从错词、收藏、模糊和不认识的词中筛选。32 组共 128 句原创双语语境，重练会切换新句。练习与正式复习分开统计。374 项单测、两套构建及各 11 套浏览器回归通过。详情见[集成记录](docs/parallel/integration.md#m2-018)。后续修正磨耳朵盲听时仍在显示词形和音标的问题，并补充听句练习。

## M13 · 词义校正、搭配与慢网整书传输 · 2026-12-18 UTC

M12 部署 `10e025f1`（代码 `00c93e7`）后，正式站的一次重试未能完成。再次复现时看到六级整书请求在 20,003 毫秒中止。M13 移除对比页和独有词练习的额外整书下载，为整书设置独立的连接、读取停滞和总耗时限制。已整理 184 个词条的常用义、简明英文释义和双语搭配。八本词书 14,936 个不同词条都能标出词性，未对全库做人工审校。类型、lint、369 项单测和两套构建通过。详见[集成记录](docs/parallel/integration.md#m2-018)。后续继续补充易混词的语境辨析。

## M12 · 独有新词与本轮错词 · 2026-12-18 UTC

词书对比已经在正式域名通过 HTTPS 及访客验证（`0a5b4bb` / `90ea655d`）。M12 支持在两书对比中只练目标书未学的独有词，按原书顺序，每次至多 5 词，遵守当日新词限额，保留当前词书。记录首答成绩和到期时间，重测单独统计。结算可只练本轮错词，切题和结算重新定位手机视口。已通过 364 项单测和两种环境的关键浏览器回归。下一项修正形容词漏标、非核心词义置顶及答后释义。详见[集成记录](docs/parallel/integration.md#m2-018)。

## M11 · 跨书进度与词书对比 · 2026-12-18 UTC

原句重组已在正式站通过 HTTPS 和三套访客验证（`bd33695` / `b757db03`）。M11 修正未下载的词书在书架、首页和统计中进度缺失的问题，八册对比区分词表共有、独有和个人已学、未学，可查看未学独有词并估算学习天数。例句覆盖从实际清单读取。新增索引仅含公开词表，保持原书顺序，可用 `python3 scripts/build-dictionary.py --membership-only` 单独生成。下一步从对比结果直达专项练习。详见[集成记录](docs/parallel/integration.md#m2-018)。

## M10 · 原句重组 · 2026-12-18 UTC

M9 已上线（`db0f640` / `9ba634dc`），慢网断线与重试通过公网验收。M10 新增词条详情、学习答题后、单轮结果和筛选错题的拼句练习。已核对词典 30,135 条词目可用于重组，共 94,748 条可练例句引用。可用本机语音听句、键盘或触控排序、撤回、保留正确开头、查看原句并重练需要帮助的题。只在当前练习内统计，不改变正式成绩和复习时间。下一步处理书架中尚未下载词书的已学数、例句计数和词书对比功能。详见[集成记录](docs/parallel/integration.md#m2-018)。

## M9 · 弱网查词与导入恢复 · 2026-12-18 UTC

接续 M8，在同一工作树修正了失败请求长期占用词典缓存、词条详情覆盖原书选项、文章改写后能导入旧结果等问题。可取消识别、跟踪词形与释义进度、在查词失败时重试。词书尚未载入时首页能直达学习，零新词计划仍按原安排。353 项单测、类型与 lint 通过，正式构建和本地 Pages 验证记录见[集成记录](docs/parallel/integration.md#m2-018)。后续继续做原句重组和错句巩固，保持免费且不改账号数据结构。

## M8 · 语境例句、磨耳朵与自带密钥的 AI 私教 · 2026-12-18 UTC

代码 `7ee3248` 在 Cloudflare Pages 的 `cizhou` 项目重新发布成功。原始日志显示先前请求超时，接手时正式站实际是 M7，不能依据历史发布提示确认上线。已复测正式域名 https://cizhou-ag3.pages.dev/listen 和 https://cizhou-ag3.pages.dev/ai-coach 及词典，新包 `b29f6c21` 生效。5 套公网访客流程全部通过。AI 私教需学习者自带密钥，服务端模型仍关闭，未调用真实付费服务。详见[集成记录](docs/parallel/integration.md#m2-018)。

## 0.18.0 · M7 旗舰前端质感与深浅色精雕 · 2026-12-18

`codex/integration-v0.18`（前端代码提交 `5a0ecdf`，后附公网 `waitMode` 稳定化与文档提交）保持 **0 元/月纯免费架构**，通过四线并行完成全站旗舰级视觉层次、布局缺陷修复与 Obsidian-Forest 深色体系打磨，并发布至独立 Cloudflare Pages 项目 `cizhou`（部署 ID `edb6c560`，预览地址 https://edb6c560.cizhou-ag3.pages.dev ，正式生产地址 https://cizhou-ag3.pages.dev ）。蓝昴空间、主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main` `721b798`）及原有本机预览端口均未改动。

- **M7 四线前端质感升级**：
  - **全站设计系统、Obsidian-Forest 深色与外壳精修**（[globals.css](app/globals.css)、[theme-dark.css](app/theme-dark.css)、[motion.css](app/motion.css)、[theme-toggle.module.css](components/theme-toggle.module.css)、[vocabulary-search.tsx](components/vocabulary-search.tsx)、[vocabulary-search.module.css](components/vocabulary-search.module.css)）：显式深色与系统深色双套切换为 `#0b100d / #121a16 / #18231d` 层次及 `inset 0 1px 0 rgba(255,255,255,0.05)` 顶部细微高光边框；桌面端改为毛玻璃粘性顶栏与侧栏激活态左侧翠绿指示条；引入 `--surface-subtle / --border-subtle / --shadow-card`、`tabular-nums` 等宽数字、实体 `<kbd>` 按键帽与搜索框底部快捷键提示条；将 `[class*="scoreNumber"] span` 改为直子代 `[class*="scoreNumber"] > span`。
  - **学习室精简与极简几何陪练**（[study-companion.tsx](components/study-companion.tsx)、[study-companion.module.css](components/study-companion.module.css)、[study-mode-bar.tsx](components/study-mode-bar.tsx)、[study-mode-bar.module.css](components/study-mode-bar.module.css)、[word-tools.tsx](components/word-tools.tsx)、[word-tools.module.css](components/word-tools.module.css)、[study-room.tsx](components/study-room.tsx)）：题头接入零文本纯 SVG `<StudyCompanion />` 状态指示器；`<StudyWordTools>` 改为仅在作答后展示，消除未作答前三重音频栏冗余；题型栏升级为 Linear 风格凹槽分段选择器；选择题选项启用两行省略钳位（`.answer-text`）且底部快捷键以 `<kbd>` 键帽呈现。
  - **详情双栏重构、测词主分数修复与阅读排版精修**（[word-detail.tsx](components/word-audio/word-detail.tsx)、[word-detail.module.css](components/word-audio/word-detail.module.css)、[vocab-test.tsx](components/vocab-test.tsx)、[vocab-test.module.css](components/vocab-test.module.css)、[article-reader.tsx](components/article-reader.tsx)、[article-reader.module.css](components/article-reader.module.css)）：`/words/[wordId]` 收拢为左主右吸顶双栏（`.primaryCol` + `.side`），消除原右侧约 400px 空白；`/vocab-test` 将 `.scoreNumber span` 改为 `.scoreNumber > span` 恢复 `<AnimatedNumber>` 衬线体大号翡翠数字并折叠超过 8 项盲区词；`/read` 将英文单词与其后紧邻标点绑定为 `.wordCluster`（`white-space: nowrap`）彻底消除行首孤立逗号，并默认折叠超过 12 张的可学词卡。
  - **首页启动台、计划摘要与对称书架对齐**（[dashboard.tsx](components/dashboard.tsx)、[study-plan.tsx](components/study-plan.tsx)、[study-plan.module.css](components/study-plan.module.css)、[wordbook-library.tsx](components/wordbook-library.tsx)、[hero-sandbox.module.css](components/landing/hero-sandbox.module.css)、[bento-showcase.module.css](components/landing/bento-showcase.module.css)）：工作台 6 枚快捷卡补充 Lucide 图标与副标题（保持 `lib/study-shortcuts-mobile.ts` 与 `app/layout.tsx` 零改动）；`PlanSummary` 改为结构化细线元数据行；`/wordbooks` 按阶段册数切换对称 2 列与单书横向 Showcase 卡片；公开落地页对齐 Obsidian-Forest 暗色表面。
- **验证与公网核查结果**：
  - `npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**333/333**）、`npm run build`（`51/51`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全通过；
  - 隔离本机 Next 生产端口 `42218`（已释放）跑通全部 **8 套** Chrome 159 回归，并在 `/tmp/lexi-m7-shots/` 逐张视觉复核 `vocab-test-result`、`m4-word-detail-enrichment`、`wordbooks-1280`、`study-inline-lookup`、`m6-study-spell-light`、`m6-read-light`、`m6-read-dark`、`m4-dark-app`、`m5-landing-dark`、`mobile-books-390-16` 10 张截图确认缺陷清零；
  - `npm run build:pages` 产出 **617** 个文件（含 `build/pages/read.html`，最大单文件 **1.60 MiB** / `1,675,639` 字节 `< 25 MiB`），零敏感信息与 `/Users/` 路径泄露；`npx wrangler pages dev`（端口 `42219` 已释放）8 路路由全 HTTP 200 且通过 M6/M5/M4/Foundation 四套浏览器测试；
  - 公网 `https://cizhou-ag3.pages.dev`（`edb6c560`）实测通过：`npm run check:public`、8 路路由 HTTP 200、`/api/health` 返回 `{"status":"ok","database":"ok"}`；将 4 套 `*-browser.mjs` 的 `waitMode` 由受 Next `<Link>` 后台 `?_rsc=` 预取阻塞的 `"networkidle"` 调整为 `process.env.LEXI_WAIT_MODE || "load"`（保留全部定位、断言与溢出校验不变）后，只读访客 Chrome 159 运行 `LEXI_PUBLIC_READONLY=1` 通过全部 4 套公网回归（`m6-output-reader-browser.mjs`、`m5-ui-motion-browser.mjs`、`product-foundation-browser.mjs` 与复测通过的 `m4-upgrades-browser.mjs`）。

## 0.18.0 · M6 补齐对标能力 P1（输出闭环与保持率调节）+ P2（沉浸阅读器 `/read`） · 2026-12-18

`codex/integration-v0.18`（功能提交 `9ee3f43`）保持 **0 元/月纯免费架构**（零新增运行期依赖、AI 接口关闭），通过四线并行完成学习室主动输出闭环与沉浸式短文/外刊阅读器，并发布至独立 Cloudflare Pages 项目 `cizhou`（部署 ID `dfc10a13`，预览地址 https://dfc10a13.cizhou-ag3.pages.dev ，正式生产地址 https://cizhou-ag3.pages.dev ）。蓝昴空间、主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main`）及原有本机预览端口均未改动。

- **M6（P1 + P2）上线新增能力**：
  - **P1 引擎、第 6 题型「拼写填空」与目标记忆率调节**（[retention-target.ts](lib/retention-target.ts)、[study-modes.ts](lib/study-modes.ts)、[study-engine.ts](lib/study-engine.ts)、[study-progress.ts](lib/study-progress.ts)、[study-plan.tsx](components/study-plan.tsx)）：新增客户端持久化目标记忆保持率（轻松 `85%` / 标准 `90%` / 强化 `95%`，缩放因子 `1.25 / 1.0 / 0.78`，不破坏现有 `StudyPlan` 与导出/同步结构），并扩展 `STUDY_EXERCISE_MODES` 第 6 题型 `"spell"`（拼写填空）及 `normalizeSpellInput` / `isSpellMatch` / `buildSpellHint`。
  - **P1 学习室输入输出一体化与连击续刷**（[study-room.tsx](components/study-room.tsx)、[study-mode-bar.tsx](components/study-mode-bar.tsx)、[study-mode-bar.module.css](components/study-mode-bar.module.css)）：支持键盘拼写输入、逐步揭示字母提示、一次纠错二次记错入重测队列；完整英文例句区新增一键整句朗读（快捷键 `S`）；顶部题型栏纳入记忆率循环切换按钮；答对追踪连续连击 `连对 N` 与结算页 `最高连对 N 词`，支持轮末一键 `继续加练新词 →`。
  - **P2 沉浸式短文阅读器 `/read` 与分级范文**（[article-reader.ts](lib/article-reader.ts)、[article-reader.tsx](components/article-reader.tsx)、[read/page.tsx](app/(workspace)/read/page.tsx)、[app-shell.tsx](components/app-shell.tsx)、[landing-page.tsx](components/landing-page.tsx)、[bento-showcase.tsx](components/landing/bento-showcase.tsx)、[build-pages.mjs](scripts/build-pages.mjs)）：内置 6 篇面向中考/高考/四级/六级/考研/雅思的免版权原创短文，同步支持粘贴自定义文章与全文顺序朗读；按 `待巩固 / 当前词书 / 已收藏 / 词库生词` 动态着色并提供四种高亮过滤模式；右侧查词卡支持单词/所在句发音、词根词缀、收藏与跳转详情/单题练，底部可将选定生词一键抽取成专属词书直接进入 `/study` 练习。
- **验证与公网核查结果**：
  - `npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**333/333**，含 [retention-target.test.ts](tests/retention-target.test.ts)、[study-modes.test.ts](tests/study-modes.test.ts) 与 [article-reader.test.ts](tests/article-reader.test.ts) 新增单测）、`npm run build`（`51/51` 含 `/read`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过；
  - 隔离本机 Next 生产端口 `42218`（已释放）跑通全部 **8 套** Chrome 159 回归：`tests/m6-output-reader-browser.mjs`、`tests/m5-ui-motion-browser.mjs`、`tests/m4-upgrades-browser.mjs`、`tests/product-foundation-browser.mjs`、`tests/offline-study-browser.mjs`、`tests/mobile-offline-browser.mjs`、`tests/public-security-edge-browser.mjs`、`tests/public-launch-pages-browser.mjs`；
  - `npm run build:pages`（注入公开联系邮箱 `lanmaowyl@163.com`）产出 **616** 个文件（含 `build/pages/read.html`，最大单文件 `catalog/books/official-toefl.json` **1.60 MiB** < 25 MiB），扫描静态产物与 `_worker.js` 零敏感信息/本机路径泄露；`npx wrangler pages dev`（端口 `42219` 已释放）8 路路由全 HTTP 200 且通过 M6/M5/M4/Foundation 四套浏览器测试；
  - 公网 `https://cizhou-ag3.pages.dev` 实测通过：`npm run check:public`、8 路路由 HTTP 200、`/api/health` 返回 `{"status":"ok","database":"ok"}`；只读访客 Chrome 159 运行 `LEXI_PUBLIC_READONLY=1` 通过 `tests/m6-output-reader-browser.mjs`、`tests/m5-ui-motion-browser.mjs`、`tests/m4-upgrades-browser.mjs` 与 `tests/product-foundation-browser.mjs`（注：`m4-upgrades-browser.mjs` 首次冷加载 `/app` 出现单次 `networkidle` 超时，立即重试后与 `product-foundation-browser.mjs` 均一次通过）。

## 0.18.0 · M5 界面排版、微交互动效、交互式首页与专注模式升级 · 2026-12-18

`codex/integration-v0.18`（功能提交 `2a0d0f1`）保持 **0 元/月纯免费架构**（零新增外部重依赖、零外部音频资源，AI 接口继续关闭），完成四线并行的 M5 界面与微交互全面升级并发布至独立 Cloudflare Pages 项目 `cizhou`（部署 ID `1941a0b8`，预览地址 https://1941a0b8.cizhou-ag3.pages.dev ，正式生产地址 https://cizhou-ag3.pages.dev ）。蓝昴空间、主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main`）及原有本机预览端口均未改动。

- **M5 上线新增体验**：
  - **全局排版字号与动效 Token 系统**（[motion.css](app/motion.css)、[globals.css](app/globals.css)、[theme-dark.css](app/theme-dark.css)、[inline-word-lookup.module.css](components/inline-word-lookup.module.css)、[vocabulary-search.module.css](components/vocabulary-search.module.css)）：系统梳理并放大桌面与移动端偏小交互字号（选项 `14px`、按钮 `13px–14px`、标签与辅助信息 `>= 12px`），补充 `--ease-out-expo` / `--ease-spring`、毛玻璃粘性顶栏、GPU 轻量进场/弹跳/错答轻震动效、查词与搜索弹窗 spring 入场，收紧 `theme-dark.css` 中的通配选择器（避免误染动效类名），并在 `@media (prefers-reduced-motion: reduce)` 下全局静默所有过渡和动画。
  - **交互式首页 Hero 沙盒与 Spotlight Bento 特性墙**（[hero-sandbox.tsx](components/landing/hero-sandbox.tsx)、[bento-showcase.tsx](components/landing/bento-showcase.tsx)、[landing-page.tsx](components/landing-page.tsx)）：首页顶栏接入 `<ThemeToggle />`，Hero 右侧替换为可切换 3 个示例词（`resilient` / `allocate` / `sustainable`）、点击例句单词即时查释义、点击选项试答并发音的交互沙盒，下方方法区升级为支持鼠标聚光灯随动光晕与 7×10 热力预览的 6 格 Bento 特性网格，并修正宣传条“八大阶段千词大库”文案。
  - **学习室专注模式、零依赖 Web Audio 音效与彩带**（[focus-mode.ts](lib/focus-mode.ts)、[sound-effects.ts](lib/sound-effects.ts)、[confetti-burst.tsx](components/confetti-burst.tsx)、[app-shell.tsx](components/app-shell.tsx)、[study-room.tsx](components/study-room.tsx)）：新增会话态“专注模式”（支持顶部按钮或 `F` / `Esc` 切换，隐藏侧栏与顶栏并居中放大题卡，离开 `/study` 或完成本轮自动复位）、纯 Web Audio API 答题音效合成（`lexi-sound-fx-v1` 持久化静音开关）、题卡平滑切换与高分轮次 CSS 彩带。
  - **词汇测评与首页计数动效**（[number-motion.ts](lib/number-motion.ts)、[animated-number.tsx](components/animated-number.tsx)、[vocab-test.tsx](components/vocab-test.tsx)、[dashboard.tsx](components/dashboard.tsx)）：采用 `requestAnimationFrame` 实现 `easeOutExpo` 数字递增渲染（`prefers-reduced-motion` 或 SSR 立即直出最终数值），覆盖 `/vocab-test` 预估词汇量主数字与 `/app` 首页 4 项 KPI 指标，并平滑 `/vocab-test` 换题过渡与覆盖率进度条。
- **验证与公网核查结果**：
  - `npx tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**317/317**，含新增 7 项 [m5-ui-motion.test.ts](tests/m5-ui-motion.test.ts) 与 2 项 [number-motion.test.ts](tests/number-motion.test.ts)）、`npm run build`（`50/50`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过；
  - 隔离本机 Next 生产端口 `42218`（已释放）跑通全部 7 套 Chrome 159 回归：`tests/m5-ui-motion-browser.mjs`、`tests/m4-upgrades-browser.mjs`、`tests/product-foundation-browser.mjs`、`tests/offline-study-browser.mjs`、`tests/mobile-offline-browser.mjs`、`tests/public-security-edge-browser.mjs`、`tests/public-launch-pages-browser.mjs`；
  - `npm run build:pages`（注入公开联系邮箱 `lanmaowyl@163.com`）产出 **608** 个文件（最大 `catalog/books/official-toefl.json` **1.60 MiB** < 25 MiB），扫描静态产物与 Worker 零密钥/邀请码/本机路径泄露；`npx wrangler pages dev`（端口 `42219` 已释放）7 路核心路由 HTTP 200 且通过 `m5-ui-motion-browser.mjs`、`m4-upgrades-browser.mjs` 与 `product-foundation-browser.mjs`；
  - 公网 `https://cizhou-ag3.pages.dev` 实测通过：`npm run check:public`、7 路路由 HTTP 200、`/api/health` 返回 `{"status":"ok","database":"ok"}`；只读访客 Chrome 159 运行 `LEXI_PUBLIC_READONLY=1` 通过 `tests/m5-ui-motion-browser.mjs`、`tests/m4-upgrades-browser.mjs` 与 `tests/product-foundation-browser.mjs`（注：`m4-upgrades-browser.mjs` 首次冷加载 `/app` 出现单次 `networkidle` 超时，立即重试后通过）。

## 0.18.0 · M4 对标词灵核心能力补齐（多题型/文章抽词/双语语料/盲区海报/深色模式/年度热力图） · 2026-12-18

`codex/integration-v0.18`（功能提交 `f0f4f08`）保持 **0 元/月纯免费架构**（AI 接口保持关闭），已完成 M4 四条并行线的联调、本地与 Wrangler 验收并发布至独立 Cloudflare Pages 项目 `cizhou`（部署 ID `d669a858`，预览地址 https://d669a858.cizhou-ag3.pages.dev ，正式生产地址 https://cizhou-ag3.pages.dev ）。蓝昴空间、主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main`）及原有本机预览端口均未改动。

- **M4 上线新增能力**：
  - **多题型小课与当轮重测**（[study-modes.ts](lib/study-modes.ts)、[study-mode-bar.tsx](components/study-mode-bar.tsx)、[study-room.tsx](components/study-room.tsx)）：支持“看句选义 / 例句填空（Cloze）/ 看中选英 / 听音辨义 / 极速刷词”切换与错词本轮第 `index + 3` 顺位重测（重测卡展示“本轮重测”标识且不重复写入 `recordAnswer`）。
  - **粘贴文章/词单智能抽词建书**（[text-word-extractor.ts](lib/text-word-extractor.ts)、[smart-text-importer.tsx](components/smart-text-importer.tsx)、[wordbook-importer.tsx](components/wordbook-importer.tsx)）：保留原有默认 CSV/TSV 导入标签兼容，通过 `?mode=text`（书架“文章/词单建书”入口）提供段落与纯词单提取，经本地总词库还原词形、过滤停用词/已学词并自动生成符合导入校验的词条后一键成书。
  - **测评闭环、全局深色模式与年度热力图**（[vocab-test.tsx](components/vocab-test.tsx)、[vocab-poster.ts](lib/vocab-poster.ts)、[theme.ts](lib/theme.ts)、[theme-dark.css](app/theme-dark.css)、[study-heatmap.tsx](components/study-heatmap.tsx)）：`/vocab-test` 产出盲区词清单（一键全部收藏到生词本）、保存最近 10 次记录并生成 Canvas PNG 战绩海报；`/stats` 接入 52 周年度学习热力图与每日打卡分享卡；`<head>` 注入纯 ES5 防闪烁脚本配合顶栏 `<ThemeToggle />` 与系统深色自动适配。
  - **Tatoeba 中英例句、词根助记笔记与可选在线人声**（[build-dictionary.py](scripts/build-dictionary.py)、[word-morphology.ts](lib/word-morphology.ts)、[word-notes.ts](lib/word-notes.ts)、[word-enrichment.tsx](components/word-audio/word-enrichment.tsx)、[word-audio.ts](lib/word-audio.ts)、[credits.txt](public/wordbooks/credits.txt)、[privacy/page.tsx](app/privacy/page.tsx)）：基于 Tatoeba `eng_sentences.tsv.bz2` + `cmn_sentences.tsv.bz2` + `eng-cmn_links.tsv.bz2` 与原 `eng_sentences_CC0.tsv.bz2` 重建词库，`43,823` 词条中包含 `16,882` 句例句与 **`10,249` 条中文译文**；详情页与学习室作答后展示词根词缀拆解与按账号隔离的助记笔记；发音默认本机离线，显式切到“在线人声”后按 `dict.youdao.com` 试播并在失败/超时后自动回落本机朗读（隐私页已同步如实披露）。
- **验证与公网核查结果**：
  - `node node_modules/typescript/bin/tsc --noEmit --incremental false`、`npm run lint`（0 错 0 警告）、`npm test`（**308/308**，0 失败 0 跳过）、`npm run build`（`50/50`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages` 全部通过；
  - 隔离本机 Next 生产端口 `42218`（已释放）跑通全部 6 套 Chrome 159 回归：`tests/m4-upgrades-browser.mjs`、`tests/product-foundation-browser.mjs`、`tests/offline-study-browser.mjs`、`tests/mobile-offline-browser.mjs`、`tests/public-security-edge-browser.mjs`、`tests/public-launch-pages-browser.mjs`；
  - `npm run build:pages`（注入公开联系邮箱 `lanmaowyl@163.com`）产出 **606** 个文件（最大单文件 `catalog/books/official-toefl.json` **1.60 MiB** < 25 MiB），扫描零密钥/邀请码/本机路径泄露；`npx wrangler pages dev`（端口 `42219` 已释放）12 路核心路由 HTTP 200 且通过 `product-foundation-browser.mjs` 与 `m4-upgrades-browser.mjs`；
  - 公网 `https://cizhou-ag3.pages.dev` 实测通过：`npm run check:public`、13 路静态与动态路由 HTTP 200、`/api/health` 返回 `{"status":"ok","database":"ok"}`、`/privacy` 含公开支持邮箱，只读访客 Chrome 159 运行 `LEXI_PUBLIC_READONLY=1 node tests/product-foundation-browser.mjs` 与 `tests/m4-upgrades-browser.mjs` 均通过。

## 0.18.0 · P0+P1 基础体验升级与公网发布（ECDICT 总词库 / 八阶段千词书 / 句内查词 / 词汇量测试） · 2026-12-17

`codex/integration-v0.18`（功能提交 `0f4c32c`，并附带随后收口补交的公网回归等待条件与文档提交）已构建并发布至独立 Cloudflare Pages 项目 `cizhou`（部署 ID `73daf4a6`，预览地址 https://73daf4a6.cizhou-ag3.pages.dev ，正式生产地址 https://cizhou-ag3.pages.dev ）。蓝昴空间、主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main`）及原有本机预览端口 `42205`（`PID 17967`）均未做任何改动。

- **上线核心能力**：
  - **P0-1 全站“搜索词汇”总词库**：集成 ECDICT (MIT) + Tatoeba (CC0) 生成 `public/dict/` 分片（`en/` 字母前缀与词形引用、`entries/00..ff.json` 完整释义例句、`zh/00..63.json` 中文反查、`vocab-test-pool.json`），支持英文前缀、词形还原（如 `studied → study`）、中文关键词反查及拼写容错推荐，直达 `/words/dict-*` 详情与 `/study/dict-*` 单题训练；
  - **P0-2 四大阶段 8 本官方词书**：提供 `official-zk`（`1,601` 词）、`official-gk`（`3,674` 词）、`official-cet4`（`3,846` 词，默认当前词书）、`official-cet6`（`5,406` 词）、`official-ky`（`4,801` 词）、`official-ielts`（`5,040` 词）、`official-toefl`（`6,974` 词）、`official-gre`（`7,504` 词）与单元分页浏览器（`/wordbooks/official-*`），移除旧版 8 词 `demoWords` 与 11 本 50 词示例 CSV，旧试读路由 `/wordbooks/starter/[slug]` 提供一键升级指引卡；
  - **P0-3 学习室体验升级与隐私链接触控修复**：`/study` 增加发音播放、美式/英式口音切换、自动发音、例句内点词即时浮层查词（`<InteractiveSentence />` + `Esc` 关闭）与“不认识 / 太简单”自适应间隔评分；AI 服务端接口补齐官方词书磁盘加载；`/privacy` 内联 `/wordbooks/credits.txt` 链接补充 `44px` 最小触控高度与焦点框；
  - **P0-4 精简导航与离线入口迁移**：`<OfflineBooks />` 迁至 `/account#offline`，主导航聚焦学习首页、开始学习、分阶段词书与词汇量测试；
  - **P1-5 2 分钟词汇量测评（`/vocab-test`）**：30 题 10 频段自适应测评，输出词汇量估算、8 阶段考纲参考覆盖度，并支持“设为当前词书并开始学习”。
- **验证与公网核查结果**：
  - 提交前全套检查全部 0 失败 0 跳过：`tsc --noEmit --incremental false`、`npm run lint`、`npm test`（**287/287**）、`npm run build`（`50/50`）、`npm run test:api`、`npm run test:ai`、`npm run test:pages`；
  - Chrome 159 隔离本地生产回归全部通过：`tests/product-foundation-browser.mjs`（含核心搜索/词书/学习室/错题本/生词本/专项练习/统计/词汇量测试/离线面板/响应式 320·390·1280px）、`tests/offline-study-browser.mjs`、`tests/mobile-offline-browser.mjs`、`tests/public-auth-ops-browser.mjs`、`tests/public-launch-pages-browser.mjs`、`tests/public-security-edge-browser.mjs`（说明：面向已移除 8 词 `demoWords` 与 `/wordbooks/starter/{daily-life,study-campus}` 的旧版 `study-framework-browser.mjs` / `focus-practice-browser.mjs` / `word-collection-browser.mjs` 未保留为 M3 验收项，由 `product-foundation-browser.mjs` 覆盖现行工作台核心链路）；
  - `npm run build:pages`（注入公开联系邮箱 `lanmaowyl@163.com`）产出 **605** 个文件（最大单文件 `catalog/books/official-gre.json` **1.44 MiB** < 25 MiB），经扫描零邀请码、零服务端密钥、零 `/Users/` 本机路径；`npx wrangler pages dev` 本地 10 路路由全部 HTTP 200 且通过 `tests/product-foundation-browser.mjs`；
  - 公网 `https://cizhou-ag3.pages.dev` 实测通过：`npm run check:public`、11 路公开及动态路由 HTTP 200、`/api/health` 返回 `{"status":"ok","database":"ok"}`、隐私页含联系邮箱，无写入访客 Chrome 159 运行 `LEXI_PUBLIC_READONLY=1 node tests/product-foundation-browser.mjs` 全流程通过。
- **已知边界与后续方向**：
  - 官方分阶段词书与自动生成干扰项尚未经过专业语言教学人工逐条审校（已在 `/privacy` 与 `credits.txt` 如实说明），Android / iOS 手机真机与多地区运营商网络仍待后续实测。

## 0.18.0 · 新增四级、六级、考研与雅思词书 · 2026-12-17

`e44d1ba` 已发布至独立项目 Cloudflare Pages `cizhou`（部署 ID `9342d634`，正式入口 https://cizhou-ag3.pages.dev/wordbooks ）。精选书架由 7 本扩展为 11 本（550 词、1100 个语境），新增《四级高频》《六级进阶》《考研英语》《雅思学术》（各 50 词、5 个主题，词形词性经 Open English Wordnet 2026 `400/400` 核验、第二例句含 Tatoeba 英语 CC0 `305/305` 原句），原有三册、四册先发选编书、内置 8 词及单空间 `10 本 / 500 词` 容量限制均保持不变。

离线全套单测 366/366、`test:wordbooks`、`test:content`、`test:quality`、`test:pages`、`lint`、`tsc`、62/62 页 Next 构建、`test:api`（含 11 本试读与 CSV 下载）、52/52 页 Pages 静态构建（319 个产物扫描零泄露）及 Wrangler 回环全 8 本选编书浏览器回归均通过；十一册离线合辑已保存至 `data/m2-018/pages/词舟-11本精选词书.zip`。公网 `check:public` 与 4 本新 CSV 逐字节核对、试读页 200 通过；线上 `tests/open-wordbooks-browser.mjs` 首次在刚发布后的 `travel` 页面出现单次 15 秒网络波动超时，立即复跑全程一次通过（含 11 本书架、四六级/考研/雅思试学、加入、答题、详情刷新与断网离线壳）。选编内容尚未经专业语言审校，真机与大陆多网络实测仍待进行。蓝昴空间与主仓库未做任何改动。

## 0.18.0 · 离线学习准备优化 · 2026-12-17

`9d5e241` 已在 https://cizhou-ag3.pages.dev/wordbooks 生效。线上七册、四册访客练习、隐私与账号、缓存策略和浏览器断网复测通过。可小范围邀请试用。大陆直连与 Android、iOS 真机仍待验证。接续时保留现有云项目，不重新建库。仅当用户要求继续手机验收并且设备工具恢复时重试。

已验证线上 `1236554` 只对哈希文件启用长期缓存。离线缓存升级到 v6，3 个练习文件必须完整，图标单独下载并限时。366 项测试通过，隔离 Chrome 连续三轮完成 v5 升级，保留原页面、草稿、两条待同步记录与离线位置。正式域名复测结果见[集成记录](docs/parallel/integration.md#m2-018)。

## 0.18.0 · 七本主题词书邀请制试用 · 2026-12-17

https://cizhou-ag3.pages.dev/wordbooks 已发布邀请制试用，版本 `3d4dae2` 的 HTTPS、七册下载、注册与同步通过。用独立测试会话验证 350 词和答题后已删除临时账号。公网上一次完整访客回归通过，仍有偶发 TLS 握手和页面加载超时。中兴手机设备服务两次超时，未完成真机验收。缓存优化版本为 `1236554`，最新部署验证结果见[集成记录](docs/parallel/integration.md#m2-018)。

## 0.18.0 · 修复 Pages 请求兼容性 · 2026-12-17

首次发布 `0f068b8` 后，公网首页 200，账号服务的数据库健康检查 503。已在同兼容日期的本地 workerd 复现并改为手动拒绝重定向。同一 Worker 连接真实 Supabase 的只读健康检查恢复 200，待重新发布并验收。

## 0.18.0 · 词舟独立内测环境就绪，待首次发布 · 2026-12-17

已完成四本新书提交 `883a393`。新加坡 cizhou 新项目已安装私有表及受专用凭据保护的同步接口。Cloudflare Pages 已新建独立 cizhou 项目，只配置生产环境。账号、学习记录仍为空。专用凭据和邀请码只存本机忽略目录与 Pages 机密配置。下一步从 build/pages 发布到 cizhou-ag3.pages.dev 并验证 HTTPS、注册、答题和真实同步。

## 0.18.0 · 公开语料选编 · 2026-12-17

四册选编书已经接入书架、试读、下载、详情和拼写练习。全套七本 350 词、700 句，新书 200 条第二例句有中文译文，135 句来自 Tatoeba CC0。已对照原始压缩包核验，原有三册保留旧编号。365 项测试、内容回归、类型检查、lint、Next 构建及隔离 API 测试通过。尚未经专业语言审校。下一步接通独立的新加坡 Supabase 与 Cloudflare Pages，核实真实 HTTPS 和用户流程。

## 0.18.0 · 免费 Cloudflare Pages + Supabase · 2026-12-16

用户暂停服务器与域名选购，要求参照蓝昴空间免费部署词舟。独立建站和建库，保留邀请码、空库，关闭 AI。用户已提供公开支持邮箱，保存在本机忽略目录 data/m2-018/pages/public-contact.env，仅在构建时传入，已核验发布版隐私页。使用现有工作树 codex/integration-v0.18。详见 [M2 记录](docs/parallel/integration.md#m2-018) 和 [免费部署手册](cloud/README.md)。

本地构建、Wrangler 路由抽查和 Worker + PGlite 接口测试已通过。Cloudflare Pages 已授权。Supabase 连接实查生效，用户指定组织的新加坡独立项目 cizhou 已按每月 0 美元报价创建，状态 ACTIVE_HEALTHY。首次检查 public 和 lexi_private 无表。下一步先丰富公开授权词书与例句，再核对新项目迁移、独立 Pages 机密配置、部署和 HTTPS 验收。不动蓝昴空间，不上传本地学习数据。

## 0.18.0 · 香港服务器选型（已暂停） · 2026-12-16

用户改选香港地域。保留独立域名、HTTPS、邀请码内测、独立空库和 AI 筹备模式。先看月付、4 GB 内存的可选套餐。下单前核对大陆实测、用途限制、实际库存和结算价，付款前仍须用户确认。尚缺公开支持邮箱的具体地址。没有创建云资源、开通网络服务、迁移数据、修改 DNS 或对外发布。

原 `data/m2-018/mainland/` 包缺少离线审校脚本的依赖，不能用于部署。改用 `data/m2-018/hong-kong/lexi-study-0.18.0-70f05ba-server-source.tar.gz`，已在 Mac 独立环境从锁文件安装、构建和抽查。香港线路与 Linux 生产环境尚未验收。详见 [M2 记录](docs/parallel/integration.md#m2-018)。

## 0.18.0 · 原大陆候选方案（已搁置） · 2026-12-16

初选腾讯云中国大陆轻量 4 核 4 GB、3 Mbps，一年新用户活动标价 109 元，首选 `xuecizhou.cn`，备选 `cizhoustudy.cn`。2026-12-16 17:42（洛杉矶）CNNIC WHOIS 查询前述两项无匹配记录，`cizhou.cn` 已注册。下单前复核注册商可注册状态、云账号优惠、续费与备案主体。在账号内形成实际明细后须先向用户确认付款。已生成隔离源码包，尚未部署。

用户确定按中国大陆轻量云主机、独立域名、HTTPS 和邀请码内测部署，Mac mini 继续开发。尚无服务器和域名，授权协助选购，付款前须确认。隐私页使用用户的公开支持邮箱，尚缺具体邮箱。基线 `70f05ba`，沿用 `codex/integration-v0.18`。目前没有下单、付费、提交备案、修改 DNS 或开放长期站点。接续见 [M2 记录](docs/parallel/integration.md#m2-018)。

## 0.18.0 · 中国大陆 4G 临时公网验收 · 2026-12-16

在 `codex/integration-v0.18` 的 `9f40e83` 上接续 [M2 验收记录](docs/parallel/integration.md#m2-018)。用户允许通过 Cloudflare Quick Tunnel 和 localhost.run 临时测试，测完关闭。仅用了独立副本、空库、邀请码和 AI 筹备模式。

- 通过 localhost.run，ZTE 8012N 的 Chrome 138 使用中国大陆 LTE 访问公网 HTTPS。手机答对 allocate，切到账号页确认有邀请码输入框，再回到学习从 resilient 和剩余 5 题继续。首次出题约 100 秒，免费域名中途更换，已关掉该通道。这个结果只代表一条线路的一次访客实测。
- Cloudflare Quick Tunnel 未通过。改用 HTTP/2 后连接保持超过 8 分钟，两个公共 DNS 和手机仍返回 NXDOMAIN。08:42 已停止所有临时服务、清除临时配置并核对端口、USB 映射和测试库。主站、正式域名、原 42205 预览、真实数据和主目录原有改动保持原状。没有正式库迁移或备份。
- 新增 [公网抽查命令与验收步骤](docs/DEPLOY.md#33-邀请制试用的公网检查与中国大陆手机验收)。363/363 单测、lint、独立生产构建 54/54 和构建后类型检查通过。下一步为长期试用选择获准使用的固定域名和线路，再验证多地多运营商访问、手机账号与同步、离线安装和 iOS。保留邀请码模式，未发布或推送。

## 0.18.0 · M2 上线前验收接续 · 2026-12-16

在 `codex/integration-v0.18`（起点 `054a653`）接续 [M2 集成验收](docs/parallel/integration.md#m2-018)。先看此节，再查原版记录。

- 已修正先构建后配置造成的 HSTS 和静态联系方式缺失、LaunchAgent 重复覆盖环境配置、换设备必须同 Wi-Fi 的误导，以及旧内核建议。仅保留邀请码小范围试用路线，未合入 main。原本机预览 42205 仍为上轮 0.18.0。
- 357/357 单测、lint、类型检查、54/54 构建、5 项接口与内容检查、4 套 Chrome 专项和两次新增 [本机 HTTPS 演练](tests/https-launch-browser.mjs) 通过。实机 ZTE 8012N 新安装 Chrome 138 后访客进度 1/6 → 续答 5 题 → 6/6。第一次点下一题进入了统计，后续先将控件滚到导航上方后能连续作答。百度与系统浏览器仅确认兼容提示，仍无法学习。
- 08:20 前三个 Quick Tunnel 已注册但临时域名无法解析，随后关闭。后续真实 HTTPS 进度见上节。正式域名、部署、合入主干仍需另行授权。
- 真人审校待收件。打开当前工作树下的 `data/m2-018/review/index.html`，盲测者只拿单独的 `content-trial.html`。七个离线工具和压缩包已核验。没有改正式数据库、词书或主目录的三份原有改动，没有创建正式数据库备份。

## 0.18.0 · 本机验收通过（体验与数据安全完善） · 2026-12-16

- **集成分支与工作树**：`codex/integration-v0.18`（`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`），基线为 `0.17.0`（`b636391d406d3fb5dba91eb5be01177a6de7570f`）；主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main` `721b798`，`main.sha` `3/3 OK`）与已有预览 `3000`/`41961`/`42035`/`42105`/`42115`/`42155`/`42185` 全程未改动。
- **候选功能提交**：`bfa43fe22a19f950afd6d6babdd41079978e8e96`（按 `C content-patch-preview → A export-restore-preview → B study-shortcuts-mobile → D offline-quota-guard` 逐项双亲合并：`b51eb74`、`ba8bd7d`、`d36c785`、`433f733`，接入 `0.18.0`、动态 `integration-v017`、联合 `integration-v018` 与 `upgrade-v018`）。
- **独立全量终验（`accepted-final`）**：`/tmp/lexi-integration-v0.18.A8d39j/accepted-final/site`（构建 `2KFU2nIX9rUTSjeZizc3P`，临时端口 `42206` 与 `41984` 已释放）全部通过：`npm test` **357/357**、**23 套**专项单测均 `0` 失败、`lint`、`54/54` 构建、`tsc`、五项 `test:*`（本地模拟 AI）、**7 项**离线工具独立生成与隔离扫描（1138 文件）、**442 页** A4 PDF 几何核验（18+108+152+79+85 页，最小边距 `13.83 mm`）、**52/52** 串行 Chrome 159、桌面解锁态 WKWebView（`424` 行壳校验一致）、`bash -n` 与 2 份 `.plist` `plutil -lint`、2 轮 `41984` 恢复演练（`1189 ms` / `1088 ms`）及 **`0.8 → 0.18` 全部 10 段真实升级**（其中 `0.11→0.12` 与 `0.12→0.13` 历史脚本首跑遇 `setOffline` 异步补传竞态后原脚本 `recheck` 通过；`0.17→0.18` 首跑即过）。
- **本机 `0.18.0` 独立常驻预览**：[http://127.0.0.1:42205/app](http://127.0.0.1:42205/app)（守护进程 `PID 17967`、`PPID=1`、`STAT=S`，目录 `/tmp/lexi-integration-v0.18.A8d39j/show/site`，构建 `RZNoNJyXMdspPtRxPIb1c`，独立库 `/tmp/lexi-integration-v0.18.A8d39j/database`，`LEXI_AI_PUBLIC_MODE=coming-soon`）；14 路核心路由全部 HTTP `200`，对 `42205` 实跑 `tests/integration-v018-browser.mjs` 通过，8 张验收截图位于 `data/preview-0180/`。临时端口 `42201–42204`、`42206–42212`、`41984` 均已释放。
- **未完成与下一步（M2 / M3）**：尚未合入 `main`，尚未完成真实 Mac mini + Cloudflare Tunnel 域名实切（参考 [docs/DEPLOY.md](docs/DEPLOY.md)）、Android/iOS HTTPS 真机闭环测试、真人词书审校与真实 AI 模型接入。

## 0.18.0 · 公共入口和 0.18.0 候选功能

四项已按 **C → A → B → D** 纳入，`0.18.0` 版本号、`integration-v017` 动态版本读取、联合回归 `tests/integration-v018-browser.mjs` 与 `0.17 → 0.18` 升级测试 `tests/upgrade-v018.mjs` 已完成；`smoke1` 通用检查/4 项专项/C 离线工具全通过、`integration-v018` 经两处脚本时机修正后于 `smoke2`（`42212`，构建 `F6nhyoCIv2W_WfV7Bz9ic`，暂存树 `d15cdf7039a511cef2b0c34339483fa2ff0fcf6b`）一次性通过 `357/357` 单测、五项 `test:*`、`integration-v018`、`integration-v017` 与 `0.17 → 0.18` 升级（`revision 9 → 11`），8 张 `v018-*.png` 截图已逐张核查。下一步从本次候选功能提交独立归档执行 `accepted-final` 52 套全量回归与 `42205` 常驻预览。

## 0.18.0 · 已纳入 C · content-patch-preview

第一亲本 `899e98f0c61b6fc369deb3d47ce9e04c54ae5191`，第二亲本 `658b4a845fcac60098ed328e0cf24e0c3be6f5a4`，暂存树 `080c048442d8a4919ae57da0f94b8af4d0c61379`。归档 `mergeC/site`（构建 `qzBChIcYh1vkhjLSA4zN9`）复验通过：`npm test` 343/343、专项单测、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过（`main.sha` 3/3 OK）。下一步为 A。

## 0.18.0 · 已纳入 A · export-restore-preview

第一亲本 `b51eb7492e2eeb5f047a73107a0022021623ed91`，第二亲本 `5dd0822eab8ff9ebdf5d28b8c89e8505db01da81`，暂存树 `fb521f84a5481cc195dd76ea47930058fefb75d9`。归档 `mergeA/site`（构建 `sk9nF4F8GgXbCCkfgsQNi`）复验通过：`npm test` 347/347、专项单测、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过（`main.sha` 3/3 OK）。下一步为 B。

## 0.18.0 · 已纳入 B · study-shortcuts-mobile

第一亲本 `ba8bd7d76709fef00df6993d094200725727dac1`，第二亲本 `e9fc3613a0cc52e69bd086c9464ff3a308d146ab`，暂存树 `eedabc598b1cb9fbb1c562cd93dcec86c7de4387`。归档 `mergeB/site`（构建 `tTjhGZtRfGlP-FSN43b9H`）复验通过：`npm test` 351/351、专项单测、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过（`main.sha` 3/3 OK）。下一步为 D。

## 0.18.0 · 已纳入 D · offline-quota-guard

第一亲本 `d36c785b708c6fe503ff394f630b8a79aa614ad1`，第二亲本 `55bd605a72da37ee68323eb1d0f0423c986909e5`，暂存树 `97593e7e48da131e6923ec304cfa113e43abd046`。归档 `mergeD/site`（构建 `_JtDKczk_wLOs22IxLRq-`）复验通过：`npm test` 357/357、专项单测、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过（`main.sha` 3/3 OK）。下一步接入 0.18.0 公共入口、联合与升级测试。

## 0.18.0 · 完成四分支独立复验（reviewC / A / B / D） · 2026-12-16

已完成 `history17`（`b636391`，`aqTGS-UvrQPmTpqyRZK-z`）与四项独立归档复验（`/tmp/lexi-integration-v0.18.A8d39j/review{C,A,B,D}`）：
- **C `content-patch-preview`（`658b4a8`）**：`cRHB7g8wGLlsGH3pyQ5k3`，`343/343` + `9/9`，7 项离线工具与隔离扫描及 7 套浏览器/PDF 核验全通过；
- **A `export-restore-preview`（`5dd0822`）**：`5rrTc43iuwpKPd3dtx3PP`，`338/338` + `4/4`，6 套 Chrome 159 全通过；
- **B `study-shortcuts-mobile`（`e9fc361`）**：`zY_bWvB3dpC2jwFItHUZg`，`338/338` + `4/4`，11 套 Chrome 159 全通过；
- **D `offline-quota-guard`（`55bd605`）**：`CCr0lwW-pEQ3VnI2tUUES`，`340/340` + `6/6`，7 套 Chrome + 独立副本 `pwa-browser` 全通过。

主仓库 `main.sha` `3/3 OK`，全部临时端口 `42201–42211` 已释放，现按 **C → A → B → D** 顺序进入暂存树复验与双亲合并。

## 0.18.0 · 并行开窗准备就绪（体验与数据安全完善） · 2026-12-16

- **集成分支与工作树**：`codex/integration-v0.18`（`/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`），基线提交 `b636391d406d3fb5dba91eb5be01177a6de7570f`；临时根 `/tmp/lexi-integration-v0.18.A8d39j`。
- **并行开发窗口**：A `export-restore-preview`（42201）、B `study-shortcuts-mobile`（42202）、C `content-patch-preview`（42203）、D `offline-quota-guard`（42204）；协调预览预留 `42205`。
- **现场保护**：主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main` `721b798`，`main.sha` `3/3 OK`）与所有已有预览 `3000`、`41961`、`42035`、`42105`、`42115`、`42155`、`42185` 均保持不动。

## 0.17.0 · 本机验收通过（公网发布准备 M1） · 2026-12-16

- **集成分支与工作树**：`codex/integration-v0.17`（`/Users/lanmao/.codex/worktrees/integration-v0.17/lexi-study`），基线为 `0.16.0`（`90caa8033f560ad8c6d46162a70c94728f4ea1e2`）；主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`（`main` `721b798`，`3/3` SHA-256 一致）与在用预览 `3000` / `41961` / `42035` / `42105` / `42115` / `42155` 全程未改动。
- **候选功能提交**：`ee102eb848c8f7e3636c71e74c4585d57dcdb8a3`（按 `C public-launch-pages → A public-auth-ops → B public-security-edge → D public-ops-kit` 逐项双亲合并：`4846c58`、`b196ade`、`d62c5b8`、`5b59020`，并接入公共导航、跨模块限流、`aiHidden` 与 `/privacy` 页脚入口）。
- **独立全量终验（`accepted-final`）**：`/tmp/lexi-integration-v0.17.PBSsKs/accepted-final/site`（构建 `mB_dCC7nb_NGOenfFJFfv`，临时端口 `42186` 已释放）一次满足交付标准：`npm test` **334/334**、**19 套**专项单测均 `0` 失败、`lint`、`54/54` 构建、`tsc`、五项 `test:*`（本地模拟 AI）、6 项离线工具生成与扫描（357 页 A4 PDF，`13.83 mm` 最小边距）、**47/47** 串行 Chrome 159、桌面解锁态 WKWebView（`384` 行壳校验一致）、`bash -n` 与 2 份 `.plist` `plutil -lint`、2 轮 `41984` SQLite 恢复演练（`1235 ms` / `1105 ms`）及 **`0.8 → 0.17` 全部 9 段真实升级**（其中 `0.10→0.11` 与 `0.11→0.12` 历史脚本首跑遇 `setOffline` 异步补传竞态后 `recheck` 均通过；`0.16→0.17` 首跑即过）。
- **本机 `0.17.0` 独立预览**：[http://127.0.0.1:42185/app](http://127.0.0.1:42185/app)（守护进程 `PID 84261`、`PPID=1`、`STAT=Ss`，目录 `/tmp/lexi-integration-v0.17.PBSsKs/show/site`，构建 `8YsMSJ46D2xGaMog-8_Yp`，独立库 `/tmp/lexi-integration-v0.17.PBSsKs/database`，`LEXI_AI_PUBLIC_MODE=coming-soon`）；14 路核心路由全部 HTTP `200`，对 `42185` 实跑 `tests/integration-v017-browser.mjs` 通过，8 张验收截图位于 `data/preview-0170/`。端口 `42181–42184`、`42186–42191`、`41984` 均已释放。
- **未完成与下一步（M2 / M3）**：尚未合入 `main`，尚未完成真实 Mac mini + Cloudflare Tunnel 域名切换（参考 [docs/DEPLOY.md](docs/DEPLOY.md)）、Android/iOS HTTPS 真机闭环测试、真人词书审校与真实 AI 模型接入。

## 0.17.0 · 公共入口和 0.17.0 候选功能

四项均已按 **C → A → B → D** 纳入，`0.17.0` 版本号、跨模块 IP+账号限流、密码重置清限流、`aiHidden` 导航隐藏、`/privacy` 公共入口与 `docs/DEPLOY.md` 对齐已完成；`smoke1`（`42191`，构建 `lqJzRUtHzC6OHPpEzex98`，`334/334`、通用检查及 5 套 Chrome 联测，8 张截图已逐张核查）与补充断网等待断言后的 `smoke2`（`42191`，构建 `sTEYSunYIFj2AgnHu89bs`，`334/334`、`0.16 → 0.17` 升级及 `integration-v017`）全部通过。下一步从本次候选功能提交独立归档执行 `accepted-final` 全量 47 套回归与 `42185` 独立预览。

## 0.17.0 · 已纳入 C · public-launch-pages

第一亲本 `66613d0a02cd4836857f2f46bd94db4b1c9dae4f`，第二亲本 `7852eb31208cb5e3bd297debbf3190eae6edbab2`。暂存树归档 `mergeC/site`（构建 `i4dRf3feczaHJCJB4SuXB`）复验通过：`npm test` 314/314、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过。下一步为 A。

## 0.17.0 · 已纳入 A · public-auth-ops

第一亲本 `4846c58a7db20476511a659c9c0da0db34853c3d`，第二亲本 `9b4c3b3c93f731a2414be41758a9ddb6d7768e18`。暂存树归档 `mergeA/site`（构建 `DO9M6AR_gWJcjIJ_K6CR-`）复验通过：`npm test` 318/318、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过。下一步为 B。

## 0.17.0 · 已纳入 B · public-security-edge

第一亲本 `b196ade80f54095f413a5fe8bc9d387307743f0b`，第二亲本 `5c6b36e82892a23534e5d9597ef938843e23cacd`。暂存树归档 `mergeB/site`（构建 `mG6pndK8cYe8syXdPHTNT`）复验通过：`npm test` 324/324、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过。下一步为 D。

## 0.17.0 · 已纳入 D · public-ops-kit

第一亲本 `d62c5b8a83b81269ab3fc1050d0736caa57f9a33`，第二亲本 `190af77b1c27911374b22b7c4eca05691cdab41b`。暂存树归档 `mergeD/site`（构建 `LF-T-UcVBhAc9ToiessBs`）复验通过：`npm test` 331/331、`npm run lint`、`npm run build`、`tsc --noEmit` 全部通过。下一步为 0.17.0 公共接入、跨模块限流、联测与升级回归。

## 0.17.0 · 公网发布准备 M1 四分支独立归档复验完成 · 2026-12-16

协调工作树 `/Users/lanmao/.codex/worktrees/integration-v0.17/lexi-study`，分支 `codex/integration-v0.17`，固定基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`，协调临时根 `/tmp/lexi-integration-v0.17.PBSsKs`，预留预览端口 `127.0.0.1:42185`（未启动）。已补交窗口 B 文档收尾（`5c6b36e82892a23534e5d9597ef938843e23cacd`），完成 `history16`（`1NU0g6AwJS4LdGIbVU2_g`，`42187` 已释放）及 `reviewC`（`314/314`）、`reviewA`（`315/315`）、`reviewB`（`317/317`）、`reviewD`（`318/318` + `verify-restore-drill.mts` `1109 ms`）独立归档全量复验，各复验端口（`42187–42190`、`41984`）均已释放。[审阅与证据](docs/parallel/integration.md#v017-review)。保留 `3000`、`41961`、`42035`、`42105`、`42115`、`42155`（PID `18327`）与主仓库 `main.sha`（`3/3 OK`）。下一步按 `C → A → B → D` 顺序逐项执行暂存树复验与双亲合并。

## 0.17.0 · 公网发布准备 M1 并行开发中 · 2026-12-16

协调工作树 `/Users/lanmao/.codex/worktrees/integration-v0.17/lexi-study`，分支 `codex/integration-v0.17`，固定基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`（运行代码等价于 `0.16.0` 验收 `46d3795d906b7dd9eb1d630f2ba20fdf03c45dac`），协调临时根 `/tmp/lexi-integration-v0.17.PBSsKs`，预留预览端口 `127.0.0.1:42185`（未启动）。按用户确认的公网发布准备路线（优先 Mac mini + Cloudflare Tunnel），已挂接 A `public-auth-ops`（42181）、B `public-security-edge`（42182）、C `public-launch-pages`（42183）、D `public-ops-kit`（42184）四棵独立开发树并行推进。[协调进度](docs/parallel/integration.md#v017-start)。保留 `3000`、`41961`、`42035`、`42105`、`42115`、`42155`（PID `18327`）与主仓库三份受保护文件。下一步等待四项收尾停写后进入独立审查、归档复验与逐项合并。

## 0.16.0 · 本机验收通过 · 2026-12-16

[完整报告](docs/parallel/integration.md#v016-final) · [浏览器、WKWebView 与打印](docs/parallel/integration.md#v016-browser) · [升级、恢复与预览](docs/parallel/integration.md#v016-accepted)。功能提交 `1b5ff59887e22e5a46bde1d24a02a20026a704d1`，目录 `/Users/lanmao/.codex/worktrees/integration-v0.16/lexi-study`，分支 `codex/integration-v0.16`。C、A、B、D 四项已全部纳入并经 `accepted-final`（构建 `_W3Cbboi1Cs1jOHLcrWM5`，42156 已释放）独立复验：311/311 单测、14 套专项单测、52/52 页面构建、6 项离线工具与隔离扫描（`1093`/`1102`×5）、**43/43** 串行 Chrome 159、解锁状态下的原版 `tests/mobile-offline-webkit.swift`（共 352 行外壳校验一致，92/92 `results` 全过）、**357** 页 A4 打印核验（18 + 108 + 152 + 79 页，最小边距 `13.83 mm`）、2 轮合成恢复（41984，`1245 ms` / `1118 ms`）及 0.8→0.16 全部 8 段升级首次通过（`upgrade9`–`upgrade16`）；另在 `history15/site` 原样通过 `tests/integration-v015-browser.mjs`。[0.16.0 本机预览](http://127.0.0.1:42155/app) 现由脱离宿主进程 `PID 18327`（`PPID=1`、`STAT=Ss`）从 `show/site`（`pKHgzRxJ1PFJ3RvejnqUo`）提供服务（`show/http.log` 12/12 HTTP 200），临时库 `/tmp/lexi-integration-v0.16.TmMfY9/database`，8 张截图保存于 `data/preview-0160/`。完整保留 `3000`、`41961`、`42035`、`42105`、`42115` 及主仓库三份受保护文件哈希。真实手机复测（ZTE 8012N / 百度 Chromium 76、RMX5062 Chrome 138、iOS Safari）、真人审校、真实 AI 与正式恢复仍待后续安排。下一步可复制提示词已固定至 `46d3795d906b7dd9eb1d630f2ba20fdf03c45dac` 并保存于 [0.17.0 并行任务书](docs/parallel/v0.17-prompts.md)，**尚未创建 0.17.0 工作树或分支**。以下为历史阶段。

## 0.16.0 · 公共入口和 0.16.0 候选功能

四项均已按 C、A、B、D 纳入，`0.16.0` 公共提示、版本号与联合/升级脚本已完成；`smoke1`（`42158`，311/311、通用检查及 5 套联测）与修正匹配后的 `smoke2`（`42159`，`0.15 → 0.16` 及 `integration-v016`）全部通过，8 张截图已逐张核查。下一步从本次功能提交独立归档执行 `accepted-final` 全量回归与 `42155` 独立展示。

## 0.16.0 · 已纳入 D · browser-compat

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeD 复验通过，单测 311/311。见[集成记录](docs/parallel/integration.md#v016-review)。下一步为 公共入口与联合测试。

## 0.16.0 · 已纳入 B · book-mastery

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeB 复验通过，单测 303/303。见[集成记录](docs/parallel/integration.md#v016-review)。下一步为 D。

## 0.16.0 · 已纳入 A · install-banner

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeA 复验通过，单测 299/299。见[集成记录](docs/parallel/integration.md#v016-review)。下一步为 B。

## 0.16.0 · 已纳入 C · review-ledger

自动合并，未冲突。mergeC 复验通过，单测 296/296。见[集成记录](docs/parallel/integration.md#v016-review)。下一步为 A。

## 0.16.0 · 四份独立归档复验完成

基于 `851b5aed6ff184561f7f253d6b2956f8304b1f48` 完成 0.8–0.15 八版历史构建、四项代码审阅及独立归档全量复验：`reviewC`（296/296、6 离线工具扫描与 4 套 PDF 打印、7 Chrome）、`reviewA`（292/292、6 Chrome）、`reviewB`（293/293、7 Chrome）、`reviewD`（297/297、6 Chrome）均无失败（`pending []`），共核对 208 次外壳 SHA-256，临时服务均已释放。详见[审阅与证据](docs/parallel/integration.md#v016-review)。下一步依次纳入 C、A、B、D。

## 0.16.0 · 开工并行，等待四项收尾 · 2026-12-15

协调工作树 `/Users/lanmao/.codex/worktrees/integration-v0.16/lexi-study`，分支 `codex/integration-v0.16`，固定基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，协调临时根 `/tmp/lexi-integration-v0.16.TmMfY9`，预留预览端口 `127.0.0.1:42155`（未启动）。按用户确认路线 1，已从固定基线串行挂接 A `install-banner`（42151）、B `book-mastery`（42152）、C `review-ledger`（42153）、D `browser-compat`（42154）四棵独立开发树并启动并行实现与验收。[协调进度](docs/parallel/integration.md#v016-start) · [任务书](docs/parallel/v0.16-prompts.md)。保留 `3000`、`41961`、`42035`、`42105`、`42115`（PID `67115`）与主仓库三份受保护文件。下一步等待四项收尾停写后进入独立审查、归档复验与逐项合并。

## 0.15.0 · 本机验收通过 · 2026-12-15

[完整报告](docs/parallel/integration.md#v015-final) · [解锁后原生复验](docs/parallel/integration.md#v015-unlocked) · [浏览器、打印与升级证据](docs/parallel/integration.md#v015-accepted)。功能提交 `13342a2b1495de631166eb75366c2641b36e9abf`，目录 `/Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study`，分支 `codex/integration-v0.15`。C、A、B、D 四项已全部纳入并经 `accepted-v2`（构建 `Z5blSSt1AG3c1y7_6CMoI`）独立复验：289/289 单测、10 套专项、52/52 页面构建、`38/38` 串行 Chrome（含 304 次外壳 SHA-256 核对）、5 项离线工具与隔离扫描、278 页 A4 打印核验、两轮合成恢复、0.8→0.15 七段升级（`upgrade12`/`upgrade15` 首跑遇同步竞态保留日志，同批构建新库原脚本重试通过），以及桌面解锁后原版 `tests/mobile-offline-webkit.swift` 有限检查全部通过。[本机预览](http://127.0.0.1:42115/app) 现由同一不变 `show/site`（`6Kp8-Olbf9IowNMcDzyTj`）重启运行（PID `61140`，临时数据库 `/tmp/lexi-integration-v0.15.WXvx1s/database`，8 张截图保存在 `data/preview-0150/`）。保留 3000、41961、42035、42105 及主仓库三份受保护文件哈希。真实手机、Safari、真人审校、真实 AI 与正式恢复仍待后续安排。下一步仅准备 `docs/parallel/v0.16-prompts.md` 提示词，不代开窗口。以下为历史阶段。

## 0.15.0 · 38 套浏览器、42115 预览通过，原版 WKWebView 待解锁复验

WIP（待解锁桌面复测原版 WKWebView）：功能提交 13342a2（accepted-v2 构建 Z5blSSt1AG3c1y7_6CMoI）已通过 289/289、52/52、38/38 串行 Chrome、5 离线工具隔离与 278 页 PDF、两轮恢复及 7 段升级（12/15 段首跑遇断网同步竞态保留日志，原样重试通过）；[42115 预览](http://127.0.0.1:42115/app)（PID 40005）已上线并过联合复测与 8 张截图复核。当前因 Mac 控制台锁屏（CGSSessionScreenIsLocked: True）导致 WKWebView 处于 hidden 超时，暂不签发最终验收或 v0.16 提示词，待解锁后于 accepted-v2/site 补跑原版 webkit。

## 0.15.0 · 次轮终验与 v0.10 快捷卡片定位修正

accepted-final（8cbdfe9）跑通 37/38 Chrome、278 页 PDF、两轮恢复与 7 段升级；integration-v010 在第 113 行因 0.15 首页 /reports 卡片文案变更超时，webkit 因系统锁屏超时。已修正第 113 行为 href 定位并定向跑通 v010，下一步独立重跑 accepted-v2 全量回归并启用 42115 预览。

## 0.15.0 · 首轮终验与 v0.10 定位修正

6bd6735 在 final 跑通 289/289、WKWebView、278 页 PDF、两轮恢复、7 段升级与 37/38 Chrome，仅 integration-v010 第 108 行因 Activity 保留隐藏 `<select>` 触发 strict mode。已收窄该行定位为 `select:visible` 并保留首轮证据，下一步从本次修正提交独立重验 accepted-final。

## 0.15.0 · 公共入口和 0.15.0 候选功能

四项均纳入，公共入口与 0.15.0 版本接入完成。smoke1 全量前置、联测与 0.14→0.15 升级通过，8 张截图已逐张核查。下一步从本次功能提交独立导出全量终验。

## 0.15.0 · 公共入口与初测通过

### 0.15.0 协调接入与初测

公共介绍页、首页、桌面侧栏、手机更多菜单和原词书、错题与学习报告提示已接入，包文件与锁文件顶层及内部根均为 0.15.0，依赖未变动。新增联合流程 tests/integration-v015-browser.mjs 与升级脚本 tests/upgrade-v015.mjs；原 tests/integration-v014-browser.mjs 仅将页脚版本改为读取同目录 package.json 版本并全字匹配。

|窗口|合并提交|第一亲本|第二亲本|
|---|---|---|---|
|C|3dede929bd30a46917f03b8dbbc9063504c4760d|3ea0076989e4dfd421bc22a2390a34c6953c1242|049db88a973da39bd21cf90d5c447be539a2a18b|
|A|78b63481df18551ecbe0ff8db2e5c593c39537c9|3dede929bd30a46917f03b8dbbc9063504c4760d|1c898ec0173a8e3807e4e9bf378daed2768e013b|
|B|a267b3052fcbe72b799ecdb98310db1a8ea937f7|78b63481df18551ecbe0ff8db2e5c593c39537c9|0c8245565a77c5e5a8742ba7b70c9b8bf8b60c30|
|D|5ecdf7d7a65c50c58ef5bb3a4b47b903c0f1a0c3|a267b3052fcbe72b799ecdb98310db1a8ea937f7|eb7fe32702400d00777cfec42e3ecd9338153c8d|

从暂存树 fa69215a0e1d08e9f155434000e840eb0d433bc8 独立归档 smoke1/site，端口 42118，构建 c6eh7DhPsm_vIQCBIjkc2。全量单测、四项专项、lint、build、tsc、五项 test:*（模拟 AI）、integration-v015、integration-v014 与 0.14→0.15 升级（/tmp/lexi-upgrade-015.TUq4QF，端口 55511，离线暂存 2 条在停服期保持 9，重连补传至 11）全部通过。逐张查验 smoke1/shots-integration-v015 下 8 张 PNG，1280px 侧栏账号卡、320/390px 布局与焦点环完整可见，无截断或溢出。下一步从本次功能提交重新独立导出执行全量回归与预览。

## 0.15.0 · 已纳入 D · book-topics

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeD 复验通过，单测 289/289。见[集成记录](docs/parallel/integration.md#v015-review)。下一步为 公共入口与联合测试。

## 0.15.0 · 已纳入 B · weekly-books

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeB 复验通过，单测 282/282。见[集成记录](docs/parallel/integration.md#v015-review)。下一步为 D。

## 0.15.0 · 已纳入 A · mistake-practice

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeA 复验通过，单测 277/277。见[集成记录](docs/parallel/integration.md#v015-review)。下一步为 B。

## 0.15.0 · 已纳入 C · choice-review

自动合并，未冲突。mergeC 复验通过，单测 272/272。见[集成记录](docs/parallel/integration.md#v015-review)。下一步为 A。

## 0.15.0 · 四份独立归档复验完成

基于 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a 完成四项代码审阅与独立归档复验。独立复跑四份通用、五项离线工具、25 套串行 Chrome（含 200 次外壳 SHA-256 核对）和 278 页样张核验通过。临时服务均已结束。[审阅与证据](docs/parallel/integration.md#v015-review)。下一步依次纳入 C、A、B、D。

## 0.15.0 · 开发期间复核历史版本

0.8–0.14 均已从固定提交独立构建，0.14 原脚本通过。A、B、D 已停写。待 C 收尾后统一复核。

## 0.15.0 · 已制定并行计划，未验收 · 2026-12-15

基于 ef184a1，任务 A 错题专项、B 周报词书、C 选择题审校、D 词书主题。[计划](PLAN.md)与[进度](docs/parallel/integration.md#v015-start)。各自提交，全部停写后独立复验。0.14 预览和主目录保留。

## 0.14.0 · 本机验收通过 · 2026-12-14

[完整报告](docs/parallel/integration.md#v014-final) · [最终升级与恢复](docs/parallel/integration.md#v014-accepted)。功能 1fbd4312c4338c09e10281cbe76e3322daa84dc0。树 /Users/lanmao/.codex/worktrees/integration-v0.14/lexi-study，分支 codex/integration-v0.14。修正 PWA 更新前的导入草稿检查后，全新独立归档通过 265/265、52/52、33 套串行 Chrome、原版 WKWebView 有限检查、四工具、126 页打印样张、两轮合成恢复及六段升级。0.10 → 0.11 首次网络补传先于初始快照，原脚本换新库重试通过。[本机预览](http://127.0.0.1:42105/app) PID 84780，目录 /tmp/lexi-integration-v0.14.7UuWfB/accepted/show/site，临时数据库 /tmp/lexi-integration-v0.14.7UuWfB/database。下一步仅准备 0.15.0 任务与接手提示词。以下为历史阶段。

## 0.14.0 · 33 套 Chrome、原生与打印完成

Chrome 原 28 套和新 5 套、原 Swift 有限检查及 PDF 样张通过。详见[浏览器与边界](docs/parallel/integration.md#v014-browser)。

## 0.14.0 · 修复导入草稿识别，重新独立终验

修复导入草稿保护后，原 PWA、联合、导入三套定向复验通过。本次提交为新的候选功能基线。正在 /tmp/lexi-integration-v0.14.7UuWfB/accepted 新建独立终验和展示，保留第一轮全部证据。下一步从本提交复跑所有通用、33 套 Chrome、原生、四种工具、恢复、六段升级与展示。

## 0.14.0 · WIP · PWA 刷新前的导入草稿保护

首次终验 final 的 pwa 在第 213 行未看到草稿保护提示，已保留日志，旧脚本未改。修订导入表单和更新提示的草稿识别，联合测试新增清空和提交检查。下一步只在全新副本复测原 PWA 与新脚本，再从修正提交重新独立全验。

## 0.14.0 · 本轮使用说明已补齐，终验进行中

README 和 PLAN 已同步四项交付、使用方法与边界。终验仍在进行，运行状态查临时根 regression.log。独立展示使用 show/site，与 final/site 分离。

## 0.14.0 · 最终归档通用检查通过，串行浏览器验收中

功能 6b7292308a33ba1b59484dc5558d8b49575a9430，终验构建 k506NzYcIVAYeA-Quq0q6。265 项、52 页与通用检查、专项、四工具生成和隔离通过。WIP，复验进程和证据见[终验记录](docs/parallel/integration.md#v014-regression)。正在按顺序跑 28+5 套 Chrome，随后核对原生、PDF、恢复和六段升级。独立预览仅已构建，待启用和实测。

## 0.14.0 · 公共入口和 0.14.0 候选功能

四项均纳入。独立初验已通过，三处包版本一致，正式回归仍待从本次提交重新归档并执行。见[功能与证据](docs/parallel/integration.md#v014-feature)。

## 0.14.0 · 联测初验与桌面复查

smoke1 通用前置检查、三套浏览器及真实 0.13→0.14 升级初测通过。1280×900 首屏底部的侧栏账号卡片显示不全，已为它留出空间，补查键盘导航和复习锚点，待新归档复验。

## 0.14.0 · 公共入口与两项联测 WIP

四次合并已复核双亲。公共入口及版本、联合与升级脚本已落盘，待独立归档初测和功能提交后全量验收。见[实施与复测](docs/parallel/integration.md#v014-feature)。

## 0.14.0 · 已纳入 D · import-overlap

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeD 复验通过，单测 265/265。见[集成记录](docs/parallel/integration.md#v014-review)。下一步为 公共入口与联合测试。

## 0.14.0 · 已纳入 B · due-breakdown

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeB 复验通过，单测 260/260。见[集成记录](docs/parallel/integration.md#v014-review)。下一步为 D。

## 0.14.0 · 已纳入 A · mistake-filter

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeA 复验通过，单测 254/254。见[集成记录](docs/parallel/integration.md#v014-review)。下一步为 B。

## 0.14.0 · 已纳入 C · example-review

自动合并，未冲突。mergeC 复验通过，单测 249/249。见[集成记录](docs/parallel/integration.md#v014-review)。下一步为 A。

## 0.14.0 · 四份独立归档复验完成

独立复跑四份通用、23 套串行 Chrome、184 次外壳 SHA-256 核对和 126 页样张核验通过。临时服务均已结束。[审阅与证据](docs/parallel/integration.md#v014-review)。下一步依次纳入 C、A、B、D。

## 0.14.0 · 完成分支差异审查，独立复测中

c2e8ea2 后已核查四个交付头、共同基线、完整差异和退化路径，均在任务允许的文件范围。四项仍待独立通过。见[审阅记录](docs/parallel/integration.md#v014-review)。恢复先查看临时根 review.log 与各 review 目录，保留已跑现场。

## 0.14.0 · integration-v0.14 · 2026-12-14

四个开发聊天均已明确停写。已从 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 新建并挂接 /Users/lanmao/.codex/worktrees/integration-v0.14/lexi-study，分支 codex/integration-v0.14，临时根 /tmp/lexi-integration-v0.14.7UuWfB，预留 127.0.0.1:42105，未启动。WIP，下一步离线安装、逐项独立审阅与复验。见[协调报告](docs/parallel/integration.md#v014-start)和[任务书](docs/parallel/v0.14-prompts.md)。下方均为较早记录。

## 0.13.0 · 桌面解锁后原生复验通过，完整验收已完成

[最终验收](docs/parallel/integration.md#v013-unlocked) 已在原构建、原 Swift 脚本补验通过。保留先前锁屏失败记录与独立预览 42035。下方“待解锁”仅为历史状态。下一步用本次提交刷新 0.14.0 的六段提示词。

## 0.13.0 · 交接完成 · 0.14.0 尚未启动

固定验收提交 d3fc49ef9f81ae272b03d3ef33424b04c94e8403，功能 46f37cc59f579b9d324879fe61b0b10f2304d241。工作树 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study，codex/integration-v0.13。见[完整报告及 WKWebView 限制](docs/parallel/integration.md#v013-final)和[下一轮的六段提示词](docs/parallel/v0.14-prompts.md)。已复核 5 份任务与 5 份接手文本。保留本机 42035 展示 PID 35842，独立临时根 /tmp/lexi-integration-v0.13.4ad741。原版原生检查待桌面解锁时补验，无后台监控。协调停止开发写入，用户自行决定何时开窗。

## 0.13.0 · 本机集成验收记录 · 2026-12-14

功能提交 46f37cc59f579b9d324879fe61b0b10f2304d241。[本机验收报告](docs/parallel/integration.md#v013-final)和[独立预览](http://127.0.0.1:42035/app)。四项均纳入，240/240、52 页、28 套 Chrome、五段升级、两轮合成恢复通过。原版 Swift 初跑时锁屏超时，保持锁屏期间已用临时可见窗口完成同一原生引擎的有限复验。未取得解锁桌面原脚本通过结果，后续可在桌面可见时原样补验。 本机临时根 /tmp/lexi-integration-v0.13.4ad741。下一步仅准备 0.14.0 提示词，不替用户开窗。以下各阶段为历史快照。

## 0.13.0 · 28 套浏览器与独立预览通过，记录原生检查限制

[学习首页](http://127.0.0.1:42035/app) 已核实，展示 PID 35842。[完整回归和预览证据](docs/parallel/integration.md#v013-browser)。仓库原版原生脚本锁屏超时，临时测试窗口可见下两份构建有限检查通过，解锁重试见 /tmp/lexi-integration-v0.13.4ad741/native-recheck.log。截图保留在 data/preview-0130。

## 0.13.0 · 通用检查、五段升级和两次恢复通过

从 46f37cc 新归档复测，240/240、52/52、三类工具隔离、五段实升和恢复均通过。[准确构建与各段临时根](docs/parallel/integration.md#v013-regression)。浏览器仍在串行复验，查 regression.log。show 独立构建不与回归共用。

## 0.13.0 · 入口与联合测试通过初验，等待完整回归

四项已逐个合并。新入口、版本、联合与升级脚本见[功能记录](docs/parallel/integration.md#v013-feature)。临时根 /tmp/lexi-integration-v0.13.4ad741，下一步从功能提交重新归档全量验收，另建展示副本。

## 0.13.0 · 已纳入 D · queue-observer

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeD 复验通过，单测 240/240。见[集成记录](docs/parallel/integration.md#v013-review)。下一步为 公共入口与联合测试。

## 0.13.0 · 已纳入 B · report-overlap

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeB 复验通过，单测 233/233。见[集成记录](docs/parallel/integration.md#v013-review)。下一步为 D。

## 0.13.0 · 已纳入 A · collection-filter

仅 HANDOFF.md 末尾追加冲突，核对三方后保留双方全部原文。mergeA 复验通过，单测 228/228。见[集成记录](docs/parallel/integration.md#v013-review)。下一步为 B。

## 0.13.0 · 已纳入 C · review-packet

自动合并，未冲突。mergeC 复验通过，单测 223/223。见[集成记录](docs/parallel/integration.md#v013-review)。下一步为 A。

## 0.13.0 · 独立复验全部通过

四个交付 HEAD 已独立归档，通用九项与 21 套分支浏览器流程通过。[审阅结论](docs/parallel/integration.md#v013-review)。下一步按 C、A、B、D 纳入，每次核对三方交接、暂存树、双亲与主目录。

## 0.13.0 · 四窗口已停写，独立审阅中

协调树 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study，本地 codex/integration-v0.13，临时根 /tmp/lexi-integration-v0.13.4ad741。[固定交付与现场](docs/parallel/integration.md#v013-start)。尚未纳入任何任务。独立复验通过后按 C、A、B、D 处理。

## 0.12.0 本机集成已收尾 · 2026-12-14

[学习首页](http://127.0.0.1:41995/app) 已实际验证，PID 77164，临时根 /tmp/lexi-integration-v0.12.nSG5p2，展示副本 show/site，独立库 database。工作树 /Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study，codex/integration-v0.12。功能 3f1bc338c0d55898929ca4e039539cea3b6ce1d6。C、A、B、D 均纳入，仅有三次 HANDOFF 冲突。详见[最终记录](docs/parallel/integration.md#v012-final)和[完整回归](docs/parallel/integration.md#v012-regression)。

214/214 单测，52 页、通用、两次合成恢复、四段升级及 23 套 Chrome 通过。旧升级有初次失败，重跑及去重核对通过。原生 WKWebView 在 D 和合并态通过，最终构建锁屏超时，仅模拟帧后通过，解锁原样复测待办。真机、Safari 和人工审校仍需安排。三项哈希一致，保留原服务与所有树，未切站或操作正式库。下一轮只准备提示词。以下均为历史快照。

### 0.12.0 完整复验检查点

功能 3f1bc338c0d55898929ca4e039539cea3b6ce1d6。214/214、52 页、通用、两轮隔离恢复和四段升级通过。旧 v011 一次初始快照失败，原脚本复跑通过，三个临时库均未重复入账。详见[独立回归](docs/parallel/integration.md#v012-regression)。浏览器串行中，查 again.log 与 final/results。show 已独立构建，未启动。

### 0.12.0 功能与测试已接入，待完整验收

四项均已合并。初测通过，下一步用 /tmp/lexi-integration-v0.12.nSG5p2 的 finish.py 在 final 复验，独立 show 展示，切勿覆盖在用构建。交接保留各阶段历史。

### 0.12.0 已纳入 D · device-readiness

f5ea868daad53bdb44df78d4959ccbfbd011f576 合并态 214/214 和专项回归通过。仅 HANDOFF.md 末尾追加冲突，核实索引三方与基线后，保留协调历史和两边全部记录。下步为公共入口、版本和两项联合测试。详见[集成记录](docs/parallel/integration.md#v012-start)。

### 0.12.0 已纳入 B · export-compare

b7e6636de85355968f74baa82c71d5291a23c18b 合并态 208/208 和专项回归通过。仅 HANDOFF.md 末尾追加冲突，核实索引三方与基线后，保留协调历史和两边全部记录。下步为D 离线检查。详见[集成记录](docs/parallel/integration.md#v012-start)。

### 0.12.0 已纳入 A · practice-recap

66407c75a2c01f01c44b868411373646582c923d 合并态 201/201 和专项回归通过。仅 HANDOFF.md 末尾追加冲突，核实索引三方与基线后，保留协调历史和两边全部记录。下步为B 导出对照。详见[集成记录](docs/parallel/integration.md#v012-start)。

### 0.12.0 已纳入 C · trial-summary

f45cc2ba4235ec21ee361aad14aa86962e4da18b 合并态 197/197 和专项回归通过。自动合并，无冲突。下步为A 自选重练。详见[集成记录](docs/parallel/integration.md#v012-start)。

### 0.12.0 四项独立验收已过

各自归档及专项全部通过，决定按 C、A、B、D 纳入。每次用暂存树单独复验。中断注意 MERGE_HEAD 和临时根 merges.log，核对正在运行的脚本，勿重复执行。

### 0.12.0 审阅中

四项差异已审阅，C 独立验收通过。临时根下 check.py 和 reviews.log 记录各副本执行。继续 A、B、D 复验，尚未合并。

### 0.12.0 开工历史 · 2026-12-14

/Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study，codex/integration-v0.12，临时根 /tmp/lexi-integration-v0.12.nSG5p2，预留 41995。四窗口已停止写入，见[固定提交与接手方法](docs/parallel/integration.md#v012-start)。下一步独立审查和复验。未合并，以下为历史。

## 0.11.0 已通过本机集成验收 · 2026-12-13

- [新版学习首页](http://127.0.0.1:41985/app) 已在本机实际访问。PID 39141，临时根 `/tmp/lexi-integration-v0.11.k5BSZq/accept.N7T92Q`，构建在 show，数据在 show-proof/database，日志在 show-proof/server.log。重启及证据见[验收报告](docs/parallel/integration.md#v011-final)。截图位于本树 data/preview-0110。不要原地重建现有服务。
- 协调分支 codex/integration-v0.11，独立目录 /Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study。功能和测试提交 67b59f24d38ed9c8938991f15c368c0fc87fec80。C、D、A、B 已依次纳入，只有两次交接文档冲突。新导出检查与分组重练已接入。盲测和合成库演练只在文档提供。
- 189/189 单测、lint、tsc、52/52 构建、API、词库与质量、模拟 AI、两轮恢复、18 套 Chrome、WKWebView 有限复验、三段升级及实际预览通过。旧升级失败及误记的 PASS 已作废。正式库与主站未变，主目录三项哈希一致。保留所有工作树、独立现场和旧版预览。Git 及数据仅在本机。
- 后续优先内容审阅和真实手机试用。四项可并行建议见 PLAN。未启用自动恢复、真实模型、主站切换或部署。下方为历史快照，恢复时以本节和最新 Git 为准。

### 自动回归历史

功能 67b59f24d38ed9c8938991f15c368c0fc87fec80 已独立跑通 189 项、52 页、通用检查、四专项、两轮恢复、三段真实升级、18 套 Chrome、144 项外壳核验。详见[独立回归](docs/parallel/integration.md#v011-regression)。回归服务已停。接下来启用另建的 show 归档与 show-proof/database，核实 41985、截图、最终文档与下一轮并行提示词。

### 联合流程初验记录

新增 0.11 双端、双账号联测。正式答题、离线拼写重练、重放、导出、文件隐私和窄屏键盘触摸已通过初验。下一步从本次提交在 accept.N7T92Q 独立导出，复跑全部检查、18 套浏览器及三段升级，另启展示副本，再收尾文档及提示词。主站与旧预览保持不变。

### 公共接入记录

桌面侧栏、首页、统计、报告、学习和账号页已衔接新能力。手机保留原导航数量。修正空队列分支的编译错误后，构建、lint、类型、189 项单测和周报、0.10 联测通过。下一步新增 0.11 联合流程并独立导出全验。证据在原临时根 accept.N7T92Q/ui2，41985 已释放。

### 升级专项记录

从 821717e 和第 7 个压缩标记恢复。已修正锁根包版本和升级假设，独立旧三版构建成功。真实 0.10 下载与排队、0.11 只读预检及重放通过初测，9→11。临时链接构建有服务端动态渲染日志，下一步接入公共页面、增加联合浏览器流程、在完整副本复测并检查日志。详见[升级专项](docs/parallel/integration.md#v011-transition)。保留原服务、主目录与所有树。

### 以下为上次 WIP 快照

- 复用 /Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study，分支 codex/integration-v0.11，临时根 /tmp/lexi-integration-v0.11.k5BSZq。详见[当前证据与接手次序](docs/parallel/integration.md#v011-wip)。下方均为历史记录。
- 已按 C 1f3b6cd、D c9236a5、A db8ecdd、B 327547c 合并。初版公共接入 a632fbc 提交时漏更新报告和交接，本次补记。189 项、52 页、通用命令、两次合成库恢复、当时 17 套浏览器、前两段升级通过。**0.10→0.11 两次均失败**，忽略 results 中错误的重试通过行。新脚本第 93 行沿用 0.9 无第二句的假设。旧脚本保持原样。
- 轮数本地估计达到预警，先保存再等客户端确认压缩。恢复时核对工作树、分支、提交、报告、临时库及监听服务。修新升级断言和锁文件根包版本，补齐公共入口、跨模块联测，按指定 SHA 重新导出并复跑。不要重新执行会删除证据的旧临时编排脚本。
- 41985 已停，尚无新版预览或交付截图。保留旧版与主目录原三项。最终还需验证预览与截图、更新文档、编写下轮提示词。未触碰正式数据、切换主站、合 main、推送或发布。

## 历史阶段记录

## 0.11.0 集成协调 · 四项任务已纳入

- C content-trial 已以 1f3b6cd 纳入，D restore-drill 已以 c9236a5 纳入，A spelling-review 已以 db8ecdd 纳入。B export-check 的交接冲突已解决，当前合并态四项功能文件均在暂存区。
- 合并态回归通过：单测 189/189、lint、生产构建、TypeScript、API、词库/内容/质量/模拟 AI，以及四项专项和相关浏览器回归均通过。B 的 41982 服务已释放。
- B 只读检查保持内存处理、账号隔离和导出协议不变。下一步创建 B 合并提交，然后统一更新版本、公共入口、README、PLAN、HANDOFF 和最终回归文档。


## 0.11.0 集成协调 · B 合并态检查

- C 已以 1f3b6cd 纳入，D 已以 c9236a5 纳入，A 已以 db8ecdd 纳入。B export-check 的功能文件已经进入 no-ff/no-commit 合并，HANDOFF 冲突只涉及双方交接历史，已保留 C、D、A、B 历史和协调记录。
- 当前尚未创建 B 合并提交。下一步先补写冲突解决记录，运行合并态全量命令、B 专项和导出/离线/0.10 联合浏览器回归，再提交。
- B 的只读检查必须保持文件仅在内存、账号不匹配不展示摘要、不上传、不写入账号和不改变导出协议。


## 0.11.0 集成协调 · B 预合并检查点

- C 已以 1f3b6cd 纳入，D 已以 c9236a5 纳入，A 已以 db8ecdd 纳入，当前工作区干净。
- B export-check 的固定 HEAD 为 727ac225fb31e41c648bb61a4e99c8edad0793e5。独立 diff、168 项通用检查、专项 11/11、导出文件只读边界和浏览器回归均通过。下一步试合并 B，检查公共账号入口并运行合并态回归。


## 0.11.0 集成协调 · A 已纳入

- C 已以 1f3b6cd 纳入，D 已以 c9236a5 纳入。A spelling-review 的功能文件无冲突，当前合并态已完成独立回归。
- 合并态结果为单测 178/178、lint、生产构建、TypeScript、API、词库/内容/质量/模拟 AI、A 专项 7/7，以及 41981 上的拼写、学习计划、学习报告和 0.10 联合浏览器回归全部通过。41981 已释放。
- A 的拼写分组只读已有结果，重练不改变正式答题或排期。下一步先保存 B 预合并检查点，再试合并 B export-check。


## 0.11.0 集成协调 · A 合并态检查

- C 已以 1f3b6cd 纳入，D 已以 c9236a5 纳入。A spelling-review 的 no-ff/no-commit 合并已自动完成，功能文件没有冲突。
- 原定 A 预合并检查点因本地 Python 字符串换行错误未生成，错误后进入 no-commit 合并。此偏差已写入集成报告，当前尚未创建 A 合并提交。开发树、主目录和正式数据未修改。
- 下一步运行合并态全量命令、A 专项及拼写/计划/报告/0.10 联合浏览器回归，完成后更新记录并提交。


## 0.11.0 集成协调 · D 已纳入

- C 已纳入合并提交 1f3b6cd254629877ee8940599678212041b4f728。D restore-drill 的 HANDOFF 冲突只涉及交接文本，已保留双方历史及本协调状态。
- 合并态测试已通过：单测 171/171、lint、生产构建、TypeScript、API、词库/内容/质量/模拟 AI、D 专项 7/7、两轮全新临时库恢复和 41984 offline-export 浏览器回归。第一次恢复命令因缺少 NODE_ENV=production 被安全前置条件拒绝，未写入数据，修正环境后两轮通过。41984 已释放。
- D 的恢复演练仍仅为本机合成数据流程，不代表正式库、异地备份或灾难恢复已验证。下一步先保存 A 预合并检查点，再试合并 A。

## 0.11.0 集成协调 · D 预合并检查点

- C 已以合并提交 1f3b6cd254629877ee8940599678212041b4f728 纳入，当前正在处理 D restore-drill 的交接文档冲突。
- D 的固定 HEAD 为 f11a2f4f4333b3618d60a3dcf38226c45d42241f。独立代码审查、通用检查、专项 7/7、两轮全新合成库恢复、API 和 offline-export 浏览器回归均通过。
- 原本应先提交独立的 D 预合并检查点，因本地脚本引号错误未创建，随后 no-ff/no-commit 已进入 HANDOFF 冲突。该偏差和解决过程记录在集成报告。当前未创建 D 合并提交，待冲突解决后的合并态测试和报告更新完成后提交。
- 任务 D 的交接历史与 C 的交接历史均保留在本文后续，开发工作树和临时现场未修改。


## 0.11.0 集成协调 · C 已纳入

- 独立审查准入记录已保存，当前按 C、D、A、B 顺序集成。
- C content-trial 准确 HEAD 064dd51c65261be86cacc0577c41a6b314d0eb72 已完成无冲突试合并。合并态全量单测 164/164、lint、TypeScript、生产构建、API、词库/内容/质量/模拟 AI、专项 7/7、盲测生成与生产泄漏扫描，以及 Chrome 离线盲测和内容质量浏览器回归均通过。41983 已释放。
- C 工具只在文档提供，候选未进入站点或正式题库。当前工作区处于待创建 C 合并提交的状态，下一步会先保存 D 预合并记录，再纳入 D。


## 当前 0.11.0 窗口 C · content-trial

- 2026-12-13 已建立独立工作树 `/Users/lanmao/.codex/worktrees/content-trial/lexi-study`，分支 `codex/content-trial`，固定起点 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`，聊天 `01a26f99-9809-7522-813c-6ea263cc147a`。详细现场和阶段结果见[任务报告](docs/parallel/content-trial.md)。
- 交付离线静态盲测工具，输入为已存在的 11 对候选，不接入学习网站或账号。不得修改原始 CSV、词条编号、第二例句、正式题库或进度，不伪造人工试测和教师审核。
- 临时根为 `/tmp/lexi-content-trial.g4JAqp`，首选端口 `127.0.0.1:41983`，仅用于隔离网站验收，现已停止。临时数据库位于该根的 database 子目录。离线 HTML 不使用服务或数据库。
- 初始化阶段先保存任务报告和本交接，后续每个可独立验收阶段也先更新两份记录再提交。恢复时保留本 worktree 与临时根，核对未提交文件和运行进程后继续，不从主目录重做。
- **已完成本机验收并停止开发写入，等待总协调窗口独立审查。** 以下 WIP 条目是历史记录，按阶段六的功能提交、截图及状态复验。
- 初始化提交 `1db2fb7` 已完成。`npm ci --offline --no-audit --no-fund` 成功，Node 22.24.0、npm 10.9.9、Playwright 和 Chrome 可用。npm 对 ESLint 10 与旧插件 peer 范围有警告，未改依赖或锁文件。详细结果与后续验收见任务报告。

- 阶段一首轮专项失败已记录，映射与 macOS 临时路径问题已在阶段二修复。
- 阶段二 WIP。单 HTML 工具、生成脚本、说明、6 项专项单测及 Chrome 浏览器脚本已完成。内容质量检查、单测及 Chrome 159 断网浏览器专项通过。已覆盖 320/390/1280 像素、键盘触控、遮词、双选、跳过、未完成回查、揭晓、导出回读、清空及零外部请求。截图位于任务临时根 `shots/verification-current/`。操作命令见 [工具说明](docs/content-trial.md)。
- 阶段三 WIP。通用回归通过：npm test 163/163、lint、生产构建与 TypeScript、51/51 页面生成、临时 API、词库/内容/质量检查、候选泄漏扫描 280 个构建文件。本机静态成品为 49,319 字节。下一步以隔离临时库在 41983 运行 content-quality-browser.mjs，再停服务并核对现场。详细命令、SHA-256、截图和限制见 [任务报告](docs/parallel/content-trial.md)。

- 阶段四 WIP。41983 隔离站点 content-quality 浏览器回归通过，四份公开离线资源哈希一致，服务已停止。逐句对照发现 D09 原题在遮词还原后句首 Rinse 大小写有误，待修正并加强 22 次作答及导出核对。原题与候选源文件未变。

- 阶段五已修复 D09 原句大小写，支持中途确认清空。离线 Chrome 逐字核对 22 题、所有选项、理由及三次导出回读，15 张新截图均为演示模式。全套 164/164、专项 7/7、lint、类型检查和扩展扫描通过。新成品在临时根 content-trial.html。待从固定提交独立构建和复验后收尾。

- **阶段六 · 收尾。** 从功能提交 `542e5ceba758e1c8a12d701fb19d8f0faa2e4489` 导出全新副本复跑。164/164（含专项 7/7）、lint、类型检查与生产构建 51/51、临时 API 58385、三项词库与内容校验、候选隔离扫描、独立离线 Chrome 及原 content-quality 浏览器均通过。41983 与临时 API 均已停。提交后用 `git rev-parse codex/content-trial` 核对含交接的最终 HEAD。
- 直接打开 `/tmp/lexi-content-trial.g4JAqp/content-trial.html`。临时根的 final-logs、final-shots、final-quality-shots 分别为验收日志、15 张演示图、12 张网站回归图。使用方法和限制见[工具说明](docs/content-trial.md)。仅验 Chrome 159 键盘与模拟触控，未做真人盲测、教师审校或手机实机验收。候选仍待审，未接入站点或替换旧题。三份主目录保护文件的 SHA-256 不变。未动正式库、切站、合 main、推送或发布。
- 下一步由协调窗口独立检查固定 HEAD，按[任务报告](docs/parallel/content-trial.md)复跑，入口仅放在文档中。

最后核对日期：2026-12-13，America/Los_Angeles。本文用于新对话接手；与 `AGENTS.md`、`README.md`、`PLAN.md` 一起阅读，再核对实际代码、Git 与运行状态。

## 产品方向与重要决定

- 项目目录：`/Users/lanmao/Documents/Codex/xingchi/lexi-study`；与同级 `论文解读/` 是独立项目。
- 暂定名：**词舟 / LEXI STUDY**，最新本机验收版本 `0.10.0`。
- 原始参考网站已从归档聊天恢复：**ClingWord**。用户最初提供 `https://clingword.com/home`；历史调查确认官网为 `https://www.clingword.com/`，学习应用为 `https://next.clingword.com/home`。2026-12-13 已重新查看这两个公开页面，功能取舍见 PLAN。
- 参考方向：学习仪表盘、词书选择、语境学习、错题复习、学习统计和 AI 翻译点评；总体阶段与验收见 `PLAN.md`。
- 原先讨论的路线：先做响应式网站/PWA，Mac mini 开发和内测，后续 Android 复用同一套 API。正式公网部署环境仍待确认，原建议为云服务器。
- 当前实际技术为 Next.js 16.5.1、React 19.3.1、TypeScript、SQLite（better-sqlite3），Node.js 需 22.6 或更新版本。原规划中的 PostgreSQL、完整 PWA 和 Android 均未实现。

## 最新工作与下一步

## 0.11.0 当前协调进度 · 独立审查完成，准备按序纳入

- 四项开发聊天均为 idle，最终交接已明确停止写入，四棵开发树干净，HEAD、任务报告与各自固定提交一致，merge-base 均为完整 0.10.0 基线。准确 SHA 与任务交接见[集成报告](docs/parallel/integration.md#v011-start)。
- 已把 A、B、C、D 的最终 HEAD 用 git archive 分别导入集成临时根 independent/，再次核对归档标记 SHA。C、A、B 的独立副本全量检查、专项测试、浏览器专项及有关旧版回归均通过；D 的通用检查、恢复脚本两轮、API、offline-export 浏览器回归通过。代码审阅和日志、截图路径见集成报告新增审查阶段。尚未合入任何功能分支。
- 下一步严格按 C、D、A、B 合并。四项独立审查证据已保存；当前已保存 C 的预合并检查点但尚未试合并。每个分支分别记录检查点，试合并后运行交叉测试，保存报告和 HANDOFF 后提交。然后完成统一入口、版本、旧新升级和最终全套回归。
- 本机临时根 /tmp/lexi-integration-v0.11.k5BSZq；主目录三项未提交文件哈希仍与开工值相同。历史预览 3000、41932、41945、41965 和其他会话的 41961 均未由本窗口启停。最终预览 41985 暂未启动。

以下旧段落保留各历史阶段的现场快照。其当时待办已由本节和集成报告后续实测更新。


- **0.11.0 总协调已进入独立审查阶段。** 集成聊天 `01a26e6f-77a8-7b41-b5eb-a648272fe22c` 使用 worktree `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study`、分支 `codex/integration-v0.11`，基线 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`，临时根 `/tmp/lexi-integration-v0.11.k5BSZq`，预览端口 `41985` 暂未启用。A、B、C、D 四个开发聊天现均 idle，最终交接均明确停止写入，worktree 干净，准确 HEAD 和基线核对已写入[集成报告](docs/parallel/integration.md#v011-start)。尚未合并任务。四个任务端口当前均无监听，开发窗口报告过的 A/B 预览 PID 已退出。旧预览 `41945`、0.10.0 预览 `41965`、主目录 `3000` 及旧预览 `41932` 均保留。下一步从新的独立临时目录重跑 D 的恢复脚本，再完成四个准确提交的审查与复测。
- **当前复核缺口。** D 固定提交 `f11a2f4` 的独立恢复脚本两次、API 和 `offline-export` 浏览器回归已通过，完整通用命令组及代码审查仍待完成。D 专项现场在 `/tmp/lexi-restore-drill.j67VGk`。B 收尾报告中的预览进程目前已不在监听；此前误向 B 旧 PID 发送 SIGTERM 的事件及其未知影响仍保留在集成报告中。
- **主目录现场已复核。** main 原有两份 CSV 和一份未跟踪浏览器脚本仍在原状态，暂存区为空。三项 SHA-256 分别为 86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6、a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d 和 4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200。保留主目录以及所有任务 worktree、临时数据和服务。
### 0.11.0 窗口 D · restore-drill

- 2026-12-13（洛杉矶）在 `/Users/lanmao/.codex/worktrees/restore-drill/lexi-study` 开发，分支 `codex/restore-drill`，基线 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`。初始化 3de4f9b、52883a2，聊天、隔离和中断恢复见[任务报告](docs/parallel/restore-drill.md)。任务根 `/tmp/lexi-restore-drill.A12zNe`，只用新建临时库、合成内容及虚构账号。
- 第一步已核验文件边界。原命令在临时空库的备份通过完整性检查。直接以 Buffer 和 URI 打开 WAL 快照均报 SQLITE_CANTOPEN，已改在独立空目录只读检查主文件。专项 7/7、类型与专项 lint 通过。尚未启动 41984。下一步用同一生产构建跑双账号在线快照、后续写入、恢复、重登、重放及二次备份。
- 全流程初跑在首个合成注册请求失败，退出清理时又误把 Next 文档规定的 143 当作异常。聚合核对该轮数据库无账号、进度或操作记录，未备份及恢复。失败库 `/tmp/lexi-restore-drill.A12zNe/database/2026-12-13T15-09-56-485Z-8y7oiD` 保留，不再复用。修正短测试标识与 SIGTERM 退出判定后在全新目录重跑。
- 服务诊断过程中曾误向 export-check 的 41982 PID 94066 发送 SIGTERM，之后核对为另一 worktree 服务且 41982 现无监听。已即时告知用户，未自行重启或访问该任务数据库。这个跨任务服务中断是本轮操作失误，详见报告，待用户协调该窗口核实。后续只对本脚本记录的子进程执行停止，不按通用进程列表操作。
- 第二次全流程运行已验证正常处理 Next.js 的 143 退出码并关闭本任务进程，之后在合成词生成处失败。原因是随机测试词含数字，违反词条字符范围。该轮仅注册一个虚构账号，无进度或操作、无备份或恢复。临时路径 `/tmp/lexi-restore-drill.A12zNe/database/1b71cda1-F7Pqrr` 保留。将随机词标签限制为英文字母后新建目录重试。
- 更新演练 CLI 计时并添加[独立恢复操作手册](docs/restore-drill.md)。第二、第三次成功演练使用全新根 `/tmp/lexi-restore-drill.rVGaYb`、`/tmp/lexi-restore-drill.5ZNzIW`。源备份分别 264/273 ms，恢复后备份 265/259 ms，完整恢复核对 281/270 ms，整轮 1,188/1,182 ms。两个账号的导出进度、revision 和 SQLite 业务记录与恢复点一致；重放已处理操作未改变记录。此前成功轮的 5 ms 只作为停机与复制耗时，不计为全程时间。
- 接续时确认当前对话压缩后的本地响应估计为 2 次，远低于 80 次预警；未发现可调用的压缩接口。延续原 WIP 和 worktree，没有重新创建或覆盖临时库。
- 最终通过 `npm test` 164/164、全量 lint、51 页生产构建、Next typegen、tsc、API、词书、内容、质量、专项 7/7 和 Chrome 159 的 offline-export 浏览器回归。最终 API 测试数据库位于任务临时根并由测试清理。临时数据库和日志保留。
- 两轮本机恢复核对证明指定合成记录及 revision 对照一致。没有验证正式库、灾难恢复、异地备份、跨版本/主机迁移或公网切换。正式恢复时点和可接受数据损失仍需人工决定，不能声称完成过正式恢复。
- 最终只读扫描中，本任务 41984、41983、41985 无监听，41981 PID 691、41982 PID 95847 仍监听。该次扫描只读。曾误向 41982 PID 94066 发送 SIGTERM 的事件已披露，恢复后的服务影响仍待 export-check 窗口核实。
- **已停止开发写入，等待总协调窗口独立审查。** 补测三档布局、键盘与模拟触控注册通过，无截图。此次补交上次遗漏的四个文件，沿用上轮测试结果，41984 无监听。本任务不推送、不发布、不合主分支，保留所有临时演练材料供本机审查。
- **0.11.0 窗口 B 已完成本机验收，等待协调窗口独立审查。** [个人导出检查报告](docs/parallel/export-check.md) 记录完整提交、测试、截图和限制。本树分支 `codex/export-check`，验收提交 `0c65f108371fb7fe7a62bf362a804c414ea0bf1c`。本次交接只改两份文档，提交后停止开发写入。下文保留 0.10.0 和各阶段历史。

- **0.10.0 已完成本机独立验收。** 分支 `codex/integration-v0.10`，工作目录 `/Users/lanmao/.codex/worktrees/integration-v0.10/lexi-study`，基线 e51d8eb，功能提交 ff6d7d1。四项独立复测后按 C、A、B、D 合并，双亲为 39632ae、e34b325、4ad0967、135b258。保留开发交接，原阶段说明以最新结论为准。
- 157 项单测、lint、51 页构建、API、词库、300 语境与候选校验、模拟 AI、14 套 Chrome、两段升级和 WKWebView 有限检查通过。联合回归修复菜单快捷键误答、长词撑宽页面及离线徽标。11 道候选未替换旧题。真机、Safari、人工听感、专业审校、真实 AI 待验。
- [学习首页](http://127.0.0.1:41965/app) · [专项](http://127.0.0.1:41965/practice?scope=all) · [学习报告](http://127.0.0.1:41965/reports) · [完整报告与复验入口](docs/parallel/integration.md#v010-final)。22 棵工作树均保留，主目录三项原样，未动正式库或切换主站。后续默认并行交付提示词，优先学习巩固、数据预检、试题盲测和隔离恢复。
- 以下为各窗口历史交接。接手当前任务先核对 Git、原聊天及预览服务，按 docs/RECOVERY.md 复用本树。

### 0.10.0 窗口 B · study-reports

- 2026-12-13，已初始化并挂接 `/Users/lanmao/.codex/worktrees/study-reports/lexi-study`，分支 `codex/study-reports`，固定基线 `e51d8eb`。开工分支和空工作区已核实，临时根 `/tmp/lexi-study-reports.j1mIld`，预留 127.0.0.1:41962。无正式数据操作。[本窗口任务报告](docs/parallel/study-reports.md) 记录进度、范围、验证与恢复。下一步离线安装并开发只读日、周报告，尚未运行测试。

- 阶段一完成，初始化 cfe4b11 后离线安装，新增只读聚合与建议。周一到周日，未结束周比较相同天数。9 项专项在洛杉矶、上海和 UTC 均通过，专项 lint 通过，首次 tsc 缺基线 Next 类型，先 typegen 后复验通过。未开服务，下一步开发 /reports 与 /stats 最小入口。

- 阶段二已接入学习报告与统计页入口，聚合提交 e4cbf31。139/139、lint、类型检查、生产构建 50/50、临时 API 55189、两套词库检查通过。公共面包屑待协调窗口识别 /reports。下一步在 41962 做浏览器与数据一致性验收。

- WIP，页面提交 5010804。41962 已运行，首轮浏览器专项因测试选择器同时命中两个折叠项而停止。下一步精确定位、核对进度和待传队列再复测。

- 阶段三已修正测试定位，Chrome 159 两轮通过 320/390/1280、键盘触屏、跨年与归档恢复、换号。浏览和打开五类链接前后进度完全一致（revision 23），断网实答一题，翻周不改变队列，重连 25→26。下一步补查键盘日期输入与多页访问边界。

- 阶段四 WIP，专项脚本已提交 8eeeec7。追加逐键测试复现日期字段在输入中间值时重置，正在修正，同时补查已过期后离线读取。

- 追加复现另一标签确认过期、报告重载时账号接口不可达会重新出现缓存报告。已停本树 PID 74951，准备在报告内校验现有访问标记。

- 阶段四已修复日期键盘输入与已知过期后网络异常时的报告显示，增加手机建议直达。修正测试日期初值后，Chrome 复测通过，生产构建 50/50、139/139 和 lint 通过，41962 PID 76965。下一步最终回归与收尾。

- **窗口 B 收尾 · 停止开发写入，等待协调窗口独立审查。** 最终代码和测试 `fceee4680123868cb5fefe60fbeeba9e8676f0af`，收尾号用 `git log -1 --format='%H %s'` 核对。干净副本 139/139、专项 9/9、lint、构建 50/50、API 61026 和两套词库检查通过。Chrome 159 的报告、原学习、计划、0.9 联合流程四套通过。保留 [本机预览](http://127.0.0.1:41962/reports) PID 76965，临时库、日志、截图见[报告](docs/parallel/study-reports.md)。复跑请另用副本。手机为模拟，真机和 Safari 未验。公共面包屑、首页、专项联动与版本交协调窗口。主目录三项哈希和旧预览未变，无正式库操作、合 main、发布或推送。

### 0.9.0 历史交接

- **0.9.0 已在本机独立验收，协调窗口停止开发写入。** 复用 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study` 和 `codex/integration-v0.9`。基线 eb807bf，功能提交 5a6d060，文档收尾号用 `git log -1 --oneline` 核对。详见 [完整报告](docs/parallel/integration.md#v09-final)。
- C、A、B、D 按顺序独立复验后分别合入 6c6c97e、6a32d41、05a4109、646c49b。后续增加四功能交叉测试、三册与第二句、统一入口及本机预览隔离。130/130、lint、构建 49/49、临时 API、两份词库检查、模拟 AI、9 套 Chrome 与旧版临时库升级通过。没有操作正式库或正式备份，未合 main、推送或发布。
- [本机学习首页](http://127.0.0.1:41945/app) · [职场试读](http://127.0.0.1:41945/wordbooks/starter/workplace) · [生词本](http://127.0.0.1:41945/collection) · [统计与拼写](http://127.0.0.1:41945/stats#spelling)。正式站点保持原状。下一步按 [PLAN](PLAN.md) 进行语言复核、手机与 Safari 验收、账号恢复设计。
- 旧记录按历史保留。接手先读本节和报告，检查附件、worktree、git status、分支和提交、未完操作、临时库与监听端口。已有预览在用时在副本构建。主目录 main 的两处 CSV 和未跟踪浏览器脚本保持原样。

## 四窗口原始交接（历史）

以下“待集成”是各窗口停止写入时的状态，四项现已全部纳入。

### 窗口 C · content-expansion

- 2026-12-13 窗口 C · [content-expansion](docs/parallel/content-expansion.md) 已完成本地验证，待协调窗口审阅。目录 `/Users/lanmao/.codex/worktrees/content-expansion/lexi-study`，分支 `codex/content-expansion`，基线 `eb807bf`。初始化 `7d227cd`，[100 词逐题复核](docs/content-expansion-review.md) `02c494c`，[100 条第二例句](content/second-examples.json) `e2b193d`，[职场沟通 50 词](public/wordbooks/workplace-50.csv) `0126728`。验证提交用 `git log -5 --oneline` 查询。两份旧 CSV 的字节、书号和词条 ID 不变，主目录原三文件仅比对。未操作正式库。
- 内容脚本核对 150 个目标词、250 句、回导与原书标识。与内置 8 词无重复。95/95 单测（新专项 9/9）、原双书校验、lint、类型检查、构建 37/37、临时 API、模拟 AI、原学习流程 Chrome 均通过。新浏览器专项初次选文件过早超时，等待访客状态就绪后连续三次通过 50 题预览，未提交导入。41943 已停，临时根目录 `/tmp/lexi-content-expansion.ns2tXm`。
- 下一步按[接入清单](docs/parallel/content-expansion.md#协调窗口接入清单)复核读音、11 道需补线索的原题及选项难度，再由协调窗口注册第三册、按书号和词条 ID 接入第二句。保留原双书检查的两册输入。未做专业审校、实机或新页面验收，未改 UI、版本与依赖。

### 2026-12-13 · 窗口 A 已收尾，待协调集成

- [word-audio 任务报告](docs/parallel/word-audio.md) 记录分阶段结果、复验命令与接口。目录 `/Users/lanmao/.codex/worktrees/word-audio/lexi-study` 已挂接，分支 `codex/word-audio`，固定起点 `eb807bfc03f4e55b628eebdfedbae180add282a8`。最后功能提交 `5a46e36`，文档收尾后用 `git log -8 --oneline` 查完整提交。未合入 main、推送或发布。
- 从词书详情的“单词详情”进入 [独立详情](http://127.0.0.1:41941/words/allocate?from=cet4) 和 [听音默写](http://127.0.0.1:41941/words/listen/cet4?item=1)。本机语音朗读单词和例句、重播、停止、口音与语速可选。听写地址用可见词书及位置以免暴露拼写，核对沿用 recall.ts，结果只在本轮显示。未改账号、统计、排期、同步、公共离线代码、依赖或版本。
- 专项 9/9、npm test 95/95、lint、构建 47/47、临时库 API、双词书、模拟 AI、Chrome 159 的 word-audio-browser 两轮及 study-framework-browser 通过。实际英美语音完成事件、连续点播和离页停止通过，禁用 API 提示通过。列表变化、异常及跨标签播放停止用模拟语音验证，临时账号实际导入并核对听写前后服务端进度一致。320、390、1280px 与 80 字母测试通过。人工听感、手机实机及 Safari 待验。
- 仅本任务保留独立生产预览 127.0.0.1:41941，PID 65914，数据 `/tmp/lexi-word-audio.DP5YFH/database`，日志及截图在上级临时目录。预览运行时避免原地重建。浏览器测试已结束。原 3000、3847、41932 和主目录三文件未改。无正式库操作或备份。
- 窗口 A 已停止开发写入。下一步由协调窗口独立审阅、复跑并接入学习室与收藏等入口。共享顶栏尚未识别 /words/，需把桌面面包屑“账号与同步”分为“单词详情”和“听音默写”。本分支保留 0.8.0 版本标记。

### 窗口 B · word-collection 已完成，待协调集成

- 2026-12-13（洛杉矶），[任务报告](docs/parallel/word-collection.md)。本聊天挂接 `/Users/lanmao/.codex/worktrees/word-collection/lexi-study`，`codex/word-collection` 从 `eb807bf` 开始。初始化 `bc78eb2`，数据 `eb167fa`，界面 `daaa3a7`，浏览器专项 `198843b`。后续仅整理交接，最新提交查 `git log -5 --oneline`。
- 由词书或错题本进入 /collection。可收藏、撤销、搜索、按词书与熟悉程度筛选和单词重练。按 wordId 保存独立的收藏、自评和时间，清空和取消保留时间，归档隐藏，恢复重现。游客自选带入，账号可同步、断网补传与导出。没有变更选择题统计、排期、数据库表或离线脚本。
- 专项 7/7、全套 93/93、lint、类型、生产构建 38/38、API 与词书检查通过。隔离 Chrome 159 完整专项连续通过两次，并通过原学习、离线与导出回归。实测同形词、两会话冲突、过期重登、重试去重、归档恢复、账号切换及 JSON 对照服务器。320/390/768/1024/1280px 均检查过。手机实机和 Safari 未验。
- 41942、临时 API 与测试均已停止。临时根目录 `/tmp/lexi-word-collection.rV1ssk` 保留。正式数据和原服务未动。窗口 B 收尾提交后停止写入。协调窗口下一步独立复验、合并 B 与 D 的共享分支并交叉测试，统一主导航、详情与学习室入口。未合 main、推送或发布。

### 窗口 D · study-planner

- **2026-12-13，窗口 D 已收尾，停止开发写入，待协调窗口审阅集成。** [study-planner 任务报告](docs/parallel/study-planner.md) 包含阶段记录、固定对照样例与复验方法。独立路径 `/Users/lanmao/.codex/worktrees/study-planner/lexi-study`，分支 `codex/study-planner`，基线 eb807bf，最后代码提交 8313dd9，收尾文档号用 `git log -1 --oneline` 查询。保留原 worktree。
- 首页支持新词额度、每轮复习量、顺序、可选重点排序、真实队列和到期积压，原排期和默认行为保留。语境填空默认不记录，可开启后到 /stats#spelling 查看或重练。仅接入可选 studyPlan、spelling 和 study-plan、spelling-attempt，兼容旧进度。合并 B 时保留双方标准化、队列、事务、验证和导出语义，特别检查大快照和两侧字段互不覆盖。
- 专项 17/17、npm test 103/103、lint、生产构建 37/37、独立 API、词书和本地模拟 AI 通过。临时副本顺序通过学习、PWA、离线、导出和窗口 D 五套 Chrome 159 脚本。双上下文实测题序、连续复习、拼写离线补传、统计页重练与真实下载，模拟 320/390/1280px。实机与 Safari 未验。
- 本任务 127.0.0.1:41944 及临时 API 已停止，数据、日志、截图和复测副本在 `/tmp/lexi-study-planner.W3wuqY`，只供本机测试。主目录三文件哈希、参考目录和 41932 进程保留。无正式数据库迁移或备份，未改版本、依赖、全局配置，未合 main、推送或发布。

## 0.8.0 基线交接

- **2026-12-13，0.8.0 本机验收通过。** 从 [study-framework](docs/parallel/study-framework.md) 继续，路径 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study`，分支 `codex/study-framework`。完整起点为 0.7.0 的 `58ffc82`。最后功能提交 `f0f4609`，后续文档用 `git log -8 --oneline` 核对。不要从主目录旧版本重新做一遍。
- `d8585ba` 共享学习布局、手机搜索。`d133eb8` 新增 /stats、跨书复习与目标后加练。`b765206` 两本原创词书可在线试读并主动加入。`1e4428d` 选择题完成后可做原句填空，不重复计分。`d0ea42a` 统一 0.8.0。`f0f4609` 对导入题按词条调整显示顺序，沿用原始答案编号与同步协议，SW 缓存 v4。
- 86/86 测试、lint、生产构建、临时 API、词书、模拟 AI 和四套隔离 Chrome 159 回归通过。已实测登录后加入 50 词、作答同步、编辑并另存新版本、保留原历史。旧版离线、导出和更新回归通过。没有实机、Safari、真实模型或公网验证。
- 已重新核对首版 `98821a6:PLAN.md` 和参考站。下一步优先按 [100 词初查](docs/CONTENT-REVIEW.md) 处理语言与教学审核，再做手机实测和账号恢复。主目录已有四条日常和一条校园词条的未提交修订，本轮未复制、暂存或改动。发布词书修订须先明确旧版本保留策略。
- 预览服务使用独立的临时库。主目录仍是较早的 main，主站未切换，未操作正式数据、备份、推送或发布。始终保留原 worktree 和未提交文件。

## v0.7.0 集成验收记录

- **2026-12-13，v0.7.0 本地集成完成。** 当时目录为 `/Users/lanmao/.codex/worktrees/integration-v0.7/lexi-study`，分支 `codex/integration-v0.7`。先运行 `git status -sb -uall` 和 `git log -6 --first-parent --oneline` 核对现场。详见 [集成记录](docs/parallel/integration.md)。
- 合并提交 `ad1449b` 包含离线学习 `1421c42`、账号导出 `3ef95c8`、跨页登录与下载修复 `2168439` 和 `b6609d8`，以及前序集成 `892f3a0`。新增 `cf417e8` 的内存 SQLite 回归，模拟服务器入库后连续两次丢失响应，重试后只计一次作答，导出与数据库一致。
- 专项 14/14、全套 74/74、lint、生产构建、临时库 API、基线词书和模拟 AI 均通过，自动化结果保存在 `6fed191`。隔离 Chrome 159 通过 PWA 更新、断网重开、刷新续答、双页联网补传和账号隔离。导出联测连续通过两轮，下载途中新增作答或退出都会阻止旧文件保存。
- `main` 保留在 `e40dab0`，两份未暂存 CSV 和未跟踪的 `tests/integration-browser.mjs` 的 SHA-256 均未变，主目录暂存区为空。所有原 worktree 保留。未修改或备份正式库，未切换主站、推送或发布。下一步可在手机和 Safari 上验证离线重开、系统安装与文件下载。当前只支持已准备词书的独立离线练习，JSON 仅供导出。

## v0.7.0 前序集成与分支记录

- 前序分支 `codex/integration` 保留在 `/Users/lanmao/.codex/worktrees/integration/lexi-study`，提交 `892f3a0` 已纳入正式集成。该分支的 73 项单测和单独运行的丢失响应重试测试已合为正式分支的 74 项。

- 2026-12-13 在 `codex/integration` 从 `e40dab0` 集成，主目录原改动保留。详见 [集成记录](docs/parallel/integration.md)。已分别复核并合入离线学习 `1421c42`（合并 `1efd8a9`）和账号导出 `3ef95c8`（合并 `e26f7aa`）。合并冲突保留共享队列与导出两次确认。集成初验 73/73、lint、构建、临时库 API、Chrome 断网答题和跨页下载通过。双页重连只补传一次，导出途中其他页面提交新答案会阻止旧文件。新增模拟测试复现了离线页先得知登录过期时，账号页仍会保存旧响应的问题。导出现在直接检查同一访问标记，锁定即停止。修复后专项 9/9、全集 73/73、lint、构建、API 和 Chrome 跨标签回归通过。
- 在 `2168439` 上另复现了主动退出后其他标签仍显示旧账号的问题。已让旧请求失效并立即清除界面，切换时重新核实新账号。三轮跨页退出及两套 Chrome 测试通过，新账号实际文件只有自己的进度。修复与测试保存于 `b6609d8`。
- 2026-12-12 [offline-study 独立任务](docs/parallel/offline-study.md) 已纳入集成分支。分支 `codex/offline-study`，从 e40dab0 开始，保存点用 `git log -6 --oneline` 查询。登录后在“我的词书”准备本机副本，断网重开 /app 可逐本练习、刷新续答。离线页独立于今日计划。移除保留待传答案。游客沿用本机体验，退出或已知过期锁定离线副本。
- SW v3 只预装公开离线页、两个脚本和四个图标，保持主动更新。私有内容按账号放入 localStorage，沿用原队列、判分和操作 ID。支持 Web Locks 的浏览器按账号串行补传。已修复同时重连的重复请求和练习位置单独写入失败的恢复问题。
- 离线分支及其隔离复验 `npm test` 72/72、lint、生产构建、临时库 API 和两套隔离 Chrome 159 回归通过。预览 http://127.0.0.1:3847/wordbooks ，PID 47402，临时库目录 `/tmp/lexi-offline-study.IPprM5/database`。勿与主站共用浏览器上下文。实机、Safari、系统安装与公网未验。
- 2026-12-13 账号导出在 `codex/account-export` 完成，基线 `e40dab0`，初始化 `a210ffb`，接口 `1ac56fe`，客户端保存点 `1e407f7`。登录后在账号与同步页先同步、核对零待传及账号，再下载服务器 JSON 副本。66/66 单测、lint、构建、临时库 API 和隔离浏览器实际下载通过，已只读比对文件和临时数据库。3471 已停止，3000 保留。断网与并发仅自动化模拟，手机未验。详见 [账号导出记录](docs/parallel/account-export.md)。集成窗口另用 Chrome 验证断网未下载及联网文件内容，320/390/1280px 无横向溢出。

## v0.6 历史交接

- 2026-12-12：为下一轮两窗口并行开发整理了 [双窗口任务提示词](docs/parallel/next-window-prompts.md)。新任务是 `offline-study`（准备过的词书可离线继续学习）与 `account-export`（导出当前账号学习数据 JSON），按 Service Worker/离线客户端代码与账号页面/API 分区，降低文件冲突。尚未创建窗口、worktree 或分支，也未实现功能。当前主目录已有 CSV 两处未提交修订和 `tests/integration-browser.mjs` 未跟踪文件，提示词明确要求保留且不得混入新任务。开始时须核对附件与 worktree 后从当时 main 基线创建独立 worktree；断线则用 `docs/RECOVERY.md` 接手原 worktree。当前聊天负责后续集成。
- 集成基线 `c23aace`。四个任务已在独立目录收尾，已核对聊天状态、工作区、报告和分支提交，主目录开工时干净。进度和目录见 [集成记录](docs/parallel/integration.md)。
- 协调窗口在四个分支上分别复查了单测、lint、生产构建和 API。集成版须单独回归。正式数据库无迁移，本次不修改实际学习数据，不重复备份。
- A [任务报告](docs/parallel/wordbook-editor.md)（`b20470c`）。自定义词书可编辑十个字段、校验、预览或取消。内容相同复用，变更后另存、占整本容量、进度从零开始。原书历史、错题和排期保留。草稿在内存，刷新会丢失。 合入后专项 6/6 通过。分支浏览器曾出现会话过期，需在隔离上下文复查。
- B [任务报告](docs/parallel/starter-wordbooks.md)（`0e3ead9`）。日常生活、学习与校园各 50 词，十列齐全。保留手动导入，未自动写入任何账号。 专项 5/5 和 CSV 实际导入逻辑通过，跨书 100 个目标词无重复。已做作者自审，音标、地区用法与干扰项难度仍待独立复核。
- C [任务报告](docs/parallel/ai-feedback.md)（`6b26f88`）。登录后在 `/ai-practice` 练习翻译，服务端从账号可见词条取题并校验结构化反馈。译文草稿按账号保存在当前标签页，不计入学习统计。未配置时显示提示，不返回模拟点评。 专项 9/9 通过，含结构化输出、超时重试、权限与限额。真实模型调用 0 次，单进程限额重启清零。
- D [任务报告](docs/parallel/pwa-foundation.md)（`f3a798d`）。Manifest、图标和生产环境安全上下文的 Service Worker 已集成。只缓存离线说明与四个图标，已打开的题目可断网暂存，联网补传。用户主动更新，无强制刷新。 专项 4/4 通过。离线导航仅显示提示，系统安装及手机实机待验。
- 入口和版本已统一为 `0.6.0`。我的词书链接到导入页的两份 CSV，下载后由用户选择与确认。桌面和手机新增 AI 翻译，游客直接引导登录，归档词条保留草稿并提示重新选词。未增减依赖。
- 集成后通过 `npm test`（65/65）、`npm run lint`、`npm run build`（含类型检查）、`npm run test:api`、`npm run test:wordbooks` 和 `npm run test:ai`。API 逐字节核对了两份下载及页面入口。账号、同步、备份仅用临时库，AI HTTP 仅用本地模拟服务。
- 2026-12-12 浏览器验收与文档更新：隔离的应用内浏览器打开介绍页、学习空间、词书列表和 AI 访客提示；390px 截图与 320px 窄屏测量未发现横向溢出；读取 `/manifest.webmanifest` 成功，原创词书下载页可见，两份 CSV 链接正常，日常生活 CSV 已下载到 `~/Downloads/daily-life-50.csv`。两份 CSV 经 `npm run test:wordbooks` 再次校验通过。该浏览器不提供 Service Worker API，直接访问 `/sw.js` 被浏览器阻止，因此离线回退、用户主动更新与安装仍待隔离 Chrome 复验。浏览器拒绝创建并登录启用本地记录同步的测试账号，本轮未通过其他途径尝试，登录后的同步/编辑流程未验收。`npm run lint` 通过。本轮未重跑构建，避免覆盖仍被 3462 端口本项目服务使用的 `.next`。
- 本轮开发预览 127.0.0.1:3404 已停止，使用的临时数据库保留在 `/tmp/lexi-browser-data.fYQVyO/`。当前仍有一个 3462 端口监听进程在本项目目录运行，并使用 `/private/tmp/lexi-integrated-3HkCfa/database/lexi.sqlite`；没有停止或修改它。项目工作区原有未跟踪 `tests/integration-browser.mjs` 本轮保持未改且未纳入提交。
- 下一步：使用真正隔离的桌面 Chrome 复验 Service Worker 更新与离线提示，以及用户同意的登录后流程；随后按计划复核两份原创 CSV 的教学质量并决定 AI 服务配置方案。
- 超限接替沿用 [恢复说明](docs/RECOVERY.md) 和 [分工](docs/PARALLEL.md)。本地轮数只供参考，历史上游 API 的模型不可用、轮数限制与 Git 保存状态分开排查。
- 分阶段本地提交，沿用仓库已有作者身份，不改全局 Git 配置。当前无远程，未推送、发布或配置定时备份。

## 当前功能与边界

- 已实现：介绍页、学习仪表盘、词书分类与搜索、语境选择题、结果页、错题重练、每日目标、到期复习与真实统计，电脑和手机布局。
- 已实现：注册登录退出、服务端持久化、账号隔离、跨设备同步、操作去重、已打开页面断网答题暂存及恢复补传。
- 已实现：CSV/TSV 导入、全题预览、自定义词书同步、词书详情与状态筛选、改名、CSV 导出、归档与恢复。
- 当前内置仅 8 个体验词条，另有 12 个原创词条导入模板和三本各 50 词的可在线试学、加入或下载的原创词书；没有完整考试词库。
- 待完成：原位覆盖题目、管理后台、真实 AI 质量验收、密码找回、邮箱验证、完整离线 PWA、正式公网部署。生产版支持已准备词书的离线重开与续答、主动更新和账号进度 JSON 下载，尚无 JSON 恢复功能。
- 复习是基础规则（答错 10 分钟，答对逐步 1/3/7/14/30 天），不是 FSRS。
- 字段、容量、同步规则及恢复流程详见 README，不把候选功能当作已实现。

## 当前运行状态

- 0.10.0 本机回环 41965，PID 87111。临时根 `/tmp/lexi-integration-v0.10.A6QRR5`，预览库 database，日志 preview.log，截图在集成树 data/preview-0100。保留服务时勿在本目录重建或运行改写 SW 的测试。临时文件可能被清理。

- 0.9.0 本机预览 PID 71432，主机 127.0.0.1，端口 41945。临时根 `/tmp/lexi-integration-v0.9.2kUUxn` 下的 database、preview.log、final-logs 和 final-shots 分别为预览数据、运行日志、测试日志和截图。试用数据可能被系统清理。重启参数见 [集成报告](docs/parallel/integration.md#v09-final)。不要直接重建当前服务正在使用的 .next。

- 0.8.0 本机预览 [学习首页](http://[::1]:41932/app) 和 [学习统计](http://[::1]:41932/stats)。仅监听 IPv6 回环 ::1，收尾时 PID 60490，数据 `/tmp/lexi-framework.55sfNa/preview-db`。Chrome 已验证首页进入、试学、加入、答题、统计。正式复验 41931 已停止。用 lsof 复查当前占用。预览运行中避免原地重建 .next。
- 本轮收尾仍见主目录 3000、参考版 41932 与 A 预览 41941。3847 开工时存在，收尾未监听。未对这些原服务做启停，未看到 3404 监听。手机和其他电脑不能用本机回环地址访问。

### 0.7.0 服务历史

- 2026-12-13 收尾核对，回环地址上的主目录 3000（PID 44272）、PWA 预览 3404（42195）、离线任务 3847（47402）仍由原进程监听，均未切换到本次集成版。旧预览 3462 开工时在运行，收尾时未监听，退出原因未知。本轮未向该进程发送停止或重启命令，原临时数据目录仍在。
- 正式集成测试端口 3897、52920 和前序集成的 3896 均已停止。日志和临时数据保留在 `/tmp/lexi-v070.Kd6eUh`，浏览器测试库在该目录的 `browser-db.FvyBa1/`。再次预览时请核对端口并使用独立浏览器上下文和临时库，见 [复验方法](docs/parallel/integration.md#复验方法)。
- 没有已验证的公网域名或 HTTPS 地址。手机上的 localhost 指手机自身。

## v0.5 历史验证结果

此前保存 v0.5 的开发对话于 2026-12-12 执行并通过：

- `npm test`：**41/41 通过**。
- `npm run lint`：通过。
- `npm run build`：通过，包含 TypeScript 检查与页面生成。
- `npm run test:api`：通过。使用独立临时数据库和端口，覆盖注册登录、Cookie、双会话同步、账号隔离、重传去重、校验、跨源拦截、退出、词书导入作答、改名/归档/恢复同步、页面路由和临时数据库备份。
- 代码变更通过 `git diff --check`，提交时另核对暂存文件和 Git 状态。

这些检查未包含浏览器点击/视觉验收、手机实机验收、AI 调用或公网测试。历史协作阶段另行完成了正式数据库在线备份，不能与 API 测试的临时数据库备份混为一谈。

## 启动、数据与恢复

```sh
npm install
npm run dev
```

手机局域网访问可用 `npm run dev -- --hostname 0.0.0.0`。已有服务时先确认用途，避免结束他人进程或启动冲突端口。

生产启动：`npm run build` 后运行 `npm run start -- --hostname 0.0.0.0 --port 3000`。API 验证也需要先构建，详细命令见 README。

- 数据库默认 `data/lexi.sqlite`；`LEXI_DATA_DIR` 可覆盖数据目录，`LEXI_APP_ORIGIN` 配置公开访问源。
- `.gitignore` 排除 `data/`（含数据库备份）、`.env*`、依赖和构建产物；代码 Git 提交不包含实际学习数据或密钥。
- `npm run backup` 使用 SQLite 在线备份并验证完整性，默认输出 `data/backups/`。历史备份于洛杉矶时间 **2026-12-12 18:28** 执行成功：`data/backups/lexi-2026-12-13T02-28-16.412Z.sqlite`，完整性检查通过。文件名使用 UTC；这只是本机备份，并未复制到外部磁盘或远程。
- 恢复数据库先停服务、保留整个旧数据目录，再按 README 在新目录恢复并用 `LEXI_DATA_DIR` 启动，不混用旧 WAL/SHM 文件。
- 不将密钥、密码、Cookie 或账号数据写入交接文件。

## Git 与交接维护

- 主目录分支 `main`。v0.5 功能保存点为 `98821a6`，此前初始提交为 `a0aa92c`。0.7、0.9 和 0.10 集成分别在 `codex/integration-v0.7`、`codex/integration-v0.9`、`codex/integration-v0.10`。
- 接手用 `git status --short --branch` 和 `git log -3 --oneline` 核对实际保存点，保留后续未提交修改，不使用 reset、clean 或 checkout 丢弃文件。
- 每完成一个可独立验收的小阶段、改变目标、遇到阻塞或结束工作前，更新本文的进度、真实验证结果和下一步；总体范围变化同时更新 `PLAN.md`。
- 中断后在同一项目新建对话，要求读取 `AGENTS.md`、`HANDOFF.md` 和 `PLAN.md`，核对保存点后接手；旧对话仍在写同一目录时，不要同时开始修改。

## 0.9 逐阶段保存记录

- 0.9 集成 · 初始化 integration-v0.9。已挂接 /Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study，codex/integration-v0.9，基线 eb807bf，临时根 /tmp/lexi-integration-v0.9.2kUUxn，预留 41945。待核对四窗口收尾后复验。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 独立审查四个已停止写入的开发分支。四个开发窗口确认收尾并二次核对，C 95、A 95、B 93、D 103 项单测及各自 lint、构建、API、词库、Chrome 专项均通过。进入逐项合并，重点处理 B/D 同步和大记录。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 C · content-expansion 95b6e26。已核对并保留开发交接。职场词库、100 条第二句和逐题复核记录已纳入，原两册未变，后续单独接入页面。 当前单测 95/95。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 A · word-audio 0a1a631。已核对并保留开发交接。保留 C 和 A 在 HANDOFF 同一位置新增的两段记录。详情、发音和独立听写已纳入，待与生词本和学习过程联动。 当前单测 104/104。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 B · word-collection b3b3199。已核对并保留开发交接。并列保留 B 的交接。纳入生词本、收藏和独立自评，同步操作和导出随进度走，下一步合入 D。 当前单测 111/111。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 D · study-planner 34b2cd9。已核对并保留开发交接。交接并列保留。合并 account-sync 的 8 类操作和批量带入、study-engine 三个可选字段、服务端当前时间与收藏严格校验。复核自动合并的 sync-types、sync-engine 和 database 事务。大记录按历史、收藏、拼写拆分，超长活动按日期拆并携带对应词记录。下一步交叉验证。 当前单测 128/128。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 验证旧记录、收藏、计划和拼写的混合同步。129 项通过，合并顺序 C → A → B → D。下一步接入新书、语境、统一导航与学习入口。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 接入第三册职场试读与按版本匹配的第二例句。150 词、250 个可挖空语境通过结构校验，职场试读已构建。待统一入口及浏览器验收。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 连通 0.9.0 导航、学习过程和账号入口。版本标记 0.9.0，首页、详情、学习、导航、统计与账号已连通。130 项、lint、构建及 API 通过，等待浏览器回归。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 完成首轮八套浏览器回归。首轮八套 Chrome 回归通过，SW 复原。待补从旧版生成的临时数据复验和预览。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 验证 0.8.0 临时账号原地升级及待传答题。新旧生产构建轮换复用同一临时库及 Chrome 账户通过。接下来联合检查职场题、跨端混合离线操作和预览隔离。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 验证职场试读、手机断网与桌面自评的联合流程。第九套浏览器脚本通过，下一步优化窄屏换行并让 41945 和已有 IPv4 服务独立登录。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 修正窄屏排版并隔离本机预览登录。窄屏和本机预览隔离已处理，130 项、lint、构建、隔离 API、联合流程通过。待最后复跑和归档。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成收尾。5a6d060 最终副本通过 130 项单测、lint、生产构建、临时 API、双书及三书校验、模拟 AI、9 套 Chrome 回归和新版接续旧库试验。41945 的 11 个入口通过，预览实测职场题、收藏、统计。预览截图脚本首次精确匹配标签超时，改为核对完整显示值后通过。原三项文件哈希一致，无正式数据操作。收尾前本地轮数估计 66，未触发 80 次预警。下一步见 [计划](PLAN.md)。

## 0.10.0 协调阶段记录

- **建立词舟 0.10.0 独立集成现场并固定四项审查版本**　本窗口 codex/integration-v0.10，目录 /Users/lanmao/.codex/worktrees/integration-v0.10/lexi-study，基线 e51d8eb，临时根 /tmp/lexi-integration-v0.10.A6QRR5。四项已停止开发写入，待独立审查与验收，见 docs/parallel/integration.md 末节。

- **完成四项独立审查与旧版升级复验**　A 139、B 139、C 138、D 131 项单测与独立构建、API、词库、各自 Chrome 专项通过。D 加测 WKWebView，旧版 0.8→0.9 临时库升级通过。四提交准入，待按 C A B D 合并，处理长词溢出、同步提示和跨页面联动。

## 0.10.0 窗口 C · content-quality

- 2026-12-13（洛杉矶）已初始化并挂接 `/Users/lanmao/.codex/worktrees/content-quality/lexi-study`。仅在 `codex/content-quality` 从 e51d8eb 开发。[任务报告](docs/parallel/content-quality.md) 含完整基线、原聊天、只读核对及恢复方法。临时根 `/tmp/lexi-content-quality.YLlJTB`，预留 127.0.0.1:41963，未启服务。下一步复核三册 150 词、100 条旧补句，独立保存 11 道候选与 50 条职场第二句，再做匹配、版本及浏览器验证。
- 初始化 1a6fbe9 后离线安装成功。[逐题复核表](docs/content-quality-review.md) 已对读前两册 100 题和旧 100 句，字段抽取对照 100/100，原双书与 250 句基线检查通过。下一步按 D 九题、S 两题形成待评候选，不改已发布书。
- 原两册复核 bd57ea3。已单独保存 [11 道候选](content/revision-candidates.json)，内存逐题试装均生成新书号且可挖空，未接应用。旧书号和原下载保留。待审点见复核表，下一步职场 50 词与补句。
- 候选 21894f6 后已完成三册 150 行、450 个干扰项与新旧 150 条补句自查，职场 50 条另存。临时表格检查误收候选索引，修正后逐题 150/150 与原字段一致，300 句单空检查通过。未做教师审校。下一步接入并验证运行时。
- 职场内容 d4dbaa1 已按原接口接入，保留三项匹配和测试负例。原内容相关 18/18 与两套基线命令通过。下一步专项脚本及版本、旧进度测试。
- 接入 ba9f6ac 后新脚本核过 150 词、300 句、11 候选，专项 8/8。单独 tsc 首次缺 Next 路由类型，next typegen 后复测和专项 ESLint 均通过。下一步生产构建、临时 API 及独立浏览器验收。
- 专项脚本与单测 b7f4a05。npm test 138/138、lint、原两套内容检查、新质量脚本、生产构建 49/49、tsc、临时 API（57214，已停）通过。下一步旧版兼容及隔离 Chrome 验收。
- 浏览器首轮 WIP。原 e51d8eb 和当前构建依次在 41963 对照旧账号通过，填空、W01 本地语音事件通过。原句解析的全页定位命中两处而失败，尚未验收。接下来限定详情卡后全程重跑。
- 已修复 WIP a0eb9ea 的全页定位问题，Chrome 159 首次完整通过旧账号升级、填空、W01 原句及 W01/13/50 补句真实本机语音事件、改名、CSV 下载回导和另存回落。320/390/1280px 无横向溢出。下一步补查可见触控位置和全部职场详情。
- 首次完整浏览器验收 1ad71e8 后扩测，职场 50/50 详情换句高亮及新版独立填空通过。桌面截图重复像素经调整无头 Chrome 渲染及重绘等待后消失，12 张视口截图在临时根 shots。下一步从提交导出独立副本作最终复验。
- f87554c 干净副本 138/138、lint、49 页构建、临时 API、三项内容校验、旧账号升级及 5 套 Chrome 通过。终读调整 6 处候选中文说明，修正 D36 草稿残留等，脚本和专项 8/8 复验通过。下一步精确提交复验及交接。
- 最终复验通过并交接。受测提交 `0666fddfb5df3aed13eaf21cbe5d3938c6ef64c9`，之后只补本条和[报告第 11 节](docs/parallel/content-quality.md#11--最终复验与交接)。150 词、450 个干扰项自查，300 句可挖空，11 条候选独立待审。原三书、旧 100 句及编号未变。专项合跑 9/9、全测 138/138、lint、两套旧校验、新校验、生产构建 49/49、tsc、临时 API、旧账号跨构建及五套 Chrome 全通过，职场 50/50 实点换句，4 次原生语音事件通过，未作人工听辨或教师审校。`/tmp/lexi-content-quality.YLlJTB/verified-logs` 和 `verified-shots` 保留。41963 和临时 API 已停，其他服务保持原状，未操作正式库。收尾提交后窗口 C 停止开发写入，等待总协调独立审查。

- **合入窗口 C 的 content-quality**　固定第二亲本 ae3f898626d52ce3a130846f571754f43d060809。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。首次 merge 因仓库无默认提交身份未启动，随后以单命令方式使用基线作者，不改配置。合并状态全套单测 138/138 通过，下一步合 A。

## 0.10.0 · 窗口 A · focus-practice

- 2026-12-13（洛杉矶）初始化，进行中。见 [专项练习报告](docs/parallel/focus-practice.md)。独立工作树 `/Users/lanmao/.codex/worktrees/focus-practice/lexi-study`，分支 `codex/focus-practice`，起点 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`，临时根 `/tmp/lexi-focus-practice.bu2Ta3`，预留 127.0.0.1:41961。已核对主目录原三项哈希、参考版本与独立目录干净状态。未启动服务或验证应用。接下来安装依赖并开发组题和独立练习页面，恢复时复用原目录。
- 初始化 bf54471 后完成组题与本轮判分。按词书与五种范围筛选，题量 1–100，干扰项限当前空间可见词，错答和揭晓分开重练。固定数据 8/8、专项 ESLint 通过，首次类型检查缺 Next 路由类型，typegen 后通过。未改正式记录或公共文件。下一步做 /practice 和生词本入口。
- 组题提交 cfefe2c。/practice、入口、两种题型和混合模式、重练及响应式结果已接入。本轮结果离开即清除，仅主动收藏和自评走已有控件。类型、页面 ESLint 与单测 8/8 通过。待全量构建与隔离 Chrome 验收。公共顶栏需协调窗口接入。
- 页面提交 3eaba47 通过 npm test 138/138、lint、生产构建 50/50、临时 API 55595 和两套词书校验。SW 哈希未变。待隔离浏览器验收。
- 回归记录 8c7f6e5。生产预览 127.0.0.1:41961（PID 75642）已启动。隔离 Chrome 游客两轮通过，含空集、1 词、混合、重练、320/390/1280px、实际英美语音完成事件和禁用语音后改用文字。未人工评听。下一步账号与归档专项。
- 游客脚本 868f1c8。临时账号注册、长词导入、跨书同形词、键盘、错词重练通过。首测详情路径等待条件过早，改为等准确路由后通过。专项前后 revision 均 10，/api/progress 完全一致，主动标记后仅收藏自评变化。下一步验证跨标签隔离和离页停止。
- 账号对照脚本 fb13b43 后扩充隔离专项。Chrome 跨标签归档与恢复、清除听力与结果、返回、会话撤销后重新登录、换号及新账号刷新通过。账号场景使用模拟语音检查停止时机。下一步复核和收尾。
- WIP，隔离脚本 cc82eb1 后新增括号释义去重回归。首测 8/9，发现去掉括号后空串使两项相同释义并存。下一步修正并从独立副本复测。
- 修复 WIP 94be55e 的特殊释义问题。专项 9/9 和专项 ESLint 已通过。下一步从修复提交导出临时 final 副本复跑。
- 最终功能与测试 62b06451148ea11399736f86e1f6228535acced5 的临时 final 副本，锁定安装、专项 9/9、全套 139/139、lint、构建 50/50、临时 API 61262、原两套词书校验均通过。待串行复验 Chrome。
- **2026-12-13 窗口 A 完成本地验收，交接提交后停止开发写入，等待总协调窗口独立审查。** 功能与测试固定为 `62b06451148ea11399736f86e1f6228535acced5`，后续仅交接文档，收尾号查 `git rev-parse codex/focus-practice`。完整结果及恢复方法见 [专项报告第 11 节](docs/parallel/focus-practice.md#11--最终验收与交接)。最终生产副本专项 9/9、全集 139/139、lint、构建 50/50、API 和两套词书检查通过。Chrome 6 套 7 次通过。纯专项前后整个服务端进度相同，revision 10 → 10，待传 0。实测归档、过期、换号、长词与无声转文字。真实语音完成事件通过，未人工评听或实机验收。
- [生词本](http://127.0.0.1:41961/collection) · [专项练习](http://127.0.0.1:41961/practice)。仅本机 127.0.0.1:41961，旧 PID 75642 已停，保留 PID 78645。运行目录 `/tmp/lexi-focus-practice.bu2Ta3/final`，同级 database、final-preview.log、final-logs、final-shots。旧工作树 .next 不作最终预览。请协调窗口接入导航、面包屑和版本，并复核原导入页 320px 手机模拟下 80 字母词导致页面宽 1105px，短词导入和专项视口点按已通过。主目录原三项哈希未变，未动正式数据、主站或其他工作树。

- **合入窗口 A 的 focus-practice**　固定第二亲本 aa423a3e16913abeb5dfaf55b5107eb6ef0fa010。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。合并状态全套单测 147/147 通过，下一步合 B。

- **合入窗口 B 的 study-reports**　固定第二亲本 081d933a863b87aa965c2c78fe516ec61edaa04b。统计入口与其他文件自动合并，保留报告开头的 B 交接。合并状态全套单测 156/156 通过，下一步合 D。

## 0.10.0 · 窗口 D · mobile-offline

- 2026-12-13 初始化，已挂接 `/Users/lanmao/.codex/worktrees/mobile-offline/lexi-study`，分支 codex/mobile-offline，基线 e51d8eb。见[任务报告](docs/parallel/mobile-offline.md)。临时根 `/tmp/lexi-mobile-offline.GKA8Us`，预留 127.0.0.1:41964。先复现窄屏再开发，仅使用本任务临时数据。
- 初始化 c395d94 后，基线构建通过，已实测并[记录窄屏问题](docs/mobile-acceptance.md)。740×320 断网浮层挡住移除，320px 链接高约 21px。临时服务已停止，下一步改准备与提示。
- 准备面板和 PWA 提示已落盘，按 ID 去重并把提示移出悬浮层，待生产构建和同尺寸复验。
- 同条件复测 320px 准备控件均高 46px，740×320 断网不再遮挡移除。两个组件 lint 和生产构建通过。下一步独立页、缓存版本和更新测试。
- 独立页与 SW v5 已落盘。只在临时副本执行 v4 升级测试，待复验。
- 13 项离线及 PWA 专项通过。独立 check 副本顺序通过 pwa、offline-study、offline-export，v4 → v5、延后启用、跨页草稿、双页补传、导出均通过，各脚本前后四文件哈希一致，41964 已停。下一步新增手机专项、WebKit 和最终全量验证。
- 手机专项首跑在共享 CSV 预览勾选超时。保留失败证据，使用键盘建立边界测试数据，继续验证离线页。
- 新增 Chrome 手机专项通过（mobile4）。扣住回执期间仍待传，双页反复联网只一次 POST，错误回执重试不增次数，存储失败和账号隔离通过。共享导入预览在 390px 极长连续文本下实测 scrollWidth 2889，保留原页交协调窗口。下一步 WebKit 和全量复验。
- 本机 WKWebView 独立脚本完成，访客入口、长词排版、焦点和本机模拟续答通过。未验 Safari、系统安装和实机。下一步复核状态边界及全量回归。
- 补测 v4 离线作答带入 v5、偏好与答案混合队列，仍仅使用临时副本。
- 增强回归通过。v4 真实离线外壳作答随副本及待传一起升级，v5 断网重开位置正确。偏好加作答显示共两条、答案一条。下一步最终状态复核与干净副本验证。
- 复核到偏好单独提交时的答题提示不准确，已细分文案并补断言，调整反馈定位，待复测。
- 偏好单独提交与混合队列均复测通过，反馈可见。截图前等浏览器绘制完成。待从此提交导出全新 final 副本，验证生产构建、API、四套浏览器和 WebKit。
- **窗口 D 已完成并停止开发写入，等待总协调窗口独立审查。** 最终功能与测试提交 `b617267f0a1f9b049979802301efa743c2fca97f`，含本文档的提交用 `git rev-parse codex/mobile-offline` 查询。详见[完整任务报告](docs/parallel/mobile-offline.md)和[设备验收清单](docs/mobile-acceptance.md)。生产副本在 `/tmp/lexi-mobile-offline.GKA8Us/final`，日志和截图在上级目录。临时服务 41964 与 API 63696 均已停。原主目录三项哈希和 41945 保留。
- 最终 npm test 131/131、专项 13/13、lint、构建 49/49、API、双册及三册内容校验通过。串行运行 pwa、offline-study、offline-export、mobile-offline 及本机 WKWebView 通过。旧 v4 静态外壳待传升级到 v5，七个公开资源不扩充，测试前后四文件哈希一致。未验真实手机、Safari、安装、系统字体和软键盘、实际磁盘不足。共享 CSV 极长连续文本溢出、公共同步徽标离线文案请协调窗口复核。未改正式库或版本，未合并、推送或发布。

- **合入窗口 D 的 mobile-offline**　固定第二亲本 6005bdc53707e5d441eea74e6126a1eeeec435a9。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。合并状态全套单测 157/157 通过，下一步联通各页面并复测。

- **统一 0.10.0 学习入口、手机菜单与离线状态**　合并提交按 C 39632ae、A e34b325、B 4ad0967、D 135b258 顺序保存。桌面增加专项与学习报告，手机保留五个直达入口，更多对话框提供专项、错题、报告、翻译和离线准备。首页、统计、错题、生词、词书、正式练习结果、报告均可进入相关路径。链接只传范围和书号，过期书号不会放宽到全账号。无声可转文字。离线徽标优先显示离线与待传。修复导入长词，320×650 复测同一 CSV 页面宽从 1735 回到 320。加入 test:quality，包与锁文件仅变主版本号和命令，依赖未变。157/157、lint、生产构建 51/51、API 58464、内容质量均通过。下一步跨模块联测和 0.9→0.10 升级。

- **验证 0.9.0 账号升级与两笔离线操作跨版本补传**　真实 0.9 与 0.10 构建在临时库完成升级验证，旧导出一致，2 笔待传仅计一次。下一步联合流程和最终完整回归。

- **WIP 记录手机工具菜单触发正式答题的失败用例**　新增联合测试。41972 复现手机进入正式题、键盘打开更多、按 1 再退出，4 个选项均被锁定。正式学习快捷键未过滤对话框，后续断言尚未执行。下一步隔离并重跑。

- **隔离菜单与正式答题快捷键并验证四模块联合操作**　菜单内数字和 Enter 误触已修复。四模块联合测试、320 像素长词触控导入、157 项单测、lint 和构建通过。待独立副本全量复验。

- **确认词舟 0.10.0 本机完整验收并交接独立预览**　功能 ff6d7d1 的全新导出副本 14 套 Chrome 和全部检查通过，预览 41965 已实测，四开发分支和原服务保留。最终验收号供后续任务使用，下个文档提交仅整理并行启动和接手提示词。

## 0.11.0 · 窗口 A · spelling-review

- 初始化本任务 worktree `/Users/lanmao/.codex/worktrees/spelling-review/lexi-study`，分支 `codex/spelling-review`，固定基线 `85511c9620d9dae5a38ae8c0109ec16538c33c7f`。已挂接到聊天 `01a26f99-4e13-7461-a4fc-7b54a583b8a2`。任务报告：[spelling-review](docs/parallel/spelling-review.md)。
- 临时根 `/tmp/lexi-spelling-review.GyLY5A`，数据库目录 `/tmp/lexi-spelling-review.GyLY5A/database`。预览预留 `127.0.0.1:41981`，APP 与 PWA origin 均为 `http://127.0.0.1:41981`，隔离模式 `LEXI_ISOLATED_PREVIEW=1`。开工核对端口空闲，未启动服务。
- 开工时主目录 CSV 两处修改及未跟踪 `tests/integration-browser.mjs` 哈希已只读记录在任务报告。主目录服务 3000、旧预览 41945 与参考预览 41965 均保留。
- 初始化报告与 HANDOFF 已提交 `12552914474ef038bca54baa884f5bb9812d153e`。`npm ci --offline --no-audit --no-fund` 安装 357 个锁定依赖并成功，npm 对 ESLint 10 与 Next ESLint 插件 peer dependency 有警告，锁文件未变。尚未运行测试或修改产品代码。
- 初始化与基线审计阶段已提交报告记录。原拼写进度和学习计划单测 **11/11 通过**。确认最近结果有五种，`lastRetry` 区分重练；现有一键重练取可见词中最近结果非独立拼对的词，并用 `RecallPractice initialRetry`。内置同一 ID 可跨词书出现，书筛选按各书 `wordIds` 执行。已读 Next 16.5.1 客户端边界和 CSS Modules 文档。
- 下一步在 `lib/spelling-review.ts` 和 `components/spelling-review/` 增加结果分组、词书筛选与指定题量，保留旧一键入口。所有功能、测试、临时数据和预览仅在本任务 worktree 及临时根内进行。

- **分组、题量与账号边界**　原 0.10.0 独立副本 study-planner 通过并已停。分组按可见词条最新结果，题量 1–100，默认 10。原一键、累计与开关保留，沿用 initialRetry。修正词书样例、路由类型和状态清理后专项 7/7、连同原拼写及填空 14/14、局部 ESLint 与 tsc 通过。下一步生产构建、通用检查和隔离浏览器。

- **首轮生产检查**　d2bdc49 已通过 164/164、lint、生产构建 51/51、临时 API 58291 与三套内容检查，见临时根 first-checks。待浏览器验收与最终复验。

- **原浏览器通过，新增触控检查待修复（WIP）**　三套原 Chrome 和 12 项静态资源哈希通过，新增脚本两次定位 320px 下两个重练按钮高 42px。首次截图与失败日志在临时根 browser-1、browser-2。待局部样式修正、补传与账号验证。

- **触控修复和专项浏览器通过**　7be8ae0 中的触控失败已局部修复。browser-3 专项验证关闭不记，启用 revision 22→23，9 条断网重练补传至 32，重放仍 32。四次下载、正式进度不变、切书换句、归档和换号通过，服务已停。下一步最终复验。

- **新账号空状态和复验记录**　调整为零记录也显示四组。修复分组控件漏传完整结果的类型错误，确认 11 项拼写测试通过。后台启动未保持服务，改用持续会话。新专项一度把 CET4 已记录词数写成 4，改为 3，纠正组耗尽后先选主动揭晓组再设置题量。各轮失败与重试见[任务报告](docs/parallel/spelling-review.md)。
- **窗口 A 已完成本机验收，停止开发写入，等待总协调独立审查。** 应用代码 `ff3ec33382cedae1e0d6645cbd22797136f73916`，含最终测试的提交 `2bf620c50452728f2b75cd5aa55a21b967af7f8d`，后续仅交接文档。用 `git rev-parse codex/spelling-review` 核对最终交付号。单测 164/164，专项 7/7，含原拼写与填空合跑 14/14，类型、lint、生产构建 51/51、临时 API、词库、内容与质量检查通过。Chrome 159 串行复跑四套浏览器通过，离线资源哈希 16/16 一致。关闭不记，开启后 9 条离线重练补传，revision 22→23→32，重复提交仍 32。四次下载、正式进度与排期、归档、过期和换号隔离通过。
- 保留[本机预览](http://127.0.0.1:41981/stats#spelling)，仅 127.0.0.1，PID 691，构建 ID `MHzmrBN8coE6VKAfQUpHr`，临时库在上文 database。已核对单个可见拼写区，桌面截图等重绘后复拍，见[最终报告和截图](docs/parallel/spelling-review.md#review-final)。日志在临时根 final-checks、browser-final 和 recheck。真机、Safari、WKWebView 与系统软键盘未测。主目录三项哈希未变，未操作正式数据或主站，未合并、推送或发布。收尾阶段轮数本地估计 66。协调窗口请另用副本独立复验，统一公共入口和版本。
## 0.11.0 · 窗口 B · export-check

- 2026-12-13（洛杉矶）已从完整 0.10.0 验收基线 `85511c9620d9dae5a38ae8c0109ec16538c33c7f` 建立独立工作树 `/Users/lanmao/.codex/worktrees/export-check/lexi-study`，分支 `codex/export-check`，并挂接到当前聊天。详见[个人导出检查任务报告](docs/parallel/export-check.md)。当前聊天 `01a26f99-7382-7f63-9e4a-704653d85fe8`。临时根 `/tmp/lexi-export-check.lzm1I3`，数据库目录 `database/`，首选 `127.0.0.1:41982`，尚未启动服务。
- 初始化提交 `eda90a7135fd29f1d00071f0caa9d96971c6ac74` 已保存，仅含报告与交接文档。离线安装 357 个依赖成功，锁文件不变。已核读导出 schema、原账号导出逻辑、同步状态、专项测试及 Next.js 16.5.1 App Router 指南。主目录三项未提交文件哈希与 0.10 记录一致，41965、41945 保留。
- 窗口 B 首版为 WIP，浏览器尚未验收。新增 `lib/export-check.ts`、`components/export-check/`、`app/(workspace)/account/check-export/`、`tests/export-check.test.ts`、`tests/export-check-browser.mjs`，账号页仅增加检查入口。检查器严格读取原始 JSON，文件不上传、不持久化、不写账号。专项 6/6、全量单测 163/163、相关 lint、构建 52 页、词库/内容/质量检查通过。第一次构建类型检查失败后已修复并复跑成功。下一步启动 41982 临时预览，执行 API、Chrome 及 0.10 浏览器回归。
- 首版 `4c6264f` 在临时 API 57015 通过。Chrome 首跑因 CSS Module 定位警告超时，改用角色后复跑和浏览器后退、跨标签实际退出通过。已停首轮 41982。继续验证非空待传、读到一半的会话撤销及页面缓存清理，调整窄屏选择控件，仍为 WIP。
- 复查 `9f131f9` 后加强原字段和归档计数校验，兼容旧计划及清空自评。按文件导出时间统计到期，待巩固按 mistaken，均含归档。新增只读访问标记复核、缓存隐藏和 pagehide 清理。专项 11/11、相关 lint、构建 52/52 通过。接下来适配并扩展浏览器实测，复跑完整回归。
- 页面提交 `f182e21` 扩测通过。三次真实下载，归档和学习计数正确，断网后原队列 1 笔未变，检查前后修订号 9 和完整进度一致，恢复联网后为 10。过期重登和断网答题请求的等待时机已修正，保留原断言。已停 41982，下一步从精确提交导出全新副本验证。
- **窗口 B 最终验收通过。** 从 `0c65f108371fb7fe7a62bf362a804c414ea0bf1c` 另导出 `/tmp/lexi-export-check.lzm1I3/final`。离线安装、单测 168/168（含专项 11/11）、lint、构建 52/52、临时 API、词库、内容和质量检查通过。隔离 Chrome 两轮 export-check 及 offline-export、integration-v010 通过。320、390、1280px，键盘与模拟触控通过，未验真机和 Safari。检查期间修订号、完整进度、待传和存储对照一致，无文件相关外发。仅检查不超过 10 MiB 的 UTF-8 JSON，无法确认真伪、远端最新状态和可恢复性。离线时无法即时获知远端会话撤销。
- [账号页](http://127.0.0.1:41982/account) 和[检查页](http://127.0.0.1:41982/account/check-export) 均复查 HTTP 200。仅本机 41982，PID 95847，使用临时根下 `database/`。参见 `logs/final-server.log`、`final-logs/`、`repeat-shots/` 和[报告阶段 6](docs/parallel/export-check.md)。主目录三项哈希一致，保留 41945、41965，未动正式库、主站或其他工作树。未合并、推送或发布。交接后停止开发写入，总协调窗口按最终完整 HEAD 在独立副本复验，统一处理导航、面包屑和版本。

## 0.12.0 窗口 C · trial-summary · 2026-12-14

- 初始化 WIP。仅本聊天 `01a2740f-bdc6-7aa2-8dd7-1beed84d3576` 在 `/Users/lanmao/.codex/worktrees/trial-summary/lexi-study` 的 `codex/trial-summary` 开发。从 f858dcf 新建并挂接，开工干净。临时根 `/tmp/lexi-trial-summary.Qw6c9M`，旧工具单独用 `/tmp/lexi-content-trial.oS4hmK`。预留 127.0.0.1:41993，未启服务。详见[任务报告](docs/parallel/trial-summary.md)。下一步核对导出格式，完成 11 对匿名离线汇总、专项和回归。不改正式题库、站点或真实数据。
- 阶段一已保存匿名校验和分组计数。离线安装成功，原工具已在旧工具专用根生成。合成专项 6/6、专项 ESLint、类型检查通过。演示与自选审阅严格分开，重复整份另计，未作答单列。下一步生成离线页面，验证旧工具实际导出和站点隔离。
- 阶段二完成离线模板、生成器和构建扫描。专项 8/8、文件级 ESLint 与类型检查通过。首次全页截屏有重复像素，保留初查证据。下一步用旧工具实际导出演示文件，增加三宽度分段截图与下载回读并复核。
- 阶段三已在任务根生成 [trial-summary.html](/tmp/lexi-trial-summary.Qw6c9M/trial-summary.html)。[使用说明](docs/trial-summary.md) 和浏览器测试完成。三项专项合跑 23/23。原盲测浏览器通过，新增专项修正键盘选择后通过。两份实际演示及合成夹具、下载回读、零外发和三宽度截图在 browser-50JD3A。未做真人盲测。待生产回归与站点隔离检查。
- 阶段四首次独立副本 197/197、生产 52/52 和通用检查通过。新扫描初次误报 Next 清单的任务根绝对路径，已仅排除四个字段中的精确根值，补测真实工具路径仍会被发现。复扫 1029 项和候选检查 1020 项通过，详见报告。下一步以修正提交最终复验。
- **已通过本机验收，停止开发写入。** 固定功能提交 `4d5f72e19ed39177150e7c8d5ecc7a270f7bbfb5`，此后仅交接。任务根 accepted 独立复验 197/197、构建 52/52、lint、tsc、API、词库、内容、质量、模拟 AI、专项 8+15、两类隔离扫描和三套 Chrome 全通过。41993 与临时 API 均已停，保留其他服务。成品 [trial-summary.html](/tmp/lexi-trial-summary.Qw6c9M/trial-summary.html)，演示、合成测试与 18 张截图在 browser-3CAxJQ。只用模拟触控，未验真机或真人盲测。主目录保护项不变。参见[任务报告](docs/parallel/trial-summary.md)和[生成方法](docs/trial-summary.md)。等待总协调按准确分支头独立审查。

## 0.12.0 · 窗口 A · practice-recap

- 2026-12-14（洛杉矶），WIP。专项结果自选词条与切换题型重练。独立树 `/Users/lanmao/.codex/worktrees/practice-recap/lexi-study`，codex/practice-recap 从 f858dcf5ae3f665b6edb8875230f775bf84041fb 起，已挂接。临时根 `/tmp/lexi-practice-recap.Vl7b9f`，独立 database，预留 127.0.0.1:41991，未启服务。已核对主树原三项与现场，待离线安装、阅读、基线复测及实施。接手须先确认旧窗口停写，复用本树与临时根，详见[专项报告](docs/parallel/practice-recap.md)。
- 4c2d7cb 后离线安装，原专项 9/9、52 页构建和 Chrome 通过，额外验证整轮 3 题重练。已从本窗口句柄停止基线 41991。下一步实现按 ID 取交集、重新组题及专项单测。
- e93bcd3 后完成自选重练组题和四项单测。专项合计 13/13，定向 ESLint 和 tsc 通过。按可见 ID 重新组题，混合从文字起。待接入结果页，验证离页与身份清理。
- e03d8cf 后接入自选重练。首次标签覆盖复选框，已修正并复验 320/390/1280、触控及键盘。13/13、ESLint、类型及构建通过，41991 本树 PID 54237 暂供测试，禁止在用重建。下一步补双账号、双标签和离线验证。
- WIP。ef65a8d 后新增浏览器用例，发现双击重练时第二次点击可能揭晓新题。已记录事件和失败，已停 54237。待修复和补验。
- 67c9627 的双击穿透已修复。13/13、类型、定向 ESLint、构建及断网三题型初验通过，双账号修订号 8 和 0 不变。41991 由本树 PID 55085 临时使用，下一步补非空队列、归档与换号回归。
- 42778d8 后专项浏览器通过，非空队列、双标签归档与恢复、题量不足、详情返回、刷新、退出、过期重登及换号均验证。修正归档当前词书会回到 daily 的测试预期。55085 已停，待独立复跑。
- 固定 0cf39a1262bbca9c6f92113331d3831408fafd73 的独立 final 副本安装、193/193 单测、两专项、lint、52 页构建、类型、API、三项内容和模拟 AI 已通过。待五套 Chrome 回归及现场收尾。
- **2026-12-14 窗口 A 验收通过，本节提交后停止开发写入，待协调窗口独立审查。** 功能和测试 0cf39a1262bbca9c6f92113331d3831408fafd73，后续仅交接。五套 Chrome 全通过，外壳哈希 40/40，另验 100 词、触控连点、访客和双账号进度。保留[本机预览](http://127.0.0.1:41991/practice?scope=all) PID 57662，目录 /tmp/lexi-practice-recap.Vl7b9f/final，同级 database、logs、shots。真机与 Safari 未验。原三项哈希和旧服务保持。交接 SHA 用 git rev-parse codex/practice-recap，详见[验收与接手](docs/parallel/practice-recap.md#9--窗口-a-本机验收通过待协调审查)。

## 0.12.0 · 窗口 B · export-compare

- 2026-12-14（洛杉矶）从 `f858dcf5ae3f665b6edb8875230f775bf84041fb` 新建并挂接 `/Users/lanmao/.codex/worktrees/export-compare/lexi-study`，分支 `codex/export-compare`。[阶段报告与接手](docs/parallel/export-compare.md) 记录聊天和验收范围。临时根 `/tmp/lexi-export-compare.rVxlWT`，数据在其 database 下，预留 127.0.0.1:41992，未启服务。WIP，下一步独立离线安装，核读 Next 指南与单文件检查，扩展同账号双文件只读对照，完成通用与四套浏览器实测。主树三项哈希与 0.11 记录一致。
- 初始化 4c8c66a 后离线安装 357 包并核读已安装的 Next 指南。双文件逻辑和专项已落盘，计数警告阻止对照，单文件保留原提示。修正时差夹具并生成 Next 路由类型，新增 7 项与原 11 项、专项 lint 和 tsc 通过。尚无本任务服务，界面及完整验收 WIP。
- 逻辑保存点 004335e。已接入单份与两份切换、独立重选、清除、离页失效、右减左和交换左右。组件 lint、构建 52/52 与类型检查通过。浏览器验证和通用回归 WIP，待启本机 41992。
- 界面 660a160 后原三套 Chrome 及双文件专项通过。修正测试用户名与并发状态定位，改用分段手机截图。真实学习修订号 0→5，断网待传 1 条对照前后相同，重连后 6。离页、错号、过期和迟到读取未残留摘要。首轮 41992 已核实并停止。证据在临时根 logs、try4/compare。完整通用命令和独立副本复验 WIP。
- **窗口 B 本机验收通过，停止开发写入，待协调独立审阅。** 功能 660a160，含测试 `14f8de742be465dc2728c206b29db202e3dd4a45`，收尾仅报告与交接。用 `git rev-parse codex/export-compare` 查最终提交。独立副本验证 196/196、专项 7/7、lint、52 页构建、tsc、API、词库、内容、质量、模拟 AI 与四套 Chrome 通过，16/16 外壳哈希一致。[仅本机检查页](http://127.0.0.1:41992/account/check-export) 在临时根 final 运行，PID 56795，构建 9PidyJLjWM9bckZbP-1Oh，临时库 database，日志 logs 和截图 accept/compare。进程归属、复验及限制见[报告第 5 节](docs/parallel/export-compare.md)。未验真实手机或 Safari。断网无法即时确认远端撤销。保留主树与旧服务，未合并或发布。

## 0.12.0 · 窗口 D · device-readiness

- 2026-12-14 洛杉矶，已从 f858dcf 建立并挂接 `/Users/lanmao/.codex/worktrees/device-readiness/lexi-study`，分支 codex/device-readiness。见[设备检查报告](docs/parallel/device-readiness.md)。临时根 `/tmp/lexi-device-readiness.pM4DHe`，使用 database 和 127.0.0.1:41994，尚未启动。仅初始化，WIP。下一步离线安装、核对原实现，开发只读检查并在独立归档验收。原三项哈希一致，保留原服务与全部工作树。
- b47f4b6 后独立离线安装成功。检查逻辑和专项 6/6、文件 lint 通过。首次 tsc 缺生成路由类型，next typegen 后复查通过。WIP，下一步接入原准备区，验收隔离与只读性。
- 只读规则 e4c2775 已接入原离线准备区。用本机确认、离线外壳、可用副本和待传分别提示。修复 ref 清理 lint 警告，组件 lint、tsc 和生产构建通过。WIP，下一步独立生产副本浏览器实测。
- 647d938 首两次独立 Chrome 审计在模拟缺少离线脚本时发现准备区重绘多读一次账号缓存，已把原取数上移，保持检查只接收汇总。WIP，已停子进程，详见 probe1、probe2。待新归档复验，未降低断言。
- 802e5fd 在 second 修复原读取问题。校正自动滚动、导入时机与多处未知的定位后，probe6 新专项通过，检查区间零请求和写入。断网 1 条、回执扣留 1 条、释放归零，跨页锁定及换号隐藏原账号。下一步全新归档做通用验收与六套复跑。
- 功能与测试 de223a38e0e8f8a3022007bf4fbb0311c3c01942 已在 accept 完成独立验收。195/195、专项 6/6、lint、52 页构建、tsc、API、两册与三册内容、质量和模拟 AI 通过。Chrome 六套、外壳 48/48 和原 WKWebView 有限检查通过。41994 已停，下一步补测 WKWebView 新面板和真机清单。
- 2fe250c 后 WKWebView 新面板游客展开、重查和收起补测通过。probe7 发现同文档静默移走临时副本时可显示过时数字，已增加当前账号键名一致性核对与回归断言。WIP，前轮结果保留，待从修正版全量复验。
- **D 已完成本机验收并停止开发写入，待协调独立审查。** 最终功能及测试 d87f5018005c8e5342ca59053ce66bda37fb2a45，文档提交用 git rev-parse codex/device-readiness 核对。新归档 final 独立复跑 195/195、专项 6/6、lint、构建 52/52、tsc、临时 API、wordbooks、content、quality、模拟 AI、六套 Chrome 与两次有限 WKWebView 检查均通过。13 个检查区间无副作用，含静默缺键回归。Chrome 外壳 48/48，截图 40 项已核对。41994 已停，主树原三项哈希不变。见[最终证据](docs/parallel/device-readiness.md#device-final)及[设备复验清单](docs/device-readiness.md)。真机、系统安装和 Safari 尚待实际验证。

## 0.13.0 窗口 C · review-packet · 2026-12-14

- 初始化 WIP。从 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787` 新建并挂接 `codex/review-packet`，独立树 `/Users/lanmao/.codex/worktrees/review-packet/lexi-study`，临时根 `/tmp/lexi-review-packet.hzwwNg`，预留 127.0.0.1:42033，未启服务。详见[窗口 C 报告](docs/parallel/review-packet.md)。下一步离线安装并核对原盲测汇总协议，开发只读可打印的 11 对审校清单，验证各项隔离。正式题库和站点保持原状。
- 阶段一完成汇总校验。原工具已分别生成，原专项 23/23，新专项 6/6，专项 lint 与补齐路由类型、修正索引后的 tsc 通过。待生成离线页面、验证竞态、打印和站点隔离。
- 阶段二完成单文件页面、打印样式、生成器和扫描。专项 8/8、文件级 lint、tsc 与原汇总浏览器初测通过。初始窄屏截图重复像素待复查，待新脚本全链路及生产验收。
- 阶段三用原页面实导演示与三种汇总，校验 11 对、拒绝 12 类输入、清空、离页及迟到读取，320/390/1280px 键盘及触控通过，重拍正常。三种打印各 6 页。补强跨轮缺口检查，专项 9/9，四类共 32/32。见[使用说明](docs/review-packet.md)。待独立归档通用、浏览器及隔离复验。
- **本机验收通过，停止开发写入，等待总协调审阅。** 功能与测试 `c6932ac26939c1ff3ae08030db8623dfed8f76aa`，其后仅交接。独立归档复跑 223/223（清单 9/9，四专项 32/32）、lint、构建 52/52、tsc、API、词书、内容、质量、模拟 AI、三类扫描和四套 Chrome 均通过，外壳 32 项一致。三份 A4 样张共 18 页，题号和空栏同页。仅演示和合成夹具，未做真人审校、真机、Safari 或实体打印。42033 与 58674 均已停，三份保护文件哈希不变。见[成品](/tmp/lexi-review-packet.hzwwNg/review-packet.html)、[验收、证据及完整命令](docs/parallel/review-packet.md)。保留现场，等待总协调固定本分支最终 HEAD 后独立复验。

## 0.13.0 窗口 A · collection-filter · 2026-12-14

- 开工 WIP。基线 fc1a4f9，分支 codex/collection-filter，独立树 /Users/lanmao/.codex/worktrees/collection-filter/lexi-study 已挂接。临时根 /tmp/lexi-collection-filter.gR1uUG，预留回环 42031，未启动服务。主目录三项原文件已核对哈希。见[任务报告](docs/parallel/collection-filter.md)。
- 下一步离线安装，实施生词本筛选直练，保留原专项与数据边界，逐阶段测试和提交。本窗口不改版本与共享入口。
- 完整筛选与出题逻辑已过 5/5 专项单测和两文件 ESLint，含超页、100 题上限、同形、跨标签命中变化及不可用选项。下一步接入生词本与原答题界面，整体 WIP。
- 当前页直练、三题型、计数与清理已接入。复用原 Training，重新选词保留条件和加载量。组件 ESLint 与五组 25/25 单测通过，首次 tsc 缺生成类型，Next typegen 后复查通过。仍待生产构建与浏览器及通用验收。
- 界面提交 213edc2 已通过通用九项、219/219、专项 5/5 和四份原 Chrome 脚本，逐套外壳哈希一致。first 与 baseline-ui 保存结果。42031 已停。新增浏览器专项与最终复验仍 WIP。
- 新增直练 Chrome 专项已通过，filter-1 详情返回超时后加等实际路由，filter-2 通过并保留 13 张截图。进度、三次下载和队列核对通过。WIP 补测开练后新词书参与重练又被归档的情形，随后最终复验。
- 跨标签晚加入的词书在自选重练供选项后被归档，filter-3 复现旧题未清。现补跟踪新增和恢复的在用词书。filter-4 验证 2→3→2 个选项及本轮清理，ESLint、tsc、重建通过。42031 已停，待独立导出最终复验。
- **窗口 A 本机验收完成，停止开发写入，等待总协调窗口审阅。** 功能及测试 `c925116ba148e8527d99d7f04bec14b9772f5936`。最终收尾提交用 `git rev-parse codex/collection-filter` 核实。独立归档 final/site 通过 219/219、专项 5/5、lint、52/52 页、tsc、临时 API、词库、内容、质量、模拟 AI 和原四套加新增共五套 Chrome。外壳哈希 40/40，截图 53 张。两账号进度、导出和待传队列已核对。42031 已停。无真机或 Safari 验收。临时根、失败与修正、限制及审阅步骤见[最终报告](docs/parallel/collection-filter.md#collection-filter-final)。

## 0.13.0 · 窗口 B · report-overlap

- 2026-12-14 洛杉矶，已从 fc1a4f97e0a3a66d369a71d769f63f03d7c88787 新建并挂接 /Users/lanmao/.codex/worktrees/report-overlap/lexi-study 的 codex/report-overlap。初始干净，主树三项只读校验完成。临时根 /tmp/lexi-report-overlap.xHI0Pn，独立 database，仅预留 127.0.0.1:42032，未启动。WIP，下一步离线安装并核读原周报，实现分组、只读详情和隔离回归。见[两周词条对照报告](docs/parallel/report-overlap.md)。
- 初始化 0d91bbb 后独立离线安装成功。新增两周 ID 分组与专项，原统计和周报 27/27，合跑 32/32，定向 ESLint、tsc 通过。按周报截止日查日历，归档和未知只返状态。WIP，待接入界面并实测只读、换号与完整回归。
- 逻辑提交 1e58441 后接入周报，独立三组按 4+8 分批，日期、当日及账号切换后折叠重建，详情关闭预取。组件 lint、tsc、构建 52/52 和三宽度游客 Chrome 初验通过。本树 127.0.0.1:42032 PID 97077 暂供测试。WIP，下一步补账号、导出、队列和隔离回归。
- 功能 0f54d43。浏览器初测 320px 换日遇原链接预取，收起对照区也可复现。调整测试预加载视口后六个零请求零写入区间、三宽度、换号、离线 1 条待传和完整导出对照通过。见 logs/try1.log、mobile-control.log、try2.log 与 shots/try2。WIP，待补查键盘焦点和独立全验。
- 浏览器测试 5456b8d 后补查发现键盘加载最后一批会跳过新词。已修复并验证中间批、末批及归档行焦点，定向 lint、tsc、生产构建与 Chrome 专项通过。本树 97077、99733 均已从直接句柄停止。WIP，待固定提交独立全验。
- 最终功能与测试 53cb51b0fa01bb018bb9cbd3f4bc172f5247564c 在临时根 final 独立离线安装、219/219、专项 5/5、原统计周报与计划 41/41、lint、构建 52/52、类型、API、词库、内容、质量、模拟 AI 全通过。主树三项哈希一致。42032 空闲，待五套 Chrome 最终复验。
- **窗口 B 已通过本机验收，停止开发写入，等待总协调窗口审阅。** 功能与测试 53cb51b0fa01bb018bb9cbd3f4bc172f5247564c，之后仅交接，最终提交用 git rev-parse codex/report-overlap 获取。final 的 study-reports、study-planner、integration-v010、integration-v012、report-overlap 五套 Chrome 全通过，外壳 40/40、截图 39 张、六段只读检查和同页跨时区及 508 词满容量复验均过。证据见[窗口报告](docs/parallel/report-overlap.md)、/tmp/lexi-report-overlap.xHI0Pn/logs/final 和 shots/final。已停 1323，42032 已释放，无本窗口常驻服务。原服务和主树三项均保留。触控限 Chrome 模拟，真机与 Safari 未验。

## 0.13.0 · 窗口 D · queue-observer

- 2026-12-14 洛杉矶，WIP。当前账号只读待同步分类，独立树 /Users/lanmao/.codex/worktrees/queue-observer/lexi-study，分支 codex/queue-observer，基线 fc1a4f97e0a3a66d369a71d769f63f03d7c88787。临时根 /tmp/lexi-queue-observer.dDnMpu，独立 database，回环端口 42034 未启动。[任务报告与接手](docs/parallel/queue-observer.md) 已建立。主树三项已核对，下一步离线安装、原协议核读与分阶段实现验收。
- 5ec8bf1 后离线安装与 Next 指南核读完成。8 类计数与未知分支专项 7/7、文件 lint、类型检查通过。WIP，尚未启动服务，下一步接入原摘要并验收账号隔离、回执与零副作用。
- a9a7fc1 后接入“待同步明细”。首次类型检查发现可空布尔，修正后 tsc、文件 lint、生产构建 52/52 通过。WIP，未启服务。下一步在独占归档核验断网、账号变更、迟到回执与只读区间。
- 2026-12-14 原 D 上游中断，已核实停写并复用原树、临时根与 95a26a9。未跟踪浏览器辅助函数先按 WIP 保存，语法通过，尚无测试流程。42034 空闲。下一步补全并实测，再独立归档全量验收。见[接手记录](docs/parallel/queue-observer.md)。
- 6b0f9a5 后 probe/probe1 通过 6 个只读区间与首批尺寸，实际断网一题及合成 8 条，显示 9 条 8 类。原位置保留，42034 已停。WIP，余下回执、异常与跨账号场景后再完整验收。
- 210c0e0 后 probe/probe2 双标签与暂扣回执通过，明细未知后归零。重复联网与主动重放同批记录，修订仍为 9，断网重开仍在第二题。42034 已停。WIP，接续异常场景和独立复验。
- 62a2668 后 probe/probe3 拒读、损坏、同数量静默换键与计数冲突均显示未知，15 个区间通过。WIP，下一步跨标签锁定与双账号验证。
- d2e5a69 后 probe/probe5 新专项 20 个区间通过，补齐真实断网切书及答题、跨标签锁定、过期、换号后回执与其他账号坏键隔离。42034 已停。WIP，下一步单独归档复验并写说明。
- 独立归档 ef63ae2 至 accept/site，通用 9 项及专项通过。单测 221/221、专项 7/7、构建 52/52、类型检查、lint、临时 API、内容与模拟 AI 均通过。WIP，待七套浏览器回归。
- ef63ae2 的 accept/browser 7/7 通过，新专项 20 个检查区间，外壳 112/112，42034 已停。截图复核发现“队列为空”在非空时可能引起误读，接下来明确条件语气并重新复验。
- da40225 后明确空队列提示，统一待回执时的概览与明细，大字下数量与标签并排。文件 lint 与 tsc 通过。WIP，待 final/site 重新独立验收。
- **窗口 D 本机验收完成，已停止开发写入，待协调审阅。** 功能及测试 `d740a699fd16a7a246ebf8f8dc1167c99b9c36ea`，最终文档提交用 `git rev-parse codex/queue-observer` 核对。[最终报告与证据](docs/parallel/queue-observer.md#queue-final)和[明细说明](docs/queue-observer.md)已保存。临时根下 final/site 从功能提交重新独立归档，通用九项、221/221、专项 7/7、构建 52/52、七套 Chrome、20 个只读区间、外壳 112/112 与 55 张截图校验通过。跨账号迟到回执与重复补传未污染进度。42034 已停，无正式数据变化，主树三项哈希保持一致。真机和 Safari 未测。下一步由协调窗口独立复验后决定合入。

## 0.14.0 窗口 C · example-review · 2026-12-14

- 初始化 WIP。基线 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4`，已建并挂接 `codex/example-review`，根 `/tmp/lexi-example-review.bCWSY5`，42103 空闲，未起服务。见[独立工作表报告](docs/parallel/example-review.md)。待核对三册 150 条正式关联、实现离线工作表和各项验收，保持原题及公共入口不变。
- 正式材料关联完成。逐题核对 150 题、300 句与站内匹配，拒绝重号错配，排除 11 份候选。专项 4/4、文件 lint、类型通过。待生成 HTML 与浏览器验收。
- 工作表和生成器已保存，专项 9/9，文件 lint 与类型通过。[本机 HTML](/tmp/lexi-example-review.bCWSY5/example-review.html) 已生成，下一步逐条浏览器对照、纸面检查和生产回归。
- 浏览器和 PDF 初验完成。三种宽度逐条对照和筛选通过，修正 PDF 提取的部首差异后，五种范围共 108 页均核对同页和页边距。见[使用说明](docs/example-review.md)。待独立归档生产与原工具复验。
- 独立生产归档 `e175507` 通用九项全部通过，249/249、五专项 41/41、构建 52/52、四项隔离扫描通过。仅模拟 AI，三个旧工具已各自独立生成。待按序复验五套 Chrome。
- **本机验收完成，窗口 C 停止开发写入。** 功能和测试 `e175507b1fb90709e231caf0d4a8e21a8af2a41e`，后续仅交接。独立归档五套 Chrome 串行通过，40/40 外壳哈希一致，83 张截图可解码，工作表五份 PDF 共 108 页核对通过。42103 已停，主目录三项哈希未变。[工作表](/tmp/lexi-example-review.bCWSY5/example-review.html) · [最终验收及边界](docs/parallel/example-review.md#example-review-final)。未做真人审校、真机或实体打印。待协调固定本分支 HEAD 后审阅复验。

## 0.14.0 · 窗口 A · mistake-filter · 2026-12-14

- 开工 WIP。从 9ebcbd5 新建并挂接 /Users/lanmao/.codex/worktrees/mistake-filter/lexi-study，分支 codex/mistake-filter。临时根 /tmp/lexi-mistake-filter.qAkdsJ，独立 database，127.0.0.1:42101 空闲，未启动。下一步离线安装、核读原实现，分阶段交付错题本筛选。主目录三项哈希与恢复方法见[窗口 A 报告](docs/parallel/mistake-filter.md)。
- 784ae88 后已独立安装并核读 Next 指南。按 ID 取在用错词与当前自评交集，含未标记与归档后空集。专项 5/5，相关七组 51/51、定向 lint、tsc 通过。WIP，未启服务，待接入界面和实测。
- b66977c 后已接入筛选、空结果、12 词分批、作用范围提示和账号及离页清理。定向 ESLint、tsc、52/52 页构建通过。WIP，待 Chrome 实测与通用回归。
- 界面提交 5e99724 的原五套 Chrome 均通过，ui-original 外壳 40/40、45 张图。已停本窗口 51944，专项浏览器及最终全验仍 WIP。
- d1baacf 后新增专项，probe1–3 遇无头原生菜单和重复链接定位问题，修正后 probe4 筛选、两次下载、分批焦点、三宽度及刷新返回通过。未留服务，双账号、弱网及正式与专项对照仍 WIP。
- 29adbbc 后 probe5–7 遇跨标签同步中间状态。probe8、9 分别验回执后及离线归档，均通过。五项操作逐次核对，修订 34→39。原正式与专项都取全量，专项答对不消错。已停服务。WIP，待弱网、正式答对和切号。
- 306ee2e 后补齐正式答对、离线上传、过期及双账号切换。probe10、11 修正拦截释放和游客判定，probe12 专项全程通过。断网消错 28→27，延迟补传仅增一次修订 39→40。已停服务。WIP，待优化窄屏并独立全验。
- f8bcf18 后收紧手机首屏，保留命中、总数与 44px 触控区域。probe13 完整通过，新增结果区截图，42101 已停。WIP，待固定提交独立复验。
- 功能与测试 ea615c7fc2857cc9bc2a44fcd5a5062a79c5bb10 已独立归档至临时根 final/site。通用九项、单测 245/245、专项 5/5、构建 52/52 均通过，仅模拟 AI。WIP，待同一构建六套串行 Chrome 复验。
- **窗口 A 已通过本机验收，停止开发写入，等待总协调审阅。** 功能和测试 ea615c7fc2857cc9bc2a44fcd5a5062a79c5bb10，后续仅文档，最终提交用 git rev-parse codex/mistake-filter 核对。独立归档通用九项、245/245 单测、专项 5/5、构建 52/52、六套串行 Chrome、外壳 48/48 和 59 张截图文件均已核验。正式离线答对立即消错，专项不消错。原生下拉方向键、实机和 Safari 未验。42101 已停，无遗留服务，主树三项哈希未变。详见[最终记录与复验边界](docs/parallel/mistake-filter.md#mistake-filter-final)，临时根 /tmp/lexi-mistake-filter.qAkdsJ。

## 0.14.0 · 窗口 B · due-breakdown

- 2026-12-14 洛杉矶，已从 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 新建并挂接 /Users/lanmao/.codex/worktrees/due-breakdown/lexi-study，分支 codex/due-breakdown。独立根 /tmp/lexi-due-breakdown.ljEZZH，临时库 database，127.0.0.1:42102 空闲，未启动。见[复习日历任务报告](docs/parallel/due-breakdown.md)。WIP，下一步独立离线安装、核读现有计划和日历，开发到期明细。尚未运行测试。
- 初始化 e979ae6 后分组和刷新时点专项三个时区各 6/6，原学习引擎、日历、计划合跑 31/31，定向 lint、类型通过。已独立离线安装。WIP，下一步接入统计界面，核验账号可见性与浏览器行为。
- 分组提交 605291b。日历明细、到期刷新和账号访问检查已接入，详情无预取。定向 lint、tsc、构建 52/52 和三宽度 Chrome 游客触控与键盘初验通过，已停 42102。WIP，继续双账号、断网、只读对照和整体验收。
- 页面 09e7442 后浏览器专项通过。首次过早冻结时钟导致等待超时，改为页面就绪后再暂停并两次通过。8 段零请求零写入，双标签双账号、复习 6 题和离线补传 1 题、完整进度与下载均核实。42102 已停。WIP，下一步独立归档全验。
- 代码和专项固定为 354b5aad07f0491a91f8d4aa28bef5818f006163。独立归档 final/site 的 246/246、专项 6/6、相关 39/39、lint、构建 52/52、类型、API、词库、内容、质量、本地模拟 AI 通过。见临时根 logs/final/results。WIP，下一步同一独立归档串行浏览器复验。
- **窗口 B 已完成本机验收，停止开发写入，交协调窗口独立审阅。** 最终代码与测试 354b5aad07f0491a91f8d4aa28bef5818f006163，后续仅报告和交接。用 git rev-parse codex/due-breakdown 核准交接提交。[最终报告](docs/parallel/due-breakdown.md#due-final)记录 /stats 到期明细、分组和完整证据。七套 Chrome 串行通过，外壳哈希 56/56，52 张截图。额外 508 词同刻到期、同页时区跨年通过。日志和截图在 /tmp/lexi-due-breakdown.ljEZZH 的 logs 与 shots。42102 已释放，无本窗口常驻服务。主树三项哈希一致。真机及 Safari 未验，未动正式库、合 main、推送或发布。

## 0.14.0 · D · import-overlap · 2026-12-14

从 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 在 codex/import-overlap 独立开工。见[任务报告](docs/parallel/import-overlap.md)。临时根 /tmp/lexi-import-overlap.dMWxNi，预留回环 42104。WIP，下一步安装独立依赖并核对解析、词库和导入流程。

- **D · 比对逻辑通过，页面 WIP**。开工 e14b21f 后完成纯内存对照与专项 5/5，相关合跑 30/30。裸类型检查初缺路由声明，生成后通过。下一步接页面，详见任务报告。

- **D · 导入页接入，联测 WIP**。逻辑 442097e 后已接入按需展开与清除，52 页构建和 Chrome 内容回归、键盘、触控初验通过。42104 初验在本树运行，下一步双账号与队列联测，再做完整复验。

- **D · Chrome 专项通过，通用复验 WIP**。导入页 458c3df 后专测已覆盖双账号双标签、取消迟到、归档、3 次导出及丢回执重试，修订仅增加一次。测试夹具与等待纠正详见报告，初验服务已停止。下一步窄屏摘要与完整验收。

- **D · 窄屏和在途操作复验通过**。初稿 10f77a1 后缩短计数文案，明确过期提示。补测离页迟到与挂起归档时重开对照，check5 通过。当前无任务服务，待独立归档全量复验。

- **D · 固定功能提交的独立通用验收通过**。从 e48d9ef 独立归档重建，通过 245/245、专项 5/5、52 页与全部通用检查。下一步在 final/site 执行五套串行 Chrome。

- **D · 本机终验通过，停止开发写入，待协调审阅**。功能与测试 e48d9efa53cf0e1635c4ee5a7b35ccc0164ab32a，最终提交用 git rev-parse codex/import-overlap 查询。[终验与恢复](docs/parallel/import-overlap.md)已保存。独立通用九项、245/245、专项 5/5、52 页、五套串行 Chrome 和 40 项外壳哈希核对通过，26 张截图可复查。导入重传只增加一次修订，原进度未变。临时根 /tmp/lexi-import-overlap.dMWxNi，42104 已停止，真机与 Safari 未测。下一步由协调窗口独立审阅。

## 0.15.0 C · choice-review 开工

[任务报告](docs/parallel/choice-review.md)。在 /Users/lanmao/.codex/worktrees/choice-review/lexi-study 从 ef184a1 新建独立分支 codex/choice-review，预留 42113。只新增离线选择题工具、脚本、测试和文档。下一步对齐原题与选项顺序，尚未验收。

0.15.0 C 已通过 150 题、600 个选项的行号与作答顺序核对。下一步生成独立工作表并验证打印与浏览器。

0.15.0 C 单文件初版已生成，专项 7/7。先生成 Next 类型后通过 tsc，详见任务报告。离线及生产回归进行中。

0.15.0 C 题面与答案分开打印，离线 Chrome 三档宽度和五种范围的 152 页打印样张核对通过。进入生产与原工具回归，未完成最终验收。

0.15.0 C 已完成全量检查（272/272、专项 48/48、52/52 构建 M3rcM2rve_6TpTOoL6n9h、五项工具构建与隔离扫描、6 套串行 Chrome 159 与 48 次外壳校验、18+108+152 页 A4 PDF 核验），并已补齐 [选择题审校工作表说明](docs/choice-review.md)。42113 临时服务（PID 6745）已释放，未做真人审校、实体打印、实机或 Safari。主仓库三文件 SHA-256 一致。C 已停止开发写入，等待协调独立导出复验与合并。

## 0.15.0 A · 筛选错题专项开工

2026-12-15，分支 codex/mistake-practice，基线 ef184a1，独立目录与临时库见[任务报告](docs/parallel/mistake-practice.md)。已核对主树修改和旧服务。待验证可练范围、跨标签失效和练习零写入。

A 已确认筛选全集开练和选项范围，5 项专项单测通过。下一步接入错题本与浏览器验收。

A 完成错题本页内筛选练习，270/270、lint、构建、类型、API、词书、内容、质量和模拟 AI 通过。下一步串行 Chrome 回归，仍未交付集成。

A 现有 5 套串行 Chrome 检查通过。新增专项将切换桌面布局的侧栏预取统计进请求，已分离操作窗口，待继续验证。见[任务报告](docs/parallel/mistake-practice.md)。

A 已完成本机验收并停写，错题专项按钮为“练习筛选结果”。Chrome 159 六套通过，新增脚本连过两次，含跨标签消错、归档、断网补传、重新登录与双账号。测试服务已停。脚本修正和证据见[任务报告](docs/parallel/mistake-practice.md)。待协调独立验收及合并。

## 0.15.0 · 窗口 B 周报按词书回看

2026-12-15 已从 ef184a1 建独立工作树 codex/weekly-books。[任务报告](docs/parallel/weekly-books.md)。已核对目录与保护文件，尚未改产品，下一步按周报日期及在用词书汇总，并检查只读边界。

窗口 B 已完成只读周报按书汇总及 5 项新测试。连同原周报和两周比较共 19/19 通过。下一步接入页面并验收键盘、触摸、换号与离线。

窗口 B 已接入“按词书回看”与共用列表。270/270 单测、lint、生产构建、tsc、临时 API、三项内容与模拟 AI 通过。下一步执行六套串行 Chrome 复验。

窗口 B 独立验收完成，代码见 9eed442、a575e1b，新增浏览器脚本与证据见[窗口 B 收尾记录](docs/parallel/weekly-books.md)。旧 5 套和新 weekly-books 串行通过，另重拍 320px 长词样张并复跑通过，外壳 56 次核对一致。仅按当前归属和已有日期显示，旧日视图保留，截图使用模拟窄屏。42112 已释放，停止开发写入，下一步由协调独立复验。

## 0.15.0 D · 词书详情按主题浏览 · 开工

[任务记录](docs/parallel/book-topics.md)。从 ef184a1 核对筛选和账号边界，尚未验收。

D 主题与状态交集、原序和账号边界已实现，专项 7/7，待生产及浏览器验证。

D 首轮通用与七套串行浏览器通过，已修窄屏焦点框和文字大小，待从此版复验。

D 复验通过并停写。功能 6cd46e0，272/272、52/52、通用与七套浏览器通过。42114 已释放。见[报告](docs/parallel/book-topics.md)。


## 0.16.0 C · review-ledger 开工 · 2026-12-15

从基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48` 在 `/Users/lanmao/.codex/worktrees/review-ledger/lexi-study`（分支 `codex/review-ledger`）独立开工，交付三册 150 词离线人工审校记录汇总工具。任务临时根 `/tmp/lexi-review-ledger-work.0Wb0ry`，预留独占回环端口 `127.0.0.1:42153`（空闲未启动）。已核对主仓库 `main.sha` 3/3 OK 与参考文档，见[任务报告](docs/parallel/review-ledger.md)。下一步提交开工记录、离线安装依赖并阅读 `node_modules/next/dist/docs/app/`。

## 0.16.0 C · review-ledger 本机验收通过并停写

功能与修复提交 `c1116c3`、`d9bf2cd`、`c29cbab`；[任务报告](docs/parallel/review-ledger.md)。已完成三册 150 词离线人工审校记录汇总工具，`c29cbab` 后工作树与 `site-v3`（`DE5nsFrTtWkZJpQx-Jjfx`）通过 296/296 单测、专项 7/7、lint、build、tsc 与隔离扫描（920 文件），离线 Chrome 159 `review-ledger-browser.mjs` 及 79 页 A4 打印（最小边距 13.83 mm）与其余三项工具打印核验通过。前 6 套浏览器及 `api`/`wordbooks`/`content`/`quality`/`ai` 已在 `d9bf2cd` `site` 通过，`c29cbab` 仅调整工具自身 CSS 尺寸。`42153` 已释放，**已停止开发写入**，交由协调按准确 `HEAD` 独立复验与合并。

## 0.16.0 · A · install-banner · 开工

- 2026-12-15 19:20:49 PST，任务 `install-banner`（分支 `codex/install-banner`，基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，worktree `/Users/lanmao/.codex/worktrees/install-banner/lexi-study`）。[任务报告](docs/parallel/install-banner.md)。临时根 `/tmp/lexi-install-banner.bbwU8j`，预留端口 `127.0.0.1:42151`（空闲），已核对 `main.sha` 3/3 OK。WIP，下一步提交初始记录、离线安装依赖并阅读 Next.js 指南与现有 PWA 组件/测试。

## 0.16.0 · A · install-banner · 本机验收通过并停写

- 2026-12-15 19:28:17 PST，功能与测试提交 `0e2a8f6c2ddb0da341fac8a1eef962fb37ad84ae`（最终文档提交通过 `git rev-parse codex/install-banner` 查询）。[任务报告](docs/parallel/install-banner.md)。
- 通用验收通过：`npm test` 292/292、`tests/install-banner.test.ts` 3/3、`npm run lint`、`npm run build` 52/52、`tsc --noEmit`、`test:api`（端口 49943）、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`。
- 独立归档 `/tmp/lexi-install-banner.bbwU8j/site`（`BUILD_ID` `j9RZvgxYJk24ZDaUomzYn`）在 `127.0.0.1:42151` 串行通过 `pwa`、`offline-study`、`offline-export`、`mobile-offline`、`integration-v015`、`install-banner` 6 套 Chrome 159.0.8154.60（48/48 外壳 SHA-256 核对通过，关键截图已查看）。320/390px 安装条高度均收窄为 61px（`<= 76px`），按钮 `75×44px`，零横向溢出，`/study@390` 首屏底栏上方可见 3 个选项；触控及键盘 Tab+Enter/Space 关闭后同会话跳转/刷新保持隐藏、新上下文恢复显示；离线/联网/等待更新抑制叠加。
- `42151` 服务已停止释放（`lsof` 无监听），`main.sha` 3/3 OK，**已停止开发写入**，待协调窗口独立审阅与集成。真实手机实机、Safari 与原生系统安装弹窗仍待实机验收。

## 0.16.0 B · book-mastery 开工

2026-12-15 在 `/Users/lanmao/.codex/worktrees/book-mastery/lexi-study`（分支 `codex/book-mastery`，基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48`）开工，临时根 `/tmp/lexi-book-mastery.IBEq7i`，预留 `127.0.0.1:42152`。任务记录位于 [docs/parallel/book-mastery.md](docs/parallel/book-mastery.md)。已核对工作树干净及主仓库三项只读文件 SHA-256 一致，尚未安装依赖或改动代码。下一步提交初始化记录后离线安装并阅读相关指南与现有统计模块。

窗口 B 已完成 `lib/book-mastery.ts`、`components/book-mastery/`、接入 `components/study-stats.{tsx,module.css}` 及单测/浏览器脚本初版；工作树内通用检查全通过（`npm test` 293/293、专项 `book-mastery.test.ts` 4/4、`lint`、`build` 52/52、`tsc`、`test:api`、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`）。下一步提交当前功能代码后导出至 `/tmp/lexi-book-mastery.IBEq7i/site` 并在 `127.0.0.1:42152` 执行 7 套串行 Chrome 159 验收。

窗口 B（`book-mastery`）已完成本机验收并**已停止开发写入**。功能提交 `cd33509ed07cbdf431c34cc121788d80910f0843`，最终文档提交见 `git rev-parse codex/book-mastery`。独立归档 `/tmp/lexi-book-mastery.IBEq7i/site`（构建 `z4HMlRB062ZkKG8mwSTpQ`）通过 293/293 单测（含 `tests/book-mastery.test.ts` 4/4）、`lint`、52/52 构建、`tsc`、临时 API（52909）、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`，以及 `127.0.0.1:42152` 下 7 套串行 Chrome 159（`study-framework`、`study-planner`、`due-breakdown`、`spelling-review`、`weekly-books`、`integration-v015`、`book-mastery`，56 次四外壳 SHA-256 核对一致，9 张 320/390/1280px 截图核对无溢出）。`42152` 服务已释放，主仓库 `main.sha` 3/3 OK，工作树干净。真实手机与 Safari 仍待后续实测。

## 0.16.0 · D · browser-compat · 2026-12-15

- 在 `/Users/lanmao/.codex/worktrees/browser-compat/lexi-study` 从固定基线 `851b5aed6ff184561f7f253d6b2956f8304b1f48` 初始化分支 `codex/browser-compat`，任务代号 `browser-compat`。[任务报告](docs/parallel/browser-compat.md)。
- 临时根 `/tmp/lexi-browser-compat.JqfdVi`（`LEXI_DATA_DIR=/tmp/lexi-browser-compat.JqfdVi/database`），预留独占回环端口 `127.0.0.1:42154`（尚未启动），主仓库三份受保护文件 SHA-256 核对 3/3 OK。
- WIP，下一步提交初始化记录后执行 `npm ci --offline --no-audit --no-fund`，阅读 `node_modules/next/dist/docs/app/`、`app/layout.tsx`、`app/globals.css`、`public/offline-store.js` 后实现纯 ES5 前置检测脚本与最小挂载。
- **0.16.0 · D · browser-compat 本机验收通过，已停止开发写入，等待集成协调审阅**。功能与测试固定提交 `6c27d17c7e4f0939904b324cec1975f7c7c2ca83`（最终文档提交用 `git rev-parse codex/browser-compat` 查询）。已完成纯 ES5 前置探针（`lib/browser-compat.ts`）、服务端最小组件（`components/browser-compat/`）及 `app/layout.tsx` 挂载（仅在 `{children}` 前插入 `<BrowserCompatNotice />`，未动 `metadata`、`viewport`、`PwaRegister`、`globals.css`、`public/sw.js` 或原有测试）。
- 独立归档 `/tmp/lexi-browser-compat.JqfdVi/site`（构建 `dyr47AqLEm8OFiyeVfo7V`）与工作树均通过：`browser-compat.test.ts` 8/8、`npm test` 297/297、`npm run lint`、`npm run build` 52/52、`tsc --noEmit`、`test:api`、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`；在 `127.0.0.1:42154` 串行通过 `study-framework`、`pwa`、`mobile-offline`、`device-readiness`、`integration-v015`、`browser-compat` 6 套 Chrome 159（外壳 SHA-256 前后全一致），且在未锁屏桌面（`IOConsoleLocked: false`）下未改动原脚本通过 `tests/mobile-offline-webkit.swift`。
- `42154` 临时服务已停止释放，主仓库三份受保护文件 SHA-256 校验 3/3 OK。真实边界：未在实体旧手机（如 ZTE 8012N）与真实百度内置浏览器复测，亦未测试真实 Safari 与真实 AI 模型。[完整任务报告](docs/parallel/browser-compat.md)。


## 0.17.0（公网发布准备 M1）窗口 C · public-launch-pages

- 2026-12-16 在 `/Users/lanmao/.codex/worktrees/public-launch-pages/lexi-study`（分支 `codex/public-launch-pages`，固定基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`）完成公开隐私页与 AI 公开状态开关交付并**已停止开发写入**，详见 [任务报告](docs/parallel/public-launch-pages.md)。
- 改动与新增：修改 `lib/ai/feedback.ts`、`lib/server/ai-config.ts`、`app/api/ai/feedback/route.ts`、`components/ai-practice.tsx`；新增 `app/privacy/page.tsx`、`app/privacy/privacy.module.css`、`tests/public-launch-pages.test.ts`、`tests/public-launch-pages-browser.mjs`、`docs/parallel/public-launch-pages.md`。未触碰 `components/app-shell.tsx`、`components/landing-page.tsx`、`components/account-page.tsx`、`public/sw.js`、`package.json`、`package-lock.json`、`README.md`、`PLAN.md` 或主仓库。
- 实测通过：工作树（构建 `6V1MoSjmElZ3cBHma-XDH`，53/53 页含纯静态 `○ /privacy`）通过 `npm run lint`、`npm run build`、`tsc --noEmit`、`npm test` **314/314**（含 `public-launch-pages.test.ts` 3/3）、`test:api`（端口 `63623`）、`test:wordbooks`、`test:content`、`test:quality`、`test:ai`（本地模拟），以及 `127.0.0.1:42183` 上 Chrome `159.0.8154.60` `tests/public-launch-pages-browser.mjs`（覆盖 `/privacy` 匿名 200/零 `/api/*`/320-390-1280 零溢出/`>=44px`/Tab 焦点环与返回跳转，以及 `coming-soon` / `hidden` 状态卡片、无报错表单与 `POST 503 AI_COMING_SOON` / `AI_DISABLED` 且 `0` 次模型调用）。
- 临时根 `/tmp/lexi-public-launch-pages.RmyEDz`（日志 `logs/`、截图 `shots/`、临时库 `database/`），`42183` 已停止并确认无监听。局限：`LEXI_SUPPORT_CONTACT` 在纯静态 `/privacy` 构建期求值；未接入公共导航/页脚、未测真实外部模型与真机/Safari。

## 0.17.0 · A · public-auth-ops · 本机验收通过并停写 · 2026-12-16

- 在 `/Users/lanmao/.codex/worktrees/public-auth-ops/lexi-study`（分支 `codex/public-auth-ops`，基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`）完成公网发布准备 M1（`public-auth-ops`），提交号见 `git rev-parse codex/public-auth-ops`，任务报告见 [docs/parallel/public-auth-ops.md](docs/parallel/public-auth-ops.md)。
- 已交付：登录后在线修改密码（`POST /api/account` `action: "change-password"`、`pw:` 15 分钟限流、单事务更新密码并吊销全部既有会话后重签当前会话、`changePassword` 客户端封装及 `/account` 已登录“修改密码”面板）、可选邀请码开关（`lib/server/public-auth.ts` 解析 `LEXI_INVITE_CODES` 并常量时间 SHA-256 比对、`GET /api/account` 附带可选 `publicConfig: { inviteRequired }`、仅启用时显示注册邀请码框）、`DELETE /api/account` HTTPS `secure` Cookie 清理一致性，以及服务端管理员重置密码 CLI（`scripts/reset-password.mts` + `lib/server/public-auth.ts`，支持 `--generate`/`--password-stdin`、禁止明文 `--password`、`{ fileMustExist: true }`、单事务改密清会话与限流并保留 `progress`/`operations`）。
- 实跑全量验证通过：`npm run build`（52/52）、`tsc --noEmit`、`npm run lint`、`tests/public-auth-ops.test.ts`（4/4）、`npm test`（315/315）、`test:api`、`test:wordbooks`、`test:content`、`test:quality`、`test:ai`（模拟），以及 `127.0.0.1:42181`（临时根 `/tmp/lexi-public-auth-ops.vIaStI`）串行 Chrome 159.0.8154.60：`tests/public-auth-ops-browser.mjs`、`tests/offline-export-browser.mjs`、`tests/export-check-browser.mjs`、`tests/integration-v016-browser.mjs` 全部通过；另有隔离副本通过 `tests/pwa-browser.mjs`（`LEXI_V4_PUBLIC` 来自 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996` 并已清理），四外壳文件 SHA-256 未变。`42181` 已释放，已停止本工作树一切写入。

## 0.17.0 · B · public-security-edge · 本机验收通过并停写 · 2026-12-16

- 在 `/Users/lanmao/.codex/worktrees/public-security-edge/lexi-study`（分支 `codex/public-security-edge`，基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`）完成公网发布准备 M1 窗口 B，功能交付提交 `1775a7b1e72db576423709f71f0f188c36b81ed4`（最终文档提交见 `git rev-parse codex/public-security-edge`），任务报告见 [docs/parallel/public-security-edge.md](docs/parallel/public-security-edge.md)。
- 已交付：`lib/server/rate-limit.ts`（仅在显式 `LEXI_TRUST_PROXY=cloudflare|1|true` 时提取代理 IP，否则固定 `"local"`；按 `ip:` + `acct:` 双层 SQLite 固定窗口限流，支持环境变量阈值覆盖与 `LEXI_RATE_LIMIT_DISABLED=1`）、`lib/server/http.ts`（`ApiError.retryAfter`、自动写入 `Retry-After`、默认 `no-store` 与 `nosniff`）、`app/api/progress/route.ts` `POST` 限流接入、`app/api/health/route.ts`（`await connection()` + 只读 `SELECT 1`，200/503 无内部泄漏）及 `next.config.ts`（全站安全响应头与 HTTPS 条件 HSTS）。
- 实测通过（证据见 `/tmp/lexi-public-security-edge.wzfvxe/logs/`）：`tests/public-security-edge.test.ts`（6/6）、`npm test`（317/317）、`npm run lint`、`npm run build`（53/53，构建 `1mZ84FXVDjGJuHkW3nTQF`）、`tsc --noEmit`、`test:api`（端口 `64148`）、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`，以及 `127.0.0.1:42182` 下 Chrome 159.0.8154.60 五套串行脚本（`public-security-edge`、`pwa`、`offline-study`、`browser-compat`、`integration-v016`，20 份外壳 SHA-256 日志全 `OK`）。`42182` 与临时端口 `42192` 已停止，待协调窗口合并后将注册/登录/改密限流统一接入 `app/api/account/route.ts`。**已停止本工作树写入**。

## 0.17.0 M1 · D · public-ops-kit · 2026-12-16

- 在 `/Users/lanmao/.codex/worktrees/public-ops-kit/lexi-study`（分支 `codex/public-ops-kit`，基线 `90caa8033f560ad8c6d46162a70c94728f4ea1e2`）完成公网运维套件与备份校验安全轮转开发及验收，任务报告见 [docs/parallel/public-ops-kit.md](docs/parallel/public-ops-kit.md)。
- **已完成交付**：新增 `lib/server/backup-ops.ts`（严格正则 `^lexi-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z\.sqlite$`、`.sha256` 读写校验、只读多维核验 `verifyBackupFile`、安全轮转 `pruneOldBackups`）、增强 `scripts/backup.mts`（保持默认调用零 sidecar 100% 兼容 `verify-restore-drill.mts`，显式 `--checksum` / `LEXI_BACKUP_CHECKSUM=1` 与 `--keep` / `LEXI_BACKUP_KEEP` 按需启用）、新增 `scripts/verify-backup.mts`、Mac mini + Cloudflare Tunnel 部署模板（`deploy/.env.production.example`、`deploy/macos/*` 含可执行 `backup-and-sync.sh`）、Linux VPS 备用模板（`deploy/linux/*`）、中文运维手册 `docs/DEPLOY.md` 与专项测试 `tests/backup-ops.test.ts`。
- **实际验证**：`npm test`（318/318）、`tests/backup-ops.test.ts`（7/7）、`tests/restore-drill.test.ts`（7/7）、`bash -n deploy/macos/backup-and-sync.sh`、`plutil -lint`（2 份 plist）、`npm run lint`、`npm run build`（52/52 页面）、`tsc --noEmit`、`test:api`、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`，以及隔离恢复演练 `scripts/verify-restore-drill.mts`（`127.0.0.1:41984`，`DRILL_ROOT=/tmp/lexi-restore-drill.UKu8hT`）全部通过。临时根 `/tmp/lexi-public-ops-kit.zHEqD0`、`41984`/`42184` 端口无残留监听，`git log -2 --oneline` 可查本树最新提交。真实 Cloudflare Tunnel、`/api/health`、`scripts/reset-password.mts` 联合验证待 M1 集成后执行。**已停止本工作树一切写入**。

## 0.18.0 · 窗口 C · content-patch-preview 开工 · 2026-12-16

- 在独立工作树 `/Users/lanmao/.codex/worktrees/content-patch-preview/lexi-study`（分支 `codex/content-patch-preview`，基线 `b636391d406d3fb5dba91eb5be01177a6de7570f`）开工，交付三册 150 词离线内容补丁预览与草案工具。已完成 `npm ci --offline` 与材料哈希核对，见[任务报告](docs/parallel/content-patch-preview.md)。下一步实现 6 源文件双哈希校验、离线 HTML 工具、单测与浏览器/PDF 验证。

## 0.18.0 · 窗口 C · content-patch-preview 本机验收通过并停写

- 功能与测试提交 `b3728c53afedb09b33ab6af1e99fe29277c99f78`（最终文档提交见 `git rev-parse codex/content-patch-preview`），任务报告见 [docs/parallel/content-patch-preview.md](docs/parallel/content-patch-preview.md)，使用说明见 [docs/content-patch-preview.md](docs/content-patch-preview.md)。
- **已交付**：6 源文件校验与双 SHA-256 锚定（`ledgerMaterialsSha256` = `d115920a4e649cb9a11e40978c652ebeca9cc077cf4912fd1270fa36f9c8dc6b`，`candidateSourceSha256` = `8366c174ed9ccdf86e971fafd70c1ceeb1d18bea24d1a09c44086eed519d8d1e`，6 源总摘要 `materialsSha256` = `d1185c156049bea63ef180f706387fa69290132afb9833409303e4b485abddff`）、严格 CSP 离线单文件工具 `tools/content-patch-preview/*` 与生成器 `scripts/build-content-patch-preview.mts`（支持严格校验导入 `lexi-review-ledger-summary` v1 与可选 `lexi-trial-summary` v1、11 候选差异与 `reason` 展示、筛选检索、内存草案编辑及 `lexi-content-patch-draft` v1 JSON 导出回导与防公式注入 RFC 4180 CSV 导出、A4 纵向分页打印）。
- **完整验证**：`npm test` **343/343**（含 `tests/content-patch-preview.test.ts` **9/9**）、`npm run lint`、`npm run build`（54/54，`BUILD_ID` = `rhraGHygi8BF4q3fc972X`）、`tsc --noEmit`、`test:wordbooks`、`test:content`、`test:quality`、`test:api`、模拟 `test:ai` 全通过；7 项离线工具均在独立 `mktemp -d` 临时根生成并通过 `--check-build` 隔离扫描（1129/1138 项）；Chrome `159.0.8154.60` 离线串行通过全部 7 套浏览器脚本，其中 `content-patch-preview-browser.mjs`（证据 `/private/tmp/lexi-content-patch-preview.KT4LuA/browser-7hDY9f`）通过 320/390/1280px 布局/键盘/触控/汇总导入拒绝/筛选/JSON 与 CSV 公式转义及 A4 PDF 几何核验（76 + 7 + 2 页，最小边距 `[14.02, 14.04, 13.83, 138]` mm）。4 外壳文件 SHA-256 前后一致，工作树仅含授权文件。**已停止开发写入。**

## 0.18.0 · 窗口 A · export-restore-preview · 本机验收通过并停写

- 工作树 `/Users/lanmao/.codex/worktrees/export-restore-preview/lexi-study`，分支 `codex/export-restore-preview`，基线 `b636391d406d3fb5dba91eb5be01177a6de7570f`（最终提交见 `git rev-parse codex/export-restore-preview`）。[任务报告](docs/parallel/export-restore-preview.md)。
- **已交付**：在 `/account/check-export` 新增只读“恢复预检”模式与纯函数对比引擎，保持 `inspectExportBytes` / `inspectExportData` 与既有“检查单份”/“对照两份文件”100% 向后兼容；新增 `inspectExportWithProgress` / `inspectExportDataWithProgress`（`lib/export-check.ts`）、`buildExportRestorePreview` 等纯函数（`lib/export-restore-preview.ts`）、`RestorePreviewPanel`（`components/export-check/restore-preview.tsx`）、扩展 `ExportChecker` 与响应式样式（`export-checker.tsx`、`export-check.module.css`），覆盖仅文件/双方逐字段差异/仅当前 3 类明细、同形词按 ID 区分、已归档词书、缺失可选字段安全兼容、待同步与参考声明风险提示、分类筛选及长明细折叠/展开，并保证跨账号拦截、离开/换号/退出/过期/`pagehide`/`storage` 即清与零写操作。
- **全量验证通过**：`tests/export-restore-preview.test.ts` **4/4**、`npm test` **338/338**、`npm run lint`、`npm run build`（54/54 路由，`BUILD_ID=2hOZHiWNCt6FtFU4HJeKq`）、`tsc --noEmit`、`test:api`、`test:wordbooks`、`test:content`、`test:quality`、`test:ai`（本地模拟），以及 `127.0.0.1:42201`（临时根 `/tmp/lexi-export-restore-preview.5UoU71`）串行 Chrome `159.0.8154.60` 6 套浏览器测试（`export-restore-preview` 4/4、`export-check` 6/6、`export-compare` 5/5、`offline-export` 5/5、`queue-observer` 22/22、`integration-v017` 3/3），7 张验收截图位于 `/tmp/lexi-export-restore-preview.5UoU71/shots/`。四外壳文件 SHA-256 4/4 一致，端口 `42201` 已停止并确认释放。**已停止开发写入**。

## 0.18.0 · 窗口 B · study-shortcuts-mobile · 本机验收通过并停写 · 2026-12-16

- 在 `/Users/lanmao/.codex/worktrees/study-shortcuts-mobile/lexi-study`（分支 `codex/study-shortcuts-mobile`，基线 `b636391d406d3fb5dba91eb5be01177a6de7570f`）完成学习首页移动端首屏 CTA、9 项快捷入口默认展开及窄屏折收开关、以及 `.topbar` / `.mobile-nav` / `#study-tools` 触控与焦点环优化，功能与测试提交 `51b89e6cc715567366b673a03753f587944a2057`（最终文档提交见 `git rev-parse codex/study-shortcuts-mobile`），任务报告见 [docs/parallel/study-shortcuts-mobile.md](docs/parallel/study-shortcuts-mobile.md)。
- **已完成交付**：新增 `lib/study-shortcuts-mobile.ts` 与 `components/study-shortcuts-mobile.module.css` 并接入 `components/dashboard.tsx` 与 `components/app-shell.tsx`（仅 `@media (max-width: 820px)` / `640px` / `480px` 覆盖移动端，1280px 桌面零变化；`app/globals.css`、`package.json`、`package-lock.json`、四份外壳文件及 `sync.aiHidden`/`toolHints`/`version`/`/privacy` 页脚链接均未修改）。修复窄屏主按钮与计划按钮 `min-height: 46px` 并确保 390×844 含紧凑安装条时主按钮位于首屏；保留 9 个 `.study-shortcuts` 默认可见与选择器兼容并在 `<= 480px` 提供 `"收起次要入口"` / `"展开次要入口"` 按钮；保持 `.mobile-nav` 6 个可见 `.mobile-nav-link` 且确保顶栏、底栏与 `#study-tools` 关闭按钮/链接高度 `>= 46px`、清晰 `:focus-visible` 焦点环及 320px/24px 放大字号零溢出。
- **实际验证**：`npm run lint`、`npm run build`（54/54）、`tsc --noEmit`、`tests/study-shortcuts-mobile.test.ts`（4/4）、`npm test`（338/338）、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`、`test:api`（端口 `63782`）全通过；在 `/tmp/lexi-study-shortcuts-mobile.SG30Pu/site`（`BUILD_ID` `-6iIjgshSXYSx47wy3bhO`）`127.0.0.1:42202` 上串行通过 `study-shortcuts-mobile`、`study-framework`、`study-reports`、`mobile-offline`、`install-banner`、`integration-v010`、`integration-v012`、`integration-v014`、`integration-v015`、`integration-v016`、`integration-v017` 共 11 套 Chrome `159.0.8154.60` 脚本（88/88 外壳 SHA-256 核对 OK，8 张截图保存于 `/tmp/lexi-study-shortcuts-mobile.SG30Pu/shots/`）。端口 `42202` 已释放，**已停止开发写入**。

## 0.18.0 · D · offline-quota-guard · 本机验收通过并停写 · 2026-12-16

- 在 `/Users/lanmao/.codex/worktrees/offline-quota-guard/lexi-study`（分支 `codex/offline-quota-guard`，基线 `b636391d406d3fb5dba91eb5be01177a6de7570f`）完成本机离线存储配额提示与逐本安全清理开发及验收，功能与测试提交 `4dffdfb902ba9fa86a21b39ec78e07c77ca403f7`（最终提交见 `git rev-parse codex/offline-quota-guard`），任务报告见 [docs/parallel/offline-quota-guard.md](docs/parallel/offline-quota-guard.md)。
- **已完成交付**：新增 `lib/offline-quota-guard.ts`、`components/offline-quota-guard.tsx`、单测 `tests/offline-quota-guard.test.ts` 与浏览器专项 `tests/offline-quota-guard-browser.mjs`，更新 `components/offline-books.tsx`、`components/offline-books.module.css`。在 `snapshot(id)` 一次遍历中顺带统计当前账号词书字节（`raw.length * 2`）、待同步条数与字节、账号缓存字节及他号前缀键个数（零 `getItem`、零账号 ID/词书名泄露）；折叠入口置 `<DeviceCheck />` 之后保持 Tab 焦点顺序与 6 个 `<dd>` 零变动；仅 `confirmed` 时展示词书列表与逐本“移除副本”（`removeBook` + `window.confirm` + `lexi-offline-change`，无一键全删或自动删除，保留 `lexi-pending-v1:*`）；`Preparation` 捕获 `QuotaExceededError`/`SecurityError` 时自动高亮受限分步安全引导。
- **实际验证**：`npm test`（**340/340**）、`node --experimental-strip-types --test tests/offline-quota-guard.test.ts`（**6/6**）、`npm run lint`、`npm run build`（54/54，`BUILD_ID=jWKRthTopdzjV3s5nhDWn`）、`node node_modules/typescript/bin/tsc --noEmit`、`test:api`、`test:wordbooks`、`test:content`、`test:quality`、本地模拟 `test:ai`，以及 `127.0.0.1:42204`（`TEMP_ROOT=/tmp/lexi-offline-quota-guard.ayKiUa`）下 Chrome `159.0.8154.60` 串行通过 `offline-quota-guard`、`offline-study`、`offline-export`、`mobile-offline`、`device-readiness`、`queue-observer`、`integration-v017`；另在独立归档 `/tmp/lexi-offline-quota-guard.ayKiUa/pwa-archive`（`BUILD_ID=qV5Y6Po5WRSA2AeM73vly`，`LEXI_V4_PUBLIC=/tmp/lexi-v4-pub.K0BlGM/public`）通过 `tests/pwa-browser.mjs`。四份公开外壳 SHA-256 全程一致，端口 `42204` 已释放，未触碰主仓库或已有预览服务，**已停止开发写入**。


<a id="early-phone-checks"></a>
## 早期手机记录补录 · 2026-12-13 至 12-14

以下是原 `main` 独有的五次交接，供追溯当时的测试范围。折叠区逐次保存新增和改写后的原文。旧链接、进程号、端口和操作步骤均已过时。当前工作请从[集成记录](docs/parallel/integration.md#ci-main)开始。

- [d2a09c4](https://github.com/lanmaozdwyl/lexi-study/commit/d2a09c4a674b284f5fe66bde89a3ae46e7cd6d9d)　12 月 13 日，开发服务只监听本机回环地址，完成手机联调准备，尚未在手机上验收。

<details>
<summary>原始交接记录 · d2a09c4</summary>

~~~text
- 2026-12-13：确认 Android 实机 UI 验收可开始，但当前开发服务尚未开放局域网访问。`npm run dev --hostname 127.0.0.1 --port 3000` 对首页和 `/app` 返回 HTTP 200，监听地址为 `127.0.0.1:3000`；检查时 Mac 的局域网 IP 为 `192.168.43.108`。手机需与 Mac 在同一 Wi-Fi，先在运行开发服务的终端按 Ctrl+C，再运行 `npm run dev -- --hostname 0.0.0.0 --port 3000`，并在手机访问 `http://<Mac 当前局域网 IP>:3000`。局域网 IP 可能变化。建议先验收介绍页、学习空间、词书和导入页的显示、触控、软键盘遮挡与文件选择器；Android Chrome 实测尚未完成。
- 2026-12-13 实际检查：项目开发服务在 `127.0.0.1:3000` 运行，首页和 `/app` 均返回 HTTP 200；它只监听本机回环地址，安卓手机无法直接访问。检查时局域网 IP 为 `192.168.43.108`，地址可能变化。手机实测时需要重启为 `--hostname 0.0.0.0`，详见“最新工作与下一步”。
~~~

</details>

- [4695265](https://github.com/lanmaozdwyl/lexi-study/commit/469526557661466c4006920dcb68244b6ec96af3)　12 月 13 日，v0.6.0 临时 HTTPS 预览使用包含两份 CSV 修改的独立快照。页面和公开资源可用，访客账号查询超时一次后重试成功。

<details>
<summary>原始交接记录 · 4695265</summary>

~~~text
最后核对日期：2026-12-13，America/Los_Angeles。本文用于新对话接手；与 `AGENTS.md`、`README.md`、`PLAN.md` 一起阅读，再核对实际代码、Git 与运行状态。
- 2026-12-13：用户要求生成任何人都能打开的链接用于安卓验收。已用 Cloudflare Quick Tunnel 开通临时 HTTPS 预览，地址与停止方法见下方“当前运行状态”。可跨网络访问，无需重启 3000 服务。预览使用 v0.6.0 工作区快照（含当时两份 CSV 修改），不自动同步后续开发。排除了正式数据、`.env*` 和 Git 历史，未改动正式数据库。测试时使用访客或专用测试账号，不填写真实密码和敏感信息。
- 临时目录最初软链接依赖导致 Turbopack 无法解析 Next.js，复制本地依赖后生产构建和类型检查通过。公网首页、`/app`、`/study`、`/wordbooks/import`、Manifest、`/sw.js` 和抽查的 CSS、JS 均返回 200。访客 `GET /api/account` 一次超时，重试返回 200 和空账号。同源空表单按预期返回 400，未注册账号。二维码已在本地反解核对。下一步核对浏览器操作及 Android Chrome 的触控、软键盘与文件选择。
- 分阶段本地提交，沿用仓库已有作者身份，不改全局 Git 配置。临时公开预览未涉及 Git 推送、正式部署或定时备份配置。
- 2026-12-13 验证的临时入口为 <https://excessive-cottages-approve-roll.trycloudflare.com/>，直接学习可加 `/app`。只有本次隧道有效时可用。告知用户前须重新核对公网响应内容和本机进程，地址可能失效。Mac 需保持联网、唤醒和进程运行。Quick Tunnel 曾重连，重启通常更换域名，浏览器本地进度按域名隔离。尚无固定公网域名或自动启动配置。
- 项目开发服务仍在 `127.0.0.1:3000`，未对外转发。公开预览单独在 `/tmp/lexi-public-preview.9B1Uid` 运行 `next start`，监听 `127.0.0.1:3404`。预览进程实际打开 `/tmp/lexi-public-data.b9CCpo/lexi.sqlite`，仅供临时测试。`LEXI_APP_ORIGIN` 对应隧道 HTTPS 源（不带末尾斜线）。勿将正式 data 目录用于临时预览。
- 停止时先核对进程的命令、目录和端口，先停本次 cloudflared 再停 3404 预览，不动 3000。检查时 cloudflared PID 为 91106，Next.js PID 为 91211，PID 可能复用。若需重开，在确认端口归属后从预览目录用 `./cloudflared tunnel --url http://127.0.0.1:3404 --no-autoupdate` 取得新域名，配套更新独立预览的 `LEXI_APP_ORIGIN` 和二维码并复验。临时目录可能被系统清理。
~~~

</details>

- [6821e2f](https://github.com/lanmaozdwyl/lexi-study/commit/6821e2ff5eea70f726e458836ec154a912b231f9)　12 月 14 日，ZTE 8012N 的百度浏览器 12.3.0.11 使用 Chromium 76。独立版 0.13.0 在判题、换题和账号表单上未通过。临时兼容对照仍有重练跳转问题，设备记录见 b3b0897。

<details>
<summary>原始交接记录 · 6821e2f</summary>

~~~text
最后核对日期：2026-12-14，America/Los_Angeles。本文用于新对话接手；与 `AGENTS.md`、`README.md`、`PLAN.md` 一起阅读，再核对实际代码、Git 与运行状态。
- 2026-12-14 · **百度真机验收未通过**。本次测试的是独立集成版 0.13.0（基线 `9ebcbd5`），没有将集成代码合入当前 0.6.0 主目录。使用用户指定的百度 12.3.0.11 内置浏览器，ZTE 8012N、Android 10，报告 Chromium 76。介绍和词书可读，键盘和文件选择器可打开。原版直接打开学习页约 36 秒仍不出题，账号页不出表单，词书试学不能判题或换题。定位到脚本语法错误及请求所需浏览器能力缺失。临时兼容对照部分能操作，重练跳转仍报错。未改正式库、未发布，已清理测试访客作答和对应离线缓存，撤销测试服务与 USB 转发。3000 和 42035 原服务保留，旧 3404 预览当前未监听。
- [完整复现、截图与下一步](/Users/lanmao/.codex/worktrees/android-acceptance/lexi-study/docs/parallel/android-acceptance.md) 保存在分支 `codex/android-acceptance`，本地提交 `b3b0897`。先处理兼容提示与旧内核支持范围，再在原手机从首页复测出题、错题重练、统计和账号。登录同步、完整导入、离线重开与安装尚未完成原版实机验收。下文为主目录的历史记录。
~~~

</details>

- [c50207d](https://github.com/lanmaozdwyl/lexi-study/commit/c50207db861b10d53ef06b9b1d83063195ea2cb7)　12 月 14 日，RMX5062 首次检查只确认页面加载，锁屏前未完成判分与换题。

<details>
<summary>原始交接记录 · c50207d</summary>

~~~text
- 2026-12-14 · 第二台 RMX5062（Android 16，Chrome 138）用同一 0.13.0 原版能加载学习首页、首题、账号与词书。锁屏前未确认判分和换题。[第二台验收记录](/Users/lanmao/.codex/worktrees/android-acceptance/lexi-study/docs/parallel/android-acceptance.md) 末尾有接手步骤，保留独立 42588/42589 现场待续。
~~~

</details>

- [721b798](https://github.com/lanmaozdwyl/lexi-study/commit/721b7982dbfafb117913d8ea45e984606ee99d8e)　12 月 14 日，RMX5062 的 Android 16 与 Chrome 138 完成访客判题、换题及重载，进度保留为 1/6。登录同步、离线及安装均未验证，设备记录见 b85f71b。

<details>
<summary>原始交接记录 · 721b798</summary>

~~~text
- 2026-12-14 · 第二台 RMX5062（Android 16，Chrome 138）在同一 0.13.0 原版完成访客快测。实际答对 allocate、切换到 resilient，重载首页显示 1/6。原创词书判题、换题和登录表单切换通过。未提交登录，未验跨设备同步、离线或安装。安装提示占首屏较多，可考虑收窄。未改产品或正式库，临时记录、服务与转发已清理。[第二台验收记录](/Users/lanmao/.codex/worktrees/android-acceptance/lexi-study/docs/parallel/android-acceptance.md) 见末尾，分支 codex/android-acceptance，提交 `b85f71b`。第一台的百度旧内核问题仍待处理。
~~~

</details>


<a id="main-ci-20261229"></a>
## 主仓验收与持续集成 · 2026-12-29

- **负责人及范围**　Mac 集成窗口，在 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 的 `main` 合入来自 `codex/integration-v0.18` 的 `c873896`。主仓起点 `721b798`，应用代码沿用 `b7e3a21`。本次新增[自动检查](.github/workflows/ci.yml)，更新[集成记录](docs/parallel/integration.md#ci-main)和本文件。原主仓的 4 处修改已独立归档，集成目录原有的两份文档增量未纳入提交。
- **实际验证**　原文件归档和补丁均在临时目录还原，6 个文件逐字节一致。仅本文件有合并冲突。候选正文完整保留，原主仓独有的 5 次早期记录已在上方归档。主仓与隔离副本均用 Node 22 顺序通过依赖安装、Next 路由类型生成、TypeScript、零警告 lint、561 项单测、两组 Worker 检查和 45 页访客构建。除本文件外，合入结果与 `c873896` 一致。
- **远端核对**　合并提交 [9d43b02](https://github.com/lanmaozdwyl/lexi-study/commit/9d43b021ca0532f06c781c72de8afd6b25140edc) 已同步两条分支。GitHub 默认分支和本地 `origin/HEAD` 均已切到 `main`。合并提交的[首次自动检查](https://github.com/lanmaozdwyl/lexi-study/actions/runs/52656328785)在集成分支通过。核对后续交付时，请在[主分支运行记录](https://github.com/lanmaozdwyl/lexi-study/actions/workflows/ci.yml?query=branch%3Amain)确认分支、提交号与所有步骤的结果。
- **发布边界与下一步**　CI 只做验证，不部署。同步后[访客首页](https://m21-study.cizhou-ag3.pages.dev/app)返回 HTTP 200，与 `2398dc4c` 的发布文件逐字节一致。原账号站仍为 `89acafb4`。账号站恢复与新一轮真机验收需要单独核对。

## 设计 13 · 首页目标、移出确认与逐词回顾 · 2026-12-29

- **负责人及范围**　Mac 集成窗口，`main` 从 `095ee73` 接入[设计 13 独立补丁](docs/parallel/integration.md#design13)。32 个文件与交付清单逐一比对通过。原有学习记录、账号站和数据库均不在发布范围内。
- **本地验收**　类型检查、零警告 lint、567 项单测、两组 Pages 测试、Next 55 页与访客 45 页构建均通过。390 × 844 浏览器实测连点未误移出，确认后可撤销，逐词「先练」返回后学习记录不变。
- **发布核对**　以同一提交的 [main CI](https://github.com/lanmaozdwyl/lexi-study/actions/workflows/ci.yml?query=branch%3Amain) 和[访客站](https://m21-study.cizhou-ag3.pages.dev/app)实测为准。操作顺序与本机证据目录见上方集成记录。

## 阶段 4 A · 隔日复习 · 2026-12-29

- **负责人和范围**　Mac 集成窗口从 `main@67e084e` 接入[隔日复习](docs/parallel/integration.md#phase4a)。只使用已有学习记录与跨书到期批次，不增加存储字段。
- **当前状态**　已核对两条分支、集成目录的两份未提交文档及发布基线。正在实现与验证，尚未发布。

## C4-A-01 候选完成 · 2026-12-29

- **接续与现场**：项目主线接管旧窗的12个未提交文件并增量完成，基线 main@67e084e；未reset或覆盖原成果，集成树AGENTS/HANDOFF增量未动。责任入口与总控文档变更前备份在迁移目录 backup-projects-resume-20261229-2026。
- **改动**：首页隔日1–3词入口；沿跨书批次、排期、上限、去重及排除规则筛选；隔日复习走正式作答，保留深潜偏好；小舟答前仅本地提示并标记辅助，结果明确显示首次独立答对数。
- **实际检查**：隔离副本类型、零警告lint、572/572单测、上海/洛杉矶各10项计划测试、Worker + PostgreSQL、Next 55页与访客45页构建通过。共享浏览器以合成昨日记录执行桌面夜间及390×844日夜回路；1独立+1提示+1自评=1/3，单词1/1、连点、结算自测不改正式记录、回访不重答通过。
- **证据和门槛**：[候选回执](docs/parallel/phase4-c4-a01.md)，本机 data/phase4a-20261229.LZTG1rAo/。这是实现与自测结果，未取得另一独立验收者的结论，尚未发布、尚未本轮公网复核。真实隔日留存、实体机与真实AI未测。候选提交后按授权推送供CI；通过独立验收并取得发布指令前不更新m21-study。F3-X-01/F4-A-01仍等待词舟结案。

- **候选保存与CI**：代码提交 `136f417f28dcfb743cc7ccc332d00ff3d77730b7` 已推送 origin/main；[CI 52680572659](https://github.com/lanmaozdwyl/lexi-study/actions/runs/52680572659)全部通过。详细结果在本机 `data/phase4a-20261229.LZTG1rAo/records/candidate-receipt.json`。工作区实现代码与被测副本14项SHA-256一致。独立验收仍待安排，未发布。


## C4-A-01-RELEASE-R2 · 访客发布与公网复核完成 · 2026-12-30

- **实际发布**：独立只读验收与候选CI 52680572659通过后，产品 `136f417f28dcfb743cc7ccc332d00ff3d77730b7` 按总控RELEASE-R2发布到m21-study，部署 `819b39a3-da12-4c66-b282-9817841b930d`。[访客入口](https://m21-study.cizhou-ag3.pages.dev/app)；[完整交付记录](docs/parallel/phase4-c4-a01.md)。账号Production仍为 `89acafb4`；未操作线上数据库、凭据或真实学习数据。
- **公网验证**：check:public通过；新固定URL和公开别名的guest接口、app/study、31项JS/CSS、官方词书Worker外壳逐字节匹配候选。Chrome152、390×844日夜以合成昨日4词测3词混合=首次独立1/3、每词仅记1次，随后1/1、0词隐藏；连点不重记，结算自测前后正式进度原文和SHA一致。原浏览器存储哈希未变，测试标签页已关闭。
- **诊断和边界**：应用运行时错误0；一次后台RSC预取连接关闭后，原URL重试200且SHA匹配，保留CSS预载警告和已取消的HEAD预取记录，不称首轮零控制台报错。只构造昨日记录、未改浏览器时钟；真实隔日留存、实体机、真人体验、安装和真实AI未测。
- **回退与交接**：候选941项包和精确67e084e源码重建的完整942项回退包均核准落盘（多出的CSS分块经总控R2接受，659项固定资源/Worker一致），本轮未回退。证据为本机忽略目录data/phase4a-20261229.LZTG1rAo/release/，含8张截图、部署/资源/进度SHA及集成树AGENTS +26/HANDOFF +30原文、补丁与哈希备份。分支同步及远端CI实际结果见该目录git-sync.json、ci-final.json。未自行启动B/C或其他项目任务，结案由总控复核。
