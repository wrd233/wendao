# G04 · 物权与守恒 r1

交付分支 `codex/g04-assets`，起点 `codex/rebuild` 的 `70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31`。本包是未提交的增量，未合并、部署或推送。**先看 [实际复算摘录](actual.json)，再从 [公开入口](../../../src/game/assets/index.ts) 和 [固定预期](../../../src/game/assets/vectors.ts) 接手。**

本域只回答三件事：此刻谁能动哪件东西、什么操作能合法改变它、结果能否从事实复算。不接 UI、Store、真实存档、时钟或交易系统。只从 [G02 入口](../../../src/game/contracts/index.ts) 导入契约；没有修改其 schema、固定向量、依赖或构建入口。

## 1. 接口与证据

| 问题 | 调用 | 返回及边界 |
|---|---|---|
| 谁知道、拥有、持有、可用、可处分？ | `inspect(book, subject, who)` | `known` 来自已见事实，权益取 G02 `rightsOf`。`free` 是实物的 G02 `available`，不等于查询人的权限。`lot` 含原始批次、性质、地点、保管与锁，注销后为 `null`。 |
| 从哪里来？ | `provenance(book, subject)` | 图录等见闻单列。沿实物事实的 `cause` 回溯，每步给事实、请求、依据、前后实物和经手量，含已耗、已毁及拆出的子批。 |
| 这笔能不能做？ | `propose(book, request, verdict)` | `proposed` 附 G02 提案、G04 侧录、假设本笔落账后的 `preview`；`rejected` 与 `replay` 都不产生新事实或变化。无写入。 |
| 能卖多少、缺几炉？ | `quoteSale(book, scope, needs)` / `planOrder(book, stock, required, guaranteed)` | 逐原始批次核许可与留量；已有合格成品可跨来源计入同一订单，只取本库本人可分配现货；不保证产量且仍有缺口时 `batches: null`。 |
| 能从原账恢复并验真吗？ | `rebuild(log, history)` / `auditHistory(world, history)` | 前者只用 G02 记录和结构侧录重建，不读取最终实物作初值。后者先读 G02 结构，再比重建结果与最终实物。失败带 `code/field` 与可用的对象、操作号、事件和期望/实际值。 |
| 钱物守恒吗？ | `reconcile(book, scope, from)` | 先验历史，再按完整产权 `Title` 或 `'world'`、物种、性质和量纲列账。`from` 是期初已生效版本，默认零。配方转化另列。 |

### G05：提案、拒绝、重放和恢复

以下从调用者的一个合成世界开始，例中该世界有本人在库的凝神草。实测同类调用见 [history.test.ts](../../../src/game/assets/history.test.ts)；从零构造世界、核对外部入库凭据的方法见 [fixtures.ts](../../../src/game/assets/fixtures.ts)。

```ts
import { decodeWorld, encodeWorld, pieces, readReceipt, readWorld, type Position } from '../contracts'
import { auditHistory, propose, rebuild, type Book, type Request, type Verdict } from '../assets'

function reserve(book: Book, position: Position, checked: Verdict) {
  const req: Request = {
    world: book.world.world, seen: book.world.version, rules: book.world.cursor.rules,
    actor: 'person:我', operation: 'op:备炉', authority: { kind: 'direct', basis: '当事人已确认' },
    position, subject: 'batch:田收', quantity: pieces(80n), reason: '只拨给下一炉',
    action: { kind: 'reserve', demand: '丹炉', use: 'feed' },
  }
  const ans = propose(book, req, checked)
  if (ans.kind === 'replay') return ans.prior // 只读旧回执，不执行第二次
  if (ans.kind === 'rejected') {
    // 错世界、同号冲突或无有效命令时不应覆盖旧回执。
    if (!ans.proposal) return ans.reason
    const refusal = readReceipt({ ...ans.proposal, kind: 'receipt' })
    // 例示调用方若决定记拒绝回执：版本、实物和有效事实仍不变。
    const world = readWorld({ ...book.world, receipts: [...book.world.receipts, refusal] })
    return propose({ ...book, world }, req, checked) // replay，原拒绝仍有效
  }

  // 纯演算示例：G05 真正落账前仍需重验版本和许可，原子保存回执、变更与 movement。
  const preview = ans.preview
  const world = decodeWorld(encodeWorld(preview.world))
  const audit = auditHistory(world, preview.history)
  if (!audit.ok) return audit
  const { assets: _snapshot, ...log } = world
  return {
    proposal: ans.proposal, movement: ans.movement,
    rebuilt: rebuild(log, preview.history),
    duplicate: propose(preview, req, { permitted: false }), // 即使权限已变仍先返回旧回执
  }
}
```

