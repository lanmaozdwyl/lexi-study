# 窗口 B：第一批原创测试词库

日期：2026-12-12（America/Los_Angeles）。状态：已完成本任务内容与程序检查，待独立内容复核和集成。

- 基线：`f683584e6c45eee98a1fcbf62c759aa753a7f111`（当时已提交的 main）。
- 分支：`codex/starter-wordbooks`。
- Worktree：`/Users/lanmao/Documents/Codex/xingchi/lexi-study-starter-wordbooks`。
- 原聊天 ID：`01a26d43-625a-7fe3-b6ea-00ae3a3acef7`。
- 创建前主目录工作区干净、聊天附件为空。Codex 创建工具未返回且未生成目录，结束等待后使用 `git worktree add -b codex/starter-wordbooks /Users/lanmao/Documents/Codex/xingchi/lexi-study-starter-wordbooks f683584e6c45eee98a1fcbf62c759aa753a7f111` 创建。
- 收尾只读核对发现 main 已由协调窗口推进到 `c23aace`，新增 `docs/RECOVERY.md`。已读取最新约定并补做轮数检查，不重建或更换原基线。本任务记录在编写内容前已建立；新增的“先提交初始化记录”约定在收尾才读到，未倒造先前提交历史。

## 内容范围

日常生活、学习与校园各 50 词，每本五个主题，每主题 10 词。通用英语测试内容，例句、释义、解析、选项在本任务原创编写；不使用参考网站或付费词书内容，不标称完整考试词库。音标采用有把握的常见英式宽式记音。程序校验与语言自审分别记录于下文，专业审校待进行。

## 交付文件

| 文件 | 用途 |
| --- | --- |
| `public/wordbooks/daily-life-50.csv` | 日常生活，50 词，UTF-8，完整十列 |
| `public/wordbooks/study-campus-50.csv` | 学习与校园，50 词，UTF-8，完整十列 |
| `scripts/verify-starter-wordbooks.mts` | 可直接执行的只读内容校验；复用真实导入器，不写数据库或浏览器存储 |
| `tests/starter-wordbooks.test.ts` | 五项内容回归/内存练习验证，由现有 `npm test` 自动发现 |
| `docs/parallel/starter-wordbooks.md` | 本报告、质量边界、手动导入及集成提示 |
| `HANDOFF.md` | 仅追加窗口 B 的阶段进度与交接 |

没有改动导入器、学习引擎、容量、组件、README、PLAN、版本号、依赖清单或锁文件。词库下载入口和页面接入留给集成窗口。

## 程序校验与实际结果

在上方 worktree、Node.js `v22.24.0` 下执行：

```sh
# 只在本 worktree 安装锁定依赖，锁文件未改动
npm ci --ignore-scripts --no-audit --no-fund
npm rebuild better-sqlite3

# 可单独重复的内容检查
node --experimental-default-type=module --experimental-strip-types scripts/verify-starter-wordbooks.mts

# 专项测试和全套回归
node --experimental-default-type=module --experimental-strip-types --test tests/starter-wordbooks.test.ts
npm test
npm run lint

# 全新 worktree 先生成 Next.js 路由类型再做类型检查
task_data=$(mktemp -d /tmp/lexi-starter-typecheck.XXXXXX)
trap 'rmdir "$task_data"' EXIT
LEXI_DATA_DIR="$task_data" NEXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/next typegen
./node_modules/.bin/tsc --noEmit --incremental false

git diff --check
```

- 依赖安装成功，有锁定依赖现存的 ESLint 10 / 插件 peer 范围警告；未调整依赖。SQLite 本机依赖重建成功。
- 校验脚本通过：严格 UTF-8 解码，完整十列，50 + 50 行，100 个跨书/书内不重复目标词，无重复例句；现有 `previewWordbook` 均为 0 issues，`makeImportedBook`（内含服务端边界校验）成功。
- 逐字段检查非空（音标允许不确定时留空）、NFC、长度和编码；本次 100 条音标均填写；每题四选项互异，正确答案索引有效且指向原释义，三个显式干扰项完整保留。两本合计符合现有容量。
- 各字段实测最大字符数（JS 字符串长度）：

| 词库 | word | meaning | context | phonetic | partOfSpeech | explanation | unit | distractor1 / 2 / 3 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 日常生活 | 11 | 7 | 86 | 15 | 11 | 41 | 5 | 5 / 5 / 5 |
| 学习与校园 | 12 | 7 | 99 | 16 | 4 | 44 | 5 | 5 / 8 / 6 |

