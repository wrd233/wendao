# T4 塔签变局：先看地形，再决定要不要拿签

**交付边界。**这是交给 Wave 2 的配置，不是 120Hz 已挂载的玩法。F601–800 已开深渊继续用原准入、仙阶守关、HP / 威胁预算、限时与掉落。我们只换题的站位、对象和时机，不再乘一次原深渊倍率。T4 是「塔签 × 深渊」这条成绩赛道，不是第四级稀有度，不是第 4 份日课。机读表：[r15-abyss-boons.json](r15-abyss-boons.json)。

## 1. 出战前看见什么

例如 F606，墨碑后两点亮起，弩线分居两翼。队伍可先走左路打断一人，也可用场中的柱挡下同轮两支不同箭。若点「挑缝点名」，下一次本能击到的施术者将排在近盾之前，代价是这一下不再打盾；施术者若在射程外，签不能越界。**绕柱本来就是答案**。不选签也有完整前摇、目标轮廓和过线判据。玩家在准备页可看到本层、未来五层轮换、三枚局内译签和「不取」；不跨日换题，不为重抽好题付费。正式未解锁只预览，独立无奖试演不能获层数、票材或首通。

| 源码带（大塔格式） | 原守/威胁，原倍率* | 同带 5 层 A、5 层 B，重复 5 次 | 本带抄作业时最容易误判的事 |
|---|---|---|---|
| 13 域 601–650 | 净厄 / 流风，1 | Q1 回风入墨：六体归口；Q2 隔碑对照：远端双源 | 聚过两只≠三人同时实伤；挡同一箭两帧≠两箭。 |
| 14 域 651–700 | 镇岳 / 流风，3.4 | Q3 照缝沉甲：侧纹实开；Q4 错锋回步：两次锁人 | 减定≠空门；主角脱线≠已救第二锁的后排。 |
| 15 域 701–750 | 落星 / 玄潮，11.56 | Q5 孤灯换面：同体两相；Q6 双阙倒漏：近阀远壳 | 同相打两次≠两相；远阀壳/芯按原 HP 25%/75% 分，不增盖二层盾。 |
| 16 域 751–800 | 玄骨 / 玄潮，39.304 | Q7 残炉收火：截灯或收两标；Q8 分潮照核：扇隙或返原核 | Q7 相对第148刻只是关窗，300刻才判实际供给；Q8 截弹≠后来触核。 |

\* 四个倍率是源函数 `grandAbyssMultiplier` 的前四个输出，**不是**本设计建议加上的倍率。必须用 `abyssAffixes(stage,{grandTowerScale:600})`，省略 state 走 101 起、15 层一带的旧规则。A/B 映射为 `band=floor((stage-601)/50); roomIndex=floor(((stage-601)%50)/5)%2`；范围外/小数/非大塔拒绝，不能夹到600、801的新房。F605→606、F650→651 都是公开换题，不改变原 `toGrandStageRef` 的 role；第650、700、750、800层仍是原守关。事件名只作舞台引用，不执行 `rollTowerEvent` 或其宝物/扣血选项。

## 2. 不许用强队标签代替实击

● 是在满足独立见证后的特色岗位；○ 为普通解；× 是结构性反制，不是禁用。表中没有胜率或加伤百分比。**同一队的招牌机制没有合法对象时，能通关也算「没用上」**。

