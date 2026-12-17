# 单次战利品接口（总控接线）

入口：`src/engine/lootReceipt.ts`。均为只读；没有发奖、落盘、随机数或第二套掉落规则。传同一次成功结算的原件；若只剩两个时间点的钱包，或只有中文日志，则没有可靠输入。空回执表示**所列资产没变**，不是战斗、连胜、修习等其他玩法状态也没变。

## 塔内一程

在 `src/components/panels/tower/towerRun.ts` 的 `TowerRun.settle`，保留现有对象身份、`saveEpoch`、`settleInk` 和 `saveStatus` 检查；对成功分支现有的 `before, after` 替换 `approach.ts` 的 `haul / spoils` 计算。不要另调一次 `settleInk`。示例文件内相对导入：

```ts
import { readTowerSettlement, type TowerLegReceipt } from '../../../engine/lootReceipt';
import { compareLootLoadouts } from '../../../engine/loadoutPreview';

// 前提：当前战书已且仅已通过现有 settleInk/存档检查。before 紧贴调用前，after 紧贴调用后。
const closed = readTowerSettlement(before, after, { floor: setup.floor, won: result.won }, prior);
if (closed) {
  const leg: TowerLegReceipt = closed.leg;
  const pick = compareLootLoadouts(after, leg, { floor: nextLegalFloor, plan, saveEpoch: after.saveEpoch });
  // leg.bouts 为各战原始顺序；leg.totals 只合计各次同步增减，pick.candidates 已过滤。
}
```

- `prior` 是本程上一张 `leg`，不是初入塔的存档。原 `firstLeg` 边界不传它；接战/本程败退重试继续传。发兵服药发生在 `launchInk`，不能并入 `settleInk` 冒充掉落。每次重新实战有新的 `towerInk.bouts`；重复读取同一已结战书不会再累计。跨世、切档、存储失败、未结算或次序倒置不可续接；无全局跨存档交易号，禁止将独立档的账册持久化拼合。
- `receipt.frontier` 给本世最高层和镇妖碑奖励游标的前后值。`bouts[].wasFrontier` 是当时是否前沿，`won` 是验证后的胜负，两者都不是某件法宝到账的证据。旧层妖王仍可能补本世未得的真实权益；以回执变动为准，不作“一概无奖”推断。
- `newRelicIds` 是本次新成为真身、可供检查的法宝 ID，含仿品转正与虚影恢复；**并非**“玩家第一次见过 / 道具当前能穿 / 玩家想用”。新武器也不自动改兵形。是否适装交给 `compareLootLoadouts`；玩家已见/已试用外部真实记录，不猜。
- `readLootReceipt(before, after, {kind:'background-tower'})` 用于一次真实 `advanceTowerAuto/advanceLivingTower` 结果。前沿上升只表示进度。如果是 `advanceIdleProduction` 或一次完整闭关包，包含其他生产来源，不得把整个包都标成后台登塔。

## 通用回执与章赏

```ts
import { readChapterLoot, readLootReceipt, readOfflineLoot, readOfflineSummary } from './lootReceipt';
const paid = readChapterLoot(before, existingChapterPatch, chapterId); // 被拒绝的 null 原样保留
const grantReceipt = readLootReceipt(before, after, { kind: 'treasure' }, receivedDrawItems);
const away = readOfflineLoot(before, actualOfflineApplyResult);
const reopened = readOfflineSummary(persistedOfflineSummary);
```

| 入口 | 原来读什么 | 接线，不额外执行原动作 |
| --- | --- | --- |
| `worldStore.chooseStoryPath / claimMainQuest / claimSideQuestStage / createStoryDuel`；`QuestScrollSheet` | 预告从章节表计算；本次结算由相应 Store 路径给出 | 已有成功补丁用 `readChapterLoot(s, patch, id)`；若只有同步动作前后快照，用 `readLootReceipt(s,t,{kind:'chapter',id})`。新选章赏、已持有去重星核、宿敌胜赏不可混同。不复制 A 线规则。 |
| `recordMasterVictory`、`resolveCuratedPick` | 本世/历世标记、待选头匣及队列方向；不能凭胜报上“开匣”入口算新匣 | 专项获奖/加约/威望用 `treasurePreview.arenaVictoryReceipt`；实际净物量与后续试装可直接读 `readLootReceipt(s,t,{kind:'arena',masterId})` 或 `{kind:'curated',optionId}`。 |
| `grantTreasure` / `drawTreasurePool` | 原始 `result` 或十连 `items`；精炼封顶后仍可能只见货币变化 | 在实际成功接受后把**原始**结果按序传第四参。没有该对象就不造逐件发放记录，也不要再抽。 |
| `saveEngine.resumeCultivation` / `OfflineBriefingModal` | `calculateOfflineProgress` 给既有输入、补丁、summary；重新打开界面只剩 summary | `readOfflineLoot(s,result)` 给整次净入库和生产拆分；重开调用 `readOfflineSummary(summary)`，不再跑离线；其 `newRelicIds` **只覆盖 summary 明报的扫荡实得**，可直接交给试装筛选。不能在刷新后凭今天的钱包还原当时星级、每类材料净额。 |
| `redeemLongevityChests` | 岁华匣按境界计数，开匣才有奖励 | 仅围绕真实开匣一次，`{kind:'longevity'}`。与 `pendingCuratedPick` 三选一无关。 |

