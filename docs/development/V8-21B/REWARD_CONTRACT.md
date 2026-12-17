# 擂台与天机择宝：接线及复算

公开模块：`src/engine/treasurePreview.ts`。仅在懒加载的擂台/择宝消费处引入。既有擂台、抽取、升星、发奖或保存代码无改动。以下示例是接入说明，本分支没有更改玩家界面。

## 三个不同时间点

| 使用时机 | 唯一输入 | 读法 |
| --- | --- | --- |
| 未开战 | 当前 `GameState`、`MasterId`、请求签下的 `ArenaPactId[]` | `previewArenaVictory` 的 `phase: 'if-victorious'` 表示**如果打赢**，不是回执；`null` 表示引擎当前不准对战。这不是系统导航开放标志（常规金丹开启界面，人榜纯战斗下限是筑基）。 |
| 结算成功、已到账 | 同一次胜利结算的相邻不可变状态、对手 ID、签约列表 | `arenaVictoryReceipt` 返回 `phase: 'credited'`。固定品/资产的确认、星核真实增量、旧匣与新匣、可选线索附带的额外收益已分开。`null` 表示这些输入对不上，一律不补发或猜测。 |
| 头匣已翻开，正在选 | 当前真实 V21 状态，必要时加实际 `optionId` | `previewCuratedPick(state)` 给顺序、每件候选的完整预览、未开方向和总数。`previewCuratedOption(state, optionId)` 只能看头匣的选项，未知 ID、已经离开头匣的项返回 `null`，不会试开下一匣。 |

```ts
import {
  previewArenaVictory, arenaVictoryReceipt, previewCuratedPick, previewCuratedOption,
} from './src/engine/treasurePreview';

const offer = previewArenaVictory(store.getState(), masterId, requestedPacts);
if (offer) {
  // terms.firstEver / firstWin / fullReward / newCrown 不等价；
  // pacts 是实际生效的加约，不是照抄请求。
  const { fixed, wasPending, newBox } = offer;
  // fixed.resources / equipmentGrant / blueprints / spiritFiresAdded / starCoresAdded / prestige
  // wasPending.headOptionIds 是上局已揭的三件；newBox?.optionIds 在战前恒为 null。
}
```

战后不要从开战前到关窗之间算钱包，更不能用“有待择匣”判定“本场发匣”。在已经发起的该次对局上订阅 Store，捕获实际 `recordMasterVictory` 的单次 `set`；在胜、败、取消、失效及卸载时共同解除订阅。订阅者只读，绝不再次调用 `recordMasterVictory`。不要用持久化之后的第二个 `set` 代替发奖的第一个。

```ts
const epoch = store.getState().saveEpoch;
const unsubscribe = store.subscribe((after, before) => {
  if (before.saveEpoch !== epoch || after.saveEpoch !== epoch) return;
  if (after.daoEvidence.arenaWinStreak !== (before.daoEvidence.arenaWinStreak ?? 0) + 1) return;
  const r = arenaVictoryReceipt(before, after, masterId, requestedPacts);
  if (!r) return; // 上下文过期或不匹配，不回填奖励
  // r.newBox === null/position:'head'/position:'deferred' 与 r.wasPending 分开。
  // r.credited.resources 是净到账；r.extra 是其中的附带项，不要再加一遍。
  // r.credited.starCoreGrant 说固定星核是否已拥有；额外线索星核在 r.extra.starCoresAdded。
});
```

- `newBox.direction` 是发下此匣时的有效方向。战前根据实际规则预测；实际胜利时根据同步的入队输入恢复。已有头匣只记三个 ID，**没有保留来源方向**。不能把现在的显式心愿冒充旧匣来源。延后队列记方向（合法值包含 `null`），没有预抽的三件。普通复战保留旧匣；本次可能只记连胜而没新奖。对大额钱包返回的是引擎实际数值差异。
- `eventEvidence: 'store-victory'` 表示读到了 Store 实际连胜边沿；`'rule-payout'` 用于当前纯结算输出；普通复战仅给纯函数前后时是 `'no-economic-change'`。两个完全相同的经济快照不能证明打过一场，调用者必须持有这场胜利本身。没有同步结算输入时只交条件预报，不伪造回执。
- 固定钱、图纸、功法/法宝、异火、首次威望及星核来自 `recordMasterVictory`、`arenaVictoryTerms` 及真实库存。单次 UI 委托不得把本模块返回对象传给 `setState`。战前的内部隔离器将新匣导至原来的“只入队、不开匣”分支，若代码想取随机则立即报错。原赛果/掉率/签名不变。

