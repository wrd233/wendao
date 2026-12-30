# W3-QA｜独立复核：把经济样本与可以签收的接口分开

范围：W1-B 七道、W2-D 候选学额、W2-A 四阶段矩阵、W2-B 首奖红队与总合同。冻结生产 SHA `14891402409462bacffde61cc5507634e59dd128`。这是第二视角的只读研究复核，不是 V15 生产验收；没有修改生产、其他子代理文件、真实存档，也没有另跑万次重型仿真。原证据有差异时联系其作者；不替原作者刷新期望。

## 1. 结果摘要及复核方法

|领域|独立检查|结论与范围|
|---|---|---|
| W1-B 七道日历 | 枚举28份画像×道记录及所有 T1–T7；同一道、同条件45/15/5分钟比较裸XP、自然有效、纯证、合流各序 | 冻结基线 **四组均0逆序**。证物准备、胜率、主线固定入境日均是外生假设；不能说低频/专精是真实行为均值。 |
| W1-B 与生产 XP 源 | 只读 `towerActions.ts:477–492`、`worldBossMetaEngine.ts:116–137`、`offlineEngine.ts:576–580`、`worldStore.ts:2880–2892` | 拓塔胜场读 `activeSquad.length` 才另发星道 lead；模型原以至少抽过一张作为替身。作者已更正为「首抽后即时已有并上阵」外生假设，首十前偏乐观。破管讨伐两道共时，派遣与真实选择的信件分别有生产读口，不能扣同一份时间两次。 |
| W2-D 乙的公平学额 | 实际调用候选 `account.prepare/grant`；原报告仅反序/合流T7检查；独立追加同有效日分三笔、准备数量与结算数量不一致、同项再领反例 | 发现研究适配器早版可过日上限、错领准备数量，现独立复试已堵（见下）。生产仍须使用持久的源事实、签收键、真实有效日，不能把模型输入当真实授权。 |
| W2-D 乙候选各阶段 | 枚举所有 T1–7 的45/15/5min序，而不仅第7阶 | 初次归档仅七阶单调；脉道两处中间阶倒序：T4 合流10/8/10日、T5 40/42/32日（45/15/5分，顺序不应反）。作者将天然有穷的新开穴/新雷劫从日内抢额中分开、候选研究账本加入按不可变源ID可序列化的防重状态（非生产迁移）。最终 196 项表对应的28画像记录（SHA-256 04ae699e387f73bbf506e0624d0c8bb2664ee7255504d443306d533ae186f22b、1077门禁）独立再枚举：裸/自然/证/合流全49阶四口径均0逆；脉T4 8/8/11，T5 12/17/34。只通过条件化日历，不宣称真人动作效率。 |
| W2-A 四阶段矩阵 | 40项×4=160单元，67正速率、4确为零、89无连续率。对每个正速率复算倒数，校验有小时账单21件的消费者门已开和成本乘积 | 均通过数值一致性，不代表门外也能消费。已通知并确认四处文字/门槛纠正（见下）；无来源必须是 null 或独立事件，不置零或无限兑换。 |
| W2-B 首奖 | 读真实 `writeMarketBook` 137动作首胜、V21编解码、已满足真实资格的 `resetMortalLife`、新世夹具已开仙坊、开一局直接退出的实际增量 | 首奖重复为500灵石/35器魄/1聚财铜秤/420经验，仅读/同世重放均0；确有跨世重奖风险，不等同于无条件无限刷或完整人工经历两世。B15 已修正自然T7来自均衡15分而非7份专精。 |

## 2. 实际拦截过的候选适配器漏洞

早版 `account` 的同日900额外练习上限只限制单次 `prepare`，且取结果时不检查 `grant` 的实际数量。独立临时小探针（Node24、项目原 esbuild、真实 `DAO_PRACTICE_XP_EVENTS`）连续发三个不同道/来源的同日高额批次。早版用剑胜层、炼丹开炉、脉道开穴；三次实际候选返回值 **[2340,900,900]，总4140**，超过1440初始+900日额=2340。独立一档 prepare 500 胜层再结算1胜层，竟返回2340。此处**不是已经存在于游戏的资源漏洞**，早版固定日循环只 prepare 一次、按同一数组遍历，原日历本身未偷发。

