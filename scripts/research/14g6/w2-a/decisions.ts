import fs from 'node:fs'
import assert from 'node:assert/strict'
import { rules } from './rules'
import { verifyProtection } from './protection'
import { getItemIdentity } from '../../../../src/engine/itemCatalog'
import { REINCARNATION_GATE_SPECS, WORLD_BOSS_DAILY_TICKETS, WORLD_BOSS_TICKET_CAP } from '../../../../src/data/playerLoopContract'
const baseline='14891402409462bacffde61cc5507634e59dd128'
const w1=JSON.parse(fs.readFileSync('docs/design/14g6/w1-c/anatomy.json','utf8'))
const friction=JSON.parse(fs.readFileSync('docs/design/14g6/w1-b/friction.json','utf8'))
assert.equal(w1.baseline,baseline);assert.equal(friction.baseline,baseline)
const kindById=new Map([...w1.resources.map(r=>[r.id,'resource']),...w1.games.map(r=>[r.id,'game'])])
const input=new Map([...w1.resources,...w1.games].map(r=>[r.id,r]))
const classZh={keep:'核心常驻',merge:'合并隐藏',playground:'可选游乐场',automation:'自动化'}
const system=(id:string)=>{const r=friction.systems.find((x:{id:string})=>x.id===id);assert.ok(r,id);return r}
const cases:Record<string,{system:string,after:number|null,equalOutcome:boolean,qualifier:string}> = {
 gearManual:{system:'gear',after:2,equalOutcome:true,qualifier:'塔前选真器强化：现有2步已短，不为展示少一行虚报省点击。'},
 provenBoss:{system:'boss',after:2,equalOutcome:true,qualifier:'塔前持2令、旧敌8管、明确不留令；V15“选本次合扫＋确认”两动作调两笔原扫。非默认，不少付令。不同于改变产率的“三证保档”提案：后者单独经济复算、默认关。'},
 farmExisting:{system:'farm',after:0,equalOutcome:false,qualifier:'3步是特意手收，现有自动收已开启者原来即0步；同档净新增节省0。不是禁手采。'},
 twoPillManual:{system:'alchemy',after:null,equalOutcome:false,qualifier:'4步指手开烈火、金窗用20神识；自动文火不能按2枚上品兑，不报等价省点。'},
 savedClone:{system:'clone',after:0,equalOutcome:false,qualifier:'5步首次分配，翌日同岗在V13已0步，故新增收益0；不可说每次回归省5步。'},
 tdEntrance:{system:'td',after:2,equalOutcome:true,qualifier:'已解锁，塔前→闲时游历→守阵，目标只比进入同一场景，不计一局。'},
 pokerEntrance:{system:'poker',after:2,equalOutcome:true,qualifier:'塔前→闲时游历→原牌桌，封签可续；入桌本身不带首赏。'},
 rtsEntrance:{system:'rts',after:2,equalOutcome:true,qualifier:'首次选择同一已解锁演武入口，塔前→闲时游历→夺脉，进门不是打赢。'},
 swordEntrance:{system:'sword',after:2,equalOutcome:true,qualifier:'保留2步入剑冢，不能靠取消真实出剑缩短实战。'},
 chessMarker:{system:'chess',after:null,equalOutcome:false,qualifier:'旧4步含点击一次规则未核验的“破阵”；新真实战果不可和它作同质量比较。'},
 noAutoMarket:{system:'refresh',after:5,equalOutcome:true,qualifier:'指定摊位已刷到，查看并购买仍需明确授权，保留5步示例；不默认代抽、代刷新。'},
 noAutoDraw:{system:'star',after:5,equalOutcome:true,qualifier:'普通池已开且足一令的主动单抽保原5步示例；首次赠礼另算。'}
}
const measured=Object.fromEntries(Object.entries(cases).map(([id,c])=>{const r=system(c.system);return [id,{id,system:r.id,
 before:r.clicks,originalControls:r.controls,afterTarget:c.after,equalOutcome:c.equalOutcome,deltaIfOptedIn:c.equalOutcome&&c.after!==null?r.clicks-c.after:null,
 qualifier:c.qualifier,afterIsProposed:true}] }))
const link:Record<string,string>={spiritStones:'gearManual',relicEssence:'gearManual',tokens:'noAutoDraw',bossTickets:'provenBoss',crystals:'provenBoss',
 grass:'farmExisting',ginseng:'twoPillManual',snowbell:'twoPillManual',orchid:'twoPillManual',lotus:'twoPillManual',reforge:'noAutoMarket',memoirs:'savedClone',
 ghostCurrency:'noAutoMarket',pokerCurrency:'pokerEntrance',towerDefense:'tdEntrance',cards:'pokerEntrance',rts:'rtsEntrance',alchemy:'twoPillManual',cave:'farmExisting',
 swordDeck:'swordEntrance',starBattle:'chessMarker'}
