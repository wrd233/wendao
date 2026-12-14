# G05 · 一次落笔：合成世界事务与恢复

这里是接手入口。基点 `codex/rebuild@70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31`，候选分支 `codex/g05-transactions`。只新增 `src/rebuild/{runtime,storage}/`、`tools/rebuild-storage/` 和本目录。本包不是已提交或已集成的版本；未获本轮授权前不提交、不推送。独立验收须绑定将来实际远端 SHA。

## 从干净副本复跑

用带有该提交的隔离克隆，检出完整 SHA，核对 `git status --short`、`git worktree list`。未提交交付物只含新增文件，确认没有重名文件后按仓库相对路径解压到根目录。若已收到正式交付提交，检出该 SHA 而非另覆文件。使用 Node 24、原锁。macOS 可先把 `/opt/homebrew/opt/node@24/bin` 放到 PATH 最前。首次安装需 npm 下载或可用缓存，默认缓存不可写时在仓库外设 `export npm_config_cache="$(mktemp -d)"`。

浏览器依赖不写入本项目。测试使用 Playwright 1.62.1 与 Chromium 143.0.7499.0（Linux 的 `@sparticuz/chromium@143.0.4`）。在仓库外临时目录安装，当前 shell 保留环境变量。若已有对应的 Playwright 和 Chromium，可直接设置下列前缀及 `G05_CHROMIUM` 绝对可执行路径；前缀指向含 `node_modules` 的目录。macOS 或不适合该 Linux 二进制的平台，仅安装 Playwright，使用下面的浏览器安装替代第二个包。

```sh
export G05_BROWSER_DEPS="$(mktemp -d)"
npm install --prefix "$G05_BROWSER_DEPS" --no-save --no-package-lock playwright@1.62.1 @sparticuz/chromium@143.0.4
# 其他平台可改用这两行：
# npm install --prefix "$G05_BROWSER_DEPS" --no-save --no-package-lock playwright@1.62.1
# "$G05_BROWSER_DEPS/node_modules/.bin/playwright" install chromium
```

```sh
npm ci
npm run typecheck
npm run test -- src/rebuild/runtime src/rebuild/storage
node tools/rebuild-storage/verify.mjs
npm run test
npm run build
git status --short --untracked-files=all
git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
```

`verify.mjs` 只监听独占的 `127.0.0.1` 临时端口，自启停服务，禁用外部页面请求；只用本轮新建的临时浏览器资料，关闭重启时才复用，结束清理。优先显式可执行文件，其次 Playwright 已安装的 Chromium，再尝试上述独立 Linux 包。不借用用户浏览器。标准输出的 `G05 evidence:` 指向仓库外全新目录，含 `report.json`、`consumer.png`，不覆盖预期。缺浏览器、断言失败或浏览器脚本报错均非零。负例另跑 `G05_TAMPER=1 node tools/rebuild-storage/verify.mjs`，只改内存预期，应报 `ui.claim.reward: expected "2", got "1"`、退出 1；去掉变量再跑应退出 0。

未跟踪文件不在普通 `git diff` 中。下列补查只使用临时索引；正式提交后改用 `git diff --check <基点> HEAD`、`git diff --name-status <基点> HEAD`、`git status --porcelain` 和 `git ls-remote origin refs/heads/codex/g05-transactions` 对交付提交复核。

```sh
(
  set -eu
  export GIT_INDEX_FILE="$(mktemp -d)/index"
  git read-tree HEAD
  git add -N -- src/rebuild/runtime src/rebuild/storage tools/rebuild-storage docs/development/G05
  git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
  git diff --name-status 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
)
```

## 手动看一次

`node tools/rebuild-storage/demo.mjs` 在回环地址打印 URL。**只在新建的临时浏览器资料目录中打开**，同一资料目录内再开一个同源页签。Ctrl+C 停止；若要跨服务重启复用本轮测试档，请用打印出的 `G05_PORT` 同一端口，端口已占用则拒绝启动。页面只使用合成档，Vite 在内存中打包，不挂载项目首页或静态目录。入口未加入游戏构建。

