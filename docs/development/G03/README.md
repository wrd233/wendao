# G03 · 同一段修行，只有一种结算

**用途**：给 G05 一个确定性的、可暂停的时间提案，解释每次调度能用哪些已到货的材料。不是经典版入口、库存系统或落档服务。仅新增 [时间域](../../../src/game/time/) 和本目录。以 `codex/rebuild` 的 `70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31` 为唯一基点，隔离分支 `codex/g03-time`。本包未提交、未推送；没有交付提交号。机器结果及两次故障复现见 [checks.json](checks.json)。

## 从干净副本复跑

在独立克隆核对上述提交，按仓库相对路径放入新增文件。Node 24、npm 及原锁；macOS 可先 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。首次需要 npm 源或完整缓存。验证无需浏览器、真实档或其他开发分支。

```sh
git rev-parse HEAD
npm ci
npm run typecheck
npm run test -- src/game/time
npm run test -- src/game/contracts
npm run test
npm run build
git status --short --untracked-files=all
git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
```

普通 diff 不包含未跟踪文件。未提交时再用一次**临时索引**查完整路径与空白；不改真实索引：

```sh
(
  set -eu
  export GIT_INDEX_FILE="$(mktemp -d)/index"
  git read-tree HEAD
  git add -N -- src/game/time docs/development/G03
  git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
  git diff --name-status 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
)
```

最终批准提交后，还须在实际交付提交运行上述两个 diff 命令，基点后加 `HEAD`。独立验收以核对过的远端 SHA 为准；未授权时不要提交、推送或合并。

## G05 用法

[公共入口](../../../src/game/time/index.ts)；下例使用 [C1 合成场景](../../../src/game/time/field.ts)。真实使用以 `begin({anchor, command, state, events, attention})` 注入 G02 已读世界、未用过且版本相同的命令、独立领域初态、排程和已结参与记录。权限、身份、重复请求与所见版本先由 G05 独立检查，不能把记录中的文字当作授权。

```ts
import { ms, readProposal } from './src/game/contracts'
import { advance, field, resume, trial } from './src/game/time'

let result = advance(trial({ seed: '17' }), ms(600000n), field, 2)
while (result.kind === 'paused') {
  // 仅演示同一调用者自有快照往返。来自外部的领域数据必须另行校验。
  const saved = JSON.stringify(result.checkpoint)
  result = resume(JSON.parse(saved), field, 2)
}
const { through, cursor, attention, state, pending, facts } = result.draft
const proposal = result.proposal && readProposal(result.proposal)
```

- `advance(draft, target, domain, budget)` 的目标是绝对、已含末点的整数毫秒，不是增量。初态已结到 `attention.settledAt`（缺省 0），预排事件必须严格在其后；开局已知条件直接放初态。重复推进到同一点不加事实、不抽样。时刻过早、重复事件、撞位、倒序因果或损坏游标会抛错，不能当作零收益成功。
- 默认每次最多 10,000 个跳步；一个临界点及其有限同刻链不可拆开。到预算只给 `paused / budget`、下一点、跳数和包含原目标的恢复点，不给提案。到目标给 `ready / target`、完整草稿、下一点或 null 及候选提案；**两者都未落档**。预算按时点而非墙钟或单条事件，超大的同刻集合仍须由上游约束。
- `draft.through` 在无事区间也推进，`cursor.completed` 只指最后业务事实。草稿的 `facts` 是同一操作自起点以来的完整序列，**不能在分段呼叫时逐次累加整份结果**。重复恢复同一输入只复算同一候选；防真正的重复发放仍靠 G05 的原子写入、同号重放和权属核验。
- G02 v1 要求完成位置匹配最后的真实回执，接受提案至少一条事实。无事实时 `proposal=null`；[100 秒用例](../../../src/game/time/field.test.ts) 将带有真实 100000/150000 株进度的 `quietWorld(draft)` 用 `decodeWorld(encodeWorld(world))` 完整往返，然后以独立快照续至 600 秒。已有事实时不允许这样投影；600 秒结果由 `readProposal` 校验，`changes=[]`，合成数量仅在试验田状态，不生成伪回执或实物。宿主另存时钟、已结时刻、参与及超时来源、在制/领域状态、排程、目标和未提交事实；G02 没有这些完整字段。
- `resume` 用于**可信、符合类型**的恢复点。内核复核 G02 锚点、提案、因果、余量单位、随机游标、工时与已结位置；它不是通用外部存档解码器，也不能证明一份整体伪造但内部自洽的历史真实。下游须验证自己的状态与处理器版本，并将提案、恢复点、种子与写权一起复核。旧档及跨版本迁移不属于本批。

## 领域处理约定

依据 [C1 全节与 C3](../../specs/current-design/02-rules.md) 和 [G02 说明](../G02/README.md)。旧版时间上限、离线分段值与旧手册不作为正确性标准。

