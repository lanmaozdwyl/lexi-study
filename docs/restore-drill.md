# 临时 SQLite 备份与恢复演练

本手册用于在独立本机 worktree 内验证 SQLite 在线备份及恢复流程。每次演练只创建合成词书、虚构账号和全新的临时数据库。脚本只接受本任务 `/tmp/lexi-restore-drill.XXXXXX/database` 结构，不接受现有数据库或任意备份路径，也不覆盖恢复目标。

本演练不是正式服务恢复，也不验证异地备份、磁盘故障、权限策略、密钥托管、跨版本升级或公网切换。它不会提供把备份放入正式站点的命令。正式恢复的目标、备份选择、停机窗口、回退点、数据损失接受标准及批准人仍需由服务负责人单独决定。

## 环境与安全边界

- 在本任务 worktree 运行，不在主工作树、正式服务目录或正在使用的预览目录构建。
- 数据库、账号及日志只能放在本轮新建的 `/tmp/lexi-restore-drill.*` 临时根。不要把真实数据库、既有备份、密钥或账号输入脚本。
- 脚本只在 `127.0.0.1` 启动测试服务。优先使用 `41984`，若被占用则选择避开保留端口的空闲回环端口，不结束现有进程。
- 恢复目标由脚本在本轮目录内新建。它只复制通过哈希与 SQLite 检查的单一 `.sqlite` 文件，不复制 `-wal`、`-shm` 或其他旁文件。
- 演练进程不输出用户名、密码、Cookie、令牌或完整账号数据。它只输出固定成功/失败摘要和耗时。
- 保留临时目录以供本次验收复核。确认不再需要并经任务负责人批准后，可由负责人单独清理整个任务临时根。不要用脚本覆盖或回收其中的演练目录。

## 运行演练

先确认 worktree 和分支，再创建一个从未使用过的临时根。以下命令仅设置本机测试配置：

```bash
cd /Users/lanmao/.codex/worktrees/restore-drill/lexi-study
TASK_ROOT="$(mktemp -d /tmp/lexi-restore-drill.XXXXXX)"
chmod 700 "$TASK_ROOT"
mkdir -m 700 "$TASK_ROOT/database"
export LEXI_DATA_DIR="$TASK_ROOT/database"
export LEXI_APP_ORIGIN="http://127.0.0.1:41984"
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN"
export LEXI_ISOLATED_PREVIEW=1
export NODE_ENV=production

npm run build
node --experimental-default-type=module --experimental-strip-types scripts/verify-restore-drill.mts
```

需要复跑时，重复最后一条 `node` 命令即可。每次调用会在 `database/` 下用 `mkdtemp` 创建独立演练目录，不复用之前的源库、备份或恢复库。也可以为第二次演练新建一个不同的 `TASK_ROOT`。不要在尚有服务使用该构建时执行 `npm run build`。

成功输出的时间分项含义如下：

- `source backup` 包括应用的 `npm run backup`、备份完整性检查和独立副本核对。
- `source shutdown` 是本脚本启动的源测试服务退出时间。
- `copy` 是将本轮已校验的主数据库文件写入新恢复目录并复核的时间。
- `restart/login/data comparison` 包括同构建启动恢复库、两个虚构账号重新登录、导出与 revision/数据库快照对照，以及重复操作去重验证。
- `full restore verification` 从停止源服务开始，持续到恢复后账号对照和去重验证完成。
- `full drill` 包括本轮数据生成、在线备份、源库后续写入、恢复、恢复后备份及损坏副本拒绝测试，不包括前置构建。
- `recovered backup` 是恢复后第二次在线备份及其完整性核对。

耗时受本机负载与文件系统缓存影响，只用于记录本机演练，不作为生产恢复时间承诺。

## 自动检查内容

每个虚构账号都创建两本不同的合成词书，其中一本归档，并产生学习历史、错题、已到期复习、收藏、自评、学习计划、拼写首错与纠正记录和已处理的同步操作。脚本在备份前保存两份账号导出及 revision。

源服务完成在线备份并由 SQLite 完整性检查确认后，脚本只在源临时库追加一项设置，确保备份时间点与源库当前状态可区分。然后只停止脚本持有的源服务，把已校验的备份主文件复制到全新的空目录，并在同一生产构建下重启恢复服务。

两个账号分别重新登录后，脚本核对各自导出、revision、词书内容、归档、学习记录、错题、排期、收藏、自评、计划、拼写统计与数据库快照。它重放备份前的同一操作编号，检查 revision 与进度不变，最后在恢复库再备份并比较恢复点。另会拒绝截断损坏的临时副本。

## 失败场景与专项测试

单元测试会验证以下拒绝行为：

- 指向项目 `data/`、任意普通目录、来源不符目录或路径链接的输入。
- 空源数据库、被替换或链接的数据库文件、未知备份旁文件、非空 WAL。
- 已存在的空恢复目录、已有文件或链接目标。原内容必须保持不变。
- 来自其他 inode 的相同字节、校验后被修改的副本及已截断的 SQLite 副本。
- 在同一任务根创建第二次演练时，只创建新目录，不读取或复用第一次的数据。

运行专项：

```bash
node --experimental-default-type=module --experimental-strip-types --test tests/restore-drill.test.ts
```

专项不需要启动网站。完整脚本则要求先有当前 worktree 的生产构建，并要求传入本任务限定范围内的环境变量。若遇到权限、端口或文件校验错误，先保留目录和通用错误信息，排除原因后在新临时根重跑，不修补或覆盖失败目录。

## 浏览器导出回归

需要复跑已有 `offline-export` 浏览器回归时，为它创建一个新的空数据库目录，并启动本 worktree 的生产构建。该浏览器测试使用虚构账号和临时数据库，验证导出、断网队列及多标签状态：

```bash
mkdir -m 700 "$TASK_ROOT/database/export-browser"
LEXI_DATA_DIR="$TASK_ROOT/database/export-browser" \
LEXI_APP_ORIGIN="http://127.0.0.1:41984" \
LEXI_PWA_ORIGIN="http://127.0.0.1:41984" \
LEXI_ISOLATED_PREVIEW=1 NODE_ENV=production \
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41984
```

浏览器测试在另一个终端运行。先把 `TASK_ROOT` 设置成启动终端打印的完整临时根路径，再运行脚本：

```bash
cd /Users/lanmao/.codex/worktrees/restore-drill/lexi-study
TASK_ROOT="/tmp/lexi-restore-drill.替换为本轮实际后缀"
LEXI_DATA_DIR="$TASK_ROOT/database/export-browser" \
LEXI_APP_ORIGIN="http://127.0.0.1:41984" \
LEXI_PWA_ORIGIN="http://127.0.0.1:41984" \
LEXI_ISOLATED_PREVIEW=1 \
LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright \
LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node tests/offline-export-browser.mjs
```

测试结束后，在启动服务的终端使用 Ctrl-C 结束自己启动的服务，并确认本任务端口已释放。不要按进程名称停止其他窗口服务；端口被占用时选取新的未占用端口，并同步修改两处 `LEXI_*_ORIGIN` 和 `--port`。