初态 `world:demo` 从真实 G02 合法的建档回执开始：v1、库存 2、首奖 0、在制 1。扣用后 v2/1/0，领取后 v3/1/1，回执数 3。同号重试只取回上次回执；换号再领仍受 `life:demo:first` 约束。刷新后可见相同指针和摘要，旧写者未释放时只旁观。第二页签可接管；第一页签即使没收到通知也不能写。页面「导出」是诊断包，不是可玩的导入档。普通档由 `exportSave` / `previewImport` 演示。

## 下游如何使用

[运行时入口](../../../src/rebuild/runtime/index.ts) 与 [存储入口](../../../src/rebuild/storage/index.ts)；[最小纯处理器](../../../src/rebuild/runtime/sample.ts)、[实际消费](../../../tools/rebuild-storage/client.ts)、[双页签驱动](../../../tools/rebuild-storage/browser-driver.mjs) 均直接可运行。示例中的绝对模块位置均以仓库根为准。

```ts
import { create, open, type Domain } from './src/rebuild/runtime'
import { initial, request, sample } from './src/rebuild/runtime/sample'

const domain: Domain = sample
const session = await create(initial('world:example'), domain) // 仅显式新建，已有则拒绝
const seen = session.query()!
const command = request(seen.snapshot, 'spend', 'op:example')
const send = () => session.submit(command, seen.snapshot.sources, seen.branch)
const result = await send()
const retry = await send() // replay；retry.changes 为空，绝不重做 receipt.result.changes

const viewer = await open('world:example', domain)
await viewer.takeOver() // 明确接管，不假设活跃写者已崩溃
const current = await viewer.refresh()
const preview = await viewer.previewRollback('irreversible')
console.log(result.kind, retry.kind, current?.pointer, preview.lost)
viewer.cancel(preview) // 取消不改指针；需确认时用新的 preview 调用 await viewer.restore(preview)
await viewer.readOnly()
viewer.close()
session.close()
```

- `open` 只读已有资料；仅当无写者时自动领写权。`mode` 是本页认为的模式，`refresh()` 从库中重读；`query()` 是上次已验快照的深拷贝。`readOnly()` 同步拦下本页在途提案、排队提交与先前请求的接管，再条件释放写权；另一页调用 `takeOver()` 即可。`close()` 不靠卸载钩子释放，模拟断页。缺档 `not-found` 与坏档不同，示例页只为真正空库引导建档。
- 发送时持有完整 G02 命令、所见来源版本和**原操作的分支**，重试不能换成最新观察值。省略分支的简写只适用于初始 `main`；回退后的旧请求即使根版本、来源均碰巧吻合也会被 `branch-changed` 拒绝。来源默认为提交当时会话已读的版本集合，异步操作应显式传入最初所见值。游标余量、在制、权利、已消费通知与可替换领域数据同笔保存。
- G07/G08 用自己的 `Domain` 替换 `sample`。`authorize(snapshot,command)` 绑定可信操作者和授权范围，是可在事务中重检的快速同步判断，不能信任命令自报。`plan` 可在事务外异步计算，返回 `Decision`：G02 `proposal`、完整 `assets/cursor`、领域 JSON、受影响来源 `touched` 以及可选 `claim`（带范围的唯一凭证）、`irreversible`。来源修订存十进制串，已有受影响来源必须被观察，增量用 bigint。`validate` 必须同步抛出语义错误：如所有权、守恒、依据、版本适配、奖励凭据与领域证据一致性。示例从种子重算允许的合成动作，应替换为相应领域的检查；未接入时间、物权或真实生产规则。G02 做类型、编号、时序、引用和版本链检查，不替代上述业务授权或语义证明。
- `readCommand → classify → readProposal → readReceipt` 按 [G02](../G02/README.md) 处理。错世界、不持写权、同号异内容、旧分支无新回执；同号同命令先取原回执，即使权限后来改变也不重发。新命令在先验就过时、无权、来源过期、同范围重复领或领域拒绝时，落一份可重放的拒绝回执，**仅审计指针前移**，世界版本、实物、游标、来源和凭据不动。计算中才失权或发生竞争时整笔中止，重读后再决定。若接管中断或传输丢失，不凭网络响应猜扣款，按原命令查回执。
- 观察只经已验证快照；通知 `options.notify` 在事务完成与复读验证后才触发。通知只是提示，收不到也不会影响写权。`options.fault` 仅用于测试。`Result.changes` 才是本次新效果；`receipt` 是档内证据。身份与读范围须先由宿主鉴别，本地校验不是防篡改签名。