作者修复后独立复试看见同日不再认第二/三批；最终参数将旧900改为1260，下面用最终1440+1260=2700上限再次运行（第三来源选商道整局；脉节点已变有穷证据，不拿来计算日常额度）：

|探针|实测|
|---|---|
|同日 prepare(剑500)→grant、prepare(丹500)→grant、prepare(商500)→grant|[[true,2700],[false,0],[false,0]]|
|prepare(剑500)，企图 grant(剑1)|0|
|同一准备结果按正确数量领剑500|2700|
|同项第二次再领|0|

另独立用仓库 `seededRandom(1404033)` 抽256份需求向量，逐道逐事件遍历32个原生经验事件，整数申报0–549、总额0–3499，将 Map 顺序反转后结果逐项对比；8,192个分配格均非负、整数、未超过单项申报，两种顺序完全相同，累计实际分457,496，守恒（每份总支付 = min(申报总额,学额库)）。这只证明给定向量的同批公平分配，不自动证明分批事件可以归为同一个真实日。

该适配器只处理封闭、有穷、单次有效日的研究输入。正式实现仍需进一步以账户、历史来源ID和世界时间去重；只看前端调用数或传入次数，不是合法生产完成证明。多标签页、崩溃恢复、跨日、换世、未提交准备结果的原子回退仍属于未来验收。

建议 14G1 负责真实源事实及存档唯一键，14G2 对同一战斗/丹药/队伍结算使用统一匹配票，14G3 对有限首证和新承载权益不再额外乘一次。日内未封账可显示待记，不把临时加成发出再追扣；无需玩家午夜上线领钱。

### 复验命令（小探针，非重新生成归档）

仓库根目录，以下仅输出 /tmp 独立 bundle；源文件只读。

```sh
node --input-type=module <<'JS'
import {build} from 'esbuild'
await build({stdin:{resolveDir:process.cwd(),sourcefile:'qa-w2d.mts',contents:`
import assert from 'node:assert/strict'
import { account, config } from './scripts/research/14g4/w2-d/policy.ts'
import { DAO_PRACTICE_XP_EVENTS as base } from './src/engine/daoMasteryEngine.ts'
const a=account(),events=[
  {dao:'gear_soul',kind:'stage',count:500,passive:false},
  {dao:'alchemy_sage',kind:'brew',count:500,passive:false},
  {dao:'market_tycoon',kind:'appraisal',count:500,passive:false},
]
const c={day:1,realm:5,passive:false}
const max=config.openingBank+config.activeEarnMaxPerDay
const outputs=events.map(e=>{
  const accepted=a.prepare(1,5,[e])
  return [accepted,a.grant(e.dao,e.kind,e.count,base[e.dao][e.kind],c)]
})
const b=account()
assert(b.prepare(1,5,[events[0]]))
const wrong=b.grant('gear_soul','stage',1,base.gear_soul.stage,c)
const right=b.grant('gear_soul','stage',500,base.gear_soul.stage,c)
const replay=b.grant('gear_soul','stage',500,base.gear_soul.stage,c)
assert.deepEqual(outputs,[[true,max],[false,0],[false,0]])
assert.deepEqual([wrong,right,replay],[0,max,0])
console.log(JSON.stringify({outputs,wrong,right,replay}))
`},bundle:true,platform:'node',format:'esm',outfile:'/tmp/w3qa14g4-w2d-fixed.mjs'})
JS
node /tmp/w3qa14g4-w2d-fixed.mjs
```

