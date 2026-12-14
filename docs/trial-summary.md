# 词舟 · 11 对语境盲测结果汇总

## 离线使用

1. 在本机 Chrome 打开 **trial-summary.html**。只需这一个文件，断网也可用，无需登录或启动网站。仓库中的 index.html 是模板。
2. 点击「选择匿名 JSON」，一次多选[盲测工具](content-trial.md)导出的原始结果。保留原文件即可，无需改名。新的一批会替换上一批，取消文件选择可保留当前结果。最多 200 份，每份 128 KiB，合计 8 MiB。超出份数或总大小时整批不读，单份超限时单独拒绝。
3. 先看纳入、重复、拒绝的文件数与原因。切换「演示」和「自选审阅」，在「题号」查看全部 11 对或任一对。原题、建议稿并排显示，首轮和次轮分表。键盘可用 Tab 移动，Enter 或空格激活按钮，聚焦题号后可按编号前缀定位。
4. 按需点击「下载汇总 JSON」。保存的 `trial-summary.json` 含两种用途、全部题号及拒绝原因计数，与屏幕当前筛选无关。没有有效文件时不能下载。汇总文件不能当成原始答卷再次导入。
5. 点击「一键清空」可立即丢弃本页数据，读取中也可清空。刷新、离页或关闭后不恢复。原始文件和已下载的汇总仍在磁盘，请自行保管。

## 读表

样本量按本批纳入的文件数计算。含跳过或未作答的文件计入「部分」，其余计入「完整」。每份均有 22 个计划题次。同一题的某个版本只落在一次展示中，所以同一格的样本可能很少，甚至为零。表中「—」表示分母为零。

|分类|计数条件|分母|
|---|---|---|
|单选命中|只选了目标义|该格全部单选 `single`|
|双选含目标|两项中含目标义|该格全部双选 `double`|
|未命中|选了一或两项，均未含目标义|该格已选题次 `selected`，等于单选加双选|
|无法判断|主动标记无法判断|该格计划题次 `planned`|
|跳过|明确跳过|该格计划题次|
|未作答|原始记录明确标为未作答|该格计划题次|

六类互斥，分子之和等于计划题次。前两类和未命中之和等于已选题次。分母不同，不能把各项比值相加。举例而言，一份合成样本有 2 次单选、2 次双选，各命中 1 次，未命中就是 2/4。另有无法判断 1/22、跳过 1/22、未作答 16/22。无效文件整份排除。

优先对照首次展示。轮次来自原计划，无法得知实际看过哪些题、是否回看或修改过答案。第二次可能有记忆与练习效应，同一文件内两次判断有关联。目标义由材料指定，双选含目标不能证明另一项也成立。审阅用途为导出者自选，无法核验资质或真实性。本工具不识别参与者、不推荐胜出版本、不自动替题。请另行独立审阅。

下载格式为 `lexi-trial-summary` 版本 1。两组 `demo`、`review` 各有纳入、重复、完整与部分份数，整体 `totals`、分版本和轮次的 `byVersion`、逐题 `items`。例如 `demo.items.D05.proposed.first` 表示演示中 D05 建议稿首次展示的计数。原题为 `original`，第二次为 `second`。六个分子依次是 `singleHit`、`doubleHit`、`miss`、`uncertain`、`skipped`、`unanswered`。全批文件数与拒绝原因分列在 `files` 和 `issues`。

## 兼容性和隐私

- 只接收 UTF-8（可带 BOM）的 `lexi-content-trial-results` 版本 1。材料 SHA-256 固定为 `c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e`。重新生成时会核对此摘要。异版请分开保管，不能通过手改摘要混入。
- 严格核对字段、模式、种子、可选备注、22 条有序记录、11 对编号、两个版本、轮次、四个选项、所选释义、命中标记与五类源计数。提前结束仍应保留所有行。旧工具至少需要一次单选、双选或无法判断才能揭晓。没有作答也没有无法判断的整份记录会被拒绝。
- 本批完整内容相同只纳入一份，额外副本计入重复。比较前忽略 JSON 排版和对象键序，保留数组顺序、用途、种子及可选备注。**同一次试做带备注和不带备注的两份导出会分别计入**，请只选所需的一份。相同种子或相同作答都不能推断身份。完全相同的不同来源文件也无法区分，样本量不能折算为人数。
- 文件只在本页内存读取。默认不要勾选附加自由文本。下载只含固定字段、格式版本、材料摘要、题号和匿名计数。不会输出逐份内容、单份摘要、文件名、种子、选项文字、补法、线索、意见、账号或设备信息。小样本的细分计数可能透露具体判断，请谨慎分享。工具不联网、不持久化，不写回词书或账号。

## 生成和复验

在独立源码目录使用 Node.js 22.6 以上版本和已缓存依赖。全新目录先执行 `npm ci --offline --no-audit --no-fund`。生成器只在独立临时根创建新文件，拒绝符号链接目录和覆盖。临时目录可能被系统回收。

```sh
ROOT="$(mktemp -d /tmp/lexi-trial-summary.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --out "$ROOT"
open -a "Google Chrome" "$ROOT/trial-summary.html"
```

末行为 macOS 打开方式。需要复验时，在同一终端用独立目录生成旧工具。保留两个根变量。新脚本核对两份 HTML 与源码一致后才启动 Chrome。它在汇总临时根内新建 browser-* 目录，保留演示导出、标明合成用途的测试结果和分段截图。合成 review 只测分组，不能当作人工作答。

```sh
OLD="$(mktemp -d /tmp/lexi-content-trial.XXXXXX)"
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node --experimental-default-type=module --experimental-strip-types scripts/build-content-trial.mts --out "$OLD"
node --experimental-default-type=module --experimental-strip-types --test tests/trial-summary.test.ts tests/content-trial.test.ts tests/content-quality.test.ts
node --experimental-default-type=module --experimental-strip-types tests/content-trial-browser.mjs --shots "$ROOT/content-trial-shots"
node --experimental-default-type=module --experimental-strip-types tests/trial-summary-browser.mjs --root "$ROOT" --trial "$OLD"
```

另在无人使用的独立目录完成生产构建后执行下列扫描。检查沿用原候选扫描，并读构建顶层、.next/static、.next/server 和 public 的文件名与内容，检查汇总标记、界面文字和材料摘要。覆盖已知文本及常见转义，无法排除任意编码。站点的 content-quality-browser.mjs 需要独立回环服务、临时数据和隔离账号，详见[本轮任务报告](parallel/trial-summary.md)。

```sh
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --check-build
```
