# 手机与浏览器离线验收

2026-12-13（洛杉矶），窗口 D。只用独立回环生产构建、全新浏览器上下文与临时账号。证据根目录为 `/tmp/lexi-mobile-offline.GKA8Us`。截图只含测试数据，保存在本机临时目录。

## 基线复现

在 e51d8eb 的生产构建注册临时账号，在 /wordbooks 滚到“离线学习”，切到“日常核心”并轻触准备。用 Chrome 159 无头、isMobile 和 hasTouch、320×620 CSS 像素。在 DevTools 或 Playwright 切换离线，旋转至 740×320，将移除按钮滚到视口中央。再用同一浏览器断网打开 /app，选书，按 1，点选答案。实测脚本和输出在 before.cjs、before.log。

| 步骤 | 原版实测 | 截图（shots/） |
| --- | --- | --- |
| 320px 准备 | 选择框字号 13px，高 40px。移除按钮高 40px，打开链接高 21.4px。仅下拉标记保存，没有总词量 | before-320.png |
| 740px 横屏断网 | 没有水平溢出，但 elementFromPoint 在移除按钮中心命中浮层段落，挡住按钮 | before-landscape.png |
| 320px 断网重开 | 移除按钮宽 34.5px，页脚链接高 21.4px | before-offline.png |
| 键盘和触屏答题 | 数字 1 未选答案。轻触后焦点回到 body，反馈在下方屏外 | before-answer.png |

## 最终验收矩阵

功能与测试提交为 `b617267f0a1f9b049979802301efa743c2fca97f`。用 macOS 26.5.1 的 Chrome 159.0.8154.59 和 WKWebView 分开检查。尺寸以 CSS 像素表示。各列的“通过”只适用于这一列的环境与下方说明的场景。

| 检查项 | Chrome 手机尺寸模拟 | Chrome 桌面 | 本机 WKWebView | 真实 Safari | iPhone / Android 真机 | 系统安装后 |
| --- | --- | --- | --- | --- | --- | --- |
| 准备、去重词量、打开及移除 | 通过，触控 | 通过 | 仅游客提示 | 待验 | 待验 | 待验 |
| 窄屏、横竖切换、长词长句 | 通过 | 通过 | 通过 | 待验 | 待验 | 待验 |
| 大字体、键盘、焦点 | 根字号 150% 和模拟按键通过 | 1280px 键盘建数据通过 | 根字号、模拟按键与焦点通过 | 待验 | 系统字体、软键盘及输入法待验 | 待验 |
| 底部安全区 | 模拟边距通过 | 不适用 | 未模拟刘海与手势区 | 待验 | 待验 | 待验 |
| SW 断网重开与刷新续答 | 通过 | 通过 | 仅模拟离线状态的续答 | 待验 | 待验 | 待验 |
| 双页补传、回执、换号和旧位置 | 通过 | 通过常规双页与换号 | 待验 | 待验 | 待验 | 待验 |
| 拒绝存储、满额、位置拒写 | 模拟异常通过 | 额度异常通过 | 待验 | 待验 | 真实空间不足待验 | 待验 |
| v4 更新、延后、草稿保护 | 320px 提示通过 | 通过 | 待验 | 待验 | 待验 | 待验 |
| 下载 JSON | 账号页尺寸及跨页保护通过 | 文件核对通过 | 待验 | 待验 | 待验 | 待验 |
| 系统安装 | 未操作 | 仅检查可安装条件 | 未操作 | 待验 | 待验 | 待验 |

- Chrome 手机模拟使用 isMobile、hasTouch，覆盖 320×620、320×640、390×844、740×320、844×390。新增脚本也在该上下文检查 1280×900。旧脚本另有无手机模拟的 1280×920、1365×1000 和窄视口。字体以页面根字号 16 → 24px 模拟，未更改 macOS 或手机系统设置。CDP 模拟左右 16px 和底部 34px，实测底部内边距至少 54px。
- WKWebView 用非持久数据、合成词书、模拟 navigator.onLine 和键盘事件。线上加载静态外壳，测试 320、390、844 与 1280 宽，含滚动条时按 clientWidth 验证。覆盖呈现、按键后焦点、本地队列和刷新。未证明 WebKit 在真实断网下安装或控制 SW。Playwright 的 WebKit 二进制不在本机。
- PWA 测试用 Chrome 临时持久配置，CDP 安装条件无报错。未把添加到主屏、桌面安装、Safari 或系统恢复算作通过。

