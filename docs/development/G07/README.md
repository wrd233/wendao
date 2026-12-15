# G07 · 第一炉聚气丹

固定集成基点 `23a0005953fe2f4cb871f38b14c86b48f9492ddf`；在已发布候选 `d2289cbfe895af901bb4b5d488ee7b02c7de762f` 上按完整 G07-plus r1 任务书追加。唯一交付分支 `codex/g07-production-and-fixes`。仅使用合成世界 `world:山居第一炉-g07`。不进经典版或 G06；不接真实档、部署服务或其他执行线。

## 直接复跑

仓库根、Node 24、原锁。macOS 可先把 `/opt/homebrew/opt/node@24/bin` 加至 PATH 最前。

```sh
npm ci
npm run typecheck
npm run test -- src/game/time src/rebuild/runtime src/rebuild/storage src/game/production src/rebuild/features/production
npm run test
npm run build
node tools/rebuild-production/run.mjs build
node tools/rebuild-production/verify.mjs
git status --short --untracked-files=all
git diff --check 23a0005953fe2f4cb871f38b14c86b48f9492ddf
```

浏览器验证需要 Playwright 与可执行 Chromium，缺失即失败。已有工具时，`PLAYWRIGHT_PATH` 指向 Playwright 包目录，`CHROME` 指向浏览器可执行文件。也可在仓库外安装：

```sh
D=$(mktemp -d)
npm install --prefix "$D" --no-audit --no-fund --no-package-lock --no-save playwright@1.62.1
export PLAYWRIGHT_PATH="$D/node_modules/playwright"
"$D/node_modules/.bin/playwright" install chromium
node tools/rebuild-production/verify.mjs
```

本次 Linux 云环境的系统 Chromium 启动包装器缺实际二进制，用仓库外 Playwright 1.62.1 和 `@sparticuz/chromium@143.0.4` 提取的 Chromium 143.0.7499.0。替代安装示例：

```sh
D=$(mktemp -d)
npm install --prefix "$D" --no-audit --no-fund --no-package-lock --no-save playwright@1.62.1 @sparticuz/chromium@143.0.4
export PLAYWRIGHT_PATH="$D/node_modules/playwright"
export CHROME=$(cd "$D" && TMPDIR="$D" node --input-type=module -e "import c from '@sparticuz/chromium'; console.log(await c.executablePath())")
node tools/rebuild-production/verify.mjs
```

手动试玩用 `node tools/rebuild-production/run.mjs dev`；独占随机回环端口，按输出访问，Ctrl+C 停止。需重启进程看同一测试档时使用相同的空闲 `--port 47071` 和仅供合成测试的同一隔离浏览器上下文。验证脚本自建临时生产构建、回环服务和两个新浏览器上下文，直接打印仓库外 `report.json` 和 PNG 所在目录，不覆盖预期。脚本检查构建图中的所有游戏模块，要求 G02–G05 及 G07 确实被打包，不包含经典版及 G06。单屏沿用项目自己的 `public/art/scene-alchemy.jpg`，炉为独立 SVG。

## 操作和独立期望

先确认播种续炉，随后可推进到下一生产临界点、首丹时点，或按指定步长推进。也可输入**自播种开始的绝对秒数**，按「推进至此」或 Enter。快捷目标沿真实 G03 边界预演，自己不写账，也不以现实经过补算。刷新和关闭再打开均只重读档案；若为观测状态，核对库存后点「接管并继续」。右上「查阅炉账」可看来源、炉次、归属、去向、操作号和守恒。失去回执时保留上次可信视图，并用原命令、原分支、原所见来源重试；「复核上笔回执」不会再次发丹。

| 时点 | 库中草 | 在制草 | 库中丹 | 可核对的事实 |
|---|---:|---:|---:|---|
| 200 秒 | 1 | 0 | 0 | 达到第一株工量 |
| 400 秒 | 0 | 2 | 0 | 第 2 株同刻入库并投入第一炉，余 180 秒 |
| 490 秒 | 0 | 2 | 0 | 刷新仍余 90 秒，非新炉 |
| 580 秒 | 0 | 0 | 1 | 已归本人；刷新、同号重试均不增加回执或库存 |
| 600 秒 | 1 | 0 | 1 | 第 3 株入库，缺料不投 |
| 800 秒 | 0 | 2 | 1 | 第 4 株入库并同刻投第二炉，余 180 秒 |
| 980 秒 | 0 | 0 | 2 | 第二炉成丹入库 |

