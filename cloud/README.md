# 词舟 · Cloudflare Pages 和 Supabase

这是独立的免费内测部署目标。原有 Next.js、SQLite 和本机备份流程继续使用。不要把蓝昴空间的项目、密钥、站名或数据库用在这里。

## 免费资源和发布顺序

1. 在 Supabase 账号核对所有组织的计划与活跃项目，确认仍有免费空位。只为词舟新开独立 Free 项目。若无名额，不暂停或删除其他项目，另行评估 Cloudflare D1。参考 [Supabase 价格](https://supabase.com/pricing)。
2. 在新加坡独立空项目核对数据表和迁移记录均为空，确认 pgcrypto 位于 extensions，再应用 [supabase.sql](supabase.sql)。词舟自有账户、会话、学习进度、回执和限流记录只保存在私有 schema。词舟不使用 Supabase Auth 创建用户，Supabase Auth 的独立开关须在控制台另行核查。
3. Cloudflare 为词舟单独创建 Direct Upload Pages 项目，只将下表的配置绑定到生产环境。使用 `wrangler pages secret bulk <本机私有配置文件> --project-name cizhou --env production`，预览环境不设置这些值。不要提交私有文件、上传源目录、把配置传入浏览器或在日志输出凭据。
4. 本机使用 Node 22，执行 `npm ci --include=dev`、`npm test`、`npm run test:pages`。用 `npm run build:pages -- --preview` 生成 build/pages-preview 用于本机演练。正式包在构建前只注入公开的 LEXI_SUPPORT_CONTACT，执行 `npm run build:pages`，输出 build/pages。构建基于受控目录副本，源站 API、数据库及离线审校工具不进入静态目录。不可把仓库根目录或演练包作为发布目录。
5. 核实账号、免费计划和项目名后，通过 `npx wrangler pages deploy build/pages --project-name <词舟项目名> --branch main` 发布。使用 `npm run check:public -- https://<词舟项目名>.pages.dev`，再测邀请制、换设备同步、导出、改密、离线、动态词书和大陆手机首次出题。只启用通过验证的版本。若 Pages 地址在目标网络不稳定，应先暂停扩大试用。
6. 发布前另行演练云数据库备份与恢复。SQLite 的备份脚本不覆盖 Supabase。不要通过回滚站点版本覆盖数据库。账号和数据结构与原本地库独立，已有数据不会自动迁移。

## 服务端配置

| 生产环境变量 | 含义 |
| --- | --- |
| LEXI_SUPABASE_URL | 词舟项目的 HTTPS 地址 |
| LEXI_SUPABASE_PUBLISHABLE_KEY | 该项目启用的 publishable key，服务端以 apikey 请求头传递 |
| LEXI_RPC_TOKEN | 本机密码学随机生成的 32 字节独立凭据，以 64 位小写十六进制保存 |
| LEXI_INVITE_CODES | 用英文逗号分隔的随机邀请码，每个可重复使用，不能公开发布 |

数据库只保存 LEXI_RPC_TOKEN 字符串的 SHA-256 小写十六进制摘要。在全新空表执行参数化语句 `insert into lexi_private.pages_key(digest_hex) values ($1)`，只传摘要。未配置时拒绝请求。变更或撤销该凭据会影响线上服务，需同时更新生产环境并重新发布。更换邀请码也需重新发布。Cloudflare 的历史部署地址可能仍引用原有配置，撤销时需检查并停用相应的旧部署。

公开函数 public.lexi_pages 用调用者权限执行，固定转交私有函数。只有匿名网关角色有执行路径，匿名和已登录 Supabase 角色均没有私有 schema 的使用权限与表的访问权限。私有函数拒绝带用户身份的请求，先核对 PostgREST 的 X-Lexi-Key 请求头，再处理任何动作。所有用户读写仅依据当前有效的词舟会话，不信任客户端提交的用户 ID。无需给 Pages 配置 service_role。可通过 `npm run test:pages` 验证缺失、错误和错误角色的凭据均被拒绝。

## 实现边界

- 用 Pages 的 [高级模式](https://developers.cloudflare.com/pages/functions/advanced-mode/) 与 [路由清单](https://developers.cloudflare.com/pages/functions/routing/) 只转发 API、运行时词书地址及其 Next 路由资源、离线入口。静态页面无需每次唤起 Worker。接口经同源 HTTPS 访问，浏览器不直连 Supabase。
- 数据库使用非公开 schema 与服务端专用 RPC。新库密码先在 Worker 取 SHA-256 十六进制值，再在 PostgreSQL 用独立盐 bcrypt 处理，凭据摘要也不能记录或外发。令牌只在浏览器的安全 HttpOnly Cookie 中传递，数据库保存令牌摘要。账号与网络地址摘要用于速率限制。
- 同步先取服务端版本和操作回执，调用与 SQLite 共用的验证与计算，再按版本提交。并发冲突将重新读取，最多尝试三次。AI 在云端禁用，不配置模型密钥。
- 本地测试使用内存 PGlite 和打包后的 Worker。用新的浏览器上下文执行游客回归。配置 LEXI_PWA_ORIGIN、LEXI_PWA_PLAYWRIGHT 和 LEXI_PWA_CHROME 后运行 `node --experimental-default-type=module --experimental-strip-types tests/open-wordbooks-browser.mjs`。另行验证真实账号同步、Cloudflare CPU 限制、移动设备和不同网络下的访问情况。
