# 待同步明细

从「我的词书 → 离线学习」展开「待同步明细」。手机也可以从「更多 → 离线准备」进入。键盘可用 Tab 移到按钮，按 Enter 或空格展开、收起。

## 怎么看数字

明细仅统计当前账号在这个浏览器中的待传操作。只列有记录的类别。对同一个词先作答再收藏，会计为两条操作。其他设备上的待传记录要在对应设备查看。

|显示|含义与建议|
|---|---|
|有待传记录|保留页面，网络稳定后等待自动补传。|
|本机待同步 0 条|本机当前没有可见的待传操作。仍应在稳定联网后进入「账号与同步」核对原账号和同步结果。|
|本机待同步数量未知|当前无法可靠计数。保留页面，检查账号、网络和浏览器存储权限。不要清除站点数据。登录过期时请重新登录原账号。|

浏览器显示在线只代表网络可能可用。即使本机队列为空，也无法据此证明服务器已收到全部记录。恢复连接时，其他标签页可能已开始补传。同步中、等待回执，或仍有待传但浏览器未明确报告离线时，概览和明细会暂时隐藏数量。原「检查这台设备」可独立显示当时核对一致的在盘数量。

## 统计与隐私边界

|存储的操作类型|显示名称|
|---|---|
|`answer`|选择题作答|
|`word-collection`|收藏与自评|
|`spelling-attempt`|拼写记录与设置|
|`study-plan`|学习计划|
|`preferences`|每日目标与当前词书|
|`wordbook-import`|添加词书|
|`wordbook-update`|词书管理|
|`import`|带入本机进度|

- 原离线准备摘要读取当前账号已保存的操作时，一并统计类别。分类核对键与操作编号、类型、时间、时区和必要字段是否存在。它不检查答案正文、词书内容或导入进度是否有效，也不据此预测服务器能否接收。
- 展开时只复核当前账号的访问状态与相关键名，使用已有摘要与内存计数。不会为明细重新打开词书、答案、用户缓存或其他账号的操作。面板只接收分类名称、数量和显示状态。收起时移除明细内容，换号后重新确认。
- 读取失败、损坏的键或记录头、未知类型、缺键、计数不一致、锁定或过期都不会用旧数字补位。相同文档中若有外部工具静默改写同一个键的值，又没有发出任何变更事件，需等下一次原有摘要刷新才可反映变化。
- 展开和收起不会触发同步、重试、写入、清空、下载、导航或应用更新。应用原有的定期同步、切回页面和重新联网检查仍会运行。离线练习页的使用方式不变，详见[设备检查](device-readiness.md)。

## 隔离复验

使用独占的生产归档、空闲的回环端口、独立临时数据库和全新浏览器上下文。请勿在有人使用的预览上运行 PWA 测试，该测试会暂时更换公开离线文件。下面以 D 的功能提交为例，在仓库中用 zsh 执行。若 42034 已占用，选择不与其他任务和旧预览冲突的端口，同时调整两个访问源。真实测试记录见[窗口 D 报告](parallel/queue-observer.md#queue-final)。

```sh
set -e
set -o pipefail
R=$(mktemp -d /tmp/lexi-queue-observer.XXXXXX)
mkdir "$R/site" "$R/old9" "$R/database"
git archive d740a699fd16a7a246ebf8f8dc1167c99b9c36ea | tar -x -C "$R/site"
git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public | tar -x -C "$R/old9"
export LEXI_DATA_DIR="$R/database" LEXI_ISOLATED_PREVIEW=1
export LEXI_APP_ORIGIN=http://127.0.0.1:42034
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN" LEXI_V4_PUBLIC="$R/old9/public"
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright
export LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export NEXT_TELEMETRY_DISABLED=1
unset OPENAI_API_KEY LEXI_AI_API_KEY
cd "$R/site"
shasum -a 256 public/{sw.js,offline.html,offline-store.js,offline-study.js} > "$R/shell.sha"
(cd "$R/old9" && shasum -a 256 public/{sw.js,offline.html,offline-store.js,offline-study.js} > "$R/old9.sha")
npm ci --offline --no-audit --no-fund
npm test
node --experimental-default-type=module --experimental-strip-types --test tests/queue-observer.test.ts
npm run lint
npm run build
node node_modules/typescript/bin/tsc --noEmit
npm run test:api
npm run test:wordbooks
npm run test:content
npm run test:quality
npm run test:ai
printf '%s\n' "$R"
```

在新终端将 R 设为上一步打印出的临时根，使用同一个空闲端口启动独占服务。下面的命令会检查构建和临时库目录是否存在。

```sh
test -f "$R/site/.next/BUILD_ID" && test -d "$R/database" || exit 1
cd "$R/site" || exit 1
export LEXI_DATA_DIR="$R/database" LEXI_ISOLATED_PREVIEW=1
export LEXI_APP_ORIGIN=http://127.0.0.1:42034
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN" NEXT_TELEMETRY_DISABLED=1
unset OPENAI_API_KEY LEXI_AI_API_KEY
NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 42034
```

核实当前进程的工作目录、端口及临时数据目录后，回到原终端串行执行下列脚本。结束后在服务终端用 Ctrl+C 停止本次服务。

```sh
verify_queue_shells () {
  shasum -a 256 -c "$R/shell.sha"
  (cd "$R/old9" && shasum -a 256 -c "$R/old9.sha")
}
for suite in device-readiness mobile-offline offline-study offline-export integration-v012 pwa queue-observer
do
  export LEXI_TEST_OUTPUT="$R/$suite" LEXI_INTEGRATION_SHOTS="$R/$suite"
  mkdir "$R/$suite"
  verify_queue_shells
  result=0
  NODE_ENV=production node --experimental-default-type=module --experimental-strip-types "tests/$suite-browser.mjs" > "$R/$suite.log" 2>&1 || result=$?
  verify_queue_shells
  test "$result" -eq 0
done
```

专项用临时账号实际离线答题、切换当前词书，以合成操作补足其他六类。测试程序在交互前后独立读取临时服务端进度和修订号，对比本机存储、队列、离线位置和公共缓存。交互期间单独监测浏览器请求、导航和存储等调用。双标签补传、扣留回执、重放批次、模拟存储异常、锁定和切换账号均由测试程序在审计区间外安排。截图保存在各自目录，PWA 截图在临时 site/data/pwa-test 中。