## 手工复现和预期

1. **准备与打开**　在已受 SW 控制的私人测试浏览器登录，打开 /wordbooks。先准备日常核心，再准备四级，再加 3 个独立自定义词。应为 3 本、11 个不同词条，每册可查答题位置。检查等待中的下载不会变成已保存。取消移除后列表不变，确认移除只清除对应副本与本轮位置。归档及损坏副本不可进入，也不计入词量。
2. **手机触控与排版**　按基线步骤重做。选择框字号至少 16px，常规触控目标至少 44×44px，实际准备控件高 46px。断网横屏移除按钮中心应命中自身。320px 根字号 24px 下确认 80 字母目标、500 字符例句及 100 字符选项可换行，能滚到全部选项、反馈和页脚，横竖切换不换题。断网横幅可另开练习，原页保留。提示位于页面顶部，处于中段时可上滑回看。
3. **重开与键盘**　关闭原标签，浏览器模拟断网后在同一上下文新开 /app 或 /study。选书，点选或按 1–4 按画面顺序作答，按住或重复选择不得重复入队。焦点移至判题反馈，Enter 后定位下一题。答完立即刷新应继续首个未答词。完成后看结果，再练一轮生成新操作 ID。未测试杀掉浏览器进程、关机或重启系统。
4. **存储异常**　仅在临时上下文令指定 Storage 方法抛出 SecurityError 或 QuotaExceededError。拒绝准备时不能出现副本。拒写队列时本题不前进，可恢复后重选。仅拒写位置时答案留在队列，重开可续答，发出前修复位置。拒读身份时锁住题面，不显示虚假零条，恢复权限再检查。不要清理站点数据。
5. **同步与身份**　两页打开同一轮，恢复网络时扣留真实 POST 回执，重复触发 online。两页仍待传两条，释放后只有一次 POST、两项各一次入账。改坏回执后需保留队列，用原 ID 重试，修订号只增一次。偏好加答案应显示 2 条中有 1 条答案，只有偏好时不报答题完成。过期要锁定，原账号重登后补传。退出后用另一账号访问 /app 看不到旧副本，切回原账号保留同一位置。断网时无法即时获知服务器过期。
6. **升级、缓存和导出**　只在临时副本运行。用基线 v4 离线外壳答 allocate，另有在线页 vivid 待传和未保存的 CSV。新版提示选稍后、查看更新，再用另一标签主动启用。原页和表单应保持。v5 断网刷新到 resilient，副本字节不变。待传、未清表单应阻止刷新，安全时仍可取消确认。核查无关缓存保留，词舟缓存限七个公开资源。断网导出不得保存文件，补传后实际下载 JSON，核对服务器修订号与进度。下载中有新记录或跨页退出应拦截旧响应。

<a id="candidate-f29359a-mobile"></a>
### 候选 `f29359a` 手机验收执行表

这张表针对候选分支 `codex/integration-v0.18` 的 `f29359a9ee57936dea866a0f08edc78da4bd671c`。它只适用于**已获得授权的 HTTPS 测试源**和临时测试账号。当前 `127.0.0.1` 回环地址不能直接在手机上验收，也不能把桌面 Chrome、Firefox、WebKit 模拟结果记为手机通过。每一项都记录设备、系统、浏览器、输入法、显示缩放、网络、时间、结果和脱敏截图或日志路径。

