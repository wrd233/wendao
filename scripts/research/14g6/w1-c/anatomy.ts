import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { ITEM_RESOURCES, getItemIdentity } from '../../../../src/engine/itemCatalog'
import { herbs, runProbes } from './probes'
import { judgments } from './judgments'
const BASE='14891402409462bacffde61cc5507634e59dd128', G4='d2314518422fb958b5a606eda9936bc9508a5b9f', G3='01baad0bd137049e746b111cd912eb5243067d86'
const show=(sha:string,path:string)=>JSON.parse(execFileSync('git',['show',sha+':'+path],{encoding:'utf8',maxBuffer:12*1024*1024}))
const g4=show(G4,'docs/design/14g4/w2-a/matrix.json'), g3=show(G3,'docs/design/14g3/data/w1-e-lifecycle.json'), red=show(G4,'docs/design/14g4/w2-b/summary.json')
assert.equal(g4.baseline,BASE);assert.equal(g3.sourceCommit,BASE);assert.equal(red.baseline,BASE)
const probes=runProbes()
const e='engine/', sg=e+'starGuardians/engine', prog=e+'progressionEngine', legacy=e+'natalCraft/growth/legacyRules', raid=e+'worldBossMetaEngine'
const refs:Record<string,string[][]>={
 cash:[[e+'resourceDisclosure','function materialRates']],qi:[[prog,'function settleCultivation']],spirit:[[prog,'function spiritRecovery']],temper:[[prog,'function temperBody']],
 forge:[[legacy,'function upgradeNatalWeapon']],reforge:[[legacy,'function reforgeCost']],call:[[sg,'function performStarCall'],[e+'gachaEngine','function drawTreasurePool']],
 raid:[[raid,'function settleWorldBossBattlePatch'],[raid,'function buyWorldBossShopItemPatch']],herb:[['data/pills','const CRAFTABLE_PILLS'],[e+'gatheringEngine','function gatheringView']],
 dew:[[prog,'const DEW_SECONDS']],dust:[[e+'sinkEngine','function buySinkLevels']],faith:[[e+'sectEngine','function infuseDisciple']],fruit:[[e+'prestigeEngine','function rerollDestinyChoices']],
 law:[[e+'lawEngine','function learnLaw']],ascend:[[e+'ascensionEngine','function buyImmortalTalent']],talent:[[e+'talentEngine','function unlockTalent']],deduce:[[prog,'function myriadDeduce']],
 oldShards:[[e+'gachaEngine','function exchangeHeavenShards']],synth:[['data/curios','const SYNTHESIS_RECIPES']],travel:[[e+'cloneEngine','function exchangeTravelMemoirs']],
 gu:[[sg,'function upgradeGuardianGu']],aperture:[[sg,'function craftGuardianAperture']],engrave:[[sg,'function engraveGuardian'],[sg,'function resetGuardianEngrave']],
 newShards:[[sg,'function exchangeGuardianWithShards']],rank:[[sg,'function promoteGuardianRank']],long:[[e+'offlineEngine','function redeemLongevityChests']],
 ghost:[[e+'gatheringEngine','function resolveGathering'],[e+'ghostMarketEngine','function resolveGhost']],poker:[[e+'marketDao/pokerV3Shop','function shopAction'],[e+'marketDao/worldBridge','function buildMarketDaoSyncPayload']],
 td:[[e+'caveDao/campaignRecord','const firstMap'],[e+'caveDao/worldBridge','function buildCaveDaoSyncPayload']],
 rts:[['data/sect','function rtsVeinIncome'],[e+'sectRtsBridge','const SECT_RTS_FIRST_CLEAR']],
 alchemy:[[e+'alchemyEngine','function hasIngredients'],[e+'alchemyEngine','function canAutoWarm']],
 cave:[[e+'caveGrid','function evaluateCaveGrid'],[e+'caveBlueprint','function planCaveRestoration']],
 sword:[[e+'swordDeck/trials','function createTrial'],[e+'swordDeck/battle','function stepBattle'],[e+'swordDaoEngine','function swordDeckPermanentBonuses']],
 star:[[sg,'function buildStarBattleSquad'],[sg,'function completeStarChessStage'],['components/panels/star/StarReflectionHall.tsx','onClick={() => state.completeStarChessStage'],['store/worldStore','completeStarChessStageEngine(get(), stage)']]
}
function loc([name,symbol]:string[]) {const path='src/'+name+(/\.tsx?$/.test(name)?'':'.ts');const lines=fs.readFileSync(path,'utf8').split('\n');const line=lines.findIndex(s=>s.includes(symbol))+1;assert.ok(line>0,path+':'+symbol);return path+':'+line+' ('+symbol+')'}
const catalogId:Record<string,string>={tokens:'immortalSeekTokens',deduction:'deductionPoints',reforge:'reforgeStones',body:'bodyTemperExp',longevity:'longevityChests'}
const ledger:Record<string,string>={tokens:'immortalSeekTokens',crystals:'worldBoss.crystals',bossTickets:'worldBoss.tickets',reforge:'reforgeStones',faith:'sect.faith',deduction:'deductionPoints',heavenShards:'gacha.heavenShards',memoirs:'clones.memoirs',fragments:'clones.fragments',longevity:'longevityChests[原桶]',body:'bodyTemperExp',ghostCurrency:'无独立钱包：原付款科目／交游凭证／关系独立',pokerCurrency:'V3Session.silver（局内；不是主线余额）',
 ...Object.fromEntries(Object.entries(herbs).map(([id,k])=>[id,'herbs.'+k])),
 ...Object.fromEntries(['guMortal','guImmortal','guVenerable','aperture','sandCyan','sandViolet','starShards','factionTickets','starJade','apertureScrolls','traces'].map(k=>[k,'starGuardians.materials.'+({aperture:'apertureMat',apertureScrolls:'apertureSelectScrolls',traces:'traces[阵营]'}[k]??k)]))}