| 作业 | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | 至少一个实锤岗位与死题 |
|---|---|---|---|---|---|---|---|---|---|
| K1 青风合潮 | ● | × | ○ | ○ | × | ○ | ● | ○ | 多个未锚定真身进同一风眼后交原生范围技；Q5 无可聚对象。 |
| K2 星枢截命 | ○ | ● | ○ | × | ○ | ● | ○ | × | 真截一个施术者，另一阀仍需打；已发出的扇弹不会因打断读条而撤回。 |
| K3 一剑裂壳 | × | ○ | ● | ○ | ○ | ● | ○ | × | 先打开同代真壳再交本来就有的重劈。实机没有接远阀壳时，Q6 的●不可判成立。 |
| K4 归元借命 | ○ | ○ | ○ | ● | ● | ○ | × | × | 真危急时守住下一次换位/露面；无真实危险则是普通作业，绝不要求送死换分。 |
| K5 瘟鼎留痕 | ○ | ○ | × | ○ | ● | × | ● | ● | 真实挡体付耐久或冻结实弹，留下站区，主角毒域再实击。远柱拆分逼离开阵心。 |
| K6 镜天还锋 | × | ● | ○ | ○ | × | ○ | ○ | ● | Q2 的备线是真拦同轮两箭；Q8 单枚返核须沿原发行者的同代活核实触。Q1/Q5 不凭空造弹。 |

房级表关联 C4 样板 F15/F30/F45/F65/F95/F145/F80/F130；继承其三种无指定护道人原生战术、原世界几何、半开窗和实际及格谓词，**不继承**样板首奖/关号/硬墙时限。每房都支持弃签。每层的预算来自宿主；编组拆分只用当前可腾出的预算，比例合 10000 基点；守关王及其身份不让位。如果时限容不下整道题、没有对应实体、缺少合法安全走廊或无法保留原预算：`NOT_APPLICABLE`；照常打原关，不发“自动精通”。

## 3. 签如何起作用

44 个 `ROGUELIKE_BOONS` 与 8 个双选 `TOWER_EVENTS` 是真数据。`CombatEngine` / `runRules.rollBoonChoices` 使用旧签；旧受伤、矿石、额外倍率、打断、落雷、额外回能不跨引擎搬运。这里挑十二个来源做**明确改名的「深渊译签」**：独立局内准备选项，不代表持有/消耗旧签，不改旧玩法物权。八个场景轮值，固定三选一或空签；同一房永远同一候选。原稀有度只说明出处，不作准入条件；没有新货币。每张只有一次机会，不叠签。

| 译签（原签） | 允许发生的一次改变 | 不选它的理由 |
|---|---|---|
| 交汇落阵（合纵灵枢） | 下一步合法阵脚目标偏移至多 0.80 wu，向夹口靠 | 仍要真实走过去，可能错过远阀。 |
| 侧步归线（竹间听风） | 下一步沿安全侧选点，至多 0.70 wu | 意味着离开原毒区或返弹轴。 |
| 圈心前置（一念生蛊） | 已有可瞄范围招的中心偏至多 0.60 wu | 首只可能走出圈；无毒者不会凭空得毒。 |
| 候隙留招（雷火相召） | 原有就绪动作等候至多 18 刻 | 白等会放过当前目标；无第二段免冷却。 |
| 返线偏舵（远剑近斩） | 在可转的原射线上偏至多 22.5° | 失去旧线；没可转回程就不启用。 |
| 挑缝点名（太阿锋锐） | 原合法候选中优先暴露侧或施术者一人 | 舍近靶，不能穿遮挡，不改变暴击骰。 |
| 斜锋择角（巨刃横空） | 已有可转动作偏至多 30°，不增加原扇角 | 另一侧离开范围，绝不两边都斩。 |
| 靠柱留身（玉骨长生） | 下一步至真实柱/墙保护侧，偏至多 0.75 wu | 不回血，离远点更远。 |
| 压步不追（铁衣壮胆） | 下一次追步等候至多 22 刻 | 可能错过抢断；敌方不随之暂停。 |
| 贴壁绕步（蛊甲护体） | 取有通路的活挡体侧边，偏至多 0.90 wu | 不造盾；守住这里会放过另一阀。 |
| 轮转次靶（九转雷种） | 下一次原生单份出手换投另一合法次靶 | 原靶不再吃这份伤害，无新增链跳。 |
| 截线定锚（星壁截弹） | 下一步选原弹线边合法点，偏至多 0.65 wu | 不造拦截能力，无防御就可能吃实弹。 |

