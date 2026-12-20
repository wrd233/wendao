# 一件器物，一条自愿的路

原有锁妖塔首获仍走普通胜利，不要求完成手法或追踪。新接口是给前端的**按需调用**，没有修改正式页面、台词、存档格式、启动入口或默认选择；没点“追”就不运行。与联合 B 的结果以组合后的复跑为准。

## 消费顺序

```ts
import { useGameStore as store } from '../../../../src/store/useGameStore';
import { runInkDuel } from '../../../../src/engine/towerInk';
import { createHuntJourney27 } from '../../../../src/store/hunt27/journey';
const page = new AbortController();
const j = createHuntJourney27(store.getState, {signal: page.signal, subscribe: store.subscribe});
j.track('relic_venom_gourd');                  // 只给下一步，其他途径在 details()
const action = j.read({source:'home'}).primary;
console.log(j.details());                     // 产地/对手、现有材料、实际赔率、药费/研读/破境取舍
if (action && 'kind' in action && action.kind === 'challenge') {
  const turn = j.begin({form:'sword',stance:'A',auto:true});
  if (turn?.launch()) {
    // 真实界面把取得的同一份 setup 交给画布；示例用同一原生引擎完整跑一局。
    const paid = turn.settle(runInkDuel(turn.setup));
    if (paid) console.log(paid.receipt, paid.originals, paid.originalTransitions);
  }
}
j.pause(); j.resume();                         // 暂歇不会创建离线之胜
j.choosePace('patient');                       // 稳健；'direct' 直接寻，'natural' 静默
j.track('relic_venom_gourd','encounter');       // 另一次自愿出门，普通首获不附送锻造票
const next = j.begin({form:'sword',stance:'A',auto:true});
if (next?.launch() && next.settle(runInkDuel(next.setup))) {
  const q = j.previewForge({method:'directed',keep:'special',target:'still'});
  // 只在玩家读完材料/灵石/破境缺口、明确确认的处理函数里调用：
  const confirm = () => q.ok ? q.confirm(true) : q;
  void confirm;                                // 示例自身不代付
}
j.backToMain();                                // 原有 createJourneyCompass26 重读当前境界
j.clear(); page.abort();                        // 卸载；旧回调不可入账
```

`read` 至多返回一个主操作。未得的确定来源先查当世真实资格；证据不足不是保底，若当下能从已存的选择、真实擂主、合成、货架或有正概率的寻宝另找，只返回该来源供查看，不自动买。对现有掉落和已付权益不做第二次“抽签”。`originals` 仅列新 UID；`originalTransitions` 还列从投影等状态回到同一个真身的 UID，二者不混称新增。`read({host:{busy:...}})` 用于有独占引导/确认的宿主。读档/换世/飞升撤销旧追踪；连跳 A→B→A 的旧按钮也不能复活。新的页签不承继一次胜后的临时确认权，宿主必须在离场时 abort。

## 去一趟为什么不同

| 原地与标的 | 只影响追珍的达成条件 | 自然大乘 17：托管 / 手动站守 / 手动移步，单位 tick |
|---|---|---|
| 4 丝剑 | 闪过一招，或终局保有开场九成气血 | 378 / 618 / 534，三路均成 |
| 5 重刀 | 实际破定/打断，或八秒内破王 | 1 / 18 / 18，三路均成；对此老档已不构成难关 |
| 23 毒葫芦 | 本场原生战备没有用药。装备了药但本世明令禁药，依正式战备计算 | 378 / 498 / 498，三路均成 |
| 26 地印 | 手动坚守不主动位移/冲刺，或真正反击 | 378 / 498 / 498；只站守达成 |
| 29 雷甲 | 不带复生之效，结束时六成五气血仍在 | 498 / 618 / 498，三路均成；现有锻表无雷甲，绝不假发 |
| 31 水镜 | 闪、反、截中任一，或不放大招留势 | 378 / 498 / 498；两手动达成，自动不达 |