- 调用者给世界、操作号、版本、规则版本、操作者、依据、主体、带单位的数量、原因和完整 `Position`。见闻及托卖开关用 `quantity: null`。G02 `classify` 先判错世界，再判原样重放/同号冲突、旧版、越权。G02 命令的 `input.action` 用 `G04/1:` 加稳定键序的结构标识，包含接收人、地点、分批位置、条款、原因和规则等；不通过叙事推断产权。新动作需匹配当前规则版本，复算历史按各自事实的版本核对。
- `verdict` 是上游**独立校验**结果，不是客户端自行声称的权限。委托须另给真实 `principal`，共有须有其他全部权利人的 `coSigners`。`natural` 仅能按已成立事项完工、验收或退回。来源证明 `source` 须与入库编号、主体、实量、材料、产权、地点逐项吻合；实物身份与来源编号不可重用。图录没有来源证明。外部凭据真伪、履约条件、合法配方和现实授权由调用者负责，本域不验数字签名。
- 只接收上游分配的 1–5 阶段位置，不推进时间、不替调用者选阶段。G02 校验时刻、阶段、序号严格递增且事件号唯一。部分转交、投料、装船须给同刻同阶段、后序事件的新 `batch:` 子批；整批保留主体。独一物只许整件；注销后不复用身份。未验证或畸形输入不会以默认空库存参与计算：提案拒绝，审计返回问题，查询抛错。

### 哪些资料不能只靠 G02 恢复

G02 的 `Asset` 表达当前产权、持有、可用/可处分名单、实量及预留；`Change` 能列单一前后所有人、持有人、数量与开关，不能完整表达共有份额、地点、约定、用途、原料→成品或来源拆分。故 `Book.history` 单独保存每笔被接受操作的 `Movement { request, verdict, legs }`，每条 `Leg` 逐主体记录 `event / subject / before / after / quantity`。两条拆分腿描述同一笔经手量，不能相加作创造。锁和地点等变化即使没有对应 G02 标量变化也必须连同侧录保存。

[复算器](../../../src/game/assets/history.ts) 从版本零按回执顺序重新执行，验证结构事实、事件引用、操作及变化，再对比侧录和最终快照；连已注销物的初始结构也交 G02 校验。拒绝回执不消耗侧录。其他域无变化且完全不涉及实物事实的非 G04 回执可跨过；未识别的实物变化不可跨过。缺记录、只有晚期快照或裁剪掉起点时返回 `insufficient-evidence`。只靠旧版的完整产权变化可以反驳冲突，但不能证明全账正确。

旧回执若缺数量或部分前后值，须另给可信、逐笔、同位置的请求、授权与实物前后侧录，并以 `legacy.commandAction` 精确绑定旧命令。旧约把原借持物直接赠给现借人，还须 `legacy.settledLoan` 与借人共同确认证据。检查已有的每条变化，不从文字补字段；旧账适配不适用于 G04 原生回执。见 [旧账补证测试](../../../src/game/assets/legacy.test.ts)。这验证一致性，不能排除有人把所有原始凭据、回执与侧录一起伪造。

## 2. 规则落点与观察

