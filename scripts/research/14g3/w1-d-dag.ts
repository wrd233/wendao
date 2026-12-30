// W1-D: V13 source ledger and paired frontier/rematch measurements. No stubs of combat formulas.
import {fixture,maximal} from './models/multiplier-fixtures'
import {execFileSync} from 'node:child_process'
import {domainBudgetFor, DOMAIN_BUDGET_SPECS} from '../../../src/data/grandTowerContract'
import type {GameState} from '../../../src/types/game'
import {domainBudget} from '../../../src/engine/domainBudget'
import {computeDerivedStats} from '../../../src/engine/modifierEngine'
import {computeAttributeBasis} from '../../../src/engine/attributeEngine'
import {evaluateGameCave} from '../../../src/engine/caveGrid'
import {makeHordeSetup} from '../../../src/engine/towerFusion'
import {runInkDuel, ARENA_HZ} from '../../../src/engine/towerInk'
import {towerTrainingState} from '../../../src/engine/towerInk/attunement'
import {sealChannels} from '../../../src/engine/singularityEngine'

const ARCHIVE='14891402409462bacffde61cc5507634e59dd128'
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim()
const sourceTree=git('rev-parse','HEAD:src')
const sourceSha=sourceTree===git('rev-parse',ARCHIVE+':src') ? ARCHIVE : git('rev-parse','HEAD')
const prefix:Record<string,string>={A:'src/engine/attributeEngine.ts',M:'src/engine/modifierEngine.ts',D:'src/engine/domainBudget.ts',F:'src/engine/towerFusion.ts',S:'src/engine/singularityEngine.ts',T:'src/engine/towerInk/artifactCombat.ts',C:'src/data/grandTowerContract.ts',I:'src/engine/sinkEngine.ts'}
// Five fields: input; stage; source ref; routes; duplicates/limits or exclusion.
// Routing labels join to the explicit stage graph below (multi-output flows are deliberate).
const inventory=`
talentCurio|天赋与奇珍共鸣|A64-74|mod,trigger|普通正 more 变 additive；博古星核还投向大招、六维
artCollection|太古收藏／长生录／镇妖碑|A65-72,T15-41|mod,ehp,old|bond×chronicle×aura 同源同时进入攻击/EHP；旧关 release 取 max 不复乘 spread
artStele|鸿蒙悟道碑与有效七道|A65-72,T21-37|mod,old|stele 逐有效阶给 3% 不是文档宣称 8%；旧关另有显式释放
artForge|昆仑锻神砧|A65-72,T42-48|mod,old|满星每 20 主兵级 +.03 armorBreak；非真实穿甲命中证明
artSword|神器接口：剑道与星道、星印|A65-72,M193,F356-388|mod,tempo,trigger|剑道增加伤害和攻速；护道人封印数值先除已计装备聚合，防双乘
gearCombo|功法合击/五重悟道|A75-86|mod,trigger|常态加算；真伤例外 more/主动技；主道 combo 分润改变权重
gearSets|装备套装|A87-91,M149-155|mod,constellation,trigger|四件留 more；周天/天机和星核吃套装数，复用不是两个相同乘法
gearAffix|重铸词缀|A92-94,A428|mod,attribute,trigger|stat 词缀加 flat，独立的 attribute 词缀加六维
school|门派/设计道印|A95-105,A434-436,A465-475,M241-246|mod,attribute,econ|青云剑道增益、九幽心魔转换、旧印 legacyScale；别把产出当 DPS
ascension|仙阶/仙源|A107-125,M301-305|mod,attribute,spine|celestialMight 从 optionalMore 分母剥离；深渊主轴另计，仙阶六维/节奏另有路
realm|主境界/小境|A126-140,M103-110|mod,attribute,spine|用 gains.martial 替换旧 more，不是再乘一遍；主轴又建域力
goldCore|金丹品级|A142-158|mod,econ|qi/sword 各分支；同境参考档 8 品，只计相对量
trib|九霄渡劫根基/以魔炼道成色|A160-168,A438,M36-37,M170-171,D215-217|mod,attribute,x,econ|根基与成色分字段；仅 .12/.25 成色计 X 一次且吐纳单算
meridian|小周天/大周天/导流/注能|A170-185,A425-425,A453-458,M78-87|mod,attribute,spine|coreMeridians 仅已解锁 MERIDIAN_NODES；其余并非全计 spine
caveProduction|洞府五行阵/蒲团/洞天核|A187-216,A397-424,M156-167|mod,attribute,cave,econ|cave_qi/sp 从普通六维换算排除；按格权重重建，核计 depth
tech|装备功法/悟道熟练度|A218-229,M217-218,M241-242|mod,trigger,ehp|缩放后 map(pool)；触发和桥接不等于平面加成
relic|装备原件/虚影/温养炼制|A231-255|mod,trigger|同名 effectiveRelics 去重，虚影分段；主/副真实 UID 在另外的成熟度分路
inscription|铭文/因果雷池|A255-262|mod,trigger|强度含本命与远古双倍；铭文触发走参考战，不能用面板相乘
spirit|器灵经验等级|A262-273|mod|真实器灵须 stage=4；剑伤 additive
codex|图鉴被动、羁绊与底蕴|A275-296,A353-356,A440-445|mod,attribute,trigger|同一条目可能同时触发 flat/additive、暴伤与剑道读数，是多出口不是三倍
destiny|命格（可并行）|A298-302,A353-356|mod,trigger,econ|按配置 bucket，不经过通用 pool；宗门与免毒另分支
daoFruit|永久道果/紫府/仙源返照|A304-338|mod,econ|历世剑魂显式 more、同源影响宗门；神识池非直接伤害
doctrine|通才道统|A340-344,S78-94|mod,x|仅此时已注入的 additive ×1.45；副印共鸣须有真实副席
tower|镇妖碑里程/扫荡|A346-352,A440-442,F263-268|mod,attribute,ehp,econ|吃已达成首通；不要当作新关重复奖励
sect|宗门/弟子/香火/长老|A353-359,A438-440,M235-236,M274-283|attribute,sect,trigger|宗门伤害 H(sect.damage,330)，光算弟子面板会漏真战响应
body|六维/淬体/推演|A388-395,A446-451,A471-516,M206-213|attribute,mod,bridge,ehp|StatModifier 转 log 分再 H(points,800)；道体直接桥亦存在
heart|心魔/丹毒/煞阵/九幽|A357-359,A426-427,A460-469,M173-177,M219-234|attribute,relative,ehp|只让毒雷吃相对层；不把 sealMight 再全额乘入
law|法则/审判/穿抗与深渊词缀|A101-105,M298-300,F254-263|relative,trigger,ehp|法则规则随形态/目标；不是所有激活法则都是 flat 或 more
seals|奇点七道/主印副印、自然阶|M114-120,S25-38,S72-97,D209-217|bridge,p,x|面板 sealMight 被剥离；一席取 max 后截 P，浅尝与副席入 X
sinks|地脉／剑阁／星尘三槽|I37-54,M121-124|sinks,econ,trigger|一级 softcap 再 H；合并三个加量，非三者相乘；星尘还可改星盾
stock|器海同源与常伴原件|M125-130,M214-218,M228-229|bridge,trigger|只计同原型闲置、去重；legacy 权益不等于复制主位
star|星宿/星核/阵眼|M149-155,M191-201,M213-213|constellation,mod,tempo,trigger|天府等收敛 .55；七杀少剑转攻速、暴击溢出另有条件
maturity|原件成熟度/本命/借星/共鸣|M136-141,M168-168,D158-179|bridge,edge,star,itemspine,ehp|主位 UID 独得主值；副位及借星取残差；共鸣 extraEdge 未在 channelPrices 的 mat 中，进入 otherBridges
swordDao|剑道书阁/剑灵/问剑牌组|M155-155,M190-199,M225-229|swordDao,mod,tempo,trigger|剑意永久 more 与剑道特质为不同通路；剑道 layer 从 otherBridges 扣掉
formation|洞府桥激光、灵海、阵|M131-134,M160-184,M230-233|cave,relative,bridge,form|星轨可择 max；其他形态亦有 .3×laser/speed 的混入，不是第二份完整剑伤
clones|分身/丹师/田间变异|M199-205,M241-246,M263-268|econ|只改产出或品质；不应进战力预算
form|武器形态/姿态/穿透/战备丹|F218-269,D162-184|form,tempo,trigger,ehp|crit 单一结算，速度×预期暴击拆后相除；命中覆盖按参考战另估
squad|护道小队/伙伴/副将与战场|F359-400,D95-105|trigger,ehp,form|星印先扣重复 guardianStatBonus；盾和减伤入 EHP；多体不记为多份主轴
daoAttach|附道法相与受击系数|D103-105,D209-217|p,x,trigger,ehp|首席 max 非叠乘；自然阶及专属触发需与参考战拆开
oldMark|老档迁移已证关与旧域威压|D194-203,D218-241|itemspine,old|证明仅进战斗槽，旧伤 m.oldDamage 与旧妖王 awe 单独限制
`.trim().split('\n').map(s=>{const [id,name,refs,routes,note]=s.split('|');return {id,name,refs:refs.split(',').map(a=>prefix[a[0]]+':'+a.slice(1)),routes:routes.split(','),note}})