JSON 有 72 个「签×作业」对应的正/中/反例（各 24），不是 72 份伤害加成。房里没提供、原动作不支持、不在范围、没有实际备择、免疫恢复窗未过，均不发生额外作用。**签是玩家选择的原生意向变体，不是一个战斗根、也不是一种可额外叠吃的法术**。同刻有 G0 / 招式联动继续按 Wave 1 策略仲裁，全队已耗根不重开。等候、选点没有施法成功证书；一旦不同的命令正式入队就占本场一次，之后落空/换相不返。移动按旧步速、碰撞、路径行走，不瞬移。不让托管为造“抢秒”故意迟放，手操也不承诺比托管快。

## 4. 验收与不能证明的部分

下方 Node 24 复算直接加载冻结分支的 TS 规则（原本的无扩展名 import 仅重定位）。枚举 200 层、48 个作业格、72 个签格和全部 75 种「禁一人+禁一形」。先验证结构和原预算约束，再用故意损坏的 JSON 检查门禁真的会红。这里测的是**配置可达性**，不是 200 层都打赢。只有合拢版做同层/同真实敌/同预算/同种子/同模式的无签、持签、持签错位三臂 120Hz 回放，具备原生根、命中实体、实际后件与终局，才可声明实战就业；自行碾压、有效救援仍败、选签无作用三类都保留。不得以本表证明旧44签都接了 towerInk。

仓库根目录运行（第二部分参考选择器只改变原动作意向，不创建/核销一枚战斗券）：

