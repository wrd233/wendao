# G07 · 第一炉聚气丹

基点 `23a0005953fe2f4cb871f38b14c86b48f9492ddf`。本节记录独立生产原型，不代表已核对完整任务书或通过外部验收。仅使用合成世界 `world:山居第一炉-g07`。不进经典版或 G06；不接真实档、部署服务或其他执行线。

## 直接复跑

仓库根、Node 24、原锁。macOS 可先把 `/opt/homebrew/opt/node@24/bin` 加至 PATH 最前。

```sh
npm ci
npm run typecheck
npm run test -- src/game/time
npm run test -- src/rebuild/runtime src/rebuild/storage
npm run test -- src/game/production
node_modules/.bin/tsc --noEmit --strict --target ES2022 --lib ES2022,DOM,DOM.Iterable --module ESNext --moduleResolution bundler --jsx react-jsx --skipLibCheck --noUnusedLocals --noUnusedParameters tools/rebuild-production/client.tsx
node tools/rebuild-production/verify.mjs
npm run test
npm run build
git diff --check 23a0005953fe2f4cb871f38b14c86b48f9492ddf
git status --short --untracked-files=all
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

手动试玩用 `node tools/rebuild-production/demo.mjs`；独占随机回环端口，按输出访问，Ctrl+C 停止。需重启进程看同一测试档时使用相同的空闲 `--port 47071` 和仅供合成测试的同一隔离浏览器上下文。验证脚本自建临时生产构建、回环服务和两个新浏览器上下文，直接打印仓库外 `report.json` 和 PNG 所在目录，不覆盖预期。脚本检查构建图中的所有游戏模块，要求 G02–G05 及 G07 确实被打包，不包含经典版及 G06。单屏沿用项目自己的 `public/art/scene-alchemy.jpg`，炉为独立 SVG。

## 操作和独立期望

点击「确认播种续炉」，输入**自播种开始的绝对秒数**，按「推进至此」或 Enter。页面不会按现实经过偷跑。刷新会打开旧档，先显示观测状态，核对库存后点「接管并继续」。右上「查阅炉账」可看两株来源、炉次、归属、事实和操作号；「复核上笔回执」重发同一请求，不再发丹。

| 时点 | 库中草 | 在制草 | 库中丹 | 可核对的事实 |
|---|---:|---:|---:|---|
| 200 秒 | 1 | 0 | 0 | 达到第一株工量 |
| 400 秒 | 0 | 2 | 0 | 第 2 株同刻入库并投入第一炉，余 180 秒 |
| 490 秒 | 0 | 2 | 0 | 刷新仍余 90 秒，非新炉 |
| 580 秒 | 0 | 0 | 1 | 已归本人；刷新、同号重试均不增加回执或库存 |
| 980 秒 | 0 | 0 | 2 | 600、800 秒收草，800 秒开第二炉，980 秒完成 |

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

## 可审查证据与边界

[生产复算摘录](production.json) 区分基础验证、按键/触点实测与树外补充探针。原型基于未套 G03/G05 修复的固定提交；合并候选的全量复跑须另核，不能拿原型冒充远端验收。独立 G07 Vitest 6/6、项目与 TSX 类型检查通过；浏览器每档 10 个检查点，包括控制尺寸、中心可点击、页面尺寸与回执重放，Console / 页面报错均为 0。JPEG 为在另一次同脚本触控和键盘复测直接截图，主验证脚本默认写 PNG。补充探针另从真实测试库只读抽取 6 帧并重算，G03 单一命令深比较整段、980 × 1 秒、9800 × 100 毫秒及 26 段混合，1 秒和 100 毫秒路径在 490 秒做 JSON 恢复；不等于发出 9800 次写入。固定预期见 [expected.ts](../../../src/game/production/expected.ts)，不从运行输出刷新。

- 390×844：[490 秒刷新](screens/390-490-reload.jpg) · [580 秒刷新](screens/390-580-reload.jpg) · [980 秒](screens/390-980.jpg)
- 1280×800：[490 秒刷新](screens/1280-490-reload.jpg) · [580 秒刷新](screens/1280-580-reload.jpg) · [980 秒](screens/1280-980.jpg)

首次安装时默认 npm 缓存目录不可写，改用临时 `npm_config_cache`。首次类型检查发现父批类型过宽，已用批号前缀守卫收窄。未改变依赖与配置。仅本地同源单世界、指定毫秒推进与基础续炉；没有真实墙钟离线自动追赶、药效服用、阵法编辑、跨设备同步或真机测试。当前按全历史复算，单次超过 48 个 G03 跳点返回 `reduce-interval` 而非发布部分结果；不作长期大档吞吐承诺。

## 集成干净复跑
本草稿在固定基点同时应用 G03/G05 修复与 G07，仍未提交或推送（待核对未随消息收到的附件白名单）。
[集成复跑证据](integrated-validation.json)记载独立修前/修后对照和退出码。Node 24 原锁安装、类型检查（含隔离页 TSX）、全量 635 项、生产构建均通过。默认构建 79 个文件对比基点逐字节一致。真实 Chromium 双尺寸每档验证 10 项，额外独立脚本复验 490/580 秒刷新、写权接管和同号重放；G05 原浏览器 81 个检查点与 9 个故障点、G06 原浏览器 11 组均通过。