// For rows without a matching UI path, only a conceptual slot is quantified; no invented click counts.
delete link.ghostCurrency // ghost-night stall != ordinary market reroll
const rows=rules.split('\n').map(line=>{
 const [id,cl,where,decision,tradeoff]=line.split('|'),src=input.get(id),kind=kindById.get(id)
 assert.ok(src&&kind&&Object.hasOwn(classZh,cl),id); assert.ok(where&&decision&&tradeoff)
 const r=src as {name:string,scope?:string,ledger?:string,reason:string,protect:string,flow:number,cost:number,feedback:number,labor:number,evidence:string[],baselineStageStatus?:Record<string,string>}
 const v=cl==='keep'?1:0
 return {id,name:r.name,kind,class:cl,classZh:classZh[cl],where,decision,retained:r.reason,tradeoff,protect:r.protect,
   ledger:r.ledger,scope:r.scope??'独立玩法',scores:{flow:r.flow,cost:r.cost,feedback:r.feedback,labor:r.labor},
   migration:kind==='game'?'原胜绩、旧书与真实已付保留；无可核史料只作纪念，不据此发新首赏。':
     id==='ghostCurrency'?'不建钱包；真实付款、余烬、关系、礼物各回原字段。':
     id==='pokerCurrency'?'局内原银1:1留本局，转为主线资金恒0；局档不可解析就保留原件。':
     id==='traces'?'1:1 同阵营同世系原道痕，不相互抵消或换色。':
     id==='longevity'?'每个原箱种／境界桶原数1:1及未成箱余秒；不代开。':
     '1:1同原量纲、同ID、同权属原字段；仅做可撤回的视图引用，实际转账0。',
   metrics:{coreNamedSlots:v,fullCatalogIdentitySlots:1,decisionRowBeforeConfirmTapTarget:0,expandFullSourceDetailsTapTarget:1,pureDisplayAddsOrWithdrawsCurrency:0,mandatoryVisitBefore:0,mandatoryVisitAfter:0,scope:'基础挂机仍有成长；不等于所有真首通/严苛目标免费。非必做不算既省时间。',
     broaderReview:kind==='resource'?r.baselineStageStatus:null,scenario:link[id]??null,measurement:link[id]?'见 scenarios 同一起点和假设；同案例不得逐行相加':'无匹配的实操路径：不估省点击，常驻位额度见 coreNamedSlots。'},
   evidence:r.evidence}
})
assert.equal(rows.length,47);assert.equal(new Set(rows.map(r=>r.id)).size,47);assert.equal(rows.filter(r=>r.kind==='game').length,7)
for(const r of w1.resources)if(r.catalogId){const [kind,id]=r.catalogId.split(':');assert.ok(getItemIdentity(kind,id))}
assert.ok(friction.profiles.every(p=>p.mandatoryForGrowth===0))
const protection=verifyProtection(rows)
const byClass=(kind:string)=>Object.fromEntries(Object.keys(classZh).map(k=>[k,rows.filter(r=>r.kind===kind&&r.class===k).length]))
const core=rows.filter(r=>r.class==='keep').map(r=>r.id);assert.deepEqual([...core].sort(),['qi','relicEssence','spiritStones'])
const stages=['early','mid','late','end'].map(stage=>{const domain=w1.resources.filter(r=>r.baselineStageStatus[stage]!=='locked')
 return {stage,reachableOrAccruing:domain.length,open:domain.filter(r=>r.baselineStageStatus[stage]==='open').length,
   heldWithoutUse:domain.filter(r=>r.baselineStageStatus[stage]==='sink_locked_but_accruing').length,
   maxDefaultNamed:core.filter(k=>domain.some(r=>r.id===k)).length,
   contextualExtraSlotsAtMost:1,notAnObservedV13Hud:'上游阶段研究盘面，不等价现版首屏同时数；核心上限只在有真实目标时显示。'}})
const out={schema:'14g6.decisions.v1',baseline,input:['../w1-c/anatomy.json','../w1-b/friction.json'],aliases:classZh,
   summary:{resources:byClass('resource'),games:byClass('game'),core,resourceStages:stages,contextSlotBudget:1,
   anchoredGateCount:REINCARNATION_GATE_SPECS.length,ticketsDaily:WORLD_BOSS_DAILY_TICKETS,ticketsCurrentBaseCap:WORLD_BOSS_TICKET_CAP,
   safeGrouping:{legacySourceOutputs:w1.probes.coProduction.count,proposedReturnDecisionLines:1,fullReceiptRetains:w1.probes.coProduction.count,comparison:'同一份多项离线账给1条与目标相关的说明，并非删除5种货或实测减少5次点击。'},
   closure:{observedRegularProfileCount:friction.profiles.length,currentMandatoryForAnyGrowth:0,starChessLegacyStages:w1.probes.stars.retainedAfterRebirth,starChessNewQualification:0},
   redTeamIds:w1.summary.inheritedWarnings.map(w=>w.id)},scenarios:measured,rows,protection}
assert.equal(protection.automatedSweep.cash[0],friction.experiments.boss.perSweepCrystals[0]);assert.equal(w1.probes.recipeNegativeControl.length,15)
if(process.argv.includes('--table')){
 console.log('# 四十项资源、七种玩法的去留清册\n\n主分类互斥，深度与权益可以叠加。表中“格”为**拟议首页常驻身份上限**，不是旧版有同样多块 UI。路径量化代号见 [裁决与量法](README.md) 或 [机器表](decisions.json) 的 scenarios。同一案例不可跨行累加。未匹配路径标“未测”，不编造点击节省。\n')
 console.log('|科目／玩法|去留 · 场所|取消什么／保留什么|代价／主动入口|老档权益|常驻格 · 路径|\n|---|---|---|---|---|---|')
 for(const r of rows)console.log('|'+[r.name,r.classZh+' · '+r.where,r.decision,r.tradeoff,r.protect,r.metrics.coreNamedSlots+' · '+(r.metrics.scenario??'未测')].join('|')+'|')
}else console.log(JSON.stringify(out,null,2))
