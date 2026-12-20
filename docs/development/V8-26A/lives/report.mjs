// Print a human handoff from checked raw evidence; no gameplay rules and no mutating outputs.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {profiles} from './policies.mjs'
const dir=resolve(process.argv[2]),raw=JSON.parse(await readFile(join(dir,'comparison.json'),'utf8')),
 cmd=spawnSync(process.execPath,[fileURLToPath(new URL('./tables.mjs',import.meta.url)),dir],{encoding:'utf8'})
assert.equal(cmd.status,0,cmd.stderr)
const tab=JSON.parse(cmd.stdout),small=process.argv.includes('--compact'),f=x=>x===null?'未达':Number(x.toFixed(2)),h=x=>x===null?'未达':f(x/3600000),mins=x=>x===null?'未达':f(x/60000),
 id={missed:'新手漏读',traditional:'传统养成',bonded:'本命',quiet:'佛系',expert:'操作',builder:'构筑',collector:'收集',spread:'分散投资',returning:'隔日回归',veteran:'轮回老手'},
 nm={traditional:'甲·传统青竹',free:'乙·同器改式',adaptive:'丙·见宝试换'},wallet=t=>[t.stones??0,t.essence??0,Number((t.spirit??0).toFixed(2))].join(' / '),
 get=async(p,k)=>JSON.parse(await readFile(join(dir,p,k),'utf8')),rows=async(p,k='route.jsonl')=>(await readFile(join(dir,p,k),'utf8')).trimEnd().split('\n').map(JSON.parse)
const sum=(xs,fn)=>xs.reduce((t,v)=>t+fn(v),0)
const all=tab.aggregate,ex=tab.heldOut.examples,first=raw.pilot.paired.find(x=>x.profile==='missed'),miss=raw.raw.find(x=>x.role==='missed'&&x.seed===17),
 stronger=miss.milestoneBenefits.find(x=>x.stage===2),pilotRows=await rows('pilot/missed-17'),
 mature=await get('cohort-adopt/missed-17','summary.json')