const stageGraph:Record<string,string[]>={
  mod:['splitBuckets','modProjection'],modProjection:['attribute'],attribute:['attributeEffects'],splitBuckets:['flatAddMore'],attributeEffects:['relative','tempo','bridge','ehp','econ'],
  flatAddMore:['additive','optionalMore','relative','econ'],relative:['form'],sect:['trigger'],
  bridge:['otherBridges'],edge:['increments'],star:['increments'],constellation:['increments'],sinks:['increments'],
  swordDao:['increments'],cave:['increments'],optionalMore:['increments'],otherBridges:['increments'],additive:['increments'],
  tempo:['increments'],form:['increments'],trigger:['reference'],reference:['triggers','ehp'],triggers:['increments'],
  increments:['x'],itemspine:['spine'],p:['spread'],x:['B'],B:['spread'],spread:['target'],spine:['target'],
  old:['target'],ehp:['survival'],survival:['targetEhp'],target:['snapshot'],targetEhp:['snapshot'],econ:[],snapshot:[]
}
function validateGraph(){
  const visiting=new Set<string>(),done=new Set<string>()
  const visit=(k:string)=>{if(done.has(k))return;if(visiting.has(k)||!(k in stageGraph))throw Error('invalid stage '+k)
    visiting.add(k);stageGraph[k].forEach(visit);visiting.delete(k);done.add(k)}
  inventory.forEach(row=>row.routes.forEach(visit))
  Object.keys(stageGraph).forEach(visit)
}

