# V8-22B 器物底层接入契约

固定 V8 / V21 输入 `619534ce44add5ab9bba6cecfd4fa71db82fb5f4`。本线不改产品前端、玩家文案、默认平衡、存档结构或依赖。回放页、原图和录屏都是仓外验收，不是可发布入口。

## 可直接接入

| 入口 | 输入与输出 | 总控责任 |
|---|---|---|
| `itemProvenance/readItemUse, readItemBatch, readAllItemUses` | V21 状态及 `{kind,id}`，返回当前合法动作、限制、材料缺口、最短实际前置、来源规则及可证最近交易 | 在打开明细时读，不把资源门槛当装备门槛；没有单次交易凭据就保留未知 |
| `quoteItemAction, recheckItemAction, itemStoreCalls` | 读取为零副作用；玩家确认时把复检通过的动作交真实 Store | 传会话、纪元、修订；原价、原槽、现持有均复检；毁物或替换再问人 |
| `equipmentJourney/observeEquipment, compareEquipmentJourney` | 持有、槽位、真实装配和机制差异；推荐可空，不预测胜负 | 类型 ID 不冒充原物 ID；推荐兵形不能当成已选入塔战法 |
| `openEquipmentTrial, checkReopenedEquipment` | 实时订阅型试装、明确确认与另行重开档验收 | 断开与已知的新重复掉落调用 invalidate；关闭销毁订阅；读回前不可承诺持久化 |
| `natalCraft/receipts/inspectSettlement, auditReceiptChain` | 单动作前后边界加权威事件，区分固定、随机、里程碑、历史、已到账、待选与未知 | 只传真实完成信号；跨在线、离线的总流水由上游提供；不按同名、金额或队列长度猜 |
| `data/natalCraft/art/getNatalPlate, loadNatalPlate` | 按 ID 和尺寸择微型、通常尺寸或旧图。只有使用 URL 才请求图像 | 不在应用入口或 Worker 顶层引入；详情大图是仓外候选，不按劫数自动切换 |

示例：
```ts
import { readItemBatch } from 'src/engine/itemProvenance';
import { compareEquipmentJourney, openEquipmentTrial } from 'src/engine/equipmentJourney';
import { inspectSettlement } from 'src/engine/natalCraft/receipts';
const report = inspectSettlement(before, after, { kind: 'tower', floor, won });
const newRelicIds = report.items
  .filter(x => x.kind === 'relic' && x.mode === 'true-holding' && x.delta > 0 &&
    (x.basis === 'fixed' || x.basis === 'random' || x.basis === 'milestone'))
  .map(x => x.id);
const items = readItemBatch(after, newRelicIds.map(id => ({ kind: 'relic' as const, id })));
const choices = compareEquipmentJourney(after, { newRelicIds }, { floor, plan, saveEpoch });
const trial = choices.suggestedTry && openEquipmentTrial(store, choices.suggestedTry, { floor, plan, saveEpoch });
// 仅在当前预览仍有效且玩家明确确认时，调用 trial.decide('confirm')。
// 另行独立重开 V21 验证，再 dispose()；装备事实与战果比较不要混作一条。
```

## 可运行实验，不是已批准规则

- `openV21Laboratory`：用当前世界、主人、实物与事件建立旁录。缺失 UID、历史雷痕与输入不能反推。接真实动作前后的单段状态并分配稳定 attempt ID。重载、退出或身份歧义不能替人领取。
- `previewChange/confirmChange` 查明机会、代价、损失、能否撤回、是否实际在场。`quoteShape/confirmShape` 再按已取来源、真实习法、器胚、材料及触发生成改炼。拒绝自发回调无限链，不引入通用脚本语言。
- `replayTower/replayBoundTower` 使用线上引擎固定步，隔离追加只读轨迹；不在页面每帧计算，不把塔中借势当擂台能力。候选不落正式 V21。
- 已学归本人；已炼跟原物；册籍不是库存。赠徒、缺失或换形先列损失。两种暂缓政策、成本、承载与回撤都是待定候选。
- 原生引雷淬铭与自由炼化分列；原生雷伤不能证明炼入雷意。

## 复跑

Node 24，Mac 先加任务书 PATH。文件输出指向未存在的路径。
```sh
node docs/development/V8-22B/run-journey.mjs joined - /tmp/v822b-joined.json
node docs/development/V8-22B/run-journey.mjs inspect /tmp/synthetic-v21.json /tmp/v822b-items.json
node docs/development/V8-22B/qa/render-replay.mjs /tmp/v822b-joined.json /tmp/v822b-replay.html
```
详见 [来源](PROVENANCE.md)、[同敌实战](DUEL.md)、[美术](ART.md) 与 [验收](ACCEPTANCE.md)。
