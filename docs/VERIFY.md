# 验收命令现状

本文于 2026-12-26 整理，记录**当前可执行**的验收命令及其边界。历史任务报告中的旧命令与当时的验收结论按原样保留。

## 当前可用脚本

以 `package.json` 为准，共 11 项：

| 命令 | 用途 |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js 开发、生产构建、启动 |
| `npm run lint` | ESLint（可加 `-- --max-warnings=0`） |
| `npm test` | `node --experimental-default-type=module --experimental-strip-types --test tests/*.test.ts` |
| `npm run test:api` | 临时 API 与服务端检查 |
| `npm run check:public` | 公开访问检查 |
| `npm run test:ai` | 模拟 AI 反馈（**不是真实模型调用**） |
| `npm run test:pages` | Cloudflare Pages 页面检查 |
| `npm run build:pages` | 生成 Pages 构建产物（本地演练使用 `npm run build:pages -- --preview`） |
| `npm run backup` | SQLite 在线备份（涉及真实数据前按 `AGENTS.md` 执行） |

类型检查没有专用脚本，用 `npx tsc --noEmit --incremental false`。该命令依赖 Next 生成的全局类型，全新克隆若尚未跑过 `next dev` / `next build`，会报 `PageProps` / `LayoutProps` 未定义——属环境未初始化，不是代码错误。

## 已移除的三个历史脚本

历史文档共 54 份文件仍引用 `test:wordbooks`、`test:content`、`test:quality`，当前 `package.json` 中均**不存在**。对应内容校验已并入 `npm test`，现有相关单测包括 `tests/m21-content.test.ts`、`tests/wordbook-editor.test.ts`、`tests/wordbook-import.test.ts` 等。

| 旧脚本 | 现在用什么 |
| --- | --- |
| `npm run test:wordbooks` | `npm test` |
| `npm run test:content` | `npm test` |
| `npm run test:quality` | `npm test` |

处理原则：**历史验收记录里的旧命令不改**（那时确实存在，改了等于改写历史）；只把面向未来的操作指引改为 `npm test`。已更新的 5 处面向未来的操作指引：`docs/CONTENT-REVIEW.md`、`docs/content-trial.md`、`docs/mobile-acceptance.md`、`docs/parallel/content-trial.md`（指引句与复验命令示例两处）。其余为历史验收记录或当时的命令日志，一律原样保留。

## Windows 侧实测边界（2026-12-25）

环境：Node 22.23.4、npm 10.9.9、registry 为 `registry.npmmirror.com`。

- `npm ci` 会在 `better-sqlite3` 处失败：需要 Visual Studio 2017+ 与「Desktop development with C++」工作负载。用 `npm ci --ignore-scripts --prefer-offline --no-audit --no-fund` 可装上全部 418 个包用于纯 TS 单测与 lint，但原生 binding 未编译，数据库相关检查不可用。
- `npm test`：**520 项中 506 通过、14 失败**。失败集中在 `tests/backup-ops.test.ts`、`tests/restore-drill.test.ts` 与 `tests/study-reports.test.ts` 的时区用例（如 `438 !== 384`、`1 !== 2`），是 macOS/Windows 平台差异，**不是回归**。本项目原验收环境为 macOS，Windows 结果仅作交叉参考。
- `npm run lint -- --max-warnings=0`：通过，零警告。
- `npx tsc --noEmit --incremental false`：全新克隆下报 3 个 `PageProps` / `LayoutProps` 缺失，原因见上。
- 未执行：`npm run build`、Pages 构建、Chrome 回归、真机验收、真实模型调用、数据库备份与恢复演练。

## 完整验收仍以 macOS 为准

[设计 12 连续研习](parallel/integration.md#design12-integration)可用 `node tests/day-night-reading-browser.mjs` 复验。在独立访客构建上设置 `LEXI_APP_ORIGIN` 为本机 `127.0.0.1` 的完整 HTTP 地址，`LEXI_PWA_PLAYWRIGHT` 指向本机 Playwright 模块，`LEXI_READING_BROWSER` 依次用 `chromium`、`webkit`、`firefox`。使用已安装的 Chrome 时以 `LEXI_PWA_CHROME` 指定可执行文件。脚本依次跑白天和夜晚。实机输入法、键盘、朗读和连续使用单列在 [Android 验收安排](parallel/integration.md#design12-android)。

[M21 第十六轮](parallel/integration.md#m21-sixteenth)在日夜版通过 `npm test` **529/529**、类型检查和零警告 lint。运行 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 核对八册各前 1,600 词与小舟前 240 词。单独运行 `node --experimental-default-type=module --experimental-strip-types --test tests/m21-content.test.ts` 可复验同句不同词、单空还原，以及无模型配置下的 7,440 次本地问答。测试会拦截并统计 `fetch` 调用。此项只验证这些问答，不涵盖断网启动或手机输入法。

[日夜界面接入](parallel/integration.md#m21-day-night-integrated)后，集成线 `npm test` **527/527**。浏览器专项包含 `tests/day-night-browser.mjs`、`tests/day-night-pages-browser.mjs`、`tests/day-night-folio-browser.mjs`、`tests/m21-study-browser.mjs` 和 `tests/m21-consolidation-browser.mjs`。使用隔离预览与临时数据，安装提示的更新测试只在可丢弃的构建副本运行。

[M21 第十五轮](parallel/integration.md#m21-fifteenth)原界面在 macOS 通过 `npm test` **525/525**。运行 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 检查八册各前 1,500 词、各前 225 词的小舟提示和例句、查词次例及全库待核项。

[M21 第十四轮](parallel/integration.md#m21-fourteenth)在 macOS 集成线通过 `npm test` **523/523**、`npx tsc --noEmit --incremental false` 和 `npm run lint -- --max-warnings=0`。用 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending` 复核各册前 1,400 词、前 210 词的小舟素材和全库待核项。日夜候选版的 525 项单测另计。

`05ff219`（M21 第十三轮）的 macOS 侧 `npm test` 为 **521/521** 通过，`npx tsc --noEmit` 零错误，`npm run lint -- --max-warnings=0` 零警告。

按 `docs/PARALLEL.md` 与 `docs/RECOVERY.md`，集成阶段的完整验收包括 `npm test`、`npm run lint`、`npm run build`、`npm run test:api`、受影响的浏览器流程与手机尺寸检查，并分别写清 AI 模拟验证与真实调用、PWA 离线提示与完整离线学习。本文不替代该流程，只避免接手者照旧文档执行已失效的命令。

[M21 第十七轮](parallel/integration.md#m21-seventeenth)在隔离构建上通过 `npm test` **538/538**、`npm run build`（55 页）、`npx tsc --noEmit --incremental false`、`npm run lint -- --max-warnings=0`、`npm run build:pages -- --preview`（45 页）、`npm run test:api`、本地注入响应的 `npm run test:ai` 和 `npm run test:pages`。语境审计命令仍为 `node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts --pending`，本轮核对中考全册 1,601 词、另七册各前 1,700 词、小舟前 255 词和全库待补译文。浏览器脚本在独立临时库中由 `~/.local/bin/mac-heavy` 串行执行，Playwright 使用单实例，逐个跑 Chrome、Firefox、WebKit，避免在 16 GB Mac 上叠加浏览器进程。上述结果不包括真实 Android/iOS、真实语音听感、真人内容审校或真实模型调用。