**2026-12-27 · [候选 `dc06532` 预检](parallel/integration.md#m21-android-dc06532)**　中兴 ZTE 8012N 已连接，系统处于锁屏状态。未使用授权 HTTPS 测试源或临时账号，下表 01–10 全部未执行。USB 访客七项另计。

第 04 项复测时分别记录输入的词形、返回的词头、音标与朗读对象。候选本机查词及文章取词函数都返回 `rewound → rewind（过去式 / 过去分词）`，释义为“倒带，倒回（录音或录像）”，音标为词头 `rewind` 的 `/ˌriːˈwaɪnd/`。仅凭该结果不能确认变形本身的发音或真机听感。

#### 开始前固定记录

```text
候选提交：f29359a9ee57936dea866a0f08edc78da4bd671c
测试源：https://<authorized-test-host>      （不得填写 localhost）
设备型号：
系统版本：
浏览器版本：
输入法：
显示字号 / 缩放：
网络条件：Wi-Fi / 蜂窝 / 飞行模式
测试账号：一次性临时账号，不使用真实学习数据
开始时间：
结束时间：
证据目录：
```

| 编号 | 手工步骤 | 通过标准 | 结果与证据 |
| --- | --- | --- | --- |
| 01 登录与账号隔离 | 用一次性账号注册或登录，刷新页面，退出，再用第二个一次性账号登录。分别打开 `/app`、`/account` 和 `/wordbooks`。 | 登录状态在刷新后保持。退出后不可见第一账号的进度、待同步队列、离线副本、草稿或导出内容。切回第一账号后只恢复第一账号数据。 | [ ]通过 [ ]失败 [ ]未执行；记录账号别名、时间和截图路径。 |
| 02 日夜模式与旋转 | 在 `/app` 设置自动、固定白天、固定夜晚各一次。旋转竖屏和横屏，切换减少动态效果，再刷新并返回首页。 | 主题、安静模式、海浪声开关和学习进度按设置恢复。顶栏、底栏、学习入口和计划表单不被键盘、刘海或手势区遮挡，没有横向滚动。 | [ ]通过 [ ]失败 [ ]未执行；记录每种方向和主题。 |
| 03 小舟问答 | 打开 `/study/dict-bovine?track=normal` 或当前验收词，先问「给我一点提示」，答题后依次问「再举个例子」「还有呢」「把整句话翻译成中文」。打开键盘，填入未发送草稿，旋转、收起键盘、关闭再打开问答。 | 答前提示不泄露答案。答后例句和翻译对应当前词义。原句与回答可切换。草稿保留，发送只发生一次，关闭和重开不会重复记分或丢失当前题。 | [ ]通过 [ ]失败 [ ]未执行；记录题目、方向、键盘状态和截图。 |
| 04 查词与词形 | 在学习题、文章和查词入口分别查询 `sow`、`sows`、`sown`、`winded`、`rewound`、`learned`。切换同词的不同例句，并打开词形详情。 | `sows` 的名词和动词歧义可见。`sown`、`rewound` 等变形显示当前精确词义、词性和音标。切换例句时释义、音标、答案和朗读目标同步变化。 | [ ]通过 [ ]失败 [ ]未执行；逐词记录显示文本和证据。 |
| 05 报告、错题与进度 | 完成至少两道题，制造一次可恢复的错题，再打开 `/reports`、`/stats`、`/mistakes` 和账号页。 | 答题、错题、复习时间和统计只进入当前账号。报告中的数量与本次操作一致，不出现重复记分。退出并重新登录后结果仍一致。 | [ ]通过 [ ]失败 [ ]未执行；记录题号、前后计数和截图。 |
| 06 离线准备与恢复 | 在线准备一本临时词书并确认副本已保存。开启飞行模式或系统断网，完全关闭浏览器标签后重新打开 `/app`，答题、刷新、旋转并保留一条待同步记录。恢复网络后等待回执，再重复触发一次在线事件。 | 断网时仍可启动和答题，刷新后继续未完成题目。待同步记录不丢失、不重复入账。恢复网络后每条只产生一次成功回执，队列清空后退出并重新登录仍保留结果。 | [ ]通过 [ ]失败 [ ]未执行；记录断网时间、队列数量、回执和截图。 |
| 07 语音听感 | 在有本机英语语音的设备上分别播放单词、例句、美式和英式音标对应的声音。再关闭或限制语音权限，重复播放。 | 真实设备能听到目标词和整句，英美选择与显示音标一致。语音不可用时页面明确回落或提示，不阻塞答题。听感只记录为人工结果，不用桌面模拟替代。 | [ ]通过 [ ]失败 [ ]未执行；记录声音、环境噪声、主观听感和是否回落。 |
| 08 PWA 安装与独立启动 | 使用浏览器的“添加到主屏幕”或系统安装入口安装。退出普通标签，从系统图标独立启动，在线准备临时词书后断网重启、刷新并完成一题。 | 独立窗口打开正确候选版本，离线外壳和本机数据可用。普通标签与独立窗口的登录、存储和进度关系符合预期。更新提示可延后，延后不会丢草稿或待同步队列。 | [ ]通过 [ ]失败 [ ]未执行；记录安装方式、图标启动时间和截图。 |
| 09 真实模型边界 | 只有在获得明确授权并使用专用测试账号、低额度临时密钥时，打开深潜研习的真实模型入口，提交一条不含个人数据的回答。检查失败、超时、撤销密钥和离线回落。 | 真实模型结果只写入当前测试账号的会话。密钥不出现在截图、日志或 URL 中。失败和超时有清晰提示，离线判题仍可继续。未提供专用密钥时必须记录“未执行”，不得用本地注入响应冒充真实模型通过。 | [ ]通过 [ ]失败 [ ]未执行；记录模型供应商、时间和脱敏错误信息。 |
| 10 连续使用与系统恢复 | 以临时账号连续使用 20–30 分钟，期间切换主题、旋转、进入后台再返回，最后锁屏或系统回收后重新打开。 | 草稿、当前题、待同步队列和主题按预期恢复。没有重复提交、题目跳格、进度倒退、页面无法继续或横向溢出。 | [ ]通过 [ ]失败 [ ]未执行；记录后台时长、恢复动作和最终进度。 |

#### 执行结论

- 任何一项失败都记录复现步骤、候选提交、设备环境和脱敏证据，不用桌面模拟覆盖失败。
- `01–06` 是手机学习闭环的必做项。`07–08` 需要具备实际语音和系统安装能力的设备。`09` 需要单独授权和专用密钥，未授权时保持“未执行”。`10` 用于补充系统回收与长期使用风险。
- 完成后把每一项的结果回填到本表，并在 [候选收口记录](parallel/integration.md#m21-seventeenth-candidate) 和 `HANDOFF.md` 写明通过数、失败数、未执行数以及仍需人工判断的项目。

### 待真机验收

在获准的安全测试源上记录设备、系统、浏览器版本和显示设置。当前回环服务只在本机可用。没有为本次测试开放局域网或公网。

- [ ] iOS Safari 和 Android Chrome 分别测试大字体、软键盘弹出收起、横竖屏、手势区和返回手势，核查选择框、按钮及草稿。
- [ ] 实际添加到主屏并独立启动，确认权限和本机存储是否与原浏览器共享。分别准备词书，飞行模式下从系统完全退出再启动、刷新续答。
- [ ] 恢复联网、多页、账户过期、切换账号、导出后在设备文件管理器核对。复核 Safari 下载和启用新版流程。
- [ ] 在专用设备测试实际低空间、浏览器自动回收、隐私模式和断电后恢复。禁止拿真实待传记录做实验。

### 交给协调窗口的范围外问题

共享 /wordbooks/import 的 CSV 预览遇到极端无空格长串会横向撑宽。用 mobile-offline-browser 的三行数据第一行（80 个 a、空格、418 个 b 和句号）在 390px 模拟中导入，innerWidth 1560，scrollWidth 2889。首跑点勾选超时。测试使用键盘完成数据准备，离线面板和独立页继续在手机尺寸触控验收。建议在共享预览容器及网格项目检查最小宽度和长串换行。本窗口未改公共导入页面、全局样式或导航。普通学习页原有同步徽标沿用原逻辑，断网且队列为空时可能仍显示“已同步”，上方另有明确断网提示。

## 截图和日志

位于 `/tmp/lexi-mobile-offline.GKA8Us`，仅供本机复核，可能随临时目录清理而消失。日志 `final-*.log`，最终哈希清单 `final-hash`、`worktree-hash`。基线复现和重跑过程见[窗口 D 任务报告](parallel/mobile-offline.md)。

| 内容 | 相对路径 |
| --- | --- |
| 同步骤修复对照 | shots/panel-320.png、shots/panel-landscape.png |
| 词书面板 | final-shots/mobile-books-320-16.png、mobile-books-320-24.png、mobile-books-390-16.png、mobile-books-1280-16.png、mobile-landscape.png |
| 列表、长词与判题 | final-shots/mobile-list.png、mobile-long-320.png、mobile-long-390.png、mobile-long-844.png、mobile-long-1280.png、mobile-answer.png |
| 额度、恢复与回执 | final-shots/mobile-quota.png、mobile-resume.png、mobile-waiting.png、mobile-confirmed.png、mobile-unconfirmed.png、mobile-mixed.png、mobile-switched.png |
| 断网和重连提示 | final-shots/offline-top.png、online-top.png |
| 更新和离线回退 | final/data/pwa-test/update.png、offline-mobile.png |
| 共享导入页异常 | mobile1-shots/mobile-failure.png |

## 隔离复验命令

在已核实的 Git 工作树执行。以下命令用于建立一次新的独立复验副本。恢复本次现场请按任务报告复用原临时根。确认端口空闲。PWA 脚本在执行期间会替换临时副本的 SW 及可选旧版静态文件，绝不能对预览或正式服务运行。保留原副本，任何哈希不一致均停止后续操作。

```sh
set -e
ROOT="$(mktemp -d /tmp/lexi-mobile-offline-review.XXXXXX)"
mkdir "$ROOT/build" "$ROOT/legacy" "$ROOT/database" "$ROOT/shots"
git archive b617267f0a1f9b049979802301efa743c2fca97f | tar -x -C "$ROOT/build"
git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public/offline.html public/offline-study.js public/sw.js | tar -x -C "$ROOT/legacy"
export LEXI_DATA_DIR="$ROOT/database" LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_APP_ORIGIN=http://127.0.0.1:41964
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN" LEXI_TEST_OUTPUT="$ROOT/shots"
export LEXI_V4_PUBLIC="$ROOT/legacy/public"
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright
export LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
cd "$ROOT/build"
npm ci --offline --no-audit --no-fund
npm test
npm run lint
npm run build
npm run test:api
node --experimental-default-type=module --experimental-strip-types --test tests/offline-study.test.ts tests/offline-export.test.ts tests/pwa-foundation.test.ts
shasum -a 256 public/sw.js public/offline.html public/offline-study.js public/offline-store.js > "$ROOT/hash"
if lsof -nP -iTCP:41964 -sTCP:LISTEN
then
  exit 1
fi
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41964 > "$ROOT/server.log" 2>&1 &
server_pid=$!
trap 'kill -TERM "$server_pid" 2>/dev/null || true' EXIT
for step in $(seq 1 60)
do
  grep -q Ready "$ROOT/server.log" && break
  sleep 0.2
done
grep -q Ready "$ROOT/server.log"
for suite in pwa offline-study offline-export mobile-offline
do
  shasum -a 256 -c "$ROOT/hash"
  rc=0
  node "tests/$suite-browser.mjs" || rc=$?
  shasum -a 256 -c "$ROOT/hash"
  test "$rc" -eq 0
done
# macOS 本机兼容检查，需要 Swift、AppKit 与 WebKit。
xcrun swiftc tests/mobile-offline-webkit.swift -o "$ROOT/webkit"
"$ROOT/webkit"
shasum -a 256 -c "$ROOT/hash"
kill -TERM "$server_pid"
wait "$server_pid" || true
trap - EXIT
```

若协调窗口没有指定 LEXI_V4_PUBLIC，PWA 脚本仍会核验并安装旧版 SW 字节，页面资源则为本次副本版本。完整旧外壳复验须按上面命令提供旧版资源。该脚本限定 /tmp/lexi-* 副本及同源回环参数，旧版哈希变化时应先核对对应版本。
