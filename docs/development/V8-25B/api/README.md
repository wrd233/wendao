# C 接入：看的是哪一件、哪一招、哪一场

所有入口只依赖组合仓已有的模块。**页面没有在 B 线修改。** 第五层换装、同行、九次机会等是正式动作；下面的新增观测接口已实跑、可供 C 在器页按需接入，不表示上线了新页面。示例不需要安装 npm 包，也不给没有事实的旧档补经历。

## 一件器物

调用 `src/engine/equipmentJourney/lifetime/appearance25.ts` 中的 `readOriginalAppearance25(game, originalId[, {shape,sources}])`。只收物权表中的 **originalId**；传物种或陌生 ID 返回 `null`，不要从同型另一个真身补数据。结果可重建，不写存档、不抽签、不预扣。

- `material` 只返已登记材质；无依据为 `null`。`phase/form/innate/growth` 是这件原物的真身状态、形体、先天、强化/精炼/星数/温养/契炼/铭文等已有值。没有另造“外观等级”或填色规则。旧身世无据时 `journey.source=null`；旧器谱的缺记不是“从未发生”的证明。
- `journey` 直接复用 `readOriginalJourney24`。把 `encounterFacts.count`（合格同行）、`rights.issued/taken`（权利与选择）、`installed.sources`（这件器上曾装的源）、`active.sources`（此刻真正进塔的源）分栏。最后一个为 `null` 不能解释为“剑没炼过雷”。携带的虚影可以带着九份记录，依然不能放出真身的留雷。
- `contract.current/witnessed` 分当下契印和曾立契；`active.shape` 来自塔开局的 `readFittedBuild`。`carrier.capacity` 是该载体容量，不是已触发次数。`quote` 单独评估玩家给的形体：`geometry=null` 只证明几何合法，未必可付或可上阵；`refusal` 与 `materials` 取正式报价，不以它们作为收据。
- `progression` 调用成长线 `readTraditionalProgress25`；`next` 是在当前身况/整套装备下真正能改变机制的候选，并记录 `from/to/channel/price/short`。价是沿该路线升到该阶段的**累计直接价**，不是本次扣款，也不是保证胜率。可比较各 `steps`；无具名持有真身或未证实下一段时保持 `null`。只对正在查看的原物按需算，不要每帧重算全部器物。
- 已提交消耗仍只用原来 `readOriginalDebit24(ticket)`。取消、未确认、失败写盘、换会话均不可当作花费。反复读、预览、重播均不增加 `used` 或返材料。

## 同敌、全战与单招

在原 `beginOriginalTrial23(input,ticket)` 的 input 中可选设 `recordEvents25:true`。默认不加这条字段就沿用旧试玩，无观测开销、无新返回字段。失败会返回旧的 `floor-locked` 等原因；绝不静默改成别的楼层、药、形态或操作。预评估没有实战收据；`forecastOriginalForgeTrial23` 的 `unpaid-forecast` 标签不可擦除。

```ts
// 这里的路径从 src/ 计。C 只有真正采用 B 分支之后，才在懒加载的物品场景引入这些模块。
import { previewOriginalAction23, beginOriginalTrial23, prepareOriginalRematch24,
  commitOriginalAction23, readOriginalDebit24 } from './store/natalCraft';
import { readOriginalBout25, readOriginalMove25, readNativeCast25 } from './engine/equipmentJourney/lifetime/fightFeed25';
import { openOriginalPlayback25 } from './engine/equipmentJourney/lifetime/playback25';

const offer = previewOriginalAction23(thePlayersAction);
if (offer.ok) {
  const t = beginOriginalTrial23({ floor: selectedFloor, plan: selectedStance,
    tape: actualInputs, recordEvents25: true }, offer.ticket);
  if (t.ok) {
    const bout = readOriginalBout25(t.after);
    if (bout) {
      const row = bout.traces.find(r => r.objectId === exactOriginal && r.phase === 'launch');
      const clip = row && readOriginalMove25(bout, { objectId: row.objectId, lane: row.lane, root: row.root });
      // No dedicated emission? A normal attack can still be shown, without claiming the sword caused it.
      const observedCast = !clip && readNativeCast25(bout, 0);
      const playback = openOriginalPlayback25(t, 'after');
      const atStart = playback.frameAt(0); // later: playback.frameAt(scrubberTick)
    }
    // Only after fresh human consent: charge once through its existing ticket.
    // After successful commit readOriginalDebit24(offer.ticket) gives the *actual* resource delta.
    // To launch a real turn call prepareOriginalRematch24(t.trial,'after'), then handle.launch(),
    // then handle.settle(theActualLiveResult); .cancel() clears an unused reservation.
  }
}
```

