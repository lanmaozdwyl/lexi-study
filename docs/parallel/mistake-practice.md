# 0.15.0 A · 筛选错题专项

2026-12-15。任务 mistake-practice，子聊天 01a27931-ec3e-7b83-a292-44c6f9c2d32c，协调聊天 01a27850-e9fe-7652-9708-c4948cd849b7。工作树 /Users/lanmao/.codex/worktrees/mistake-practice/lexi-study，分支 codex/mistake-practice，从 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a 新建。任务说明见 /Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study/docs/parallel/v0.15-prompts.md 的 A 段。

## 开工

临时根 /tmp/lexi-mistake-practice.Ql2lic，库在其 database 目录，env 保存了本机验证的路径和变量。仅 TASK 测试使用 127.0.0.1:42111，开工时未监听。主树原有修改只查哈希，见 main.sha，原外壳哈希见 shell.sha。旧版 public 来自 e51d8eb。旧展示与正式数据均保留。开发中断须核对停写后复用本目录和分支。

目标是从全部筛选命中错题开始本页内存专项，保持原练习和同步不变。重点检查跨标签消错和归档导致题目或选项失效，保留条件与列表批次，练习答对不改进度，用户主动收藏或自评独立保存。下一步读共享专项与错题模块，开发单测、页面与浏览器回归。尚未验收。

## 范围与题量

已读 Next.js 的 use-client 和 CSS Modules 指南。npm ci --offline --no-audit --no-fund 完成，现有 ESLint 同级依赖告警见 ci.log。沿用 filterMistakes、prepareCards、roundSize 和 startRound。对同数量但不同词条的跨标签替换拒绝直接开练。选项来自全部在用词书，目标只从筛选命中中抽取。单测 5/5 通过，含 101 个词随机抽 100、共享词、同形异义、归档、不可练、跨标签变更和重练无写入。见 unit.log。下一步接入本页交互。

## 页面接入与通用检查

错题本筛选框下显示实际可练和本轮题量。沿用共享 Training 和 usePracticeSession，文字、听力和混合题、语音回退与重练一致。正式消错或归档触发整轮结束，返回聚焦命中摘要，保留原筛选和批次。自评变化不改变已发题，回到列表后重算。离页、过期、换号清除。顶部原有两个链接和单题正式练习保持不变。未写入筛选或专项成绩。

本树 npm test 270/270，npm run lint、npm run build（ZqsEjwrMzH6sowLC2zdFG）、node node_modules/typescript/bin/tsc --noEmit、npm run test:api、test:wordbooks、test:content、test:quality、test:ai 均通过，详见临时根 checks、test.log、lint.log、build.log、types.log 及各专项日志。AI 仅用模拟。待在 42111 串行验证六套浏览器脚本。

## Chrome 初验

原 mistake-filter、collection-filter、focus-practice、practice-recap、integration-v014 顺序通过，含 Chrome 159、触摸、320/390/1280、原生语音与语音回退。新增浏览器脚本首测与诊断的日志保留在 mistake-practice.bapZeh、mistake-practice.RG7n2q。两次均发现测试把窄屏切到桌面布局时侧栏的原有路由、CSS 和 JS 预取统计为练习请求。将尺寸切换置于请求监测之前，等桌面导航就绪后再监测筛选到练习结束期间的全部请求。产品代码未改。下一步复跑专项。

## 浏览器验收完成并停写

切换桌面布局的预取与专项操作分开后，零请求检查通过。第三次脚本 nBW8tY 使用了缩短的内置词义导致精确匹配超时，改为读取真实词条完整释义。PqtRgY、8fmCGM 两次在新合成账号独立通过，最后一次另复跑 npm run lint 通过。没有为测试改动原脚本或产品代码。与原五套合计六种脚本已全部通过。所有尝试前后均检查外壳四文件 SHA-256，10 次共 80 项一致。

- 17 个待巩固词，筛选出 13 个未标记，自首批 12 张卡片练到全部 13 个独立 ID。覆盖混合题、浏览器禁用语音后的文字回退、自选重练、触屏、键盘与焦点、退出恢复筛选及批次、空结果和缺少中文提示。筛选至退出零新请求，两种浏览器存储与历史长度前后一致。
- 两书共用词和自建同形词均能定位。3 次专项答对，前后真实下载及服务端快照相同，修订保持 22。另测主动收藏和自评各一项。第二标签断网正式答对，立即结束失效练习，待传只有该正式操作，离线继续专项保持队列原值，联网后仅增加一条修订。
- 另一标签归档可提供选项的书时终止结果页，恢复后无旧题。查看详情后返回、刷新、会话过期、重新登录、退出、访客与切换第二账号均复验。归档任意在用书会保守结束本轮，包含被用作干扰项的词书。与共享专项一致，收藏或自评只在主动修改时写入，已开始的题目保持固定。
- 仅本机 Chrome 159 和模拟触屏，未做实机、Safari、公网、真实账号或真实 AI 验收。未触及正式数据库或改动外壳、共享协议、依赖和版本。主树三个原文件的 SHA-256 已复核一致。

证据在 /tmp/lexi-mistake-practice.Ql2lic。browser.runs 指向每套新目录，各含 log、check 与 shots。最终截图在 mistake-practice.8fmCGM/shots。复验从独立构建运行 node --experimental-default-type=module --experimental-strip-types tests/名称-browser.mjs。用对应隔离根的环境变量，LEXI_PWA_SHOTS 和 LEXI_INTEGRATION_SHOTS 各指向本套新图目录。测试服务此前 PID 452，已核实目录、42111 监听和临时库后终止，端口已释放。仅本机保存，A 停止写入。后续由协调按准确提交复验及合并。