该随机小探针核心伪代码可按以上同样 esbuild stdin 方法执行：每轮以 `Object.entries(DAO_PRACTICE_XP_EVENTS)` 遍历32事件，`a.set(dao+":"+event, Math.floor(r()*550))`，再取 `budget=Math.floor(r()*3500)`；两次调用 `fairDay(a,budget)` 与 `fairDay(new Map([...a].reverse()),budget)` 复核逐项及总额。

## 3. 四阶段小时矩阵的具体纠错与独立检查

1. 商道客卿 3,600 扣的是灵石而非天机碎玉（`starGuardians/engine.ts:744`）。初版碎玉错误去向已删，报告与 JSON 均确认。
2. `engraveStepCost`（`data/starGuardians.ts:793`）：1–30 青砂、31–60 紫砂。不能在20刻后把青砂误认紫砂。初版文字已修。
3. 珍宝池残章只有满5星重复的符合条件实物给予（`gachaEngine.ts:93–94`），保底本身不产额外残章。已修。
4. 器魄65层虽有12/h，剑匣蕴灵要求境界索引≥3（`data/balance.ts:43`），本早期夹具索引2。该笔48器魄仅为条件参考，最新 JSON `consumerOpen:false,hours:null`，而不是“可立即4h买得”。
5. 星尘本境静观额度花满后，晚期/终局 8h 实际各4尘，平均0.5/h；不是长期严格常数。依 `talentEngine.ts:33–48`，R8每6660s、R11每6120s一次，等待三尘从零余数为5.55/5.10h。W1-D 的R9长180h试验为0.555556/h不矛盾。报告、总合同均确认修正。

|阶段|正速率|0|无同口径连续速率|
|---|---:|---:|---:|
|65|9|0|31|
|225|14|0|26|
|465|22|2|16|
|651|22|2|16|

注：未开/无连续流量的89个 null 中包含一次性收入、局内钱和条件事件；“不能算定额时率”不是“没有来源”。8h联产草/参/游记、魂晶与上界仙源同一张券等，禁止分别累加成多份等待工时。32h离线中的长生匣也不是32h常规持续收入。四期实际表的未来合法进度/主线通过率须由 A 合拢验证。

## 4. 总合同与接线边界

- 已查当期总合同的抽卡数字与 W2-C 摘要相符；A 不是全指标最优（旧单标薄青首十71.33%强于 A 双目标60.67%），B 改发19.714%普通机会超过候选10%拒绝线，保留真实稀有度量与实际19%重定向代价。建议优先 A 和无奖投影试演，B 先不启用；18次合成档真战均超时并不代表翻盘。
- ~~前台300s0草/归来1草~~ 已改为0株/1株**赤血参**；另绿草对照适用于1h，不能合并成相同材料。五星青瓶、精确保留楼层/首奖、微小炼体增益所列反例均有对应原证，并未声明生产修复完成。
- 候选 W2-D 的到达日历没有把候选新自然阈值回馈到真承载、真装备、真实胜场及真实每日素材生产：`simulatePath` 对新阈值算裸/自然/合流日期，但源 XP 入账仍走冻结 `grantDaoPracticeExpPatch`，真实承载读口仍旧，证书路径也是隔离校验。总合同已明确这不是“新版成长闭环已过”。后续 A/B/C 要实接承载结果并重新跑相同日历，不能直接把候选达到T7的天数解释为实际满强度天数。
- 日历「胜层」按合法新胜场计。若合同选择仅从未通关楼层算首次，须重建有限楼层样本；不能照现日历重复做收益。牌局1800是整场真胜的日常**申报额**，鬼市真/瑕/假三类首次各180是另外的有限证据；建议保留这个清晰差分，避免将一次查看货物误作整场1800成交。
- 实施签收底层仍是：先补跨世首奖、在线/离线同账与重复空动作XP，再试有限首缘；所有旧持有、原价款、高水位、保底、退款权、真实源ID应照存。B正式借养、七道新阈值回流及大额永久加成必须等 A/B/C 同源联动验收。本研究无真实上线结论。