- CSV 大小：日常生活 **11,319 bytes**，学习与校园 **12,791 bytes**，均低于上传上限 200,000 bytes。
- 按脚本中固定名称、来源与时间生成的 JSON：**29,974 / 31,523 bytes**，均低于 `MAX_IMPORT_BYTES = 180,000`。更换名称/来源/时间会略改大小，不改内容编号。
- 最终内容编号（解析、音标或选项变动都会产生新编号）：
  - 日常生活：`custom-82f40035129716f0c5be6a83b60e5ccf7a19178685f68e0742ff1a8bbae1f661`
  - 学习与校园：`custom-bd57166a51e9271d6d1dbef6389548d25281fdf7b37b4f53a00c30f1bc6afe6d`
- 专项 **5/5 通过**，全套 **46/46 通过**。专项包含跨书重复和缺少显式干扰项的反例、导出回导内容编号与题目不变、两本在内存中通过同步操作校验、全部 100 题正确作答、每本一条错误作答、重复导入保留历史与词书数量。专项没有创建账号或数据库。
- ESLint 通过。初次直接 `tsc` 因尚无生成类型而报 `app/layout.tsx:15 Cannot find name 'LayoutProps'`；读取安装版 Next.js 文档后，`next typegen` 成功，再运行 `tsc --noEmit --incremental false` 通过。未改 layout；临时数据目录已移除。
- `git diff --check` 通过。没有运行生产构建、HTTP API 联调或浏览器点击/视觉测试，本任务未修改应用代码；集成时应按并行集成约定执行这些检查。下载路径尚未通过 HTTP 请求验证。

## 语言与教学质量自审

审阅方式：同一编写代理对 CSV 第 2–51 行逐条重读，核对英文自然度、词性、目标词语境义、解析依据，并把三个干扰项逐个当作候选释义排查同义/重叠。以下为十个审阅批次，覆盖全部 100 词；本次未发现需保留的双正确答案问题。**这是作者语言自审，不是独立人工审阅，也不代表专业审校完成。** 自动化只能证明结构和答案映射，不能证明语义或教学有效性。

| 词库与 CSV 行 | 逐条自审的目标词 | 重点与结果 |
| --- | --- | --- |
| 日常 2–11 | kettle, drawer, shelf, curtain, blanket, pillow, laundry, sweep, rinse, unplug | 物品用途与动词动作线索对应；laundry 改为衣服在篮中，避免把篮子放进洗衣机的歧义；冲洗与浸泡/擦干/消毒分开 |
| 日常 12–21 | receipt, refund, bargain, aisle, cashier, basket, label, discount, affordable, groceries | 支付、退货、折扣各义分开；refund/discount 使用名词读音；affordable 以交通预算明确“负担得起”；groceries 标复数名词 |
| 日常 22–31 | chop, peel, stir, boil, simmer, slice, ripe, stale, portion, leftover | 切碎/削皮/搅拌动作各有线索；boil 与 simmer 用气泡和火候区分；slice 是名词，leftover 是形容词；stale 不混作腐烂 |
| 日常 32–41 | commute, fare, platform, pavement, junction, pedestrian, detour, departure, luggage, destination | 通勤的固定往返、道路设施与旅程阶段各义明确；pavement 限定英式；luggage 解析说明不可数 |
| 日常 42–51 | appointment, queue, neighbour, parcel, borrow, lend, repair, postpone, urgent, recycle | 借入/借出的主客体方向明确；postpone 明确从周六改到周日；recycle 强调材料再制；neighbour 注明英式拼写 |
| 校园 2–11 | notebook, syllabus, assignment, deadline, lecture, seminar, tutorial, worksheet, handout, timetable | 纸质笔记本、课程文件用途和课程形式各有线索；研讨课/辅导课解释限定当前句；三种课程形式未互作可能重叠的干扰项 |
| 校园 12–21 | revise, summarize, compare, contrast, infer, define, classify, memorize, concentrate, proofread | revise 限定英式复习义；compare 同异并举、contrast 聚焦差异；infer 区分证据与推断；proofread 聚焦拼写和标点 |
| 校园 22–31 | evidence, source, citation, reference, hypothesis, variable, survey, sample, method, conclusion | citation 与 reference 按句中出处标注/书目条目区分且不互作干扰项；hypothesis 尚待检验，conclusion 在数据审视后；variable 与 sample 分开 |
| 校园 32–41 | campus, library, laboratory, dormitory, cafeteria, auditorium, corridor, staircase, locker, courtyard | 场所功能、位置和设施线索对应；laboratory 例句改为 studying a chemical reaction；cafeteria 用取盘选餐说明自助形式 |
| 校园 42–51 | participate, collaborate, contribute, volunteer, delegate, coordinate, negotiate, resolve, feedback, presentation | 动词搭配和发起方核对；delegate 音标为动词；feedback 是改进意见，presentation 明确幻灯片口头报告 |