const archivePaths=['cohort-base','cohort-adopt','cohort-ignore','routes-base','routes-adopt','legacy-base','legacy-final','pilot','decade','path-switch','law-base','law-adopt','single-carry','omitted-bag','collector-continuation','format-proof']
if(small){
 const m={schema:1,comparison:tab.sourceSHA,rawCases:tab.rawCases,holdout:{seeds:tab.heldOut.seeds,wholeEnd:tab.heldOut.strictAtEnd,milestone:tab.heldOut.reachedSameMilestoneForLess,unique:tab.heldOut.either,conservative:tab.heldOut.wholeMeasuredWalletAtOneOrBothEndpoints,
 examples:ex.map(x=>({id:x.id,stage:x.milestone?.stage??null,lowerAllDebits:x.milestone?.allMeasuredDebitsNotHigher??null,worldMs:x.milestone?[x.milestone.ignore.wall,x.milestone.adopt.wall]:null,delta:x.delta,raw:x.evidence}))},
 byArm:Object.fromEntries(Object.entries(all).map(([k,v])=>[k,{n:v.worlds,losses:v.losses,retries:v.retries,ascended:v.reachedImmortal,observedInvestments:v.firstProvenTrainingWorldMs.observed,secondIntentActed:v.secondIntentNativeActs,voluntary:v.voluntary,regretReturns:v.regretReturnsConfirmed}])),
 formatProof:raw.formatProof,collectorsActualReceipt:raw.collector.runs.play.actualHarvest,stake:raw.singleCarry,thirdLife:raw.thirdLifeLaw.adopt,tenLives:{hours:h(raw.decade[0].world),minutes:mins(raw.decade[0].active),changes:raw.decade[0].transitions},worst:tab.worstFinal,archivePaths}
 console.log(JSON.stringify(m,null,2));process.exit(0)
}
const o=[],put=s=>o.push(s),empty=()=>put('')
put('# 人生：提早筑基，不等于每一步都赢');empty()
put('这里比较同一个玩家、同一份新档、同样能上线的时段。给出建议的是正式读数，真正改变境界、原物和钱包的是 Store 与战斗引擎的已执行动作。没有把读到建议算成完成，更不把候选跑出来的一局算作人类留存率。');empty()
put('## 样本与可复验结果');empty()
put('- 保留前轮 153 个输入：'+raw.legacy.ledgerEqual+'/153 对原行为账相同，'+raw.legacy.V21Equal+'/153 对终点 V21 字节相同。它验证旧体验未漂移，不证明新体验更好。')
put('- 本轮十类作息与决策 × 12 枚固定种子 = 120 组，V21 初始字节有 '+tab.rawCases.distinctFirstV21+' 种；每组运行基点、候选采纳、候选忽略，共 360 条八日轨迹。'+tab.rawCases.matchingBaseIgnoredEnd+'/120 组基点与候选忽略终点字节相同。三条贯通人生另算：两版各 3 × 6，共 36 条完整回凡轨迹；这些路线以及同档分叉不增加玩家数。')
put('- 封存种子 1301、2903、5501，每个种子套十种偏好，共 30 对留验。八日结束的预先约定指标净益 '+tab.heldOut.strictAtEnd+' 对；同境首次达成净益 '+tab.heldOut.reachedSameMilestoneForLess+' 对；去重 '+tab.heldOut.either+' 对。再收紧到该里程碑的**所有受测资源累计扣减均不增加**，或对应的日终库存均不减少，仍有 '+tab.heldOut.wholeMeasuredWalletAtOneOrBothEndpoints+' 对。')
put('- 全部完整路径及支付、拒绝、失败、后悔、第二目标/是否真的行动、剩余正式境界门槛在证据包 `lives/comparison.json` 与各 `route.jsonl`；逐场核验工具和输入参数见 [复跑手册](lives/README.md)。');empty()
put('### 相同八天，十种玩法');empty()
put('下表每格按“候选忽略 → 采纳”排列。前沿取十二种子的中位数，失败与实做的第二目标取十二人总数。首次投资/首败取真发生过的人的**世界小时中位**，括号是发生人数；没遇到的不填 0。全部基础对照及另两档统计、终局欠缺项、未用前台与原始 V21 散列可用 `lives/tables.mjs` 导出。');empty()
put('| 人生；登录日可用分钟 | 最远塔层 | 真败仗数 | 第二目标有行动 | 首次同敌见效的投资（时/人数） | 首败（时/人数） |')
put('|---|---:|---:|---:|---:|---:|');for(const role of Object.keys(profiles)){
 const both=tab.role[role],a=both.adopt,i=both.ignore,cell=(fn)=>fn(i)+' → '+fn(a),point=y=>h(y.p50)+'（'+y.observed+'）'
 put('| '+id[role]+'；'+profiles[role].minutes+' | '+cell(y=>y.frontier.p50)+' | '+cell(y=>y.losses)+' | '+cell(y=>y.secondIntentNativeActs)+' | '+cell(y=>point(y.firstProvenTrainingWorldMs))+' | '+cell(y=>point(y.firstFailureWorldMs))+' |')
}
empty();put('基点 / 采纳 / 忽略：实战尝试 '+['base','adopt','ignore'].map(k=>all[k].encounters).join(' / ')+'，失利 '+['base','adopt','ignore'].map(k=>all[k].losses).join(' / ')+'，原层或应邀重试 '+['base','adopt','ignore'].map(k=>all[k].retries).join(' / ')+'。八日内自然留在仙界的分别为 '+['base','adopt','ignore'].map(k=>all[k].reachedImmortal).join(' / ')+'；预算到期未飞升是观察截止，不等于永远无法飞升。一次训练同敌未见立效的已测次数分别为 '+['base','adopt','ignore'].map(k=>all[k].firstSampledPaidWithoutImmediateResult).join(' / ')+'（从每世已付训练起连续测至首次出现改善，非全部训练）。')
const consent=all.adopt.voluntary;put('候选采纳臂共出现 '+consent.suggested+' 个可响应建议，其中愿意执行 '+consent.accepted+' 次，正式动作完成 '+consent.completed+' 次，拒绝或状态未改变 '+consent.failedOrUnchanged+' 次。能在本动作直接核对的建议中，'+consent.matchedImmediateReceipt+' 次与预期字段相符，'+consent.contradictedImmediateReceipt+' 次不符；另 '+consent.delayedOrNoReceipt+' 次未给即时到账凭据。另有 '+all.adopt.regretIntents+' 次自主后悔请求，其中 '+all.adopt.regretReturnsConfirmed+' 次确实换回原物，并非建议被看到就算已经换上。')
empty();put('### 调整前的坏例子与代价');empty()
const rootIgnore=miss.armAccounting.ignore
put('在唯一用于流程精调的训练种子 17，漏读新手曾在可破境前把购买与回打排得太早。首轮 '+first.before.losses+' 败，忽略建议 '+rootIgnore.losses+' 败，第八日灵石 '+first.before.stones+' / '+rootIgnore.owned.stones+'。首轮 '+pilotRows.filter(x=>x.event==='adoption'&&x.ok).length+' 次建议真的执行；完整失败留在 `pilot/missed-17/route.jsonl`。')
if(stronger)put('第二轮先检查眼下真正的卡点，取消对没遇到困难者的提前投资；追随塔路标必须本人下场，能破境仍走原代价。首次筑基：忽略 '+h(stronger.ignore.wall)+' 世界小时 / '+mins(stronger.ignore.attention)+' 前台分钟，采纳 '+h(stronger.adopt.wall)+' 小时 / '+mins(stronger.adopt.attention)+' 分钟；扣石 '+stronger.ignore.spentStones+' → '+stronger.adopt.spentStones+'，败数 '+stronger.ignore.losses+' → '+stronger.adopt.losses+'。')
put('这不是全程无代价：八日终点同人参战 '+rootIgnore.encounters+' → '+miss.armAccounting.adopt.encounters+' 次，失败 '+rootIgnore.losses+' → '+miss.armAccounting.adopt.losses+' 次。候选中退化或权衡最重的输入（先境界、再塔层、败数、实物、石草）如下，均未删除。');empty()
for(const x of tab.worstFinal)put('- `'+x.id+'`：境界顺序差 '+x.delta.realmSteps+'、塔层差 '+x.delta.floor+'、败数差 '+x.delta.losses+'、本世器物种类差 '+x.delta.owned+'、日终灵石差 '+x.delta.stones+'。这些差额不是为达标而补发的资源；逢飞升清包时，境界提高、库存变少可以同时为真。')
empty();put('### 哪些封存者真的改变了下一步');empty()
for(const x of ex){
 const q=raw.raw.find(a=>a.role+'-'+a.seed===x.id),actions=await rows('cohort-adopt/'+x.id),firstAct=actions.find(e=>e.event==='adoption'&&e.ok),proposal=firstAct&&actions.find(e=>e.event==='suggestion'&&e.goal===firstAct.goal&&e.accepted)
 put('- `'+x.id+'`：首个真实采纳为 `'+(proposal?.action??'无')+'`。'+(x.milestone?'同一境界 '+x.milestone.stage+'：世界 '+h(x.milestone.ignore.wall)+' → '+h(x.milestone.adopt.wall)+' 小时，前台 '+mins(x.milestone.ignore.attention)+' → '+mins(x.milestone.adopt.attention)+' 分钟；至此扣石/器蕴/神识 '+wallet(x.milestone.ignore.allDebits)+' → '+wallet(x.milestone.adopt.allDebits)+'。':'八日终点符合预设净益判据。')+' 同一世界日终塔层 '+q.armAccounting.ignore.frontier+' → '+q.armAccounting.adopt.frontier+'，败数 '+q.armAccounting.ignore.losses+' → '+q.armAccounting.adopt.losses+'。对应完整轨迹：`'+x.evidence+'`，与 `cohort-ignore/'+x.id+'/route.jsonl` 成对读取。')
}
empty();put('### 一柄青竹：坚持、改式、敢换');empty()
put('| 种子 17；同样每两小时可到访 | 首次新器 / 首败后首次原层翻胜 | 首次同敌有感投资 | 首次飞升 → 到第二世再开 | 实际前台 | 回凡时原木剑 → 终点 |')
put('|---|---|---:|---:|---:|---|')
const investmentCases=[]
for(const role of Object.keys(nm)){
 const key='routes-adopt/'+role+'-17',r=await rows(key),summary=await get(key,'summary.json'),marks=await get(key,'checkpoints.json')
 const firstDrop=r.find(e=>e.event==='tower'&&e.won&&e.fresh.length),loss=r.find(e=>e.event==='tower'&&!e.won),regain=r.find(e=>e.event==='tower'&&e.won&&e.life===loss.life&&e.enemy===loss.enemy&&e.requested===loss?.requested&&e.worldMs>loss.worldMs),asc=r.find(e=>e.event==='realm-reached'&&e.stage[0]===11)
 const firstPaid=r.find(e=>e.investmentProbe?.observed)
 if(firstPaid){const z=firstPaid.investmentProbe;investmentCases.push(nm[role]+'：'+firstPaid.event.replace('confirm:','')+'，'+z.floor+' 层同敌同计划，扣 '+(firstPaid.cost.stones??0)+' 石、'+(firstPaid.cost.essence??0)+' 器蕴；敌余血 '+f(z.before.enemyHp)+' → '+f(z.after.enemyHp)+'，己余血 '+f(z.before.hp)+' → '+f(z.after.hp)+'，战斗 '+z.before.ticks+' → '+z.after.ticks+' 拍，胜负 '+Number(z.before.won)+' → '+Number(z.after.won)) }
 const arr=marks.find(e=>e.label==='life-2-arrival'),cn={body:'真身',projection:'虚影',replica:'同型',absent:'不在手'}
 put('| '+nm[role]+' | '+firstDrop.requested+' 层 '+firstDrop.fresh.join('、')+' / '+loss.requested+' 层'+(regain?'（同层在 '+h(regain.worldMs)+' 小时后已胜）':'（此层未复胜）')+' | '+h(summary.firstEffectiveInvestment)+' 小时 | '+h(asc?.worldMs??null)+' → '+h(summary.wallMs)+' 世界小时 | '+mins(summary.activeMs)+' 分钟 | '+cn[arr.wood.phase]+' → '+cn[summary.terminal.wood.phase]+' |')
}
empty();for(const x of raw.realmComparisons.filter(q=>q.seed===17)){const z=x.provenNaturalRetry
 if(z)put('- '+nm[x.route]+'的实际同敌翻盘：第 '+z.floor+' 层，两场紧邻战斗的敌方设定散列相同；'+(z.mode[0]!==z.mode[1]?'主动更换操作方式。':'两场同属一种操作方式。')+'之间自愿行动 '+(z.differentActions.map(a=>a.method).filter((k,i,w)=>w.indexOf(k)===i).join('、')||'没有另付器物费')+'，敌余血 '+f(z.oldEnemyHP)+' → '+f(z.newEnemyHP)+'。这是同一条真轨迹，不声称某一升级单独造成全部差值。')}
