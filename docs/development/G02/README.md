# G02 · 一份可复核的世界记录

**使用场景**：G03 看同刻顺序和余量，G04 看实物与权利，G05 查操作与回执。三方读的是同一个 `WorldRecord`，不是三套各自结算的模型。这里没有调度器、库存引擎、存储事务或玩家入口。

基点是 `codex/rebuild` 上的 `68a6fbe884e830eef5a0c0007a8aace36b486c25`。目标分支 `codex/g02-core-contracts`。此包只含新增文件，不含整仓、私有配置、依赖或玩家档。首次交付未提交、未推送；由独立验收方在明确授权的提交上复核，勿把工作目录名当作已发布的版本。

## 一、最短复核

在包含基点的干净隔离克隆中检出该 SHA，确认两个新增目录没有同名旧内容，再按相对路径放入交付物。只用 Node 24、仓库原锁；macOS 可先 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。需可用 npm 缓存或首次下载条件。若默认缓存不可写，先 `export npm_config_cache="$(mktemp -d)"`。

```sh
git rev-parse HEAD
npm ci
npm run typecheck
npm run test -- src/game/contracts
npm run test
npm run build
git diff --check 68a6fbe884e830eef5a0c0007a8aace36b486c25
git status --short --untracked-files=all
```

普通 `git diff --check` 不检查未跟踪文件。未提交阶段用下面的**独立索引**补查，不更改真实暂存区。提交后另对基点与实际交付 SHA 作 `git diff --check` 和 `git diff --name-status`，检查只有本页列出的新增路径。

```sh
(
  set -eu
  index_dir=$(mktemp -d)
  export GIT_INDEX_FILE="$index_dir/index"
  git read-tree HEAD
  git add -N -- src/game/contracts docs/development/G02
  git diff --check 68a6fbe884e830eef5a0c0007a8aace36b486c25
  git diff --name-status 68a6fbe884e830eef5a0c0007a8aace36b486c25
)
```

环境、命令退出码、测试数、计时、原锁与文件指纹、负例和隔离检查见 [checks.json](checks.json)。类型证明由 `typecheck` 真正执行，不能以 Vitest 的转译代替。旧版的构建体积提示保留，不为通过而改配置。

## 二、从三个问题进入

以下示例只依赖 [公共入口](../../../src/game/contracts/index.ts)；其中 `json` 是 G05 读出的文字，`request`、`permitted` 由调用者提供。可直接复跑的版本见 [消费者测试](../../../src/game/contracts/consumers.test.ts)。

```ts
import { classify, decodeWorld, readCommand, rightsOf } from './src/game/contracts'

const record = decodeWorld(json)
const facts = record.receipts.flatMap(r => r.result.facts)
const start = facts.find(f => f.event === 'event:开2')
const borrowing = rightsOf(record.assets, 'item:青锋-7', 'person:清玄')
const choice = classify(record, readCommand(request), permitted)
```

1. **为何第 600 秒再开炉？** [输入](../../../src/game/contracts/vectors.ts) 的 `fieldRecords.normal`：150 秒 1 株；300 秒收第二株、同刻阶段 5 两株入首炉；450 秒收第三株；550 秒首炉满 250 秒得一丹。600 秒阶段 1 的 `event:收4` 使库存到二，阶段 5 的 `event:开2` 通过 `cause` 追到它，阶段 6 落档。末态库草 0、丹 1、二炉在制草 2，不能把在制再当库存。若同刻阶段 3 撤令（`onTime`），则草 2、丹 1、无第二炉；若读完已结的 600 秒后才撤（`late`），只禁后续新批，不能追回二炉材料。600001 毫秒是人为选的后到时刻，不是自动唤醒规则。无另收费，非 G01 方。
2. **为何清玄能用却不能转赠？** `swords.catalogue` 仅见图，`owner` 才有一件。合并样本中的 `loan` 态有唯一原主、清玄持有且可用，处分名单为空。`gift` 是原主明许改约后的另一个固定截面，原主失权，实物原始事件不变。`joint` 另示一件实物的 1/3 与 4/6 两份产权，份额本身不授予单方处分。示例不是赠与函数。
3. **刷新后为何不能再领？** 同一记录的已落档 `op:发赏` 在世界版本 3→4 时入账。到版本 6 重送，返回旧回执作证据，**本次 changes 为空**；即使后来权限变化也不重发。此前已落档的拒绝也重放原拒绝。不得把 `prior.result.changes` 当新指令。不同操作号再次申请同一奖励时，G05 仍须在事务内另查奖励范围和唯一凭据；仅靠操作号不能覆盖这种情形。

## 三、字段、量纲、顺序