const score=(s:string)=>{assert.match(s,/^[1-4]{4}$/); const [flow,cost,feedback,labor]=s.split('').map(Number);return {flow,cost,feedback,labor};}
const rated=judgments.split('\n').map(s=>s.split('|'));assert.equal(rated.length,40);assert.equal(new Set(rated.map(x=>x[0])).size,40)
const resources=rated.map(([id,s,scope,reason,protect,group])=>{
 const r=g4.rows.find((x:{id:string})=>x.id===id);assert.ok(r,id)
 const hl=herbs[id as keyof typeof herbs],cid=catalogId[id]??id
 const identity=hl?getItemIdentity('herb',hl):Object.hasOwn(ITEM_RESOURCES,cid)?getItemIdentity('resource',cid):null
 return {id,name:r.name,scope,ledger:ledger[id]??id,...score(s),source:r.source,sink:r.sink,reason,protect,
  sourceTags:identity?.sources??[],useTags:identity?.uses??[],catalogId:identity?identity.kind+':'+identity.id:null,
  evidence:refs[group].map(loc),baselineStageStatus:Object.fromEntries(r.cells.map((c:{stage:string,availability:string})=>[c.stage,c.availability]))}
})
assert.equal(new Set(resources.map(r=>r.id)).size,g4.rows.length)
const gamesText=[
 ['towerDefense','塔防','4433','选择塔位与守哪一路的布置是真玩法；交已过章节的领赏不是。','以章选局，不要求重清旧图。','守台星图、25图三种难度记录、领过的里程碑与已有图纸分别保。','td'],
 ['cards','牌局','4423','买卖、注码、构筑有独立乐趣；长局结束才回流，用不了三分钟的玩家不该错过底薪。','在周闲时约一局；离桌留封签。','保每个牌匣的注码与已领奖；局内银不兑石，未赢不得补发。','poker'],
 ['rts','宗门大战','4434','兵种地形能教人以弱胜强；旧十脉满额后，再打六地不是六份每日租。','保首占和战报；常规征收默认合报、满产不催。','逐脉已占、本人战绩、首胜礼不重算，新增六图的首通作品还在。','rts'],
 ['alchemy','炼丹','4334','救火或赌金窗值得亲手做；第十炉同丹再催压炉，则是把手艺变值班。','熟方委托、锁定主药下限；新方与试火永远可亲手。','丹方原材料、真实成品、丹炉在制及药田活株逐一保留。','alchemy'],
 ['cave','洞府','4433','挪一眼灵泉改变地貌与邻地收益，是空间策略；转世按老图抄二十五格没有新决策。','默认留熟阵图，改变一格即时看受益的药田。','阵图不是已付建筑；先核现世费用，保灵田位置、生长与未采。','cave'],
 ['swordDeck','剑匣','4432','反事实中放任过合则败、按牌意可胜；把有选择的独门手艺保下来。','保五试与自选剑冢；通过一次的教学不列当日清单。','保五试、镇冢高水位与逐器收藏；不把离局当新胜。','sword'],
 ['starBattle','星战／星穹棋局','4424','护道搭配能进实战；棋局此入口却只检有队员与序号，并不校验破阵。','将这六次一次性领物移出必押的配阵检验；重新有可败阻力前称观阵，编队和试影不删。','已破序号与领过的令、精粹永久认账，不叫老玩家再领六份。','star']
]
const games=gamesText.map(([id,name,s,reason,recommendation,protect,group])=>({id,name,...score(s),reason,recommendation,protect,evidence:refs[group].map(loc)}))
const catalog=resources.filter(x=>x.catalogId),pairRows=[] as {a:string,b:string,sources:string[],uses:string[]}[]
for(let i=0;i<catalog.length;i++) for(let j=i+1;j<catalog.length;j++){
 const a=catalog[i], b=catalog[j],sources=a.sourceTags.filter(x=>b.sourceTags.includes(x)),uses=a.useTags.filter(x=>b.useTags.includes(x));if(sources.length||uses.length)pairRows.push({a:a.id,b:b.id,sources,uses})}