**字段与证据强度**

- `amounts[]`：`{kind,id,before,after,delta}`；`delta` 有正负，无变动不列，金币、神识、草、种子、成丹等绝不混单。相同裸 ID 也要看 `kind`。净额已体现消耗、封顶和转化，不等于毛产。岁华匣总量用 `resource:longevityChests`，境界拆分见 `longevityByRealm`，不要相加两次。
- `collection[]`：实际新增/移除的星核、奇珍、异火及图鉴，`codex` 是见识，不是实物。`equipment[]`：真 / 影 / 仿 / 不持有、历世记录、账面星炼的前后值和 `acquired/starGain/refineGain` 分列。虚影补真在某些真实发奖路径可与升星同时发生。首获的起始一星不是重复升星；无当前真身但有历史记录不说从未见过。
- `overflowShards=null` 表示无逐物凭据，不是零。到手的原始 `DrawResultItem[]` 可精确识别同名多抽、重复升星/精炼、满炼溢出。当前待选 ID 与实际消费头匣吻合时，可将此次碎片差额归给所选法宝/功法。只剩钱包加碎片时不硬指某件物。
- `curated.before/after` 分别记录头匣可见的三个 ID、后续方向队列、总待选数；`added/removed` 是本次变动。`headOrigin` 标识原头仍留、新发、旧队列转头、没有头、或来源不明；`newlyDeferred` 是新排进方向队列的数量；`selectedOptionId` 只在实际消耗对应头匣时给出。不能预知尚未生成的第二匣三个 ID。即便接替的三项恰好完全同序，也不能将已选的判为留匣。
- 闭关的 `production.harvested` 为报道毛收（含 `mutatedSubset`，不要相加）；`brewed` 为实际出炉；`netReported` 是源报告明确保存的净额。草可以已消耗、成丹可以入库，库存总量绝非本次产量。`contributors` 标示分身/宗门归因，不能再加到总额上；未知掉落分配不从中文摘要反推。只有当次快照能用 `receipt` 核对精确库存。 `earnedTalentPoints` 是累积所得字段之差，不是钱包余额之差。
- 所有回执均为内存派生，**不是**发奖请求、存储提交证明、跨页对账号或原子交易。授予/验胜/权限/写档仍由原入口负责。禁止把从场景进入至离开的一大段写入当成单次资产差分。

## 自证与反例

```sh
npm run test -- src/engine/lootReceipt.test.ts
node docs/development/V8-21B/loot-audit.mjs
```

[精简机器回执](evidence/loot-audit.json) 来自原锁、合成隔离会话。非真实玩家档。固定初态构造见脚本，运行时不读这份答案、不写工作区。首程逐层通过原票据及战斗重演：4 层流莹丝剑、5 层玄铁重刀；净 296 灵石、5 青灵草、1 蚀骨毒藤、1 悟道点。每战间刻意注入的 9,876 灵石没有入账，两件武器按实际下一局均进试装候选。高层对照为**真实结算函数、人工前沿输入，非自然爬塔胜率**：

| 前沿 | 单次实际补齐后的收藏（初态仅青竹） | 同层后台跨越新法宝 |
| ---: | ---: | ---: |
| 25 | 21（+20） | 0 |
| 39 | 29（+28） | 0 |
| 45 | 32（+31） | 0 |

定向 600 秒拓印第 10 层、保底进度 100、随机函数常数 0.04：真实 2 扫、霜月铃、净 +8 灵石、旧草 −4、成丹 +4，无天机匣。独立基线在章首 119 露时选守仁只实领 1 滴。合入 V8-21A 后，119 或 120 露均保留选择，不产生到账回执，117 露时整笔实领 3 露与 120 灵石；问灯道人宿敌是另一笔 +2 悟道点/+90 灵石。13 个专项测试覆盖真实败退、旧层、过期档、重复读回执、带史缺身、仿品/虚影、十连同 ID 的有序回执（用两次真实 grant 作最小构造）、封顶后无 ID 不猜物、留匣/接替同三项、满炼转化、出关毛净不混。

现有原版双端界面证据由 [浏览器验收](BROWSER.md) 与随包原图提供；已实现的是计算契约，**未**修改或声称接管 UI。