- [values.ts](../../../src/game/contracts/values.ts)：`WorldId / PersonId / ItemId / BatchId / OperationId / EventId / RuleVersion` 分别有 `world: / person: / item: / batch: / op: / event: / rule:` 前缀和不含空白的非空后缀。`Subject = ItemId | BatchId`。世界修订号 `Version` 与规则版本、线格式版本彼此独立。
- `ms / pieces / micros / version / sequence / draw` 只收 bigint 或规范非负十进制串。写出 `{unit,value}`；单位依次为 `ms` 现实毫秒、`piece` 整件、`micro` 百万分之一经济单位、`version` 修订、`sequence` 同阶段序号、`draw` 已触发次数。`Millis / Pieces / Micros / Amount / Version` 提供类型边界。拒绝负数、前导零、小数、科学计数及 JS number 数量，不舍入、不跨单位转换。`Remainder` 用量纲与十进制分子分母，0 ≤ 分子 < 分母，原样保留 100/300，不自动约分。
- [events.ts](../../../src/game/contracts/events.ts)：`Position` 含 `at, stage, sequence, event`；`comparePosition` 比前三项的整数大小。事件号仅查重，不充当任意平局裁判。先后由 G03 提供，不按 ID、地区或数组下标排序。阶段 `Stage` 为 0 到线前、1 旧事、2 边界、3 本人令、4 自动过关、5 启动销售、6 落档通知。位置须严格递增，同一时点同阶段用上游稳定序号。`Cursor.completed` 精确指向最后完成的事件与位置；无事件为 null。显式 checkpoint 只在 6；无独立通知事件时末点仍指向最后一条已结业务事实。
- `Cursor.rules` 是末事件规则版本；`random.seed` 是世界种，非空 `streams` 逐流记录世系、用途、已触发次数，同世系用途不可重号。固定方无抽样，显式保留流的零游标。`carries` 按批次保留工序余量，不用帧数代时长。未实现抽样、跳段或变境。
- `Fact` 记录位置、来源操作、可空的先行原因、规则、主体、操作者、地点、动作、条件、结果、代价及当时知情者。真实有效的 `Change` 以本操作的事件号追溯，变更目标可与发起对象不同；数量前后同量纲，身份或开关分别记录。顺序以事实为准。见闻与落档通知不得产生实物变更。
- [rights.ts](../../../src/game/contracts/rights.ts)：`Asset` 按 `subject` 唯一，`origin / custody` 都须指向对应实物事实。单件标识只能是 1 件；批次可保留 0 余额。`Title` 独有或份额共有，按大整数交叉相乘验总和为一。持有人、使用与处分名单分别明示。库存硬预留按操作聚合一次；`available` 是扣硬预留后的可用量，在途、在制返回同单位零。借持可用不等于有权处分。`rightsOf` 是已校验快照上的只读投影，不是所有权推断器或授权服务；留售线、优先级和软预算不是硬锁。
- [commands.ts](../../../src/game/contracts/commands.ts)：`Command` 记录世界、操作号、所见版本、操作者、许可种类与依据、动作/主体/时点/可空数量。`Proposal` 仅为提案，`Receipt` 才可放进回执序列。`Outcome` 均有来源和前后版本，接受带事实、变更、可空停因；拒绝有原因、版本不变、事实变更均空。v1 工程约定一次接受增一版，拒绝回执不改变世界修订。相邻版本衔接。
- `classify` 的 `Admission` 次序：先查世界，再查操作号；同号同完整命令重放，同号异内容冲突，其后才检查新号所见版本、当前独立授权结论。只有 `ready` 可送下一步，它并非落档。先由调用方验证访问者身份与读范围；授权字串不是许可，传入的 `permitted` 是上游对本笔的核验结果。
- [read.ts](../../../src/game/contracts/read.ts) 与 [index.ts](../../../src/game/contracts/index.ts)：`readCommand / readProposal / readReceipt / readWorld` 从 unknown 严格逐字段重建，未知字段、缺项和非法值抛 `ContractError`，携 `path / reason`。完整 `WorldRecord` 用 `schema:1`，`decodeWorld / encodeWorld` 读写 JSON。按字段声明顺序重建，数组顺序保留；`sameWorld` 比较这种规范表示，不归并数学等价分数，不去重历史或重新排列数组。传入普通 JSON 数据；文本语法由 JSON.parse 处理，非通用签名协议。

## 四、反例、来源和职责

[固定预期](../../../src/game/contracts/expected.ts) 与输入分开保存，无自动刷新。[运行时负例](../../../src/game/contracts/rejection.test.ts) 在内存副本把开二炉的事件号改为该刻已用的收草号，命中 `$.receipts[5].result.facts[1].event`，原记录随即仍能读取；另覆盖拒绝携效、分母零、游标丢失、双重产权及超留等。若抛错路径或原因变动，断言会失败。[类型负例](../../../src/game/contracts/types.test.ts) 用类型期望和 `@ts-expect-error` 验证，放松约束导致断言失效时编译会失败。

只据本提交 [C1–C4](../../specs/current-design/02-rules.md)、[Y1 首行](../../specs/current-design/24-roadmap.md) 与 [G01 旧异常和权益](../G01/README.md)。旧版取整丢时、按段重播种和缺借托键仍能读的现象仅为反面证据；不能把旧参数、V19 指南或已能解析等同于成熟规则。剑名、时间偏移、凭据名、超大额均为合成向量。未发现阻断本批固定样例的条款冲突。

- **G03** 决定触发次序、有效时间、阶段内排序、余量、随机推进和醒点；检查同刻碰撞而不是把旧版浮点步骤搬过来。
- **G04** 承担实际转移、完整物料守恒、真实共有约束、传播权与权限生效范围。G02 只验局部记录和引用，不证明叙述真实、权限合法或整个快照可由任意历史完整推导。
- **G05** 负责提案到原子回执、断线后同号定位、拒绝重放、跨页写权与恢复；必须将变更、事实、游标和回执同笔保存。v1 样例使用未裁剪的有序记录；以后压缩需另订可验证的历史锚点与旧协议迁移。没有读取真实档、实现持久化或完成独立集成验收。