旧试战没有开观测时，`readOriginalBout25` 返回 `null`。新流按 **120 模拟拍/秒**保留全部战斗结算记录（含敌方命中与招式落空）、器物轨迹、接受的输入和自动决策。招式提示和可见预警是单独的记录：不能把提示当命中、把预警计划结束的时间当命中时间，同一拍就被清除的预警也未必可见。以引擎实际结算为准。同拍不同轨的编号只用于定位，不代表因果。坐标是场内单位，不是屏幕像素。一方已经终局时，余下输入只在其 `unusedInputs` 计数，绝不会执行。

- `readOriginalMove25` 只按 `(objectId,lane,root)` 精确取一招。分枝/折返可同属一次释放，不同承载通道却可能复用相同编号。触发、起点、控制点、终点、命中/落空、实际扣血、确实拦下的预警和终止依据来自正式逐拍记录。`end.at=null` 表示关场仅留下终止标记，没有已观测的弹道终点。只有实际破甲楔命中才带测得的韧性变化。`absorbed-live-impact` 指已收到攻击：可能实际掉血，也可能由护盾承受；不能仅凭这条触发就报告免伤。共鸣 `scope='shared-link'` 会给出共同参与的原物，不能每人再计一份；器物实际伤害也已经包括在整场伤害里。
- `readNativeCast25` 分列原生招式的可见提示和同拍同种的结算；只凭时间相同不能确定是哪件器物造成的，故 `originalId/contribution=null`。有前摇不保证打中。
- `openOriginalPlayback25` 独立逐拍重算密封开局与**实际执行**的输入，并非播放预制影片。`frameAt(t)` 给出这一拍的真实人物和敌人坐标、护盾与生命、投射物、预警、器物曲线控制点及位置。只保留当前一场状态，往回拖动会从同一开局重放。负值、小数、超过终局一律返回 `null`。降低绘制频率不能改变判定。
- `measureShowcaseOpponent25(before,after,selectedFloor,explicitCandidate,id)` 只实测一个显式给出的候选。锁层、完全相同或观测不出器物差异时没有推荐；有证据的释放次数、实际伤害、拦截或落空变化才构成可展示差异。函数不修改当前层和两侧存档，不替玩家选择或发起挑战。
- 只有开启了观测且真正通过 Store 验收的 `prepareOriginalRematch24(...).settle(result)` 才返回 `attestation25`。其中 `matched-prefix` 只表示试演多出的输入未执行，不是整条输入都执行过。想看**实际这次**而非预演，调用该结果的 `readAcceptedTurn25()`，从封场与已认证的实际输入重演；即使玩家改了操作，也不冒用试演轨迹。未确认、未出战、伪造结果都不能获得该读取凭据，反复读也不会再次花费或领奖。

## 复验

从仓库根运行（Node 24）：

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
node docs/development/V8-25B/api/verify.mjs                       # 在内存重建；无写盘
node docs/development/V8-25B/api/verify.mjs /absolute/evidence/api  # 解析下载的原始证据；无写盘
node docs/development/V8-25B/api/observations.mjs /absolute/new-api-evidence # 明确指定才写输出
```

证据包 `api/` 中 `01–08` 是从同一新造青竹剑 **r1** 出发的 8 份可载入 V21 和 8 份逐项事实。不将不同新档中恰巧叫 r1 的剑拼接起来：真实铸造、强化、首次出战、立契，三世真劫；再按 0、3、9 的实际自选取雷数展示。三个数字是采样点，不是职业、阈值或自动转形。最后再携过第四世的虚影与赎回。`rites.json` 留原渡劫动作，`transactions.json` 记录实际报价/提交后的材料净差。预设境界、财力、进入条件及确定还真候选都是**受控**，不声称自然需要这些时长或保证必掉。没有生成或改动图片。

`fight-before/after.json` 分列原始封场、实际输入、全战流、同一释放的完整各支、落空样本与原生技能，还有 4 个可定位的精确实战帧。F59、同一指向输入、同一药：安装折返一枝耗 1 青灵草，实战与试战同为 **1,098 ticks**（此前 **1,338**），该器有据的实际 HP 伤害 **3,339.0312**（此前 **928.7354**）；各自 **9/11** 次实际释放、**7/8** 条明确落空记录。两侧全观察共 **865** 条；`rematch.json` 证实未确认不能取得 after 开战凭据，正式结算只加 1 次使用，重复结算被拒绝。另一个已开放的 F58 可展示差别，选层仍是 F59；这不是所有阵容的胜率结论。

原始资料校验从封场重跑；刻意把一条实际命中改多 17 伤害会被 `impact stream mismatch` 拒绝。8 份重新解析、2 次完整重演和轨迹/裁片逐项等价记录在 `verified.log`。另有 `live-different-input.json`：同层正式重战中将试演的“指向”改为手动走位和施术，票据明确返回 `different-input`，正式流只从真实输入重演，并和阵内逐拍命中二次核对，不拿试演动画冒充。`explore.mjs <04样本路径>` 可单独检查看同敌释放为何有时没有任何实际命中；扫描使用控制境界，不能当自然成长或平衡胜率样本。