1. [推进器](../../../src/game/time/advance.ts) 取目标、排程、个人工时边界和 `Domain.boundary` 的最早者。领域用纯函数预测下一次耗尽、成熟或变境（阶段 0–2，必须在当前时刻之后），不能按调用次数发货。用 `elapse(view, to, personalRate)` 对左闭右开区间累计；同一条件应满足切段可合并。时刻到线后再由 `react` 按 [议程](../../../src/game/time/agenda.ts) 执行事实与后续安排。处理器不得修改输入、读取外部时钟或在预测时随机。互相影响的同刻战果由相应领域在同一快照求解；本域不代做。
2. G02 `comparePosition` 按时间、阶段、数值序号排序，ID 只用于查重。顺序为 0 到线前、1 旧约到货、2 边界、3 已确认本人令、4 自动过关、5 开工销售、6 通知。相同阶段的有限序列提前排定；动态同刻边只向更高阶段。阶段 1 交付能立即供 5 使用；5/6 引起的再次调度沿真实 `cause` 链等到下个全局整数秒，不能借中间阶段或重载抢跑。不相关到货不受牵连。预排的过早因果会被拒绝。自动处理不得自行制造主动参与；到期、撤令、预算和承诺须由领域按 C3 判断。
3. [精确累计](../../../src/game/time/exact.ts) 用十进制串、量纲及 bigint 通分，`accumulate` 批量结整件或微量，`untilWhole` 上取整找首个可交付的毫秒。无交互的多个周期一次整除；有供应、权限、交付等变化须提前截断。保留原有批次的余量和单位，不按帧四舍五入。[随机流](../../../src/game/time/random.ts) 仅在真实触发点通过 `trigger(世系, 用途)` 消耗；世界种、世系、用途、从 1 开始的累计序号共同确定 64 位样本。以 UTF-16 结构键折叠再混合，是本规则版本的确定序列，不是加密随机。固定方缺省不抽；可开启试验流验证分段、重载和无关流。
4. [时钟](../../../src/game/time/clock.ts) 的 `sampleClock(clock, wall, monotonicDelta?)` 在运行中只传本次未消费的单调增量（含零），跨进程接续才省略。分别保存墙钟高水位、已结线 `recoveryAt` 与差额。回拨提示核时，运行中仍可按单调钟走，重开须超出已结线才续算。没有可信外部时间，跨进程无法区分真离开与快进。历法只用累计毫秒：120 秒一日，30 日一月，三月一季，24 小时从景和元年正月初一至三年正月初一。
5. [参与和超时](../../../src/game/time/attention.ts) 用已核验的看进展、检查实物或被接受安排开始下一段；加载、重连、前台、切屏、后台保存、被动摘要不重置。P 从炼气到上界为 24/36/48/72/96/120/144/168/168 小时，按实有权益加时并与旧合法上限取高。升境只改未来上限。每毫秒个人新增工时在 P、3P、7P 前后为 4、2、1、0 个四分之一毫秒。世界不减速，已承诺一炉按开工时速率和期限结清。按当时境界和速率合并超时来源，保留不足 4 小时的余时；7P 后仅保留静养段，不代发物品。哪些材料能拨一成、用何权属和转换用途由后续域核对。

## 复核重点与边界

[固定预期](../../../src/game/time/expected.ts) 与处理器分离。三组 [试验田](../../../src/game/time/field.test.ts)、[推进](../../../src/game/time/advance.test.ts)、[时钟](../../../src/game/time/clock.test.ts) 消费者测试均走公共入口。

| 现实秒 | 草 / 丹 / 在制草 | 当刻关键事实 |
| --- | --- | --- |
| 150 | 1 / 0 / 0 | 一株成熟 |
| 300 | 0 / 0 / 2 | 第二株到货，第 5 阶段开首炉 |
| 450 | 1 / 0 / 2 | 第三株成熟 |
| 550 | 1 / 1 / 0 | 首炉 250 秒满，出丹 |
| 600 | 0 / 1 / 2 | 第四株先到，核炉追溯到该笔，二炉至 850 秒 |

- 初 10 石、每炉 10 石无收入，或 600 秒阶段 3 撤令：草 2、丹 1、在制 0，分别停于缺石与已撤。600001 毫秒才撤不追回在制。300→301 不重交。整段、1 秒、100 毫秒、混合毫秒和临界点序列化恢复的事实、领域态、余量、流位置相同；不同的只有宿主调用次数、每次跳数及临时恢复点。
- 炼气纯加载 72 小时得 48 小时，7 天得 72 小时；每天实际问事可满效。持续 `10^18` 毫秒的稀疏向量仅 6 跳，预算 2 暂停两次后与直达一致。计时取 Vitest 对整个稀疏用例的观测，不是线上保证或测试门槛。
- 案例曾捕获「托卖 → 更新预算 → 再采购」绕过下一整数秒的问题，已修正并保留回归。另在临时副本把累计余量分子强制清零，首段应有 100000 实得 0，测试退出 1；恢复原实现全过。正常测试不刷新预期、不改文件。
- 未做正式生产、权属变更、存档事务、UI 或跨域集成；未读取真实档。此次无主线或远端验收结论。需要撤回时只排除本批新增的两个目录，旧版入口与原锁无改动。
