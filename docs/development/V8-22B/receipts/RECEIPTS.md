# 战果收据：看见三个宝，不代表刚掉了一个匣

基点 `619534ce44add5ab9bba6cecfd4fa71db82fb5f4`，V21。本模块为 **可直接接入的只读结算观察器**，不发奖、不落档、不改原战斗经济；没有接入产品页面。它分三层：这一笔持有量的净变化、是哪次已观察结算造成的、这些变化中哪些可以归到更具体的机制。只有两份不同时间的钱包时，只报告第一层，绝不凭三选一内容、数字或文案猜来源。

## 调用

```ts
import { inspectSettlement, auditReceiptChain, type ReceiptFrame } from './src/engine/natalCraft/receipts';
import { readItemBatch } from './src/engine/itemProvenance';

// 例：传原 resolveCuratedPick 交易紧前、紧后的状态；这里不再调用 Store。
const receipt = inspectSettlement(before, after, { kind: 'choice', optionId });
if (receipt.phase === 'checked') {
  const actual = receipt.items.filter(row =>
    row.delta > 0 && row.mode !== 'derived-counter' && row.basis !== 'unknown');
  const uses = readItemBatch(after, actual);
  // 如需把确证来源交给物品接口，请使用 readSettlementUses(before, after, receipt, bounds, transaction, context)，
  // 具体参数见 itemProvenance 的导出；不要自行把相同物种或净增当成来源凭据。
  // 新头匣三个选项在 receipt.boxes.after.head，不在 actual。
  // 满炼时物种可出现在详情训练行，delta=0；真正新增的是转化资源。
}

// 连续事务：scope 是经脱敏的档/观测流标识；seq 从 1 递增，id 由宿主在动作提交点只签发一次。
const frame: ReceiptFrame = { scope: 'test-A', seq: 1, id: 'take-23',
  before, after, witness: { kind: 'choice', optionId } };
const audit = auditReceiptChain([frame, frame]); // 一笔生效，一次重复通知，不是两次领取
```

- 塔内以成功的 `launchInk`（战药支出单列）、`settleInk`（原 `readTowerSettlement`）、`leaveInk` 分界。给战果传实际层号和已核验胜负，绝不对未验胜报做推算。连续实玩先逐战读取；一期“本程累计”可继续用 21B 的 `readTowerSettlement(..., priorLeg)`。独立观察的 `recordTowerBossDefeat` 不表示层已通；只在 `towerRewardWave` 真移动时记轮次、里程碑与原奖励规则金额，实际入库看净额，不把名义上限当发放。后台 `advanceTowerAuto` 和离线 `calculateOfflineProgress` 是不同边界，不给托管虚报手动首胜，也不把整次闭关叫作扫荡战利品。
- 太清天芒要分开“至少获得一份”和“本次由何机制发放”。飞升后第一次推进到深渊且该图鉴未见时，原结算先记采得的草，再查漏：没采到才补一份。有效的获胜前沿回执 `detail.abyssHerb.minimum=1`；净增一份记 `net-only`，不能断言是随机掉落或额外固定掉落。实获两份以上时，随机采得已点亮图鉴，补发不可能触发；已见图鉴或深渊曾推进过，不再给这条保底。低于应有下限、最终没点亮图鉴或深渊前沿没相应推进，整个回执拒绝归因。
- `isInspectionFor(receipt,before,after)` 仅为宿主证明“这一份结果来自这两个确切的内存快照”，还须查事件、阶段、逐项归属与正向实收。倒置顺序、相同数值的另一份存档、序列化出来的回执都不构成证明；从原 V21 过账快照和原动作重新调用 `inspectSettlement` 即可。回执用于归属的行与顶层是只读的，未冻结任何传入的玩家存档。
- 擂台按 `recordMasterVictory` 宿主边界调用。无约复战可能返回 false，原动作仍增长胜场串，若实际没有胜场或付款证据，则拒绝。实际 `arenaVictoryReceipt` 的固定奖励、威望以及附带大道记账分开保留。原 Store 的 `saveNow` 还能另补满足条件的奇珍与图鉴；只接受与原 `reconcileCurios` 逐项吻合的第二次写入，单列 `save-reconciliation`。这不是额外一次擂台发奖。
- 择宝在领取前用原 `previewCuratedPick`，领取后用 `inspectSettlement(..., {kind:'choice', optionId})`；`detail.choice` 有五类发放、领前后存量、零灵石/零令牌且实耗一个匣、星炼、保底、确定后才可见的下一个匣。批量追加必须交每次 `queueCuratedPick` 的实际结果；已有头匣时后续只存方向，未生成任何实物。 `enqueue` 指该纯函数返回补丁的窄边界，不能冒充包含付款和其他货物的整次交易。
- 十连使用 `drawTreasurePool` **原返回的有序十条**，按原 `grantTreasure` 重算每次到账与上限，不额外抽池。可选 `rngTape` 是在隔离实验中记录的实际序列；有它才会在私有游标复算原抽取/下一匣，核对全部保底、定轨、结果与随机步数。无序列时，给出原结果、可验证的代价及库存，明确 `randomEvidence:returned-rolls-not-a-reroll`；不给“已独立还原随机流”的结论。不要为接入而拦截生产页面全局随机。只剩存档、没留原始十条时使用 `unknown`。
- 章赏用原 21A `prepareReward` 的固定条件与实际补丁逐项核对；零权益和失败不是一次发奖。席位满、预览过期及跨档不补发。兵解使用真实 `performReincarnation` 后的新世；已知本快照**保留**旧匣头、队列、历世威望，而装备真身、仿品、虚影各自变化。不是系统“又送一匣”。