empty();put('三人第一次付费且同敌确有即时变化的复盘（胜=1，未胜=0；不能外推至所有敌人）：');for(const q of investmentCases)put('- '+q+'。')
const trad=await rows('routes-adopt/traditional-17'),free=await rows('routes-adopt/free-17'),adap=await rows('routes-adopt/adaptive-17'),
 count=(xs,name)=>xs.filter(x=>x.life===1&&x.event===name&&x.ok).length,reunion=trad.filter(x=>x.event==='seek-old-original')
empty();put('甲在首世主动取雷 '+count(trad,'confirm:take')+' 次；乙在同一 UID 上实际取雷 '+count(free,'confirm:take')+' 次、付讫改式 '+count(free,'confirm:forge')+' 次；丙实际试穿新器 '+count(adap,'confirm:equip')+' 次。甲次世真正寻回 '+reunion.filter(x=>x.after==='body').length+' 次，合计 '+sum(reunion,x=>x.paid)+' 石、'+reunion.length+' 次十连，失败和出手均留在账内，不承诺下个人一定寻回。')
const carry=raw.singleCarry
put('在同一自然首世仙人存档另做单一反事实，其他决定不动。保留行囊并回凡，五星旧剑是虚影；只亲手取消这件携带再回凡，原 UID 缺席，同型新剑（'+carry.removed.find(x=>x.phase==='replica').id+'）仅一星。初始档 SHA `'+carry.sourceSHA+'`；支付重逢与这一反事实不是一件事。')
const hunter=raw.collector,hr=hunter.runs
put('另把封存收集者 1301 的第八日真档继续五分钟；不是新增第 121 名玩家。原先已有 '+hr.leave.walletAtStart.herb+' 株赤参，仍主动查看玄铁重刀来源，不冒充非此不可的缺料。两边先同样真实离开至 '+f(hr.play.atDecision.atMs/1000)+' 秒。同守第十层：不出手在 '+f(hr.leave.nextReceiptMs/1000)+' 秒收到；自愿回打在 '+f(hr.play.nextReceiptMs/1000)+' 秒收到一株，花 '+hr.play.foregroundCombatMs+' 毫秒战斗模拟、放弃这轮 '+hr.play.actualHarvest.forgone.stone+' 石，重复交割为假。数值仅对应这位已经养成的收藏者，不能拿这个战斗耗时当新手手速。')
const ten=raw.decade[0],re=raw.switchedLife,law=raw.thirdLifeLaw.adopt
empty();put('### 人生可以改道');empty()
put('- 同一自然第三世、大乘圆满、二代洞天既成的旧停档（`'+law.ignore.inputSHA+'`），只加载八小时仍欠两法。改走法则的分叉在同一个真实存档先自愿装两条已悟法则，当下仍零已验证；八小时原生出关后两条才有见证，又用 '+law.accept.mirrorTicks+' 帧实战镜魔和九次正式护劫动作飞升。两个分叉不算两个独立起点。')
put('- 同一传统首世选择回凡、同一第二世起始 V21 `'+re.prefix+'`。保留原目标 '+h(re.unchanged.world)+' 小时 / '+mins(re.unchanged.active)+' 前台分钟；第二世才改走换装挑战 '+h(re.changed.world)+' 小时 / '+mins(re.changed.active)+' 前台分钟。不同目标只是本人选择，不从旧目标偷取权利。')
put('- 真十世共 '+ten.transitions+' 次过世：一次自愿回凡，随后八次达到原生门槛的自愿兵解；总世界 '+h(ten.world)+' 小时、主动 '+mins(ten.active)+' 分钟。只有首世主线飞升，不宣称后九世反复通天。每世筑基成本如下，未发生的事件保留空值。');empty()
put('| 世 | 抵达筑基·世界小时 | 前台分钟 | 本世器物确认的灵石成本 | 离世时钱包的石变化（非购物） | 入世旧剑状态 |')
put('|---:|---:|---:|---:|---:|---|')
for(const x of ten.actualLives){put('| '+x.life+' | '+h(x.foundation?.wall??null)+' | '+mins(x.foundation?.active??null)+' | '+x.paidTraining+' | '+(x.exitStoneDebit??'未离世')+' | '+(x.inheritedWood??'无')+' |')}
empty();put('## 此处没有证明什么');empty()
put('- 120 对不是 120 个独立随机种子，上述年龄不是现实游玩时间。某些初期塔敌取决于真实楼层与场次，换一个外部种子并不保证每次遇敌都不同。八日窗口只是观测窗；有些人从未遭遇落败，或第二个目标只选了没做，有些真人完全不会按照研究中的权衡行动。免费观望本身不领奖。')
put('- “首次有效投资”要求在同层同计划重放中多一次胜利、更多敌方扣血、己方剩余生命或更快获胜；更早死亡不是收益。这是已付培养的局部战斗结果，不等于未来每一层保持优势。R1 观察器曾错误允许把更快结束的同败计入，已留反例、收紧并在相同脚本指纹重跑三臂。')
put('- 实测人生宿主原文件第 81 行有四个行尾空格，交付版删掉；不改原件或其散列。仅允许这一个精确 SHA 与可逆四字节变化：'+raw.formatProof.tokens+' 个 JS 词元、类型语法树和转译代码一致。三臂留验、跨世及十世共 '+raw.formatProof.replays+' 次独立重跑、每条路线全份日志与所有 V21 原字节一致；任何其他源码差异不享受例外。见附包 `format-proof/`。')
put('- 资源净账来自每个正式动作前后钱包；收益与花费同一帧抵销时不等于内核逐笔毛生产。新阶段和飞升带来的全背包替换不是商店消费。日终净益的预设规则及更保守的全资源比较都在机器表中。首次境界差值用“主境×4+小阶”作单调排序，不把它当实数战力或字面破境次数。')
put('- V21 不储存自主偏好；轨迹内“目标/看到了什么”是合成行为者的状态。没有读取并行 B 的实现，也不据此保证两线合并值。正式前端与物理手机体验另见浏览器证据；Node 实验没有冒充人眼看见。')
empty();put('复验：三臂原始动作、存档、分支与散列放在附件的 `lives/`。运行 `node docs/development/V8-26A/lives.mjs --check /绝对路径/lives`；`--negative` 会因故意多一枚终点灵石非零退出。导表：`node docs/development/V8-26A/lives/tables.mjs /绝对路径/lives --csv`。本页可由 `node docs/development/V8-26A/lives/report.mjs /绝对路径/lives` 重生。')
console.log(o.join('\n'))
