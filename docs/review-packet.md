# 词舟 · 离线盲测审校清单

用本机 Chrome 打开 **review-packet.html**。只需这一份文件，无需登录、联网或启动网站。它把一份现有的匿名汇总排成可打印的清单，供人工对照 11 对语境。

## 准备和打印

1. 在[盲测结果汇总](trial-summary.md)中选择[原始盲测答卷](content-trial.md)，点击「下载汇总 JSON」。如已拿到 `trial-summary.json`，直接进入下一步。
2. 在清单中点击「选择汇总文件」，每次只选一份。先看自选审阅的完整和部分份数。演示组只列纳入份数，所有逐题计数均取自自选审阅组。如果只有演示，仍可打印 11 对空表，每格标明缺样本。
3. 点击题号定位，点「回到题号」返回。按 Tab 在按钮间移动，Enter 或空格激活。可在[十一题待审稿](content-quality-review.md#十一题待审稿)中按编号查阅原题和修订建议。清单本身不含题文、答案或自由文本。
4. 点击「打印清单」。建议 A4 纵向、默认缩放，关闭浏览器页眉和页脚，避免将本机路径印在纸上。首张保留读表说明及 D05，其余每张两对。每对的「人工判断」和「纸面备注」供手写。可记录线索是否足够、另一选项能否成立、还需哪些样本。小样本可能透露具体判断，请妥善保管纸张或自行保存的 PDF。
5. 「一键清空」随时可用，包括读取中。重选会替换旧结果，读取失败后也不沿用旧清单。清空、刷新和离页均丢弃本页数据，在途读取不会重新填入。已保存的文件和打印件仍需自行管理。

## 读懂每一格

一份纳入的答卷有 22 个计划题次。每个题号在首轮和复见各安排一次，两轮版本互换。轮次由原计划决定，不能确认实际看过哪些题。优先看首轮，复见可能受练习和记忆影响，同一份文件两次判断有关联。

|清单项目|分子或含义|分母|
|---|---|---|
|计划题次|该题、该版、该轮安排的次数|直接列数，零次标「缺样本」|
|已选题次|单选与双选之和|直接列数|
|双选|选择两项，不论是否含目标义|已选题次|
|未命中|单选或双选均未选中目标义的次数|已选题次|
|无法判断、跳过、未作答|主动表示无法判断、明确跳过、没有提交的次数，分别列出|计划题次|
|单选命中|只选了目标义|单选次数|
|双选含目标|两项之一是目标义|双选次数|

分母为零显示「—」。有计划却全部未作答时，未作答显示实际比例，双选和未命中显示「—」。双选与未命中可重叠，例如两项都没选中目标义的同一次双选会同时计入两行。各行比值不能相加。选中目标义无法证明其他选项不合理。

样本按文件计，部分文件含跳过或未作答。原汇总已排除重复与拒绝项，同一次试做带备注和不带备注的两份导出仍可能分别计入。自选用途无法证明身份、人数或资质。工具不评定胜负，不生成替题指令，不写回题库、账号或学习记录。

## 兼容与隐私

只收 UTF-8（可带 BOM）、最多 128 KiB 的 `lexi-trial-summary` 版本 1，材料 SHA-256 固定为 `c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e`。按内容识别，不依赖文件名。请使用汇总工具直接导出的文件，保留原整数格式。

检查两组、11 对固定题号、各版两轮、字段与计数边界，以及拒绝原因、部分记录、每题换版、计划分配、分子分母和逐级合计。拒绝原始答卷、个人导出、重复键、未知字段、异版、损坏及无纳入记录的汇总。文件不符时请回原工具重新生成。材料摘要用于匹配版本，不能验证来源，也无法仅凭汇总重建或核实逐份答卷。

文件仅在当前页内存中读取。不展示所选文件名，不上传，不写浏览器存储，不下载新数据，不纳入网站或服务工作线程。浏览器的选文件、打印对话框及系统文件历史由本机管理。

## 从独立源码副本生成

用 Node.js 22.6 或更新版本和已缓存的锁定依赖。运行下列命令，最后一行是 macOS 的打开方法。输出仅限 /tmp 直属的专用临时目录，拒绝符号链接目录与已有同名文件。临时目录可能被系统回收。

```sh
ROOT="$(mktemp -d /tmp/lexi-review-packet.XXXXXX)"
npm ci --offline --no-audit --no-fund
node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --out "$ROOT"
open -a "Google Chrome" "$ROOT/review-packet.html"
```

## 自动复验

在同一终端继续。原工具分别使用全新临时根。脚本先比对三份成品与源码，再用断网 Chrome 实际导出演示答卷、下载汇总并逐格核对。全部自选审阅输入都是合成夹具。截图、演示和标明合成用途的样张保存在各自的 browser-* 中。

```sh
TRIAL="$(mktemp -d /tmp/lexi-content-trial.XXXXXX)"
SUMMARY="$(mktemp -d /tmp/lexi-trial-summary.XXXXXX)"
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node --experimental-default-type=module --experimental-strip-types scripts/build-content-trial.mts --out "$TRIAL"
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --out "$SUMMARY"
node --experimental-default-type=module --experimental-strip-types --test tests/content-quality.test.ts tests/content-trial.test.ts tests/trial-summary.test.ts tests/review-packet.test.ts
node --experimental-default-type=module --experimental-strip-types tests/content-trial-browser.mjs --shots "$ROOT/content-trial-shots"
node --experimental-default-type=module --experimental-strip-types tests/trial-summary-browser.mjs --root "$SUMMARY" --trial "$TRIAL"
node --experimental-default-type=module --experimental-strip-types tests/review-packet-browser.mjs --root "$ROOT" --trial "$TRIAL" --summary "$SUMMARY"
```

在独占源码副本完成 `npm run build` 后执行 `node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --check-build`。检查原候选和汇总工具，并扫描 .next 顶层、static、server 及 public 中的清单标记、文件名及常见 Unicode 转义。已知标记检查无法排除任意编码。站点 content-quality 浏览器测试另需临时库和本机回环服务，完整参数见[窗口 C 报告](parallel/review-packet.md)。