```bash
node --disable-warning=ExperimentalWarning --input-type=module <<'JS'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
const read=p=>readFileSync(p,'utf8'), base='docs/design/v15-combat/'
const json=p=>JSON.parse(read(base+p))
const loadTS=(text)=>'data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(text)).toString('base64')
const GC=loadTS(read('src/data/grandTowerContract.ts'))
const G=await import(GC)
const Abyss=await import(loadTS(read('src/data/abyss.ts').replace("'./grandTowerContract'", JSON.stringify(GC))))
const {ROGUELIKE_BOONS:B}=await import(loadTS(read('src/data/towerBoons.ts')))
const {TOWER_EVENTS:E}=await import(loadTS(read('src/data/towerEvents.ts')))
const A=json('r15-abyss-boons.json'), C1=json('c1-guardians-105-nodes.json'), C2=json('c2-weapon-kit-synergies.json'), C3=json('c3-interactive-windows.json'), C4=json('c4-48-exams-and-fixes.json')
const routes=new Map(C4.routes.map(r=>[r.routeId,r])), heroes=new Set(C1.nodes.map(r=>r.guardianId)), forms=C2.forms.map(f=>f.weaponFormId), qty=x=>new Set(x).size
const roomAt=(a,f,scale)=>Number.isSafeInteger(f)&&scale===600&&f>=601&&f<=800?a.bands[(f-601)/50|0].roomIds[Math.floor(((f-601)%50)/5)%2]:null
function test(a) {
 assert.equal(B.length,44);assert.equal(E.length,8);assert.equal(a.bands.length,4);assert.equal(a.rooms.length,8);assert.equal(a.kitProfiles.length,6)
 assert.equal(a.kitMatchups.length,48);assert.equal(a.boons.length,12);assert.equal(a.boonMatchups.length,72);assert.equal(heroes.size,15);assert.equal(forms.length,5)
 assert.equal(qty(a.rooms.map(r=>r.roomId)),8);assert.equal(qty(a.rooms.map(r=>r.examId)),8);assert.equal(qty(a.rooms.map(r=>r.eventSceneRef)),8);assert.equal(qty(a.boons.map(b=>b.boonId)),12)
 assert.equal(qty(a.boonMatchups.map(x=>x.boonId+'/'+x.kitId)),72);assert.equal(qty(a.kitMatchups.map(x=>x.roomId+'/'+x.kitId)),48)
 assert.equal(a.budget.maxConsumedEchoesPerAttempt,1);assert.equal(a.budget.maxEquippedEchoes,1)
 for(const key of ['addedPermanentLog','extraHpBudgetBps','extraAttackBudgetBps','extraOutgoingDamageBps','extraRewardBps','additionalTargets','extraEnergy'])assert.equal(a.budget[key],0)
 assert.equal(a.budget.emitsRoot,false);assert.deepEqual(a.entryPolicy.newCurrencies,[]);assert.deepEqual(a.entryPolicy.newRewardIds,[])
 const freq=new Map;let min=Infinity, n=0
 for(let floor=601;floor<=800;floor++){
   const idx=Math.floor((floor-601)/50),b=a.bands[idx],x=Abyss.abyssAffixes(floor,{grandTowerScale:600}),g=G.toGrandStageRef(floor),rid=roomAt(a,floor,600)
   assert.deepEqual([b.minFloor,b.maxFloor,b.ward,b.threat,b.bandIndex,b.grandDomain],[x.minWave,x.minWave+49,x.ward.name,x.threat.name,x.band,g.domain])
   assert.ok(Math.abs(Abyss.grandAbyssMultiplier(floor)-b.baseScaleMultiplier)<1e-10);assert.ok(g.abyss);assert.equal(g.isDomainBoss,floor%50===0)
   const r=a.rooms.find(v=>v.roomId===rid);assert.ok(r);freq.set(rid,(freq.get(rid)||0)+1)
   assert.ok(!r.boonRequired&&r.allowPass);assert.ok(E.some(e=>e.id===r.eventSceneRef));assert.equal(qty(r.offers),3);assert.ok(r.offers.every(id=>a.boons.some(b=>b.boonId===id)))
   const w=C3.windows.find(w=>w.examId===r.examId);assert.deepEqual([r.windowId,r.cueId,r.timing.openOffsetTicks,r.timing.closeOffsetTicks],[w.windowId,w.visualCueRef,w.openTick,w.closeTick])
   const master=C4.exams.find(e=>e.encounterId===r.templateExamId);assert.equal(master.questionId,r.examId);assert.deepEqual(r.autoPass,master.autoPass.anyOf)
   assert.equal(r.formationBudget.reduce((n,v)=>n+v.hpShareBps,0),10000);assert.ok(r.timing.firstTellTick>=120&&r.timing.firstTellTick+r.timing.closeOffsetTicks<=G.grandStageTimeLimitSec(g.slot)*120)
   for(const h of heroes)for(const f of forms){
     const kept=r.autoRouteIds.map(id=>routes.get(id)).filter(z=>z&&z.questionId===r.examId&&z.requiredGuardians.length===0&&!z.requiredGuardians.includes(h)&&z.requiresGu===0&&z.requiresVenerable===false&&z.minimum.paidCurrency===0&&z.weaponFormIds.some(t=>t!==f))
     const distinct=qty(kept.map(z=>z.tacticId));assert.ok(distinct>=2);min=Math.min(min,distinct);n++
   }
 }
 assert.deepEqual([...freq.values()],Array(8).fill(25));for(const f of [600,801,601.5,NaN,Infinity])assert.equal(roomAt(a,f,600),null);assert.equal(roomAt(a,601,100),null)
 for(const b of a.boons){
   const source=B.find(v=>v.id===b.boonId);assert.ok(source);assert.equal(b.sourceName,source.name);assert.equal(b.sourceRarity,source.rarity);assert.equal(b.sourceEffectImported,false);assert.equal(b.createsRoot,false)
   assert.equal(b.requiredForPass,false);assert.equal(b.maxChangesPerAttempt,1);assert.equal(b.extraDamageBps+b.extraTargets+b.extraEnergy,0);assert.ok(b.maxWaypointOffsetWorld>=0&&b.maxWaypointOffsetWorld<=.9);assert.ok(b.maxTurnDegrees>=0&&b.maxTurnDegrees<=30);assert.ok(Number.isSafeInteger(b.maxDelayTicks)&&b.maxDelayTicks>=0&&b.maxDelayTicks<=22)
   assert.deepEqual(b.offeredRoomIds,a.rooms.filter(r=>r.offers.includes(b.boonId)).map(r=>r.roomId));assert.ok(b.offeredRoomIds.length)
   for(const k of a.kitProfiles)assert.equal(a.boonMatchups.find(v=>v.boonId===b.boonId&&v.kitId===k.kitId)?.classification,b.positiveKitIds.includes(k.kitId)?'synergy':b.counterKitIds.includes(k.kitId)?'counter':'neutral')
 }
 for(const k of a.kitProfiles){
   assert.equal(k.requiresGu,0);assert.equal(k.requiresVenerable,false)
   for(const r of a.rooms)assert.equal(a.kitMatchups.find(x=>x.kitId===k.kitId&&x.roomId===r.roomId)?.classification,k.strongQuestions.includes(r.examId)?'spotlight':k.counterQuestions.includes(r.examId)?'counter':'neutral')
 }
 const ord={spotlight:1,neutral:0,counter:-1},value=(k,r)=>ord[a.kitMatchups.find(v=>v.kitId===k.kitId&&v.roomId===r.roomId).classification]
 let pairs=0;for(const k of a.kitProfiles)for(const j of a.kitProfiles)if(k!==j){assert.ok(a.rooms.some(r=>value(k,r)>value(j,r)));pairs++}
 return {floors:200,rooms:freq.size,floorJointBans:n,minNative:min,kitCells:48,orderedNonDominance:pairs,boonCells:72,boonSourceCount:B.length,eventSourceCount:E.length}
}
const actual=test(A)
const mutants=[
 x=>x.bands[0].minFloor=600, x=>x.bands[2].roomIds[0]=x.bands[2].roomIds[1],
 x=>x.budget.extraOutgoingDamageBps=1, x=>x.budget.maxConsumedEchoesPerAttempt=2,
 x=>x.entryPolicy.newCurrencies=['新钱'], x=>x.boons[0].sourceEffectImported=true,
 x=>x.boons[1].createsRoot=true, x=>x.boons[2].requiredForPass=true,
 x=>x.boons[3].maxDelayTicks=720, x=>x.rooms[0].autoRouteIds=[x.rooms[0].autoRouteIds[0]],
 x=>x.rooms[6].timing.closeOffsetTicks=300,x=>x.kitMatchups[0].classification='counter',
 x=>x.boonMatchups[0].classification='neutral', x=>x.boons[0].sourceRarity='mythic',
 x=>{const k=x.kitProfiles[0];k.strongQuestions=x.rooms.map(r=>r.examId);k.counterQuestions=[];x.kitMatchups.filter(v=>v.kitId===k.kitId).forEach(v=>v.classification='spotlight')}
]
for(const m of mutants){let broken=structuredClone(A);m(broken);assert.throws(()=>test(broken))}

// Reference planner seam: chooses an already legal input, never reaches combat or money code.
function choose(b,p) {
 const base={intentID:p.base,echoUsed:p.used}
 if(!b||!p.offers.includes(b.boonId)||p.used||!p.openAttempt||p.origin!=='nativeIntent')return base
 const lim=b.op==='chooseHeading'?b.maxTurnDegrees:b.op==='holdOne'?b.maxDelayTicks:b.op==='chooseTarget'?0:b.maxWaypointOffsetWorld
 const candidates=p.options.filter(x=>x.id!==p.base&&x.phase===p.phase&&x.visible&&x.alive&&x.legallyEnqueueable&&x.tag===b.selectorTag&&
   p.nativeOptions.includes(x.id)&&Number.isFinite(x.cost)&&x.cost>=0&&Number.isFinite(x.magnitude)&&x.magnitude>=0&&
   x.magnitude<=lim&&x.magnitude<=p.nativeLimit&&(b.op!=='holdOne'||Number.isSafeInteger(x.magnitude)))
 candidates.sort((a,b)=>a.cost-b.cost||(a.id<b.id?-1:a.id>b.id?1:0))
 return candidates.length?{intentID:candidates[0].id,echoUsed:true}:base
}
let changed=0, refused=0
for(const b of A.boons){
 const v=b.op==='holdOne'?b.maxDelayTicks:b.op==='chooseHeading'?b.maxTurnDegrees:b.op==='chooseTarget'?0:b.maxWaypointOffsetWorld
 const opt={id:'alt.a',phase:'p',visible:true,alive:true,legallyEnqueueable:true,tag:b.selectorTag,cost:1,magnitude:v}
 const p={base:'original',used:false,openAttempt:true,origin:'nativeIntent',phase:'p',nativeLimit:v,offers:[b.boonId],nativeOptions:['original','alt.a','alt.z'],options:[{...opt,id:'alt.z'},opt]}
 assert.deepEqual(choose(b,p),{intentID:'alt.a',echoUsed:true});assert.deepEqual(choose(b,{...p,options:[...p.options].reverse()}),choose(b,p));changed++
 assert.deepEqual(choose(b,{...p,used:true}),{intentID:'original',echoUsed:true});refused++
 for(const change of [{origin:'Observation'},{phase:'next'},{openAttempt:false},{offers:[]},{options:[]},{nativeOptions:['original']},
    {options:[{...opt,visible:false}]},{options:[{...opt,alive:false}]},{options:[{...opt,legallyEnqueueable:false}]},
    {options:[{...opt,tag:'wrong'}]},{options:[{...opt,magnitude:v+1}]},{options:[{...opt,magnitude:NaN}]}]){
   assert.deepEqual(choose(b,{...p,...change}),{intentID:'original',echoUsed:false});refused++
 }
}
console.log(JSON.stringify({...actual,rejectedMutants:mutants.length,echoChanged:changed,invalidOrUsedIntentsRefused:refused}))

JS
```

