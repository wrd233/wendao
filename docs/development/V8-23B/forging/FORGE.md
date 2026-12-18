# 改炼：相同结果不是第二次交易

**落锤身份**是一件具体原物上已经装入的材质、法门、发动方式、目标、留拍和雷意来源集合。请求编号只识别一次确认。两个编号不是两套效果；回锋与出锋则确实不同。同源两张凭证换序仍是同一组合。省略行气路线按封存处理；沿器脊传行则不能省略。这一语义同时用于新存档入口和旧工坊复验。

## 直接接入

```ts
import {
  listOriginals23, previewOriginalAction23, commitOriginalAction23,
  cancelOriginalAction23, previewOriginalForge23, beginOriginalTrial23, recheckOriginalTrial23
} from '…/store/natalCraft'
const { items,contract } = listOriginals23()
const selected = items.find(item => item.id === contract)
if (!selected) return
const shape = {payload:'thunder',trigger:'return',aim:'origin',
  branches:1,tether:true,hold:0} as const
// 原物已有多道实取可仅装一道。省略 sourceIds 用该物当前已取的全部雷意，绝不自动“取雷”。
const sourceIds = selected.scars.filter(s => s.choice === 'taken').slice(0,1).map(s => s.id)
const rehearsal = previewOriginalForge23(selected.id,shape,sourceIds)
const offered = previewOriginalAction23({type:'forge',id:selected.id,shape,sourceIds})
if (!offered.ok) return offered.reason
// 预览只读，可取消，不产生材料、权利、使用经历或持久账本。
const samples = beginOriginalTrial23({floor:1,plan:{form:'sword',stance:'A',auto:true}},offered.ticket)
// 玩家实际选择之后才二选一：
// cancelOriginalAction23(offered.ticket)
const result = commitOriginalAction23(offered.ticket,{deliberate:true})
if (result.ok && samples.ok) recheckOriginalTrial23(samples.trial,'after')
```

正式塔战从 `readFittedBuild` 重读；不接受前端提供的 build 或票据。活性取决于 **本人确权的原物、实际在手的本体、该原物用过、当前本命、真槽位、相容配置、该物自己的已取来源**。与他物同名、图鉴见过、投影、在外、只学会了手法、选过但没有装入，都不是生效证据。持久的安装无需每场战斗再交材料。换下不删除安装；借出、暂离或改契立即停效；只有原物重新满足条件才恢复。非剑器物按自己的部位和允许时机，镜不能改写成去剑，重刀不能编出竹枝。法衣的承击与新增反震入口见战斗专册。

`previewOriginalForge23` 的候选标记 `previewOnly:true`，只给可取得的实际来源；预览可对已获未立契的本体解释 `unbound`，让隔离试演观察预期效果。它不能改变任何存档，果证只来自进入真实战斗的那次 Store 装配。仅审计的显式候选可供独立回放，不可传入真实出战/结算。实际战斗中的预算、前后状态、收费和失败以正式 API 返回为准。

**收费候选：** 分枝每追加一体耗一株青灵草；牵引用一株蚀骨毒藤并要求实际学会牵引。无分枝且不牵引的旧法没有这两项耗材。本轮没有铸造币，也没把草药变为奖励；取雷消耗独立于把已有雷意装到器身。已在 A 再看同一个 A，无论最后一株草刚用完还是改用不同请求编号，都返回 `unchanged`，待付为空。A → B → 新报价的 A 是两次真正改炼，按 B、A 各自清单结算；拿旧 A 的按钮去覆盖 B 不能成立。从已取两雷改为只用一雷亦须重报，不代表退还或再次买入原有雷意。

常用拒绝码：`unknown-or-ambiguous` 需点名原物；`not-held-body` / `loan-unresolved` 不在手或旧借出关系不明；`unused` / `unbound` / `unworn` 缺共修资格；`no-storm` / `source-not-taken` / `bad-source` 没有该物自取的有效雷意；`unlearned` / `material` / `no-flex` / `wrong-beat` / `self-trigger` / `no-room` 分别是手法、材料、器身、发动、递归和承载约束；`requote` 当前材料或权利已经变化；`unchanged` 与已生效的完全相同。上一回执重送成功表示 *已处理*，不是新付款。取消、超时、换档、激战或写盘失败由 Store 会话守卫按原失败原因返回；失效票不能恢复为同意。展示报价不是玩家同意。

## 实测

- 按附件原封不动的基点脚本实跑 145 场，JSON 与总控原件逐字节相同，SHA-256 `da08c44d6cd2976bbd082e80c8cf57d43451f5665d320feb1fb17584496fd4d7`。原缺陷：一草一藤已付，显式写 sealed 新请求又变两草两藤；修后 `unchanged`、总支出仍一草一藤。本修只改收费，非新接线状态下试战 145 行完整输出相同。
- 第 61 层单雷即时回锋 13,098 拍取胜，蓄两拍拖至 14,400 拍仍未赢；无雷防守 13,698 拍过关。第 62 层无雷守势和单雷快回都超时，九雷分枝牵引 14,016 拍胜。相同器物不能只看伤害或炼雷数量。此处是固定旧局对照，不是所有对手胜率。
- 新增复验：准备的起始样本获得流莹试装，真塔第一层获胜并经 Store 复演；青云剑诀的实战记录从 0 到 12，牵引手法随人正式入档。之后才装回青竹，将境界等与本项无关的条件设为两个紫阶引雷测试的检查点（非自然冲境）。两轮真实引雷各 9 击且分别中段 V21 读回，各付 13,600 石，各留一道有独立来源的痕。分别明确取用后，检查两道皆可装入。本项不把淬铭实证冒充破境实证。
- 往返三阶段以青灵草/蚀骨毒藤计，从 **5/2 → A:4/1 → B:4/1 → A:3/0**。一次不同请求的等效重排返回 unchanged；同票第二次重送为 duplicate；取消、未明确同意、预览没有消耗；重送旧 A 不覆盖后来选择的 B。对七个字段排列、路线显隐与两个来源的两种次序做 **20,160 次**纯函数报价/拒付核验（比较次数，不是 20,160 个玩法）。
- 单测保留无法通过的反例：穿戴多份同名、借出、改契、无权来源、待付款改名、原价变化、无材料、超载、循环自激、硬刃不接受分枝，以及预览非本命不能实际上阵。

```sh
node docs/development/V8-23B/forging/verify.mjs
node docs/development/V8-23B/forging/verify.mjs --out /absolute/scratch/forging
npm test -- src/engine/natalCraft/combat/formalForge.test.ts src/engine/natalCraft/combat/workshop.test.ts
# 故意给等效改炼伪造第二次扣草、扣藤的对账单。应退出 1，定位 “equivalent forge charged the same herbs twice”：
node docs/development/V8-23B/forging/verify.mjs --negative
# 另：在基点和候选各运行附件原版，不要改 reference。
node "$PACK/reference/probe.mjs" /absolute/scratch/reference-145.json
```

仓外 `forging/transaction/` 的两份引雷逐击记录、劫中档、改炼前与 A/B/A 后的 V21 档和 `transactions.json` 均由复验产生；保留独立基点与候选 145 场原始 JSON。Node 测试用隔离的 Store 和原版编解码，不冒称浏览器写盘或自然晚期新档。双端实走、真实存储及故障注入见全局实玩专册。
