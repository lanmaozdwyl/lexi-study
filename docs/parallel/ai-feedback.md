# 窗口 C：AI 翻译点评第一阶段

日期：2026-12-12（America/Los_Angeles）。本报告用于集成审阅；**未合并 main、未推送、未部署，未调用真实模型**。

## 保存位置与基线

- 主仓库：`/Users/lanmao/Documents/Codex/xingchi/lexi-study`。
- 基线：`f683584`（`docs: add isolated parallel task prompts`）。
- 分支：`codex/ai-feedback`。
- 实际开发 worktree：`/Users/lanmao/Documents/Codex/xingchi/lexi-study-ai-feedback`，已附加到本聊天。
- Codex 创建 worktree 的调用较迟才返回；为继续工作，先用 Git 创建上述目录。工具后来另建的 `/Users/lanmao/.codex/worktrees/ai-feedback/lexi-study` 为干净的 detached checkout，未用于本任务开发，勿把它当作任务成果。该目录因被工具标记为聊天主 checkout，归档工具拒绝移除；本任务提交都在上述 `codex/ai-feedback`。
- main 在并行期间有其他窗口的后续提交，本分支继续保持原基线，未把它们混入；集成窗口负责统一审阅。

## 已实现

- `/ai-practice` 独立页面，复用 AppShell；主导航未改动。登录后从服务器加载内置词条和当前账号已同步、未归档的自定义词条。客户端只收到编号、目标词和英文例句。
- `GET /api/ai/feedback` 返回当前账号可访问词条及非敏感配置状态，`POST` 接收且仅接收 `{ accountId, wordId, translation }`。服务端重新读取当前账号内容，校验账号、词条权限和归档状态，拒绝客户端额外提交的题干或参考答案字段。
- 反馈包含 `passed`、六类 `errorTypes`、中文 `explanation`、完整 `referenceTranslation` 和最多五条 `suggestions`。模型接收严格 JSON Schema，返回后独立校验字段、类型、长度、枚举和判分一致性。拒绝非法 JSON、代码围栏、额外字段、工具调用、拒答和截断响应。
- 所有模型返回值只当作数据，用 React 文本节点显示，不执行 HTML/Markdown/代码；没有工具调用能力。系统提示也区分数据与指令，但尚未通过真实模型评估提示注入抵抗或判分质量。
- 复用现有 Cookie 会话、同源校验、JSON 流式大小限制和 `no-store` 响应。未改登录协议、数据库 schema、同步协议、选择题判分、复习或学习统计。
- 译文最多 1200 个 JS 字符（与浏览器 maxlength 一致），请求总大小沿用 256,000 bytes 上限；服务端模型响应最大 32 KiB，限制输出 token 为 1200。
- 草稿在当前标签页的 sessionStorage 按账号隔离。超时、格式错误、断网及登录过期保留译文；刷新后恢复当前词条草稿，改译文清除旧点评，切题会清空并替换当前草稿，页面有明确说明。不持久保存反馈，不跨设备同步草稿。
- 页面返回焦点时刷新账号；提交含原账号 ID，并在成功响应后复查当前 Cookie 账号，避免把切换账号前的响应显示给新账号。

## 模型接口及配置方法

已实现一个 **OpenAI Chat Completions + JSON Schema structured output** 适配器，使用原生 fetch，无新增依赖。默认 `https://api.openai.com/v1/chat/completions`。可以配置采用相同协议的服务，但**兼容接口不代表任何供应商或模型已经通过真实验证**。需要支持 `response_format.type=json_schema`、`json_schema.strict=true`、`max_completion_tokens`、system/user messages，以及 `choices[0].message.content` JSON 文本和 `finish_reason=stop`。不支持这些字段的接口会报错，没有降级为未经校验的文本。

在实际运行此分支的服务器环境或被 Git 忽略的 `.env.local` 配置（不要使用 `NEXT_PUBLIC_`，不要把密钥发进聊天）：

```dotenv
LEXI_AI_API_KEY=<在本机填写服务商密钥>
LEXI_AI_MODEL=<有权使用且支持上述协议的模型名称>
LEXI_AI_BASE_URL=https://api.openai.com/v1
LEXI_AI_TIMEOUT_MS=12000
```

| 变量 | 规则 |
| --- | --- |
| `LEXI_AI_API_KEY` | 必填，仅服务端使用，缺失不发请求、不消耗限额，页面显示“尚未配置 AI 服务” |
| `LEXI_AI_MODEL` | 必填，不自动选择可能收费的模型；缺失同样视为未配置 |
| `LEXI_AI_BASE_URL` | 可选，默认上述 `/v1`；程序追加 `/chat/completions`，不要填写完整 endpoint；仅 HTTPS，本地回环地址允许 HTTP；禁止 URL 凭据、查询参数和片段，禁止跳转 |
| `LEXI_AI_TIMEOUT_MS` | 可选，每次尝试超时，默认 12000ms，允许 1000–20000 的整数 |
| `LEXI_APP_ORIGIN` | 复用项目现有配置，必须与访问源完全一致，用于 POST 同源检查 |
| `LEXI_DATA_DIR` | 复用现有配置；本任务所有验证均指向临时目录，未使用主仓库 data/ |

配置后重启服务，登录临时账号，打开 `/ai-practice`，确认“AI 服务已配置”后再提交。此状态只说明配置格式通过，不代表已连接服务或通过真实调用验收。提交会把例句、目标词释义、解析和译文发送给配置的模型，页面有说明；不发送账号、Cookie、进度或密码。服务密钥与地址不返回前端。未配置时没有模拟回退模式。