const highCostLowEcho=(x:{cost:number,feedback:number})=>x.cost>=3&&x.feedback<=2
const summary={totalResources:resources.length,totalGames:games.length,catalogMeasured:catalog.length,catalogPairs:catalog.length*(catalog.length-1)/2,
 sharedSourceTagPairs:pairRows.filter(x=>x.sources.length).length,sharedUseTagPairs:pairRows.filter(x=>x.uses.length).length,
 sharedBothPairs:pairRows.filter(x=>x.sources.length&&x.uses.length).length,highCostLowEcho:resources.filter(highCostLowEcho).map(x=>x.id),gamesHighCostLowEcho:games.filter(highCostLowEcho).map(x=>x.id),
 lifecycleSealsFromReference:g3.gateRows.map((x:{life:number,boss:string,seals:number})=>({life:x.life,boss:x.boss,seals:x.seals})),
 inheritedWarnings:red.findings.filter((r:{id:string})=>['B01','B06','B11','B13','B15'].includes(r.id)).map((r:{id:string,title:string})=>({id:r.id,title:r.title})),
 globalTagsMissing:resources.filter(r=>!r.catalogId).map(r=>r.id)}
assert.equal(catalog.length,25);assert.equal(games.length,7);assert.ok(summary.inheritedWarnings.length>=5)
const out={schema:'14g6.anatomy.v1',baseline:BASE,g4:G4,g3:G3,methods:{scores:'设计裁量 1..4，绝非留存/点击实测',sourceTags:'生产物品目录的显式标签，不是整个经济网；未登记的15项不进入分母',sourceAndSink:'14G4 固定矩阵扼要事实原列；本轮不重算价格或存量'},summary,resources,games,probes,catalogPairWitnesses:pairRows}
if(process.argv.includes('--folio')){
 console.log('# 四十项科目与七种玩法逐项复查\n\n顺序为 **不可替代性 / 理解成本 / 主线反馈清晰度 / 重复劳动风险**，1 低、4 高。条目提到的持有权不等于可以消费。分值是设计判断，不是玩家点击测量。位置链接落在冻结基线。\n')
 console.log('|科目 · 原账|四维|获得／用途（14G4 已核）|玩家要做的决定|压薄展示仍须保留什么|\n|---|---|---|---|---|')
 for(const r of resources) console.log('|'+r.name+' · `'+r.ledger+'`|'+[r.flow,r.cost,r.feedback,r.labor].join('/')+'|'+r.source+' → '+r.sink+'|'+r.reason+'|'+r.protect+'|')
 console.log('\n|玩法|四维|真正值得做什么|可以免掉什么|保护旧权益|\n|---|---|---|---|---|')
 for(const g of games)console.log('|'+[g.name,[g.flow,g.cost,g.feedback,g.labor].join('/'),g.reason,g.recommendation,g.protect].join('|')+'|')
} else console.log(JSON.stringify(out,null,2))