另一条路径：直接在目标 400 秒选「到该时刻撤续炉」，第 3 阶段撤令先于第 5 阶段开工，两株留库。若已推进到 400 秒，再以 400.001 秒撤令，已开承诺仍到 580 秒完成。

## 结算从哪里来

- [C1](../../specs/current-design/02-rules.md#c1)、[K2–K3](../../specs/current-design/10-home.md#k2)、[L1](../../specs/current-design/11-crafts.md#l1)：固定药坡 +25 点、两股实水各 +12.5 点，不再叠加邻接相生或温炉供水。青草每株 300 工秒，按 150% 得 200 秒；普品聚气丹两株一炉 180 工秒。不是 G03 专用 150/250 测试田，也不是 G06 预演的 120 秒温炉。
- [公开入口](../../../src/game/production/index.ts)：`initial()` 新档；`order(snapshot, intent, ms(...))` 构造 G02 命令；`production` 注入 G05；`readProduction(snapshot)` 验证并查询。调用方只读 G05 已发布视图，指定所见分支及来源版本。装载错误不得覆盖旧档。
- [时间处理器](../../../src/game/production/garden.ts) 调用 G03 `begin / advance / untilWhole / accumulate`，按最早临界点跳段。阶段 1 自收与完工、3 改令、5 启炉、6 持久端点；空档用真实记时事实保存余量、参与记录、已排承诺与最后完成位置。刷新只是 G05 读档，不生成业务事件或随机抽取。
- [物料处理](../../../src/game/production/materials.ts)：G04 的单次 `propose` 只支持单批。每株实收有独立批号及来源。按权属与可用量选两株，先逐批注销，再用两株原料凭据按原量换成同一个束号，接着 `feed` 两株进炉，到期一次 `finish` 产一枚。两株、炉束与成丹由 `firings.parents / batch / product` 相连，任一环节失败都不会公开半份库存。
- **内部换号不等于增产**：980 秒 G04 毛创建/耗用各 8 株，其中各 4 株是两炉归集重记，实采和成丹实耗均为 4。每个端点都验证「实采 = 在库草 + 在制草 + 2 × 成丹」。不可直接把毛创建当药田实产；当前仅解决同所有人、同种同质两株归一炉，不是通用跨批合并 API。
- [事务适配](../../../src/game/production/runtime.ts)：G04 的 `preview` 仅是 G05 候选事务内的可复算分录，不是独立发布。每个 G04 操作由 `journal.links` 绑定外层操作号和 G03 触发事件，外层按位置收集事实与变化，按实际触及对象交付来源版本。G05 将 G02 世界、时间状态、G04 物账与链接放在同一 IndexedDB 提交。恢复时从获准命令重算、比对世界与全部侧录，另跑 `auditHistory / reconcile`；丢失在制、改双亲或伪造收成均拒绝。

```ts
import { ms } from '../../../src/game/contracts'
import { create } from '../../../src/rebuild/runtime'
import { initial, order, production, readProduction } from '../../../src/game/production'

const session = await create(initial(), production) // 仅在确认尚无此世界时创建
for (const t of [0n, 490000n, 580000n]) {
  const view = session.query()!
  const c = order(view.snapshot, t === 0n ? '确认播种续炉' : '推进', ms(t))
  const result = await session.submit(c, view.snapshot.sources, view.branch)
  if (result.kind === 'rejected') throw Error(result.reason)
  const current = readProduction(session.query()!.snapshot)
  console.log(current.herbs, current.inProcess, current.pills, current.remaining)
}
session.close()
```

## React 接入

G10 可从 [生产组件](../../../src/rebuild/features/production/index.ts) 导入 `ProductionScreen`，直接渲染 `<ProductionScreen />`；不使用既有 React 根时，`startProduction(host)` 可挂载并返回卸载函数。组件不改导航壳或旧入口。样式以生产区域为作用域；炉账为单层详情，支持局部滚动、Esc 关闭与焦点归还。独立页只用 G07 的合成世界 ID 和 G05 对应 IndexedDB，不扫描经典版或 G06 存储键。环境故障显示原诊断，只重读，不按空白重建。

## 上游缺陷复核

启动先用 `git merge-base --is-ancestor <SHA> <固定基点>` 逐项复核。G02 `b375569efa6da4fa1a27b0cd3fca7bbbdaec3799`、G03 `fc01fb0e8ccbcc97274b718510ee6da118f2ec28`、G04 `0443b7a0161d38e02421fe45f63f3c94410ee4f8`、G05 `d9f31bc1c5b48734a0b9778e3c5eacb31d1b8425`、G06 `5288821464e0ad00675ef772018030112a92feb0` 均为固定基点祖先。

- **G03。** 固定反例仅排 5000ms、阶段 3、序号 0 的被动加载，从试验田 `trial` 推至 150000ms；动态收草和加载共用 `event:收草1`。固定基点仅覆盖新测试后，整段正确拒绝，预算 1 的 JSON 恢复和先推至 5000ms 的 JSON 续推错误放行。修正后整段、恢复、切段三路均报 `duplicate event: event:收草1`；改用 `event:旁观` 三路均只产一草，加载不添业务事实、不用随机、不中断既有有效参与计算。旧档若缺去重表无法倒查丢过的 ID。
- **G05。** 旧基点：回退后的两参提交误以 `main` 拒绝；异常空指针抛 `TypeError`；只读恢复曾错报 `not-writer`；第二实体未在所见来源中抛 `unseen-source:…`。已修：进入队列前绑定当前分支与来源版本；空指针安全拒绝；恢复复查写权、世代和预览；缺观察量返回 `kind: rejected, reason: source-changed`，不会扣物或泄漏任何预演。保留正式条件下的旧分支隔离和幂等重放。本次附件核对又发现：在只读状态开始的异步预览，若接管先于读取返回，原候选会把预览误绑定到新世代；读取坏档也会把 `missing-block:debits` 误报为 `no-rollback`。现在预览入场即绑定世代；只读可检查，不能确认写入。仅覆盖最终 `src/rebuild/runtime/session.test.ts`，固定基点 8 失败、原候选 3 失败；最终运行时与存储测试 26/26。

复现 G03：在固定基点的隔离临时副本仅覆盖交付版 `src/game/time/field.test.ts`，以相同依赖运行 `npm run test -- src/game/time/field.test.ts -t 试验田被动号 --reporter=verbose`；预期修前 4 过 2 失败，交付候选同测 6/6。更早一轮 G05 红绿证据保留在 [原候选验证](integrated-validation.json)。

## 验证与证据

[原型复算摘录](production.json) 与 [原候选验证](integrated-validation.json) 是上一轮历史证据，与本次附件追加后的干净验收区分。本轮 [干净复跑和独立读库](attachment-validation.json) 与 [基点至交付文件清单](attachment-paths.tsv) 为当前验收证据。

Node 24.24.0、原锁 99 包：安装、类型、定向 89/89、全量 656/656（70 文件）、默认构建、独立构建和浏览器复跑均通过。默认构建的 79 个文件与固定基点逐字节相同，独立构建审计通过 33 个游戏模块。Chromium 143.0.7499.0 两档各 14 个状态、可点击几何和真实 IndexedDB 核对；索引事务中止后保留旧指针，原号重试仅成一丹，损坏头可诊断且不重建。另独立实测提交后丢回包按原号重放。G05 原浏览器矩阵 81 个步骤、9 个故障点，均通过。故障为测试注入，不是实际断电。

- 390×844：[400 开炉](screens/attachment/390-400.png) · [490 刷新](screens/attachment/390-490-reload.png) · [490 关页重开](screens/attachment/390-490-reopen.png) · [580 刷新](screens/attachment/390-580-reload.png) · [580 关页重开](screens/attachment/390-580-reopen.png) · [980 两丹](screens/attachment/390-980.png)
- 1280×800：[400 开炉](screens/attachment/1280-400.png) · [490 刷新](screens/attachment/1280-490-reload.png) · [490 关页重开](screens/attachment/1280-490-reopen.png) · [580 刷新](screens/attachment/1280-580-reload.png) · [580 关页重开](screens/attachment/1280-580-reopen.png) · [980 两丹](screens/attachment/1280-980.png)

范围：仅本地同源单世界、受控毫秒推进与基础续炉。不包含墙钟离线自动追赶、服用药效、编辑阵法、跨设备同步，也未接未经 G10 集成的正式导航。单次超过预算的命令返回 `reduce-interval` 而不落部分账。目前按全历史复算，不作大型存档的延迟承诺。