```ts
const pick = previewCuratedPick(store.getState());
const card = previewCuratedOption(store.getState(), optionId);
if (card) {
  // optionId 是生产择宝 ID（常含冒号），targetId 才是实际物品 ID。
  // stockBefore/stockAfter、equipmentGrant、resources、codexAdded 为确定性效果。
  // availability 与 availabilityIfClaimed 表示取得前/后的可用性。
  // 可确认时如实重读当前状态，只让现有 Store 完成一次发放。
  // store.getState().resolveCuratedPick(card.action.optionId);
}
```

`newAndWearable` 仅在真实发放判为新法宝（包含按原规则仿品补真）且获得后可穿时为真。没有“新物必强”含义。虚影恢复与是否新物是两个独立条件；满星可同时增精炼、碎片与器魄；图鉴已收后的补偿不是实物。蓝图、种子是数量叠加。未接前端时不要从“可领取”直接跳真实装备。对有后续队列的头匣，假想领取后下一组三件未知，因此 `availabilityIfClaimed.condition.pendingChoice` 为 `null`。没有后续队列则为 `false`。头匣没有永久唯一号，若两次实际开出完全相同的三项，只凭候选 ID 不能判它们是不同交易；须按一次用户确认和同一 Store 转移处理，不能自动确认下一匣。

## 基线消费点

| 现有位置 | 现在 | 总控接入 |
| --- | --- | --- |
| `src/components/panels/ArenaPanel.tsx`：`selectedTerms`、`specialRewards`、`victoryBadges`、`hasCuratedReady` | 分别拼拟奖励，战后是否有匣仅读总数 | 战前读 `previewArenaVictory`；胜后用订阅中取得的 `arenaVictoryReceipt`；开启一份上次留下的匣时不要将其挂到本胜。 |
| `src/components/modals/CuratedPickModal.tsx`：`describeCuratedOption` / `handleSelect` | 分支手算星数、满星、效果，标注方向未必是来源 | 描述数据用 `previewCuratedPick` 每项；确认前读 `previewCuratedOption`，仍调用 Store 的 `resolveCuratedPick`。 |
| `src/store/worldStore.ts`：`createMasterDuel`、`recordMasterVictory`、`resolveCuratedPick` | 真正发奖与保存 | 不替代，不改签名。本分支不接入产品 UI，不新增储存和埋点。 |

## 独立验证

```sh
npm run test -- src/engine/treasurePreview.test.ts
node docs/development/V8-21B/reward-audit.mjs
```

- 真实发放对照全部 **61** 个候选（五种类型，未收/再选），实测全部擂主、签约、普通复战、下世再胜、武器首次/重获/满星/精炼上限/仿品/虚影，以及真实 Store 的线索器魄、额外星核。禁止取随机的负例旁证：重复预览及战前预测取样零次，真实领取才取 3 次生成后续匣。对错钱、错人、混入另一次领取快照，回执拒绝。
- 附件 `reference/earliest-observed-input.json` 的去身份字段在 `fixtures/golden-input.json`；与固定初态合并，26 件当世持有、金丹、39 层。原报告抽样方式：`0x82512841`，对每个样本编号使用提供的混种函数，实际 `queueCuratedPick(...,'sword', seededRandom(seed))`。独立执行 12,000 匣、36,000 个候选；第四个字节复现研究者的固定选法，不进入游戏或推荐排序。候选流 36,000 字节及原 48,000 字节含选择流 SHA-256 均与附件完全一致，见 `reward-audit.json`。
- 全目录 49 件；全时期择宝候选 37 件；这份金丹样本实际抽到 32 种法宝。12,000 匣中 **10,230** 匣至少有一件能穿，**4,464** 匣有新且能穿；二者分别有 16,271、4,966 个候选，分母均非“已拿到的法宝”。该状态下有 56 种不同候选（含非装备）。所有法宝已持有的反例连续五场真实首胜均无新可穿；不存在第三或第五场装备保证。
- 附件原图的合成控制由真实 `queueCuratedPick(...,'sword', seededRandom(142922))` 得出：紫霄雷甲 / 神傀面 / 火浣霞衣。普通筑基三件均不可穿；常规金丹可穿两法衣（同槽，非两件同时佩戴），佩饰须元婴。它不是所有玩家的首匣。刷新和真实 `resetMortalLife` 不重抽该头匣，使用条件按新世重算。双端生产界面的实测及仍待接线的边界见本目录浏览器证据。