当前没有密钥/没有授权发起收费验证，因此本任务没有访问真实模型，也没有确定可用模型名。真正可用需用户自行配置有额度、支持上述协议的服务，并另行授权后执行一组真实质量及延迟验收。

## 超时、重试与用量边界

- 每次提交最多两次模型请求：首次失败仅在网络错误、超时或 HTTP 500/502/503/504 时等待 250ms 后重试一次。HTTP 400/401/403/429、结构化输出不合法、截断、拒答不自动重试。浏览器最大等待 45 秒；服务端默认最多约 24.25 秒，配置最大值时约 40.25 秒。
- 超时重试可能发生在供应商已处理但响应丢失之后，因而可能产生重复用量；页面不会自动反复提交。用户点击重试是新提交。
- 进程内限额固定为：每账号每 UTC 小时 12 次、每 UTC 日 40 次；全服务每 UTC 日 200 次；每账号最多一个处理中请求，全局最多四个。失败的模型提交也占用次数；自动重试包含在该提交内，最多让请求量翻倍。
- 超限返回 429、错误码和 `Retry-After`。没有配置、鉴权/权限/输入失败不占用次数。
- 限额存在单进程内存中，重启会清零，多实例不共享；**不是持久账单预算**。当前适合单机内测。公网或多实例前需集成窗口加入持久共享限额和供应商侧用量预算；不以改 schema 为代价扩大本阶段范围。
- 不记录密钥、译文或供应商原始报错；向客户端返回可理解且不含内部诊断的错误。

## 实际验证

使用 worktree 自己安装的依赖（`npm ci --no-audit --no-fund`），未改 package.json/锁文件。安装出现原项目 ESLint 10 与部分插件 peer 范围警告；最终 lint 实际通过。

执行并通过：

```sh
npm test
npm run lint
npm run build
npm run test:api
node --experimental-default-type=module --experimental-strip-types scripts/verify-ai-feedback.mts
git diff --check
```

- **50/50 逻辑测试通过**，含新增 9 项 AI 测试：成功结构、非法 JSON/Schema、拒答/截断/工具调用/超大响应、超时（包含慢响应流）、最多一次重试、配置校验、无配置不调用、账号/词条权限、归档、输入限制、各级限额、失败释放并发和进度不变。提供方响应通过依赖注入，均非真实 AI。
- 生产构建含 TypeScript 检查和 `/ai-practice`、`/api/ai/feedback`。首轮发现 Cache Components 不允许 runtime 路由声明，已按安装版本文档移除；首次类型检查发现 Next 扩展 ProcessEnv 要求 NODE_ENV，改为最小配置字典输入后通过。React effect lint 与一处测试计数错误也已修复后通过。
- 原有 API 回归使用自身随机端口/临时数据库，通过注册登录、同步、导入/管理、账号隔离、同源、退出、页面路由及临时数据库备份。不等于正式数据库备份。
- 新增 AI HTTP 脚本启动生产服务（随机端口/临时数据库）和本地注入的 HTTP provider，覆盖真实 HTTP 路由的未登录/退出、Cookie、同源/cross-site、类型/大小、账号切换保护、未配置、两个账号自定义内容隔离、完整成功返回、非法 JSON、超时及重试、处理中/小时限额、归档和进度保持不变。它显式覆盖密钥变量并只指向本地 stub，最后停止服务并删除临时数据，不访问真实模型。
- 浏览器：当前任务专用 IAB 会话、独立端口 3213/本地 stub 3214、临时数据库及临时账号。验证未登录提示、注册登录、未配置禁用提交、草稿刷新恢复、明确标注“本地模拟测试”的成功反馈、编辑清除旧反馈、非法 JSON 失败保留草稿、切题清空、退出后隐藏表单。桌面截图检查通过；约 390×844 的 viewport 检查为单列，DOM 测量有效内容/视口同为 375px，无横向溢出。不是手机实机或完整无障碍验收。
- **真实调用次数 0**；没有模型质量、真实供应商兼容性、真实费用、延迟、手机实机或公网验收。
- 未操作既有 3000 服务，没有迁移或批量修改实际学习数据，因此未执行正式数据库备份。浏览器与接口数据均为临时测试数据。

## 预览和集成

在上述 worktree 中（选择未占用的端口），可使用单独临时数据启动：

```sh
LEXI_DATA_DIR="$(mktemp -d /tmp/lexi-ai-preview.XXXXXX)" \
LEXI_APP_ORIGIN=http://127.0.0.1:3213 \
npm run dev -- --hostname 127.0.0.1 --port 3213
```

打开 `http://127.0.0.1:3213/account` 创建临时账号，再访问 `http://127.0.0.1:3213/ai-practice`。配置前会显示未配置提示。上述临时目录需自行记录，结束测试停服务后可删除；不要改为主项目 `data/`。不同端口仍共享同主机 Cookie，应使用独立浏览器会话。浏览器模拟验收服务和本地 stub 收尾已停止，不对用户长期提供模拟结果。

本次改动范围为 `app/ai-practice/`、`app/api/ai/feedback/`、`components/ai-practice*`、`lib/ai/`、四个 `lib/server/ai-*.ts`、`tests/ai-feedback.test.ts`、`scripts/verify-ai-feedback.mts`、本报告和 HANDOFF。未改全局样式、依赖、README、PLAN、版本号或导航。

集成建议：统一接入 AI 页面导航与配置说明，合并 HANDOFF 的有效记录；README/PLAN 中“未实现 AI”的旧描述需由集成窗口更新为“独立入口已实现，真实服务待配置验证”。保留 AI 与选择题统计隔离。后续待明确模型供应商/模型、真实质量标准、持久用量与滥用控制、是否保存翻译历史，再考虑与学习计划联动。