依据 [C1 同刻顺序、C2 物权与账、C3 授权、C4 证据](../../specs/current-design/02-rules.md#c1)、[AA8 四种「有」](../../specs/current-design/26-evidence.md#aa8) 及 [G02-r2](../G02/README.md)。AA8 只作历史反例，不用旧版的星级、获得记录或原引擎参数造现物。

**青锋。** 图录只有知晓；入库后借清玄，清玄能用不能赠；归还后本人正式赠清玄，原主失去处分权。保留全部赠与凭据，只把 `title.owner` 改回 `person:我`，G02 `readWorld` 通过，G04 命中 `item:青锋 / op:赠剑 / event:赠剑 / title.owner`，期望 `person:清玄`、实际 `person:我`。清玄另发回赠则通过。G02 编解码往返后，舍弃最终实物重建，`sameWorld` 及双方权益均相同。

**三百株草。** [分岔操作](../../../src/game/assets/demand.test.ts) 由真实入库、授权、留用、解留、投料、发货、转回、退库和赠与得到。以下各值与 [独立预期](../../../src/game/assets/vectors.ts) 的差异均为零。

| 场面 | 本人在库 | 硬留 | 在制 | 在途 | 托卖上限 |
|---|---:|---:|---:|---:|---:|
| 甲：备炉 80、交草 50 | 300 | 130 | 0 | 0 | 70 |
| 乙：改交本炉成丹 | 300 | 80 | 0 | 0 | 120 |
| 丙：已投 80 | 220 | 0 | 80 | 0 | 120 |
| 丁：甲投料并装船 | 170 | 0 | 80 | 50 | 70 |
| 戊：已撤运、仍在归途 | 170 | 0 | 80 | 50 | 70 |
| 戊：实退原库 | 220 | 0 | 80 | 0 | 120 |
| 己：丙中本人赠 150 | 70 | 0 | 80 | 0 | 0 |
| 庚：甲撤炉留交草 | 300 | 50 | 0 | 0 | 150 |
| 庚后撤托卖 | 300 | 50 | 0 | 0 | 0 |

- 硬留按唯一需求号及用途精确占用，动用须匹配锁号与数量。托卖按所有人、原始批次、地点、物种、性质和单位隔离。只有已许可时，上限为 `max(0, 现场在库 − 硬留 − 未覆盖窗口 − 个人留售线)`。手取不受留售线约束；试取已投 80 命中 `not-in-stock`。即便全船离库也可按原 `consent` 操作号撤许。
- `ship` 锁定承运人、归属、航路、目的地、收方和条件。`arrive` 专指**已按约验收交割**，不表示仅仅经过目的地。`recall` 只标回程，不回款也不回库；`back` 由承运人实际退回原库，回程无法再正常交割。重复记退回或未转回先退都拒绝。
- 约 5 丹、保证每炉 3，现有己方可分配 2 只需 1 炉，属于他人的 2 则需 2 炉。显式输入 12 个炉次各 20 草，首炉已留共护 240，已投只护 220；按需求号去重，不推导时刻或自动开炉。输入方负责给全窗口和唯一需求号。

**对账。** [逐物测试](../../../src/game/assets/conservation.test.ts) 核对 `期初在库 + 入库 + 回退 − 实出 = 期末在库`；另独立核对 `在库 + 在制 + 在途 + 借持` 的变化等于创造加净收转减耗用、销毁。预留只是库存子集。付款 90 时付款人从 100 至 10，收方实收 90 后燃 30 余 60，世界 100 至 70；自燃同余 70，无收入。80 草成 3 丹分别记草耗 80、丹创 3；没有草丹合计。按份额范围对账只匹配完整产权，等值分数可约分比较，不给每位共有人重复算整件。

篡改收款去向命中 `op:付费 / event:batch:收款 / legs.1.after.site`，阵房与假仓冲突；改量命中同笔 `legs.1.quantity.value`，90 与 89 冲突。另覆盖 G02 事实位置、最终数量、身份或来源复用、重复退货、超留与争用、单位混用、不合法份额、超安全整数。54 组小库存/硬锁/赠量组合中 20 可行、34 拒绝，逐组核对输入不变与双方余额。

## 3. 复跑与交接

2026-12-14，独立 Linux 6.18.64 x86_64 工作树，Node 24.24.0、npm 11.21.3、Git 2.56.1、Vitest 5.1.2、Vite 6.4.6。使用树外独立 npm 缓存、关闭审计与资助提示，未换锁、未改脚本、未跳过测试。`package-lock.json` 前后 SHA-256 均为 `c5d86727cce58aff733aaba71ad9e168801453d8fd072d0e0eb3dfeae98df9be`。

```sh
git rev-parse HEAD
npm ci
npm run typecheck
npm run test -- src/game/assets
npm run test -- src/game/contracts
npm run test
npm run build
git status --short --untracked-files=all
git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
git ls-files --others --exclude-standard
```

| 验证 | 实际结果 |
|---|---|
| 未写入新增代码前的原锁基线 | 58 文件，488/488 |
| `npm ci` / `typecheck` | 99 包，退出 0 / 退出 0 |
| G04 独立 | 4 文件，58/58，2.01 s |
| G02 原契约 | 3 文件，39/39，542 ms，已包含在基线 |
| 全量 | 62 文件，546/546（488 + 58），27.75 s；无跳过 |
| 构建 | 退出 0；Vite 转换 1850 模块，打包 7.46 s |
| 范围 | 两个新增目录，无已有文件改动；另以一次性索引作新增文件空白与路径检查 |

最后一轮代码复跑 UTC 14:27:36–14:29:27。npm 提示环境的 `http-proxy` 配置与 esbuild 安装脚本许可清单，Vite 提示现有入口包大于 500 kB；均未修改配置消除。开发阶段曾有 `Outcome` 联合类型未收窄及测试字面量被推断成宽字符串的编译错误；已保留失败输入和日志于树外，修正类型后通过，未刷新固定预期。独立采样只编译公开入口及合成输入至树外，输出见 [actual.json](actual.json)，不作自动更新预期的来源。

未跟踪文件不会出现在普通 `git diff`。可在独立的干净基线上放入新增文件，再用如下临时索引复核；不写实际暂存区：

```sh
(
  set -e
  tmp=$(mktemp -d)
  export GIT_INDEX_FILE="$tmp/index"
  git read-tree HEAD
  git add -N -- src/game/assets docs/development/G04
  git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
  git diff --name-status 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
)
```

**边界。** 当前为完整历史重放的参考内核，不做压缩历史、队列、生产排期、撮合、跨多原料的联合配方或落档。配方一份实投对应一个明确产物批，失败可整批损毁；一次预留用整笔锁，需分段取用时上游应拆成独立需求。没有联调其他并行 Goal、真实存档或界面。待明确授权后才可提交、以基点到 HEAD 核对完整范围、推送唯一交付分支并只读核验远端 SHA；当前归档不是独立验收所需的远端提交。