## 落档与退路

依据 [W1/W3](../../specs/current-design/22-migration.md)、[C1/C3/C4](../../specs/current-design/02-rules.md)、[Y1 首行](../../specs/current-design/24-roadmap.md)。库名 `wendao.rebuild.g05:<世界号>`，一世界一库，访问新空间，绝不读旧档键。`meta/head` 持世界、分支、当前指针、摘要、持久化 owner 和递增 epoch；`records` 持回执、根版本和游标，`facts` 留事件与来源，`debits` 持权属、资产、领域数据、来源修订和一次奖凭证，`indexes` 留操作、差额和历史链接，`originals` 留确认导入的原始字节。

每页会话 FIFO；跨页以实际 IndexedDB `readwrite` 事务为准，不依赖广播、租约超时或系统时钟。纯计算、编码、校验及 SHA-256 在事务外；同一事务复核实际世界、根版本、来源、完整操作、授权、唯一奖、指针、代次、已验分块及索引，再写全部块与指针，等 `oncomplete`。无预演区发布。每份不可变快照的摘要覆盖规范化内容和分支链接，不含可变写权；复读再独立核对索引与实际记录。额外 JSON 只接收安全整数，精确数值用十进制串；世界文本原封交给 G02 解码以保留枚举精度检查。

- `previous` 为本分支上一已验记录，`irreversible` 为最近不可逆行动之前。`previewRollback('previous' | 'irreversible')` 和 `previewImport(await session.exportSave())` 给出当前与候选的指针、版本、末点、摘要及相同历史前缀之后会离开的操作号，包括拒绝记录。预览只读；`cancel` 作废，`restore` 只接受本会话未消费且未过期的确认，以新分支替换当前视图，不合并。用 `readAt(oldPointer)` 查旧分支；`forkedFrom` 保留前分支入口。导入仅接受同世界同格式的合成档，原件经 `original(pointer)` 核对 SHA-256 后按字节提取。回退不保留较晚分支上的新进度或权益。
- 格式未知、缺块、坏摘要、索引不一致时只读诊断，`query()` 不发布坏快照；`exportRaw()` 提取底层诊断数据。已知旧指针仍可独立验证查看，不能信任损坏的链接自动替换当前；若旧块也丢失，不承诺恢复。空间不足保留旧指针、转只读、允许导出；释放空间后重开并明确接管。不删实物或长期记录换空间。
- 当前合成小样保留全部快照和未裁剪 G02 历史，审计简单但不是 W3 海量历史方案；未做冷热压缩、回收、高负载配额估算、跨设备同步、V20/V21 迁移、完整 W2 或真实玩家数据验证。故障注入和真实关闭写页、浏览器重启分别标明；未模拟整机断电、磁盘损坏或真实配额耗尽。

## 证据和复核

[命令与环境](checks.json) · [完整检查点和故障矩阵](browser.json) · [临时浏览器实拍](consumer.png)。浏览器实测 81 个检查点、9 个中断、6 类诊断。8 个事务内中断全部恢复完整旧态；事务已完成、未通知中断恢复完整新态。同源接管、过期写者、队列、主动只读、真实关页、刷新、浏览器进程重启、两世界并行、独立复算摘要与索引、换号重领、撤权、来源变化、回退和导入均有断言。各次临时 UUID、摘要和耗时可不同，不能依赖机器路径或比对固定 UUID。

类型检查、G05 18 项、全量 506 项（原 488 + 新增 18）、生产构建均通过。原生产包大于 500 kB 的提示未改阈值。故意篡改和无浏览器路径的非零退出不计入通过用例。首次缓存不可写、重连后临时依赖丢失、类型错误和竞争窗口处理见 `checks.json`。脚本未改锁、未刷新固定预期。
