# 0.17.0（公网发布准备 M1）窗口 C · public-launch-pages · 公开隐私页与 AI 公开状态开关

- 任务代号与范围：`public-launch-pages`（词舟 0.17.0 公网发布准备 M1 窗口 C）。仅修改 `lib/server/ai-config.ts`、`app/api/ai/feedback/route.ts`、`lib/ai/feedback.ts`、`components/ai-practice.tsx`；新增 `app/privacy/page.tsx`、`app/privacy/privacy.module.css`、`tests/public-launch-pages.test.ts`、`tests/public-launch-pages-browser.mjs`、`docs/parallel/public-launch-pages.md`；仅在当前工作树 `HANDOFF.md` 末尾追加小节。**未修改** `components/app-shell.tsx`、`components/landing-page.tsx`、`components/account-page.tsx`、`public/sw.js`、`package.json`、`package-lock.json`、`README.md`、`PLAN.md` 或主仓库。
- 状态：已完成本机验收并提交，已停止全部临时子进程与本工作树写入（待协调窗口统一审阅与接入公共导航/页脚链接）。
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/public-launch-pages/lexi-study`
- 分支 / 固定基线：`codex/public-launch-pages` / `90caa8033f560ad8c6d46162a70c94728f4ea1e2`
- 临时根与端口：`/tmp/lexi-public-launch-pages.RmyEDz`（`LEXI_DATA_DIR=/tmp/lexi-public-launch-pages.RmyEDz/database`、`logs/`、`shots/`），专用回环端口 `127.0.0.1:42183`（验收完成后已停止子进程并确认端口释放）。

## 设计与关键实现

1. **AI 公开状态开关（`LEXI_AI_PUBLIC_MODE`）**：
   - 在 `lib/ai/feedback.ts` 导出 `export type AiPublicMode = "auto" | "coming-soon" | "hidden" | "enabled"`，并在 `PracticeCatalog` 中新增可选字段 `publicMode?: AiPublicMode` 以兼容既有测试。
   - 在 `lib/server/ai-config.ts` 重新导出 `AiPublicMode`，新增 `readAiPublicMode(env = process.env): AiPublicMode` 与 `assertAiPubliclyEnabled(env = process.env): AiPublicMode`：
     - 未设置、空字符串、`"auto"` 或无法识别的值均按 `"auto"` 处理，100% 向后兼容已有行为：未配置密钥或模型时 `readAiConfig` 仍抛 `503 AI_NOT_CONFIGURED "尚未配置 AI 服务"`，`aiConfigurationStatus()` 返回 `{ configured: false, publicMode: "auto", serviceMessage: "尚未配置 AI 服务" }`；已配置且校验通过时返回 `{ configured: true, publicMode: "enabled", serviceMessage: "AI 服务已配置，提交后由模型生成点评。" }`。
     - 设为 `"coming-soon"` 时，无论是否配置密钥，`assertAiPubliclyEnabled` 与 `readAiConfig` 均在任何模型调用或限流扣减前拦截并抛出 `503 AI_COMING_SOON`（`"AI 翻译点评公测筹备中，暂未开放。"`）；`aiConfigurationStatus()` 返回 `{ configured: false, publicMode: "coming-soon", serviceMessage: "AI 翻译点评公测筹备中 · 暂未开放" }`。
     - 设为 `"hidden"` 时，同理在入口拦截并抛出 `503 AI_DISABLED`（`"AI 翻译入口当前未开放。"`）；`aiConfigurationStatus()` 返回 `{ configured: false, publicMode: "hidden", serviceMessage: "AI 翻译入口当前未开放，可继续使用语境练习、错题本与专项复习。" }`。
   - 在 `app/api/ai/feedback/route.ts` 中，`GET` 复用 `...aiConfigurationStatus()` 自动带出 `publicMode`；`POST` 在登录态校验与同源请求体校验之后、`submitTranslation` 之前调用 `assertAiPubliclyEnabled()` 入口拦截，确保 `coming-soon` / `hidden` 状态直接返回 `503` 及对应 `code`，不触发任何模型调用（`lib/server/ai-service.ts` 内部的 `dependencies.readConfig()` 同样调用 `readAiConfig()` 形成双重保护）。
   - 在 `components/ai-practice.tsx` 中，当 `catalog?.publicMode === "coming-soon"` 或 `"hidden"` 时，隐藏 `<form>` 提交表单、不显示红色报错框（`[role="alert"]`），渲染友好状态卡片与前往 `/study`、`/app` 的 `47px` 按钮（`.button-large`）；`"auto"` 与 `"enabled"` 行为完全保持不变。

2. **公开隐私与数据说明页（`app/privacy/page.tsx` + `app/privacy/privacy.module.css`）**：
   - 直接置于 `app/privacy/` 路由下（不进入 `(workspace)/` 壳层），匿名可直接访问、不读取用户数据库、不触发 `/api/*` 请求、兼容 `cacheComponents: true`，生产构建输出为纯静态页面 `○ /privacy`。
   - 沿用 `app/globals.css` 的品牌标识、浅色纸感卡片与墨绿按钮视觉语言，使用独立 CSS Module 保障 `320px`/`390px`/`1280px` 零横向溢出、所有链接/按钮高度 `>= 44px`、清晰 `:focus-visible` 焦点环。
   - 按实际代码行为分 5 段平实说明（无夸大安全承诺）：
     1. 账号与学习数据（用户名、显示昵称、加盐 `scrypt` 密码哈希、答题/错题/排期/生词本/已记录拼写次数/自定义词书；明确不保存明文密码与拼写输入原文）；
     2. 会话 Cookie 与本地浏览器缓存（`HttpOnly`、`SameSite=Lax` 会话 Cookie、`lexi-pending-v1:` 待同步队列与主动准备的离线副本存放规则、共享设备退出与清理提示）；
     3. 个人数据导出与备份核对（`/account` 导出完整学习 JSON、`/account/check-export` 本机浏览器内存只读校验与对照，不主动上传或覆盖账号进度）；
     4. 修改密码与无法自助找回说明（已登录用户可在账号页在线修改密码并立即使其他设备登录失效；暂不提供短信/邮箱自助找回密码，忘记密码需联系管理员在服务端协助重置；读取可选环境变量 `process.env.LEXI_SUPPORT_CONTACT?.trim()` 展示公开联系方式或清晰占位说明）；
     5. AI 翻译与外部请求边界（常规选词、练习、离线学习与三册试学词书均在自有服务/本地运行，不调用外部 AI 模型；AI 翻译点评仅在未来开启并由用户主动提交译文时发送该题信息）。
   - 顶部与底部提供返回 `/`（首页介绍）、`/app`（学习工作台）与 `/account`（账号与同步）的清晰入口。

## 文件变更清单

- 修改：`lib/ai/feedback.ts`
- 修改：`lib/server/ai-config.ts`
- 修改：`app/api/ai/feedback/route.ts`
- 修改：`components/ai-practice.tsx`
- 新增：`app/privacy/page.tsx`
- 新增：`app/privacy/privacy.module.css`
- 新增：`tests/public-launch-pages.test.ts`
- 新增：`tests/public-launch-pages-browser.mjs`
- 新增：`docs/parallel/public-launch-pages.md`
- 末尾追加：`HANDOFF.md`

## 实际检查与结果

全部以下检查均在最终代码与测试编辑之后执行，结果均为零失败（日志均保存于 `/tmp/lexi-public-launch-pages.RmyEDz/logs/`）：

- `npm run lint`：通过（`logs/lint.log`）。
- `npm run build`：通过，53/53 页面生成完成，`/privacy` 为 `○ (Static)`，`BUILD_ID` 为 `6V1MoSjmElZ3cBHma-XDH`（`logs/build.log`）。
- `node node_modules/typescript/bin/tsc --noEmit`：通过（`logs/tsc.log`）。
- `npm test`：**314/314 通过**（含原有 311 项与新增 `tests/public-launch-pages.test.ts` 3 项，0 失败、0 跳过，`logs/npm-test.log`）。
- `node --experimental-default-type=module --experimental-strip-types --test tests/public-launch-pages.test.ts`：**3/3 通过**（`logs/unit-special.log`）。
- `npm run test:api`：通过（临时端口 `63623`，`logs/test-api.log`）。
- `npm run test:wordbooks`：通过（`logs/test-wordbooks.log`）。
- `npm run test:content`：通过（`logs/test-content.log`）。
- `npm run test:quality`：通过（`logs/test-quality.log`）。
- `npm run test:ai`：通过（仅本地注入模拟响应，未调用真实模型，`logs/test-ai.log`）。
- `tests/public-launch-pages-browser.mjs`（端口 `127.0.0.1:42183`，Google Chrome `159.0.8154.60`，`LEXI_DATA_DIR=/tmp/lexi-public-launch-pages.RmyEDz/database`，`logs/browser.log`）：**通过**：
  - 匿名访问 `/privacy` 返回 HTTP 200，`320×680`、`390×844`、`1280×900` 均零横向溢出、全部链接/按钮高度 `>= 44px`，加载阶段零 `/api/*` 请求、零控制台/页面/请求错误；键盘 `Tab` 焦点环清晰并可跳转 `/app`、`/`、`/account`。
  - 分别以 `LEXI_AI_PUBLIC_MODE=coming-soon` 与 `LEXI_AI_PUBLIC_MODE=hidden` 启动隔离生产服务（同时配置模拟密钥与本地 stub 地址），在 Chrome 159 访问 `/ai-practice` 验证提示友好、无提交表单、无红色报错框（`[role="alert"]` 为空）、返回 `/study` 与 `/app` 按钮 `>= 44px` 且 `320/390/1280px` 零溢出；`POST /api/ai/feedback` 分别被 `503 AI_COMING_SOON` 与 `503 AI_DISABLED` 拒绝，本地 stub 模型调用次数为 `0`。
  - 已实际查验 `/tmp/lexi-public-launch-pages.RmyEDz/shots/` 下渲染截图（`privacy-{320,390,1280}.png`、`ai-coming-soon-{320,390,1280}.png`、`ai-hidden-{320,390,1280}.png`）。
- 端口释放核验：`lsof -nP -iTCP:42183 -sTCP:LISTEN` 无输出，临时服务已全部停止；未接触主仓库、正式 `data/` 或任何历史端口。

## 真实边界与局限说明

- **公共导航/页脚与修改密码功能尚未在本分支接入**：按任务隔离边界，未修改 `components/app-shell.tsx`、`components/landing-page.tsx` 与 `components/account-page.tsx`；`/privacy` 页面链接入口及账号页在线修改密码界面由协调窗口合并后统一接入与联测。
- **`LEXI_SUPPORT_CONTACT` 为构建期读取**：因 `/privacy` 为兼容 `cacheComponents: true` 的纯静态预渲染页面（`○ /privacy`），`process.env.LEXI_SUPPORT_CONTACT?.trim()` 在 `next build` 时求值并写入静态页面；未在构建期设置时展示默认占位说明，若变更该环境变量需重新构建。
- **未执行真实外部模型与真机实测**：AI 测试均使用本地 stub 与注入反馈，真实调用次数为 `0`；浏览器测试基于桌面无头 Chrome 159 模拟触控与窄屏，未在实体手机或 Safari 实机验证。
