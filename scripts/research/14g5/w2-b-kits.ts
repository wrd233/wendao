// W2-B. V15 authored recipes and ratings (not simulated wins); paid frozen-V13 affordability probes below.
import assert from 'node:assert/strict'
import {STAR_GUARDIAN_MAP,GUARDIAN_RANKS,natalGuStepCost,APERTURE_CRAFT_COST,REGULAR_FACTIONS,type GuardianId} from '../../../src/data/starGuardians'
import {grantGuardianCopy,createStarGuardiansState,performStarCall,promoteGuardianRank,upgradeGuardianGu,setGuardianWishlist,effectiveGuardianProgression} from '../../../src/engine/starGuardians/engine'
import {createInitialState} from '../../../src/engine/saveEngine'
import {seededRandom} from '../../../src/utils/random'
import {inkForms,makeHordeSetup,openInkFloor,type TowerPlan} from '../../../src/engine/towerFusion'
import {createArena,stepArena,ARENA_HZ,ARENA_LIMIT} from '../../../src/engine/towerInk'
import {GREATER_MERIDIAN_ROUTES} from '../../../src/data/meridians'
import {PILL_MAP} from '../../../src/data/pills'
import {DAO_IDS} from '../../../src/data/daoLadder'
import {REALMS} from '../../../src/data/realms'
const questions=['密群','分散远程/后排','重盾硬定','瞬杀/突袭','长线孤王','限时部件/读条','召唤/回复滚雪球','弹幕/反射'].map((name,i)=>({id:'Q'+(i+1),name}))
const rating=(scores:number[],why:string[])=>Object.fromEntries(questions.map((q,i)=>[q.id,{score:scores[i],why:why[i]}]))
const trial={enabled:true,earliest:'首个对应墙失败即提供教学镜像；设计要求前14天可从练武入口直接进入，不等掉卡。不是V13已上线。',expiry:'单个练武遭遇本次结算或离开即清空；不得带入下一层、排名或另一赛道。',noRewards:true}
const commonGate={entryRank:4,gu:20,aperture:0,engrave:0,partnerRank:0}
const kits=[
 {id:'K1',name:'青风合潮',core:['wu_yong','feng_jiuge'],tags:['WY_GATHER','FJ_RELAY'],form:'star',stance:'A',dao:'cave_world',alternateDao:null,pill:'battle_focus',meridian:'sword',gear:'zhoutian',
   minimum:'武庸掌风先给出牵引线，凤九歌递下一拍；武庸有效R4/蛊20、凤首本可练。无三窍/无星轨套也能用。',substitute:'无凤可上陈衣保阵，保风眼但失递音；无武庸改斩岳Q牵普通怪，不再宣称有风眼。',fallbackIds:['chen_yi','lu_weiyin'],
   soloFallback:{plan:'斩岳甲，首敌入6距再Q，向同侧引怪。',measurement:'记录进入同束的不同普通目标ID，未达二目标不开大。',preserves:'短程聚拢',loses:'风眼持续牵引与递音'},
   weakness:'重王免位移；分散射手在风眼外，重复甩空只会赔第一拍。',beats:['先看三名杂兵的预计交会点，把风眼放在下一次环击能扫到的半径，不追孤王。','以风眼首次命中为t0；接下来120刻记至少两枚不同小怪ID被同一主环/同束命中；凤蛊20仅把队友待办小技前移≤36刻，不可提前主角环或大招；低配无此票。','360刻仍不成团就收阵改守；目标已死、同一衍生连击、免牵王都不重发聚怪票。'],
   tracks:['T1','T4'],luxury:'普通核心到R6后三窍放宽摆阵失误；星宿可用落格替递音，但不把尊者加入必需名单。',evidence:'w1-b/results.json#galleries；w1-f-budget.json（武庸2→3窍可能反向）；w1-d-summary.json 的 T1 是近族不同兵形。',
   ratings:rating([2,-2,-1,-1,0,0,2,-1],['同束可吃多体','分散后排进不了风眼','霸体壳不随风走','等成团会漏突袭','免牵孤王只剩环束','无专用拆件或打断','同波小怪聚杀，阻止滚雪球','阵线只拦局部弹'])},
 {id:'K2',name:'星枢截命',core:['dongfang_changfan','zi_shan'],tags:['DF_ORB','ZS_INTERRUPT'],form:'thunder',stance:'A',dao:'talent_sovereign',alternateDao:null,pill:'battle_focus',meridian:'thunder',gear:'jiuxiao',
   minimum:'东方移球给截手，紫山盯暴露读条；指定旗手有效R4/蛊20，另一位首本可上，不需专武满蛊/满窍。',substitute:'没东方可用凤九歌递拍，没紫山则用现有主角神通打断确有可清除的预警；对不吃通用神通的首领不可冒充同效。',fallbackIds:['feng_jiuge','bo_qing'],
   soloFallback:{plan:'引雷甲，留住首大而非亮即按；锁定后排最早读条者。',measurement:'读条被取消且下一次危险未产生；只清场上弹不算。',preserves:'首个白条窗口',loses:'第二次精准移球、角色专用截条'},
   weakness:'没有读条或部件免打断时无票可退；追杀后排距离过大时引雷也会断链。',beats:['记首个露出读条的castId；指定收球人而非全队充能，首大没到就交普通Q。','紫山有效蛊20才有原语：仅在可截窗最后48刻内排一次主角或紫山动作，核对其出手先于读条完成；只有一个来源可消费同一castId。','不可打断的柱是另一物件，切柱、记拆件完成tick；法术提前不等于拆掉柱。'],
   tracks:['T1','T2'],luxury:'R6三窍解队列备选；星宿可作站位替补，不再另灌一份能量。',evidence:'w1-b/results.json#medicine（凝神提前335刻未翻胜）；w1-e-benchmarks.md（读条与爆裂轴）；w1-e-pillar-window.json 对比拆柱，不是本双人组合试胜。',
   ratings:rating([0,2,-1,1,-2,2,0,-1],['无持续聚怪','优先主目标，截后排引导','不可断的硬壳只能磨','用一次早断换喘息','无读条桩空等技能','读条可截/部件须主动转靶','多路召唤会漏第二路','能量不吸弹'])},
 {id:'K3',name:'一剑裂壳',core:['bo_qing','hei_loulan'],tags:['BQ_FRACTURE','HL_BREACH'],form:'blade',stance:'B',dao:'gear_soul',alternateDao:null,pill:'battle_pierce',meridian:'sword',gear:'mingwang',
   minimum:'薄青确认定隙，黑楼兰敲裂壳再贴身；核心有效R4/蛊20、另一首本。穿透丹是可换药，不会帮你跳过专属破壳。',substitute:'黑楼兰未得可用楚度顶住提示再下刀；薄青未得用斩岳乙本体破定追击。武庸的牵不替代拆壳。',fallbackIds:['chu_du','lu_weiyin'],
   soloFallback:{plan:'斩岳乙贴近硬定目标，等破定刻再交Q。',measurement:'看定力先归零，再记目标真实开放窗内命中。',preserves:'近程破定及追击',loses:'特定裂壳触点和双人追打'},
   weakness:'群怪四散时大劈空摆；部件/煞火未解锁的壳不接受通用破定。',beats:['标记同一壳UID和一条定力条，不把盾值、定力、王专属免疫当作同物。','t0=原生壳破或定力破；薄青给72刻瞄点，若用黑楼兰蛊20的侧隙则限60刻，窗内落一劈，允许一次主角追打；只记录实际打在同目标开放窗的那一击。','目标无壳则按普通硬定解，免疫壳先完成专属机关；破壳后转场清票，不跨新壳保留。'],
   tracks:['T2','T1'],luxury:'九窍/铭刻提供容错而非额外永久斩杀；无尊者替代要求。',evidence:'w1-b/results.json#liveForms（F365斩岳甲/乙首破655/628均超时）；w1-d-summary.json（F280固定六组均御剑最快），不声称 V13 已是最快队。',
   ratings:rating([-2,-2,2,0,1,1,0,0],['后续挥空多','走到分散远端已过窗','壳开再吃乙重劈','无替死','长线有可破定窗口','只对可拆部件；不可跳专属解','一条壳止不住成片召唤','无专用吸弹'])},
 {id:'K4',name:'归元借命',core:['chu_du','chen_yi'],tags:['CD_ANCHOR','CY_LANTERN'],form:'blade',stance:'A',dao:'meridian_innate',alternateDao:null,pill:'battle_life',meridian:'body',gear:'mingwang',
   minimum:'楚度守住一次失守，陈衣树灯接人；有效R4/蛊20旗手加另一首本。蓝盾、白盾、还生三本账，不能把一口治疗多次兑现。',substitute:'无楚度用龙公挡第一发，无陈衣用陆畏因墙挡下一击；只承诺防线，不伪造复生。',fallbackIds:['long_gong','lu_weiyin'],
   soloFallback:{plan:'斩岳甲，贴身保护；能装时带还生，没药用格挡接白预警。',measurement:'比无格挡多活至下一次可操作输入。',preserves:'一次可操作的生存缝',loses:'队友自救/远程点灯'},
   weakness:'敌方不造致命窗、硬倒计时逼输出时，保命的占位就是成本。',beats:['展开树前识别下一次可预见致死；普通伤害不消费稀有保命。','t0=楚度本人留阵票生效（不是主角无敌），120刻不能攻击/治疗/获盾，记录结束后下次可行动刻及能否存活；不把一帧1HP记为成功。','同一lifeEpoch只能交一次保命来源；死亡后遗留灯、丹、守护留痕不得互相点燃，离开阵圈失去后续保护。'],
   tracks:['T3','T4'],luxury:'红莲可换楚度做单次回溯，但不能与楚度/还生在同一死亡事件叠发。',evidence:'w1-b/results.json#treePulse（蛊10蓝盾≠丹道白盾）；W1-A-GUARDIAN-AUDIT.md（楚度/红莲活得久也可能仅变超时）。',
   ratings:rating([-1,-2,1,2,-2,0,0,1],['守前排清群慢','队员分散出树','顶住提示后用斩岳甲削定；特殊壳仍须引炉怪','渡过一次致死等下一拍','无输出硬时限','不能任意打断，仅能扛险','只保解召人，不能自己阻止增援','本人擦弹积核再主动反吐；树只延命，不冒领返核'])},
 {id:'K5',name:'瘟鼎留痕',core:['bai_ningbing','lu_weiyin'],tags:['BN_FROST','LW_WALL'],form:'gu',stance:'B',dao:'alchemy_sage',alternateDao:null,pill:'battle_wind',meridian:'body',gear:'jiuyou',
   minimum:'白凝冰开路、陆畏因墙保站区，主角千蛊负责标记/引爆。双普通首本就能练走位，第一件核心R4/蛊20再追控场；不依赖九幽四件。',substitute:'没白凝冰可用陈衣维持近身，没陆则龙公护线；无弹纯桩本来不需要冰，可用陈衣树；只用兵形也能输出。',fallbackIds:['chen_yi','long_gong'],
   soloFallback:{plan:'千蛊乙，在同一首领留场；先挂再爆，敌人换相重挂。',measurement:'同一活体标记被消费的次数、离开毒圈后损失几拍。',preserves:'同一目标标记与结算',loses:'凝弹通路与墙内安全站位'},
   weakness:'短命小怪、强位移、强制换相清标或须秒拆的远端部件。白凝冰不是施毒者。',beats:['引怪或站位让目标留在主角毒场；看见在场标记targetId才准备爆，不按“队里有毒套”算覆盖。','t0=首次给目标上印，第二次爆只消费仍存留的该目标印；观察两个原生周期（标准频率480刻）与对手回血的先后。','对会脱壳换相的王给新世代清印；不转移完整旧层、不从毒巢衍生反复新印。'],
   tracks:['T2','T4'],luxury:'幽魂可替冰做群体收束；单王无杂/弹时它不是必要席位。',evidence:'w1-b/results.json#gear（同九幽四件，千蛊0次蚀骨但6次毒巢）；w1-b/results.json#synergies（霜未保证丹雷更多）。',
   ratings:rating([1,-1,0,0,2,-2,1,0],['近身群体可上印','远离毒圈损失覆盖','涂毒不自动破盾','待标记成型，开场脆','抗压留场，连续消费同一活体','换相/分柱清印使蒸发','能压同一回复者，不解无限增援','冻结帮助走位，不代反射'])},
 {id:'K6',name:'镜天还锋',core:['qihai_laozu','long_gong'],tags:['QH_RETURN','LG_INTERCEPT'],form:'sword',stance:'B',dao:'sect_court',alternateDao:'market_tycoon',pill:'battle_wind',meridian:'sword',gear:'qingming',
   minimum:'气海截危险弹、龙公替身接漏弹，御剑乙将回程瞄准原弹来线；旗手有效R4/蛊20、另一首本。宗道补漏/商道拾钱二选一。',substitute:'无气海用白凝冰开路，无龙公用陆墙挡线；只能过弹幕，不计反弹破核。',fallbackIds:['bai_ningbing','lu_weiyin'],
   soloFallback:{plan:'御剑乙侧移等回剑，自己闪过弹线；需要星核反吐时手动对准。',measurement:'记录擦弹到原核/反吐的真实签收，普通清弹不得计成功。',preserves:'闪线并造成一次有效回程',loses:'护道截弹返核/诱导'},
   weakness:'无弹无增援的单桩；反射禁用相，不能用己方弹或召唤触发循环。',beats:['标记将命中队伍的危险弹；只给一次处理权，先拦则不再计第二次擦弹。','t0=接触，120刻内核对返回弹是否到合格回收点或目标，有受击/核量变化才算；弹被截但未返不算。','王收回或换相丢票；若商道取代宗道，得到的是拾钱时序而非保留两套附身。'],
   tracks:['T3','T2'],luxury:'三窍只改善容错；幽魂吞弹可替龙公清路，但吞掉同一发会少一笔返核，绝不叠算。',evidence:'w1-d-summary.json 的 A/Boss 真身反吐6–31次含败；w1-b/results.json#galleries（乙回剑192刻 vs甲108）。',
   ratings:rating([0,1,-1,1,-2,0,0,2],['无签收目标时是普通回剑','射手有来源可返','硬壳不付弹','保住第一条险线','无弹单体令返核失业','视读条是否确有可返弹','无弹的召唤不构成资源','按险弹ID截后返核'])}
] as const
// G20 data guards: same source as W2-A to prevent divergent caps between a hero and a recipe.
import {kits as heroKits} from './w2-a-kits'
const N=256
const budgetAnchors=[10,88,167,346] as const
const costs=(rank:number)=>{
 const steps=GUARDIAN_RANKS.slice(1,rank+1)
 return {ordinaryBodiesIncludingFirst:1+steps.reduce((v,h)=>v+h.eliteCost.copies,0),traces:steps.reduce((v,h)=>v+h.eliteCost.traces,0)}
}
const gu20=Array.from({length:20},(_,i)=>natalGuStepCost(i)!).reduce((v,c)=>({...v,[c.tier]:v[c.tier]+c.amount}),{mortal:0,immortal:0,venerable:0})
function blankAccount(seed:number) {
 const a=createInitialState(seed)
 return {...a,grandTowerScale:600 as const,realmIndex:3,bestTowerWave:164,towerPeakWave:164,starGuardians:createStarGuardiansState(),immortalSeekTokens:346}
}
function newData(pair:readonly GuardianId[],n:number) {
 const hist=budgetAnchors.map(draws=>({draws,oneOrMore:0,both:0,firstCarrierRank4PlusPartner:0,firstCarrierR4Gu20PlusPartnerFromCallsOnly:0}))
 const config=[]
 for(let i=0;i<n;i++) {
  const s=blankAccount(i+1)
  for(const f of REGULAR_FACTIONS)Object.assign(s,setGuardianWishlist(s,f,pair.filter(g=>STAR_GUARDIAN_MAP[g].faction===f)))
  const rng=seededRandom((0x14a50b17^Math.imul(i+1,0x9e3779b1))>>>0)
  let paid=0
  for(const [j,t] of budgetAnchors.entries()) {
   while(paid<t){
    const batch=t-paid>=10?10:1
    const result=performStarCall(s,'standard',batch,rng);assert(result)
    Object.assign(s,result.nextState);paid+=batch
   }
   assert.equal(s.immortalSeekTokens,346-paid)
   const sg=s.starGuardians, near=pair.filter(id=>sg.owned[id]);if(near.length)hist[j].oneOrMore++
   if(near.length===2){
    hist[j].both++
    // Independent, disposable promotion/Gu probe: does this wallet really pay the first carrier,
    // without spending those bodies twice? Never feed this branch back to the draw trajectory.
    const x={...s},a=pair[0]
    while(x.starGuardians.owned[a]!.rank<4){const v=promoteGuardianRank(x,a);if(!v)break;Object.assign(x,v)}
    if(x.starGuardians.owned[a]!.rank>=4){hist[j].firstCarrierRank4PlusPartner++;const v=upgradeGuardianGu(x,a,20);if(v)Object.assign(x,v)
     if(x.starGuardians.owned[a]!.natalGuLevel>=20)hist[j].firstCarrierR4Gu20PlusPartnerFromCallsOnly++}
   }
  }
  if(i===0)config.push(...Object.values(s.starGuardians.wishlist).flat())
 }
 return {n,strategy:'只留本队两位的普通心愿，其余派愿单空；目标派以外仍正常出货，仅常驻，不等于全部直抽目标。',configured:config,
   model:'移用14G4固定4-14常规画像的日抽数中位锚，不是逐日自然产出；10/88/167/346分别代表首礼/D7/D14/D30的给定累计额度。R4购入不保证当世可施展。材料只计本组抽取（含实付十连潮），其它来源未计入，零到达非全游戏绝无可能。',hist}
}
const qName=(qid:string)=>questions.find(q=>q.id===qid)?.name
const srcHeroes=Object.fromEntries(heroKits.map(x=>[x.id,x]))
function nativeBaseline(k:typeof kits[number]){
 let s={...createInitialState(17),realmIndex:6,realmSubStage:1 as const,minorSubStage:1 as const,grandTowerScale:600 as const,bestTowerWave:364,towerPeakWave:364,unlockedSystems:REALMS[6].unlocksSystems,
   daoTiers:Object.fromEntries(DAO_IDS.map(id=>[id,6])),battlePillSlots:[k.pill,null] as [string,null],pills:{[k.pill]:2},starGuardians:createStarGuardiansState()}
 let sg=s.starGuardians
 for(const [j,id] of k.core.entries()){
   sg=grantGuardianCopy(sg,id).sg
   sg={...sg,owned:{...sg.owned,[id]:{...sg.owned[id]!,rank:j?0:4,natalGuLevel:j?0:20,apertureCount:0,engraveLevel:0}}}
 }
 sg={...sg,activeSquad:[...k.core]};s={...s,starGuardians:sg}
 const cuts=[]
 for(const floor of [364,365]) {
  const state={...s,bestTowerWave:floor-1,towerPeakWave:floor-1};assert(openInkFloor(state,floor))
  const q=makeHordeSetup(state,{form:k.form,stance:k.stance,auto:true,ecology:true,attachedDao:k.dao},floor),a=createArena(q)
  assert(q.starSquad?.members.length===2&&q.starSquad.members[0].guLevel===20&&q.starSquad.members[1].guLevel===0)
  let firstArt=null as number|null,firstBreak=null as number|null
  for(let i=0;i<ARENA_LIMIT&&a.status==='running';i++){stepArena(a,1);if(a.tally.casts&&!firstArt)firstArt=a.tick;if(a.tally.breaks&&!firstBreak)firstBreak=a.tick}
  cuts.push({floor,status:a.status,tick:a.tick,firstArt,firstBreak,hp:Number(a.player.hp.toFixed(4)),quote:q.budget?.targetDps,
    notes:'V13双人已持有夹具，前位R4蛊20，后位R0；指定兵形/甲乙/附身/药，通用木剑、无专套、无进阶经脉路径，测真实终局，不是候选效果。'})
 }
 return cuts
}
const final=kits.map(k=>{
 assert(k.core.every(id=>STAR_GUARDIAN_MAP[id].rarity==='elite'))
 assert(DAO_IDS.includes(k.dao)&&PILL_MAP[k.pill]?.battleOnly&&GREATER_MERIDIAN_ROUTES[k.meridian])
 const gates=k.core.map((id,i)=>{const h=srcHeroes[id];assert(h.primitive===k.tags[i]);return {id,primitive:h.primitive,label:h.label,base:h.early,g20:h.nodes.find(z=>z.key==='G20'),coreRule:h.core}})
 const raw=newData(k.core,N)
 const denom=raw.hist.find(x=>x.draws===167)!
 const branch={...commonGate,carrier:k.core[0],partner:k.core[1],fullSignature:'如需两枚角色G20原语同时兑现，两人均R4蛊20；任一缺失只标基础/半成型；三窍仅R6，非七转。'}
 const fullSource=([k.core[0],k.core[1]] as const).map(id=>({id,rank:4,gu:20,aperture:0,engrave:0}))
 const rows=k.ratings
 assert(questions.every(q=>!!rows[q.id]?.why)&&Object.values(rows).some(v=>v.score===2)&&Object.values(rows).some(v=>v.score===-2))
 return {...k,formId:inkForms[k.form],champions:k.core.map(id=>({id,name:STAR_GUARDIAN_MAP[id].name,role:STAR_GUARDIAN_MAP[id].role})),gate:branch,coreRequiredForFullSignature:[...k.core],
   signatureThreshold:fullSource,abilitySpecs:gates,borrow:trial,routeName:GREATER_MERIDIAN_ROUTES[k.meridian].name,pillName:PILL_MAP[k.pill].name,minimum:k.minimum+' 此为主手缩配；真双原语需两人均有效蛊20。',
   cost:{regularBudgetQuantileAnchors:raw,carrierR4:{...costs(4),oneBodyForPartner:1,gu20},twoG20:{bodies:costs(4).ordinaryBodiesIncludingFirst*2,tracesPerGuardian:costs(4).traces,guMortal:gu20.mortal*2,guImmortal:gu20.immortal*2},threeAperture:{...costs(6),mat:3*APERTURE_CRAFT_COST,notes:'一人可另走3张已有选择卷；不可同时抵两人。'},day14PairReceipt:denom.both+'/'+N,
    firstCrossing50:raw.hist.find(v=>v.both>=N/2)?.draws??null,matureDayUpperBound:null},v13:nativeBaseline(k)}
})
const audit=Object.fromEntries(questions.map(q=>{
 const eligible=final.filter(k=>k.ratings[q.id].score>=1);assert(eligible.length>=2,'single-kit '+q.id)
 for(const g of Object.keys(STAR_GUARDIAN_MAP))assert(eligible.some(k=>!k.core.some(x=>x===g)),'single-owner '+q.id+' '+g)
 return [q.id,{name:qName(q.id),positive:eligible.map(k=>k.id),twoOrMoreDisjointCore:eligible.some((a,i)=>eligible.slice(i+1).some(b=>!a.core.some(v=>b.core.some(w=>w===v))))}]
}))
assert(new Set(final.map(k=>k.formId)).size===5)
assert(new Set(final.flatMap(k=>[k.dao,...(k.alternateDao?[k.alternateDao]:[])])).size===7)
assert(new Set(final.flatMap(k=>k.core)).size===12)
console.log(JSON.stringify({schema:'14G5/W2-B/2',source:'14891402409462bacffde61cc5507634e59dd128',upstream:'d2314518422fb958b5a606eda9936bc9508a5b9f',hz:ARENA_HZ,
  ratingDefinition:'候选适配等级-2克星/-1吃亏/0中性/+1可解/+2专长；不是V13胜率或V15实装证明。所有试演不入经济账。',questions,kits:final,audit},null,2))
