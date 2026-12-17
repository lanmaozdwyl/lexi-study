# 词舟 · Cloudflare Pages 和 Supabase

这是独立的免费内测部署目标。原有 Next.js、SQLite 和本机备份流程继续使用。不要把蓝昴空间的项目、密钥、站名或数据库用在这里。

## 免费资源和发布顺序

1. 在 Supabase 账号核对所有组织的计划与活跃项目，确认仍有免费空位。只为词舟新开独立 Free 项目。若无名额，不暂停或删除其他项目，另行评估 Cloudflare D1。参考 [Supabase 价格](https://supabase.com/pricing)。
2. 只在全新的词舟空项目执行 [supabase.sql](supabase.sql)。不导入开发数据。核对 pgcrypto 安装在 extensions、角色授权正确、匿名和普通用户不能执行 lexi_api 或读取 lexi_private。词舟保留用户名与邀请码，不用 Supabase Auth 的公开注册，在项目中关闭不需要的 Auth 注册和其他公开入口。
3. Cloudflare 创建独立的 Direct Upload Pages 项目，使用免费的 pages.dev 地址。仅在生产环境绑定三个机密变量。LEXI_SUPABASE_URL 为该项目的 https://项目标识.supabase.co 地址，LEXI_SUPABASE_SECRET 为仅在服务端使用的 Supabase secret key，LEXI_INVITE_CODES 为至少一个随机邀请码，多项用英文逗号分隔。不要在仓库、构建变量、浏览器或日志中放置密钥。不要为不受信任的预览配置生产凭据。
4. 本机使用 Node 22，执行 `npm ci --include=dev`、`npm test`、`npm run test:pages`。用 `npm run build:pages -- --preview` 生成 build/pages-preview 用于本机演练。正式包在构建前只注入公开的 LEXI_SUPPORT_CONTACT，执行 `npm run build:pages`，输出 build/pages。构建基于受控目录副本，源站 API、数据库及离线审校工具不进入静态目录。不可把仓库根目录或演练包作为发布目录。
5. 核实账号、免费计划和项目名后，通过 `npx wrangler pages deploy build/pages --project-name <词舟项目名> --branch main` 发布。使用 `npm run check:public -- https://<词舟项目名>.pages.dev`，再测邀请制、换设备同步、导出、改密、离线、动态词书和大陆手机首次出题。只启用通过验证的版本。若 Pages 地址在目标网络不稳定，应先暂停扩大试用。
6. 发布前另行演练云数据库备份与恢复。SQLite 的备份脚本不覆盖 Supabase。不要通过回滚站点版本覆盖数据库。账号和数据结构与原本地库独立，已有数据不会自动迁移。

## 实现边界

- 用 Pages 的 [高级模式](https://developers.cloudflare.com/pages/functions/advanced-mode/) 与 [路由清单](https://developers.cloudflare.com/pages/functions/routing/) 只转发 API、运行时词书地址及离线入口。静态页面无需每次唤起 Worker。接口经同源 HTTPS 访问，浏览器不直连 Supabase。
- 数据库使用非公开 schema 与服务端专用 RPC。新库密码先在 Worker 取 SHA-256 十六进制值，再在 PostgreSQL 用独立盐 bcrypt 处理，凭据摘要也不能记录或外发。令牌只在浏览器的安全 HttpOnly Cookie 中传递，数据库保存令牌摘要。账号与网络地址摘要用于速率限制。
- 同步先取服务端版本和操作回执，调用与 SQLite 共用的验证与计算，再按版本提交。并发冲突将重新读取，最多尝试三次。AI 在云端禁用，不配置模型密钥。
- 本地测试使用内存 PGlite 和打包后的 Worker。真实 Supabase REST、线上域名、Cloudflare CPU 限制、HTTPS 和跨运营商体验仍需云端测试。
