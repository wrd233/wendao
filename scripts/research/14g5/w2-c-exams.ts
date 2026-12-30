/** V15 *design* compiler. Validates finite encounter schedule & uniqueness, never supplies production stats. */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createInitialState } from '../../../src/engine/saveEngine'
import { createArena,stepArena,ARENA_HZ } from '../../../src/engine/towerInk'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { toGrandStageRef,MORTAL_GRAND_CAP } from '../../../src/data/grandTowerContract'
import { GRAND_ECOLOGY,TOWER_BOSS_SPECS,TOWER_BOSS_MAP,type TowerBossId } from '../../../src/data/towerEcology'
import { WORLD_BOSS_SPECS } from '../../../src/data/playerLoopContract'
type K='K1'|'K2'|'K3'|'K4'|'K5'|'K6'
type Route={kit:K,carrier:string,technique:string}
const route=(kit:K,carrier:string,technique:string):Route=>({kit,carrier,technique})
const q=(n:number,title:string,axes:string[],autoPass:string,manualMastery:string,event:string,fallback:string,counter:string,routes:Route[])=>({id:'Q'+n,title,axes,autoPass,manualMastery,event,fallback,counter,routes})
const questions=[
 q(1,'密群合围',['F276','red_furnace_lord'],'同批6个小妖入场后360t内击破3个；未达只延后小窗，不锁血。','一次已发攻击命中≥3个不同且活着的同波目标，并在240t内用另一个动作收尾；同tick多段不算多目标。','waveEntered/targetHit/actorDied/windowOpened','无护道人：蓄一次范围Q等怪入圈；次选诱爆蜘蛛，非射程全屏吸。','分散后排、王与桩不可被强聚。',[route('K1','武庸或玩家范围技','拢近后星轨同时收线'),route('K5','白凝冰或毒雾兵形','放慢入圈脚步，毒场收尾')]),
 q(2,'分散远程与后排',['F277'],'两个点位的治疗/射手中，首轮内打断或击倒任一威胁，或挡掉同轮两发有效弹。','先点射手再换位断治疗，360t内分别记录两个不同发起者的被打断/受击。','threatCast/targetFocus/shotBlocked/backlineInterrupted','无抽卡：横移到侧路避开盾列掩护，保留一次Q给发光的后排。','没有可拦截弹的光束、无后排的孤王。',[route('K2','东方长凡或角色Q','锁后排读条，而非集火最近盾'),route('K6','龙公或地形掩体','挡住第二射角，利用掩体贴边突入')]),
 q(3,'重盾与定力',['F277','F280','red_furnace_lord'],'360t内打出一次真实空门，或诱使重装冲到原生柱；普通伤害始终可打。','同一空门内命中≥2次，红圈未结算就断，或重铸反冲被第二次诱撞；无永久破甲。','poiseBefore/poiseAfter/castCancelled/collision/windowHits','无专卡：基础削定+擎住一次白光，或用预置石柱；只有已读条红圈被取消才算打断。','无定力的分散杂兵；后移、回铸，限制多段剥盾。',[route('K3','薄青或玩家重刃','集中削定后兑现限定窗口'),route('K4','楚度或自然石柱','顶住第一拍，让重铸冲撞撞柱')]),
 q(4,'斩首突袭与存活窗',['F280'],'两次不同伤害事件中避/化解/代承其一；允许自动进安全位，不要求付费保命。','在首个敌将已锁向后再换防，使后排存活至第二轮；记录第2次威胁落地后生命、真实护盾消耗。','dangerLocked/bodyguardAbsorb/guardedStrike/secondImpactSurvived','无专卡：保留初始两段位移，白光方向对准再化解，不接受预锁无敌。','拖钟会超时；低压无致命门槛时锁血不产生分数。',[route('K4','陈衣或两次走位','自救/换防跨过两个独立压力点'),route('K2','紫山或玩家反击','在可打断的前摇切断突袭')]),
 q(5,'长线孤王与相位',['F300'],'连续两个不同相位各有一次有效接触；不要求硬撑固定时长，碾压可直接击倒。','同预算避开抗性窗，在两次暴露窗各命中，不触发同一招的重复计数。','phaseChanged/contactPhase/phaseEligibleHit/endState','无专卡：读地形预告，保住兵形一段爆发到下一窗；不是额外伤害乘区。','无小兵给溅射或回能；高爆发者可提前杀但不获虚构机制分。',[route('K5','白凝冰或毒雾/普通定点攻击','维持真实可命中区，择相位引爆'),route('K3','黑楼兰或原生重刃','保单体压定动作到第二窗')]),
 q(6,'限时部件与读条',['vermilion_phoenix'],'同次读条至少破一个部件或打断一个明示可断的分身；超时照常战，不跳过真阶段。','同次完整阻断各指定部件，最后一次距截止≥60t；只记部件ID最终死亡/正式取消。','castToken/partHp/partDeath/interrupt/timeout','无专卡：原生选点贴近部件，范围荡妖/普通出手；不可直接打断免控的献祭本体。','无部件的纯本体不可套用此断条；剩一柱也是完整失败。',[route('K2','东方长凡或原生点射','控可断的护柱者、抢先清第一柱'),route('K3','薄青或基础主手','换目标点杀承压最重部件')]),
 q(7,'召唤、续命与回收',['F277','F300','nether_bone_emperor'],'截掉一轮续命/孵化，或用一次合法击杀/拾取兑现机制（非小兵自然消失）。','记录一个生产者、两批召唤物及其终局：控源或清收之一达标；被动掉物不是已拾。','spawnSource/summonDeath/healActual/pickupAccepted','无专卡：点杀母体或奶位；需要捡魂的图自动靠近脱手的珠子。','无可杀副目标时不得继承击杀收益；深度/并发上限必须真的生效。',[route('K1','凤九歌或队伍范围出手','限时成批收召唤物'),route('K5','陆畏因或主角指定目标','封控产兵点后留下区域技')]),
 q(8,'弹幕、拦截与反射',['abyss_kun'],'同一弹列内完成一次有效拦截、擦弹或离开危险扇；清空时仅计真实存在的弹。','两轮利用不同发射者/不同弹序安全通过；若有星核则区分充能来源和实际吞弹。','volleyId/projectileId/graze/intercept/realAbsorbed','无专卡：扇口横移/留一段闪，幼鲲可给星核充能，不绑特定挡弹人。','激光/地火不是可反射飞弹；空屏开技能不能计护队功劳。',[route('K6','气海/龙公或实体掩体','截弹留反击位'),route('K4','陈衣或基础疾闪','保命过弹后抢下一段几何空隙')])
]
const qq=(id:string)=>questions.find(x=>x.id===id)!
const sequences=['1238','4754','1867','2416','7583','6312','5247','3168','2754','8536','1683','4275']
// 12 royal seats + three former non-featured catalogue actors replace THREE host walls (not additional floors/rewards).
const visitors:Record<number,TowerBossId>={195:'calamity_lotus',395:'abyss_lord',595:'star_devourer'}
const schedule=sequences.flatMap((seq,ix)=>[15,30,45,50].map((slot,col)=>{
 const stage=ix*50+slot,r=toGrandStageRef(stage)
 assert(r.isHardWall || r.isDomainBoss)
 return {stage,slot,domain:ix+1,q:'Q'+seq[col],actor:visitors[stage]??(slot===50?GRAND_ECOLOGY[ix].king:'captain:'+GRAND_ECOLOGY[ix].captain),
   title:slot===50?'镇域':visitors[stage]?'原墙客座（同一奖励）':'守关将',rewardRoute:'original-stage-id'}
}))
type Rule=readonly [TowerBossId,string,string,string,string]
const actors:Rule[]=[
 ['python_king','Q8','三吐之间的缺口','每720t预告72t，扇形三吐→毒瘴鳞卫至多4个；给玩家保留一条横向缺口。','截或穿过首扇；下一扇不在同一位置；记录真实弹数。'],
 ['tiger_king','Q4','双印落点','每840t锁落点两次，间隔180t；第二印在首印结算后才重锁，不追踪已锁印。','引走第一印，躲/接第二印；一人若连吃两印则保命受限。'],
 ['lantern_ape','Q7','先杀灯，还是先清魂','灯每720t点名两魂；灯在360t内破则下一轮不生；最大两轮，绝无复活掉落。','清灯或清齐两魂收小窗；不同方案拥有独立可见记录。'],
 ['bone_furnace','Q6','双炉风口','每960t亮两个风口，读条360t。关任一口减半圈数；全关停一轮，免打散的炉心不吃软控。','先关近口保命，双口全关才算完全阻断。'],
 ['iron_general','Q3','冲锋撞自然柱','每840t锁目标，72t预告后有限长冲撞；撞柱开240t空门，每轮只认一根柱。','诱撞或先削定；击穿空门而非叠永久破甲。'],
 ['mirage_immortal','Q2','镜海两端留影','每960t镜闪一次，两个投影相距≥5单位，显影96t；影可点破、真身仍可打。','切外侧实像或在重合线挡反射；错点不倒扣财物。'],
 ['nether_dragon','Q7','骨火系命','每840t标两只鳞卫，360t后有一个存活就引一次回复；本轮每卫只能供火1次。','先清标记或断龙引，不以所有杂兵死亡换无上限增伤。'],
 ['glaze_crow','Q8','交叉羽扇','每720t先实线后空扇，各72t预告；两扇之间留≥1个不消耗闪避的安全扇区。','挡第一次、换边第二次；站桩被交叉线打穿。'],
 ['iron_rhino','Q4','双冲保后排','每900t先投首冲再锁一次后排冲，间隔240t；一轮只许撞晕一次，预置墙可用。','带出首冲后换位掩护第二冲；不同于玄甲将的单冲破甲。'],
 ['tribulation_corpse','Q6','雷印承接台','每1080t显两个地印，读条480t；占住一印120t或点破两印截半/全雷列。','保留移动承印或针对部件点杀；无合法接触不触发。'],
 ['immovable_king','Q3','金钟换息','每840t有120t显纹，维持定力者转下一面；首破后360t内最多一个空门。','常规削定或抓显纹换面；空门结束不接自循环重开。'],
 ['ancient_emperor','Q5','残碑两相','每960t切收/放相，预告72t；孤王不常驻召唤。破定/精准走位能保下一次露相。','两个不同露相有实击；越阶纯面板碾压按胜利另记。'],
 ['calamity_lotus','Q1','莲种共鸣（客座）','每840t仅生一批6枚莲种；240t内同击3枚断本轮花雨，至多一次。','合潮清种或诱爆；现场空间断开时连锁自然失败。'],
 ['abyss_lord','Q6','双镜读条（客座）','每960t生成2个可选镜阵，360t内任破一镜去掉一束，全破即中断，王本体不吃无条件中断。','分头击破两镜比单体顶王多一个窗口。'],
 ['star_devourer','Q7','择食噬星（客座）','每840t标两颗小星，360t后吃到任一只延长下一轮束；最多一次，不改全局价格。','清标两只或打断进食，穿透未标小怪不算。']
]
const bosses=[
 {id:'red_furnace_lord',q:['Q1','Q3'],autoPass:'至少一轮正耗壳并首破；报飞抵时间与之后8秒实击，不要求30管。',manualMastery:'同seed同配置，比托管首破早≥60t且8s窗内正伤害高于基准；二者都满足才评精通。',miss:'未杀/未飞抵不算破；只攒硬控不击小妖，盾量不变。',event:'flameArrived→shieldBreak→windowActual',routes:[route('K1','武庸/范围兵形','聚拢冥炉怪快速送煞火'),route('K3','薄青/普通点射','先杀低血炉妖，留爆发给破后窗口')]},
 {id:'nether_bone_emperor',q:['Q7','Q1'],autoPass:'有实际拾取并至少触发一次五魂齐射；记录存活与末层，不用杀数代替。',manualMastery:'相同正面进攻时间内，较本人的托管基准至少多一次齐射且未以更早死亡换分；也允许托管达到精通。',miss:'掉5个未拾0射；召唤到期、斩魔清场皆不能发魂。',event:'boneKilled→orbPicked(5 unique)→volleyHit',routes:[route('K1','凤九歌/范围Q','多杀后转走真正落珠处'),route('K5','陆畏因/安全区域手段','守住魂火入口，边清边拾')]},
 {id:'vermilion_phoenix',q:['Q6','Q2'],autoPass:'三柱一轮9秒内全破，出现真实interrupt和7秒坠地；未断仍能凭硬实力存活。',manualMastery:'同档在两次读条中各全拆；最后一柱比本轮截止早≥120t且首次坠地额外一次有效命中。',miss:'2/3算失败，火雨和0.6管护盾照常产生；回怒珠未拾不记全队满怒。',event:'castId→partDead(3 unique)→interrupt/windowHit | rain',routes:[route('K2','东方长凡/原生切目标','切最远柱，控护柱灵而非控王'),route('K3','薄青/普通近身荡妖','近柱速拆随后换点')]},
 {id:'abyss_kun',q:['Q8','Q1'],autoPass:'一次100能的有效星爆；分别记幼鲲杀、挡弹、擦弹来源与真实消弹数。',manualMastery:'连续两个非空星爆、至少两种合法充能来源，且不比本局托管更早死；无强制龙公。',miss:'同弹只可挡/擦一次；无子弹的爆可有基础真伤但不能算防御贡献。',event:'calfKilled|graze|guardianIntercept→coreBlast(absorbedIds)',routes:[route('K6','气海或龙公/主角擦弹','等扇弹到场再对齐充能'),route('K1','武庸/基础群伤','清幼鲲，手动只负责错峰充满')]},
 {id:'chaos_sovereign',q:['Q1','Q3','Q6','Q7','Q8'],autoPass:'分别满足本周两个原生机制的及格事件且存活；碎管胜败使用原结算。',manualMastery:'两道题至少各一次独立高质量事件；只读当周，不要求补齐六周，不以伤害代替第二项。',miss:'同帧全屏斩不得双算两个资源事件；先相撞后比较同seed/相同两相，不跨周排玩家。',event:'mechanicPair→primaryReceipt & secondaryReceipt→terminal',routes:[route('K6','截弹/手动近身交互','弹相靠擦/截、另一相靠拆柱或收魂；无弹周不优先'),route('K1','范围兵形/两种基底操作','割草破壳或收魂；无杂单体窗口需换路线')]}
].map((b,i)=>({...b,v13Stamp:WORLD_BOSS_SPECS[i].mechanic,rankRequiredForAnswer:null}))
const chaosPairs=[['red_furnace_lord','nether_bone_emperor'],['vermilion_phoenix','abyss_kun'],['red_furnace_lord','vermilion_phoenix'],['nether_bone_emperor','abyss_kun'],['red_furnace_lord','abyss_kun'],['nether_bone_emperor','vermilion_phoenix']].map((pair,seedResidue)=>({seedResidue,pair,axes:[...new Set(pair.flatMap(id=>bosses.find(b=>b.id===id)!.q))],routes:pair.map(id=>bosses.find(b=>b.id===id)!.routes.map(x=>x.kit))}))
// Independent content lint; no V15 engine is installed. Test refusals, not only a green count.
function valid(s:typeof schedule,qs=questions){
 assert.equal(MORTAL_GRAND_CAP,600);assert.equal(s.length,48)
 assert.deepEqual(s.map(x=>x.stage),Array.from({length:600},(_,i)=>i+1).filter(n=>{const r=toGrandStageRef(n);return r.isDomainBoss||r.isHardWall}))
 for(const [i,x] of s.entries()){
  assert(qs.some(z=>z.id===x.q));assert(i===0||s[i-1].q!==x.q)
  assert.equal(x.rewardRoute,'original-stage-id')
 }
 for(const x of qs){assert.equal(s.filter(v=>v.q===x.id).length,6);assert.equal(new Set(x.routes.map(r=>r.kit)).size,2);assert(x.fallback.length>0)}
 assert.equal(new Set(s.filter(x=>!x.actor.startsWith('captain:')).map(x=>x.actor)).size,15)
}
valid(schedule)
const neg:string[]=[]
function reject(id:string,mut:()=>void){assert.throws(mut);neg.push(id)}
reject('missing-slot',()=>valid(schedule.slice(1)))
reject('same-adjacent-across-domain',()=>valid(schedule.map((x,i)=>i===4?{...x,q:schedule[3].q}:x)))
reject('duplicate-stage-reward',()=>valid(schedule.map((x,i)=>i?x:{...x,rewardRoute:'fresh-extra-reward'})))
reject('one-kit-only',()=>valid(schedule,questions.map((x,i)=>i?x:{...x,routes:[x.routes[0],x.routes[0]]})))
reject('no-free-input-route',()=>valid(schedule,questions.map((x,i)=>i?x:{...x,fallback:''})))
reject('missing-visitor',()=>valid(schedule.map(x=>x.actor==='star_devourer'?{...x,actor:'captain:替换'}:x)))
assert.equal(actors.length,15);for(const [id,question] of actors){assert(TOWER_BOSS_MAP[id]);assert.equal(schedule.find(x=>x.actor===id)?.q,question)}
assert.equal(chaosPairs.length,6)
const nativeAudit=JSON.parse(readFileSync('docs/design/14g5/data/w1-c-enemies.json','utf8'))
for(const x of chaosPairs){const current=nativeAudit.raids.find((r:any)=>r.id==='chaos_sovereign'&&r.seed===x.seedResidue&&r.mode==='auto');assert.deepEqual(current.mechanics,x.pair.map(id=>bosses.find(b=>b.id===id)!.v13Stamp))}
const p=createInitialState(14050017);p.grandTowerScale=600
const a=createArena(makeHordeSetup(p,{...p.towerInk,auto:true},15))
stepArena(a,1)
assert.equal(a.enemies[0].maxPoise,32);assert.equal(a.tick,1)
const out={version:'14G5-W2-C-CANDIDATE-1',type:'candidate schedule and telemetry contracts; no V15 match simulated or awarded',hz:ARENA_HZ,questions,schedule,
 kings:actors.map(([id,q,title,trigger,pass])=>({id,q,name:TOWER_BOSS_MAP[id].name,v13:TOWER_BOSS_MAP[id].signature,title,trigger,pass,stage:schedule.find(x=>x.actor===id)!.stage})),
 bosses,chaosPairs,tracks:['T1 主塔·过墙','T2 镇世·答题','T3 心魔·救险','T4 变局·塔签×深渊'],negativeControls:neg,baselineProbe:{tick:a.tick,f15Poise:a.enemies[0].maxPoise,catalogue:TOWER_BOSS_SPECS.length}}
process.stdout.write(JSON.stringify(out,null,2)+'\n')