时间按塔内 120 Hz。丝剑与雷甲的气血条件读的是**结束值**，不是“从未挨打”；回血亦是合法配装。地印检查原生操控模式和同局真实输入，不把托管的空输入冒充站定。每项胜利先由真实 `settleInk` 验证并落盘。达形失败仍保留普通战果，先给复盘而不是催打；任何时候可以回主路。`details().combat` 是可丢弃的副本，改上面的结论不能换来锻造。

返场要有成本辨识：冒险的时间界限是 1–14,400 tick，没有保赢；已有当世普通首获只看真胜。详览可见已派巡猎的实际余额/余时、如另投一地会耽搁的原地、田里的作物和拓印的下一次**机会**（不保证哪时出目标），以及可打的擂主、签约需要和真实钱袋抵扣。只在确定可做时建议一项。短料可预先准备，不要求进新战后先离场跑另一座擂台再拿旧胜回执。忽略、暂停、歇手不新增任务或改变 V21。

## 机会不是物品

- 五件可锻的实物逐件以当前 `isStock`、`ore`、`stocks`、`smithPrice24` 和原生锻造票判断。现有随缘坯 40 石 + 1 味；定向 80 石 + 2 味；每次确认前重读，显示会否挤占眼下破境所需灵石。研读另按现有 48 石 + 4 器魄，不吞来源。没有稀有预览、免费重掷、新币或自动装备。
- 不带假设过滤器造出雷甲坯。已知独立旧途是化神及市场道阶二的 `storm_armor`，6 仙寻令 + 6,000 石，真身已持有不能重复合成。其余真实来源在物种目录以条件及机会列明，不能保证稀有词条。未来 B 若按同接口开放该原料，不需要向 A 分支追加物种枚举。
- 一场真胜最多确认一笔；同价换目标、外途先得、不足以表示扣费的超大余额、预算变化、换装备位、满预留库容、过期签、离场和换档都不能冒用旧报价。未揭结果时，达到原库容/序号边界直接拒绝，不允许利用“保留珍品”选项推断本次暗签。旧物系统的品相、保底、保留策略不由追猎重写。
- 实际当世诸如绝丹、孤剑的约束仍由旧战备计算，绝丹世也能回猎，不把长期持戒误认成临时弹窗。渡劫、离关待确认、场景排他及不安全存档状态不抢主操作。

## 复验与反例

```sh
npm run test -- src/store/hunt27/track.test.ts src/store/hunt27/journey.test.ts
# 下列三个输出目录应在仓外且未使用
node docs/development/V8-26B/routes.mjs --seed 17 --route traditional --out "$OUT/route17"
node docs/development/V8-27A/hunt/encounters.mjs "$OUT/route17/checkpoint-realm-10.json" "$OUT/first" --strict --negative
node docs/development/V8-27A/hunt/encounters.mjs "$OUT/route17/checkpoint-realm-10.json" "$OUT/second" --strict --negative --check "$OUT/first/rows.jsonl"
```

同一自然 V21 的 18 次独立分叉，不是 18 次连续积累。一档同兵形同站位的控制和移步不代表人的普遍偏好。首笔修复+追猎层试拼的 18 场均胜、15 达形，但只能锻 9 笔：地印/水镜达形后依旧因未见过器式被原生拒绝。加入确定首获补版，仍 18 胜/15 达形，五种真坯共 12 笔实扣（12 × 40 石、12 单位原有不同草），3 个失形与 3 个无配方不发。每行有输入存档 SHA、输入带、对手、资格、条件逐项、来源 UID/序号、钱包前后、最终重载 SHA。脚本再次从原始 V21 走正式入口，对原始行逐字段复算；故意改余款 +1 时定位 `relic_silk_sword/auto.balanceAfter`。严格模式还要求五个可锻物种全有真交易、地印有真站守解、存在真胜而不达追珍条件的反例。

上述为可调用底层/原生引擎验证，**不是**声称正式界面已提供追猎/选保留项按钮，或跨线 B 已联合验收。浏览器独立报告另见总验收入口。