本次冻结工作树实跑（Node v24.24.0，退出码 0）：

```json
{"floors":200,"rooms":8,"floorJointBans":15000,"minNative":2,"kitCells":48,"orderedNonDominance":30,"boonCells":72,"boonSourceCount":44,"eventSourceCount":8,"rejectedMutants":15,"echoChanged":12,"invalidOrUsedIntentsRefused":156}
```

15,000 是 200 层 × 15 位护道人 × 5 兵形的配置删项，不是对局；12 个正样本和 156 个负样本验证的只是**意向选择器**不越界，不是增伤或翻胜。30 个有序双队比较中，每队至少有一房相较对手更适配；这个偏序是设计承诺，不是跑分。Codex 2 在 `4a612569ba40081e0611ea85f02bc8b771068287` 已改过 `grandStageHpBudget(slot, domain)` 的域预算，不能把 W1 样板的绝对 HP 数抄进 V15。适配器只拿**当场宿主核定预算**的份额，不能因“引入T4”再做一次血量乘算。生产 T4 签与房导演未在本分支实现。

上线前先做两组会让产品改主意的盲对照：① F606 同一场冻结威胁选空签 / 挑缝点名 / 持签但施术者被遮住：若三臂打的仍是同一近盾，记“未就业”，不把选签页面开过当作差异。② F796 的 Q8 用同一可拦原弹，核分别保持同代、飞行中换相、封死该目标的射线：实拦限一次，只有第一臂且实碰有正作用能认返核；AI 安全绕扇仍能过，不把第三臂编成失误。三臂保持总预算与种子一致并分别记录原生输入、见证和终局，反例不能因最后同胜而删除。