另外已调整部分前置短语后的逗号，CSV 用双引号正确包围含英文逗号的句子；最终程序校验与全套测试使用的就是修订后内容。每条都有中文语境释义、解释和三个原创干扰项。未使用外部词典批量核验，也未进行互联网重复内容检索；“原创编写”描述本次写作来源，不保证常见表达在任何其他文本中都未出现。

## 待独立复核内容

1. **音标与地区规范**：当前以英式宽式记音为主，无音频。专业审阅者应逐条核对音标和词性读音，尤其 refund、discount、contrast、survey、delegate，以及 laboratory、detour 等存在读音变体的词。summarize/memorize 的 `-ize` 拼法可用于英式英语；公开前统一编辑规范。
2. **多义词与教学边界**：本批每词只测当前例句的一个义项。重点复核 pavement、revise 的地区义，以及 lecture/seminar/tutorial、citation/reference 的中文译法和解释。地区义已在相应解析注明。
3. **干扰项难度**：作者自审未发现当前句中同义的干扰项，但不少选项差异明显，适合导入和练习闭环测试。需要教师或目标学习者评估难度、选项长度提示及可猜测性；不宣称达到标准化测验质量。
4. **浏览器与真实设备**：在独立浏览器上下文用无真实数据的体验空间复核全部 50 道题预览、两个下载链接、学习/搜索/导出。未在当前任务操作真实账号或主目录服务。

## 最简下载与手动导入

本地 CSV 就在上方两条 `public/wordbooks/` 路径。集成到某个运行站点后，静态文件 URL 分别为 `/wordbooks/daily-life-50.csv` 和 `/wordbooks/study-campus-50.csv`；页面下载入口待集成。

需要独立预览时可由验收者在本 worktree 启动，不复用 3000：

```sh
cd /Users/lanmao/Documents/Codex/xingchi/lexi-study-starter-wordbooks
LEXI_DATA_DIR=/tmp/lexi-starter-wordbooks-preview npm run dev -- --hostname 127.0.0.1 --port 3102
```

先确认 3102 空闲，使用独立浏览器上下文/访客配置（仅换端口不能隔离 Cookie），保持未登录。下载 `http://127.0.0.1:3102/wordbooks/daily-life-50.csv`、`http://127.0.0.1:3102/wordbooks/study-campus-50.csv`，或直接选择本地文件。

在 `http://127.0.0.1:3102/wordbooks/import` 一次选择一个 CSV，名称建议填“日常生活 50 词（原创测试）”或“学习与校园 50 词（原创测试）”，来源填写“词舟窗口 B 原创通用英语测试内容，未经专业审校”。确认显示 **50 词全部通过格式校验**，展开“检查全部 50 道题”复核；验收者确认内容使用权后可在该隔离体验空间点“生成词书并设为当前”，再重复第二本。不要把测试内容直接导入真实账号。

文件相同且没有编辑内容时复用稳定内容编号；修改任何内容会生成新版本词书，已有书和历史继续保留。两本共占 2 本/100 词；已有空间剩余容量不足时应换空白测试空间。预览目录按需清理，本任务没有启动上述服务或创建该目录。

## 保存、恢复与集成

- 本任务无运行中的开发服务或测试进程，无端口占用，无持久测试数据库；既有 3000 服务未操作。全套现有测试只使用其内存/临时测试数据，未指向主项目 `data/`。没有数据迁移或正式数据变化，因此未执行或声称完成正式数据库备份。
- 被忽略的文件只有本 worktree 的 `node_modules/`、Next.js 生成类型等可重建产物，无需纳入提交。最新提交用 `git log -3 --oneline` 查询，提交前核对仅以上六个文件。
- 已按后续恢复约定启用 `compact-before-limit`：收尾首查本地估计 **30 次**，末次复查 **34 次**，低于 80 次预警；服务端计数未验证，无自动压缩声明。
- 集成窗口审阅本分支相对 `f683584` 的 diff，纳入内容、脚本、测试；`HANDOFF.md` 仅合并窗口 B 的有效记录，保留主分支其他窗口的进度。README、PLAN、下载 UI 由集成窗口统一处理。
- 不推送、不合并 main、不发布、不删除 worktree。独立审校如修改内容，应重跑校验脚本、`npm test`、lint，并记录新内容编号；集成后按 `docs/PARALLEL.md` 做构建、API 和浏览器验收。
