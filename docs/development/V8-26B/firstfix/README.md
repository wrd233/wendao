# V8-26B 首笔修复：分清自己会什么、这套装能否生效、这一击是否真的打到

此提交独立于观器、经济与新构筑。输入为共同基点 `5fadb47ad9464a3531b5d9e5db7e52b7a120a13c`；没有修改前端、玩家用语、存档版本、旧 Store、成长建议或奖励规则。

## 可直接接入

`readTraditionalProgress25(state, originalId)?.effects26` 只接受实际拥有的真身原物 UID。一个条件一行，只读无副作用。系数不是百分数显示值，分剑等是塔内 0–2 阶，器灵是正式发动的倍率。不要把各行相加；`etch:<印记>` 和装备自带机制有时进入同一塔内通道。依据相同 UID、key、同敌同计划比较。目标第一次受击前已被击杀、敌人没有打中持甲者时均不得认领实际贡献。

- `personal`：把这件实体单独放回合法的位置，用现役器物规则读取其本身的值，不抄闲置借训。真实培养算在实名原物头上。
- `effective`：此刻所有合法席位、借训、共用通道覆盖后的全套正式值。`masked` 表示这一件的贡献在当前条件下被强项或上限盖过；`unworn` 未穿，`unavailable` 不能生效（包括受试炼限制或未开通）。`active` 也只是“可触发”，不是已命中。具体命中看正式竞技场实录；个人击杀只凭该 UID 的结算见证。
- `next/steps` 保留旧结构。已开锋的剑或已得反震的甲升星时也询问正式通道，借训盖住分剑不等于本身剑影不会增强。负对照中另一件传奇以 0.45 覆盖提升：同一通道没变，**其他基础属性**仍可改变实际伤害；不能把整条伤害归功这把剑的升星。
- `previewLoadout(...).changes.effects26` 是同一正式开局的前后通道系数；`equipDecision` 确认票绑定此原物、席位、读档世代、账本修订和柜台开局指纹。重包被撤或已用的同一张票无效。即使 A→B→A 回到同一席位，也需重新发票。已有真正穿好的目标返回幂等的 `already-worn` 不会重扣。在正式浏览器中可用的 `chronicleAction` 总为写盘先于发布；遇战斗、仪式、天命待选或盘满应该拒绝，不能回落到旧 A Writer。不是所有旧 Store 入口都具备此保障。

## 独立复核

在运行 Node 24 的独立克隆根目录，先 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。所有输入都是新生成的匿名内存档或显式控制样本，不使用玩家存档。

1. `node docs/development/V8-26B/bridge.mjs` 打印约定 JSONL。为未扩展的共同基点设置 `V826_SOURCE=/绝对路径/精确基点` 再执行同一脚本加 `--baseline`；输出必须可直接逐行比较。不覆盖 A 的建议函数。四个 55 层样本以及套装覆盖、同型异物、未穿、开场秒杀、法衣反震都从正式 `makeHordeSetup → createArena → stepArena` 取证。可选 `--out /绝对路径/仓外/已建目录/bridge.jsonl`；`--negative` 应非零退出、报 `unwitnessed-opening-echo`。
2. `node docs/development/V8-26B/firstfix/disk.mjs` 注入匿名独立内存盘写满，只报告当前旧 Store 状态。`--strict` 是供总控组合实际验收的闸，只有“未发布失败卸装、复写仍保持原装备”才过。在当前 B 单线，它会明确拒绝 `old-store-published-unwritten-equipment`：盘满卸装时旧内存提前变更，之后 saveNow 会把错误卸装写盘。B 的纯装备计算在这个实验中未改变调用者原对象。`--negative` 会拒绝伪造的原引用污染报告。
3. `npm test -- --maxWorkers=2 src/engine/natalCraft/growth/effects26.test.ts src/engine/natalCraft/growth/traditional25.test.ts src/engine/natalCraft/lifetime/identity25.test.ts src/engine/loadoutPreview.test.ts`：实测首击/反震、分剑借训、覆盖、护具、饰和宝、铭文、器灵、试炼、同型副本及撤票/ABA；兼容旧接口。 `node docs/development/V8-25B/life/seats.mjs candidate /绝对路径/仓外/seats.json` 复跑 V21 17/42/73 与写满失败：17 新剑 0→1→2→3，旧剑 5；42/73 旧剑 5→8，新剑 0。
4. `node docs/development/V8-25B/life/verify.mjs` 可现场重读仓内匿名 V21 摘要。若要重放完整原档：从历史基点 `2aa5b7a2642f356beebad39e4a5ac1768a948130` 的隔离源目录运行候选中 `docs/development/V8-25B/life/rights.mjs legacy /绝对路径/仓外/rights`，再从当前克隆对同目录运行 `candidate`。512 种九雷选择、从未发行的第十票、真实十二张旧权及第十三次经历、100 次正式渡劫与 99 次跨世转换都由真入口验证。不是自然挂机百世的时长主张。