`phase=checked` 表示观测边界过了相应账目校验，不是确权凭证；`witness-only` 标明运行原入口的旁证，没伪称独立模拟全部经济（妖王回调、后台、兵解）。`invalid` 不发布来源；`unattributed` 回传 `source:unknown` 及未知次数。一个已付匣可能抽出**同顺序的三个 ID**。没有宿主观察，前后队列长度一致、选项完全相同也不能说旧匣还在。流水在内存中给既有库存、已观察发放和不可考来源分配不同票据，绝不把实体 ID、内容哈希或浏览器时间当作物件序号。切档、缺交易、错误来源、重复领取或用户界面漏项直接给原因，保留最后一个可信前缀，不写回游戏纠错。

## 复验

仓根、Node 24、已按原锁安装依赖。以下 `E` 是**新建的仓外实验目录**。不使用已有玩家存档、服务、账号或远端数据。

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
E="$(mktemp -d)"
npm run test -- src/engine/natalCraft/receipts/receipts.test.ts src/engine/lootReceipt.test.ts src/engine/treasurePreview.test.ts
node docs/development/V8-22B/receipts/audit.mjs --abyss > "$E/abyss-paired-proof.json"
node docs/development/V8-22B/receipts/audit.mjs --demo --export "$E" > "$E/audit.json"
node docs/development/V8-22B/receipts/audit.mjs --trace "$E/v21-witnessed-streams.json" > "$E/reloaded.json"
node docs/development/V8-22B/receipts/audit.mjs --saves "$E/v21-before.json" "$E/v21-after.json" > "$E/unattributed.json"
node docs/development/V8-22B/receipts/audit.mjs --trace "$E/should-reject.json" > "$E/negative.json" ; test $? -eq 2
```

`--saves` 接受两份或更多**自行脱敏的测试用** V21 原始 JSON 或导出码文本，只给净差与“来源未知”，不会打开本机其他路径或执行输入里的操作。`--trace` 的输入随包提供，顶层 `format=wendao-22b-item-ledger/1`；每条流只从本文件 `snapshots[]` 取原始 V21 对象，可带捕获的 `epoch/status`，`frames[]` 用整数下标引用两个观测点。索引是**观察次数，不是内容去重**；同层复战可能形成内容完全相同、却独立采集的两份快照。普通玩家 V21 没有跨场事务 ID、匣子实例 ID或抽奖随机录像。历史隔断不能填空。非 V21、原读档器拒绝的格式或错误轨迹返回非零。扫描是逐笔离线操作，不挂逐帧回路。

## 本次实际测到

17 条互相隔离的合成流，40 个原 Store/具名原引擎结算边界。61 个现版可选候选全部由原加权池真正开出并实际领取（306 个固定种子已覆盖；37 件法宝、8 门功法、8 图纸、4 种子、4 图鉴）。61 个选项每次预览消耗 **0** 个全局随机值，已有后续方向时实际领取另取 **3** 个以生成下一头匣；这 3 个用私有游标都能重放。相同输入导出的完整审计 JSON 两次按字节相同。专项 16 项与原两组 23 项合计 39 项全部通过；另有下表的六场独立首入深渊对照，不重复计入 40 边界。

| 对照 | 结果与边界 |
| --- | --- |
| 第 1–5 层同程原战票与回演、重返第 4 层、中退 | 首程 296 灵石、5 青灵草、1 蚀骨毒藤及 1 悟道点。丝剑在 4 层、重刀在 5 层变为实际新持有；重返旧层无新法宝；另次开战后离场无胜奖。 |
| 100→101 太清天芒：保证结果不等于必由补发 | 对照只在原战票锁定时改变模拟图鉴一位，三对战票与战斗回放分别逐字节一致，六场皆 488 刻获胜。转生计数 0：未见／已见实收 1／0，确有补发；13：1／1，真正采到的一份也会压掉补发；89：2／2，二份全是原采集而非“补一附一”。不留结算观察时仍报未知。三个未见样例人为抹掉实收都被拒绝。原图鉴预设得更早会连带改变掉率，所以这些证明先锁战票再改标记。 |
| 妖王已死而层未通 | 第 10 层实际回调前后前沿均为 9。碑印前移至 10 并到账 5 露；旧层再次通知未二次发放。该测试发起正确原回调，不是宣称试玩者又打赢一层。 |
| 无操作败退、自动停层与离线 | 第 5 层原塔战验证失败；真实后台改守第 5 层，没有声称手胜。独立离线档第 10 层拓印，600 秒实得两扫、霜月铃、净 8 石；草净减 4、成丹加 4，后两者不算成霜月铃的附赠。 |
| 陆青松、异日同脸的旧匣 | 宿主已留旧头：首胜实领 520 石、2 令及运宫星核，新增的匣排到后面。威望首次 +12，后续无约复战不发钱；同一约首次 312 石/3 令/2 锻石，再打 208/2/1，威望不重发。随后的兵解仍保留原有两匣。 |
| 同序同长与鲁棒性 | 两个已有待选匣，实际再发一匣且领一匣，首尾同样两匣、同三个候选同序、同方向。仅凭首尾明确报未知。完整流中原头被消费，旧队首转正；再收到同一通知不计第二次；错换事件名重报同一场、跳帧、伪称来源的外部样本均被拒绝。 |
| 顶格、十连与章赏 | 满五星十炼的九霄法衣所选只实加 36 器魄/3 残片。已见图鉴 +3 残片、没有第 2 个图鉴。10 令的原十连，九笔青云剑诀经历升星、精炼与 5 个残片，末笔新葫芦；令、保底、种子序列都能复查。119 露的守仁章赏保留不发；117 露实到 120 与 120 石，再领为零。 |

**尚不成立的断言：** 仅有两张截图不能证明某个旧匣来自这场擂台；未记录 RNG 时不能证明抽池具体经过；保底加的是确定机会，随机物种不是保证指定物。当前只提供对外调用和程序化回演，没有改候选如何产生、发奖方式、产品前端或玩家文案。随包 `v21-witnessed-streams.json`、两份独立日期档、`should-reject.json`、实际回执、失败样例及 `SHA256SUMS` 对应以上命令。