const seed=1403
const plan={form:'sword',stance:'A',auto:true,ecology:true} as const
const round=(x:number)=>{if(!Number.isFinite(x))throw Error('nonfinite '+x);return Number(x.toPrecision(12))}
function snapshot(name:string,s:GameState,stage=600){
  const trained=towerTrainingState(s),stat=computeDerivedStats(trained),a=makeHordeSetup(s,plan,stage,stat),b=a.budget!
  if(!b||!Number.isFinite(b.targetDps))throw Error(name)
  const bas=computeAttributeBasis(trained,evaluateGameCave(trained))
  return {name,realm:s.realmIndex,stage,gate:b.domain,old:!!a.artifacts?.old,
    panel:round(stat.swordDamage),crit:round(b.crit),swordCount:stat.swordCount,sourceMods:bas.modifiers.length,
    rawFlat:round(stat.combatLayers.sword.flat),rawAddFactor:round(stat.combatLayers.sword.additive),rawMore:round(stat.combatLayers.sword.more),
    bridgeMore:round(stat.combatLayers.sword.bridgeMore),P:round(b.P),X:round(b.X),B:round(b.B),spread:round(b.spread),
    baseDps:round(b.baseDps),targetDps:round(b.targetDps),deliveredFactor:round(b.targetDps/b.baseDps),
    targetEhp:round(b.targetEhp),pacing:round(b.pacing),frozenAttack:round(a.player.attack),
    channels:Object.fromEntries(Object.entries(b.channels).map(([k,v])=>[k,round(v)])),seal:sealChannels(s)}
}
const budgetRows=[]
for(const d of [1,2,3,4,5,6,7,8,9,10,11,12,13]){
  const {maxSpreadL:L,primaryCapS:S,halfSatK:K}=domainBudgetFor(d)
  for (const p of [0,.12,.6]) for(const x of [0,.25,.85,1,2.6,10,100]) {
    const b=domainBudget(d,p,x,x),next=domainBudget(d,p,x+.25,x)
    budgetRows.push({d,p,x,spread:round(b.spread),survival:round(b.survival),dSpread_dX:round(b.P*(L/S-1)*K/(x+K)**2),
      next025pct:round(100*(next.spread/b.spread-1))})
  }
}
function compareBoundary(d:number){
  const from=domainBudgetFor(d),to=domainBudgetFor(d+1),a=from.maxSpreadL/from.primaryCapS-1,b=to.maxSpreadL/to.primaryCapS-1
  const cross=(a*to.halfSatK-b*from.halfSatK)/(b-a)
  const p=0
  const samples=[.25,.85,1,2.6,10].map(x=>{const before=domainBudget(d,p,x,0).spread,after=domainBudget(d+1,p,x,0).spread
    return {x,before:round(before),after:round(after),deltaPct:round(100*(after/before-1))}})
  return {from:d,to:d+1,p,positiveEqualSpreadX:cross>0?round(cross):null,samples}
}
const probes=[]
for(const n of [0,1,40,41,80,81,200]){const s=fixture();s.leylineLevel=n;probes.push(snapshot('leyline-'+n,s))}
for(const n of [0,1,4]){const s=fixture();s.daoUpgrades.dao_sword_mult=n;probes.push(snapshot('daoSword-'+n,s))}
const lower=fixture();lower.meridianFlowFocus='qi';probes.push(snapshot('focus-qi',lower))
for(const n of [0,.12,.25]){const s=fixture();s.demonTribulationBonus=n;probes.push(snapshot('grade-'+n,s))}
for(const peak of [599,600]){
  const s=fixture();s.towerPeakWave=peak;s.reincarnationArtifacts={owned:{ten_thousand_swords_box:5},pendingChoices:[]}
  probes.push(snapshot('box-only-peak'+peak,s),snapshot('rich-nine-peak'+peak,maximal(peak===600)))
}
const richWithoutGrade=maximal(false);richWithoutGrade.demonTribulationBonus=0
probes.push(snapshot('rich-grade0',richWithoutGrade))
const rich=maximal(true),bag=rich.relicLifetime!,main=bag.items.find(o=>o.id===bag.slots.weapon)!
for(const lv of [180,190,199,200]){main.enhance=lv;probes.push(snapshot('rich-old-lv'+lv,rich));rich.towerPeakWave=599;probes.push(snapshot('rich-front-lv'+lv,rich));rich.towerPeakWave=600}
const by=(name:string)=>probes.find(t=>t.name===name)!
const pairs=[['leyline-0','leyline-1'],['leyline-40','leyline-41'],['leyline-80','leyline-81'],['daoSword-0','daoSword-1'],
  ['daoSword-1','daoSword-4'],['leyline-0','focus-qi'],['grade-0','grade-0.25'],['rich-grade0','rich-nine-peak599'],['box-only-peak599','box-only-peak600'],
  ['rich-nine-peak599','rich-nine-peak600'],['rich-front-lv199','rich-front-lv200'],['rich-old-lv199','rich-old-lv200']].map(([left,right])=>{
    const l=by(left),r=by(right),pct=(a:number,b:number)=>round(100*(b/a-1))
    return {left,right,panelPct:pct(l.panel,r.panel),targetPct:pct(l.targetDps,r.targetDps),deltaX:round(r.X-l.X),
      changedChannels:Object.keys(l.channels).filter(k=>Math.abs(r.channels[k]-l.channels[k])>1e-9)}
  })
const duels=[['simple-sword',fixture()],['simple-qi',lower],['late-front',maximal(false)],['late-old',maximal(true)]] as const
const live=duels.map(([name,s])=>{
  const setup=makeHordeSetup(s,plan,600)
  const r=runInkDuel(setup)
  return {name,stage:600,seed:setup.eventSeed,outcome:r.reason,won:r.won,ticks:r.ticks,seconds:r.ticks/ARENA_HZ,
    enemyHpLeftFraction:round(Math.max(0,r.enemyHp)/setup.enemy.hp),hp:round(r.hp)}
})
validateGraph()
if(probes.some(x=>x.spread>domainBudgetFor(x.gate).maxSpreadL+1e-8)||pairs.some(x=>!Number.isFinite(x.targetPct)))throw Error('out-of-range frontier')
console.log(JSON.stringify({schema:1,sourceSha,sourceTree,seed,method:'V13 direct imports; hand-labelled dependency paths, bucket and reference outcomes from live functions. Synthetic late branch fixtures, not natural saves or player rates.',specs:DOMAIN_BUDGET_SPECS,inventory,stageGraph,boundaries:[compareBoundary(3),compareBoundary(7)],budgetRows,probes,pairs,live},null,1))
