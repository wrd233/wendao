import assert from 'node:assert/strict'
import { createGrandInitialState, serializeSave, parseSave } from '../../../../src/engine/saveEngine'
import { readStarGuardians, carryStarGuardiansAcrossLife } from '../../../../src/engine/starGuardians/engine'
import { readWorldBossState, sweepWorldBossPatch } from '../../../../src/engine/worldBossMetaEngine'
import { WORLD_BOSS_SPECS, WORLD_BOSS_BAR_MILESTONES } from '../../../../src/data/playerLoopContract'
import { ITEM_RESOURCES } from '../../../../src/engine/itemCatalog'
import { PILL_MAP } from '../../../../src/data/pills'
import { REGULAR_FACTIONS } from '../../../../src/data/starGuardians'
import { REALMS } from '../../../../src/data/realms'
import { hasIngredients } from '../../../../src/engine/alchemyEngine'
import { createTrial } from '../../../../src/engine/swordDeck/trials'
import { stepBattle } from '../../../../src/engine/swordDeck/battle'
import { PUZZLES } from '../../../../src/data/swordDeck/puzzles'
import type { GameState } from '../../../../src/types/game'
const clock = 1767571200000
const boss=WORLD_BOSS_SPECS[0].id
const parsed=(s:string)=>{try{return JSON.parse(s)}catch{return null}}
const isObj=(x:unknown)=>typeof x==='object'&&x!==null&&!Array.isArray(x)
const good=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER
const natural=(v:unknown):boolean=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0
// Fraction tolerances are explicit. Unexpected fractions in count-like relics are retained, not rounded or spent.
const continuous=new Set(['qi','spirit','spiritStones','faith','body'])
const cleanField=(id:string,v:unknown)=>{
 if(id==='traces')return isObj(v)&&Object.keys(v).length===REGULAR_FACTIONS.length&&REGULAR_FACTIONS.every(k=>Object.hasOwn(v,k)&&natural(v[k]))
 if(id==='longevity')return isObj(v)&&Object.entries(v).every(([k,n])=>/^(0|[1-9][0-9]*)$/.test(k)&&Number(k)<REALMS.length&&natural(n))
 return continuous.has(id)?good(v):natural(v)
}
type Row={id:string,ledger?:string,kind:string,retained:string,scope?:string}
function readOnlyCard(row:Row, raw:Record<string,unknown>,aux:{marketBook:string,swordBook:string}){
 const p=row.ledger??row.id
 if(row.id==='pokerCurrency')return {key:row.id,kind:'localArchive',value:aux.marketBook,globalSpendable:false}
 if(row.id==='ghostCurrency')return {key:row.id,kind:'noWallet',globalSpendable:false}
 if(row.kind==='game')return {key:row.id,kind:'keepSourceOnly',globalSpendable:false}
 const parts=p.split('[')[0].split('.'); let v:unknown=raw
 for(const k of parts){if(!isObj(v))return {key:row.id,kind:'notRecorded',globalSpendable:false};v=v[k]}
 if(v===undefined)return {key:row.id,kind:'notRecorded',globalSpendable:false}
 if(!cleanField(row.id,v))return {key:row.id,kind:'quarantined',observed:v,globalSpendable:false}
 return {key:row.id,kind:'sameUnitDisplayOnly',value:v,globalSpendable:false}
}
// Experimental projection: it owns no currencies, issues no new grants, and has no persistence/API wiring.
function index(rows:Row[], raw:string, books:{marketBook:string,swordBook:string}) {
 const v=parsed(raw)
 if(isObj(v)&&v.schemaVersion===20&&parseSave(raw,clock))return {state:'legacyReadOnly',raw,books,overlay:null} as const
 if(!isObj(v)||v.schemaVersion!==21||!parseSave(raw,clock))return {state:'isolated',raw,books,overlay:null} as const
 return {state:'readOnly',raw,books,overlay:rows.map(r=>readOnlyCard(r,v,books))} as const
}
type Proof='realSwordWin'|'realSwordLoss'|'oldChessMarker'|'verifiedFirstTower'|'unknownLegacy'
const eligibility=(claim:Proof,spent:readonly string[],historical:string,receipt:string)=>{
 const key=historical+':'+receipt
 if(claim!=='realSwordWin'&&claim!=='verifiedFirstTower')return {accepted:false,spent}
 if(spent.includes(key))return {accepted:false,spent}
 return {accepted:true,spent:[...spent,key]}
}
function authorizeDormantSweeps(s:GameState, opt:{enabled:boolean,target:string,reserve:number,max:number}) {
 const receipts:number[]=[]; let next=s
 if(opt.enabled!==true||opt.target!==boss||!natural(opt.reserve)||!natural(opt.max))return {next,receipts}
 for(let i=0;i<opt.max;i++){
   const current=readWorldBossState(next,clock)
   if(!current.records[boss]?.bestBarsBroken||current.tickets<=opt.reserve)break
   const patch=sweepWorldBossPatch(next,boss,clock);if(!patch?.worldBoss)break
   receipts.push(patch.worldBoss.crystals-current.crystals);next={...next,...patch}
 }
 return {next,receipts}
}
export function verifyProtection(rows:Row[]){
 const plain=createGrandInitialState(clock),g=readStarGuardians(plain),b=readWorldBossState(plain,clock)
 const sg={...g,chessCleared:6,pity:{...g.pity,standardPity:9,factionPity:7,venerablePity:3,totalCalls:160},materials:{...g.materials,starShards:13,
   apertureMat:29,apertureSelectScrolls:1,guMortal:113,guImmortal:7,guVenerable:3,sandCyan:31,sandViolet:17,traces:{court:11,shadow:7,domains:5,rogue:3}}}
 let s:GameState={...plain,realmIndex:3,bestTowerWave:115,spiritStones:12345,spirit:100,immortalSeekTokens:9,
   herbs:{...plain.herbs,green_spirit_grass:2,crimson_ginseng:0,snowbell:5,jade_dew_orchid:3,ancient_star_lotus:1},
   gacha:{...plain.gacha,heavenShards:7},starGuardians:sg,worldBoss:{...b,tickets:2,crystals:17,
   records:{[boss]:{bestBarsBroken:8,totalRaids:1,everSlain:false,lifeSlain:false,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=8)}}}}
 const production=serializeSave(s,clock),decoded=parseSave(production,clock);assert.ok(decoded)
 assert.equal(ITEM_RESOURCES.immortalSeekTokens.read(decoded),9);assert.equal(ITEM_RESOURCES.heavenShards.read(decoded),7)
 assert.equal(readStarGuardians(decoded).materials.starShards,13)
 const books={marketBook:'{"version":1,"fixtureOnly":"差一手未完局；银两另存"}',swordBook:'{"fixtureOnly":"旧世剑匣手记"}'}
 const previous=structuredClone(books), known=index(rows,production,books);assert.ok(known.overlay)
 assert.equal(known.raw,production);assert.deepEqual(index(rows,known.raw,books),known);assert.deepEqual(previous,known.books)
 const rights=(id:string)=>known.overlay.find(x=>x.key===id)
 assert.deepEqual(rights('traces')?.value,sg.materials.traces);assert.equal(rights('pokerCurrency')?.globalSpendable,false)
 assert.equal(rights('heavenShards')?.value,7);assert.equal(rights('starShards')?.value,13)
 assert.equal(rights('grass')?.value,2);assert.equal(rights('ginseng')?.value,0)
 assert.ok(hasIngredients(PILL_MAP.qi_gathering_pill,decoded.herbs));assert.equal(hasIngredients(PILL_MAP.qi_gathering_pill,{crimson_ginseng:2}),false)
 const nextLife=carryStarGuardiansAcrossLife(decoded);assert.equal(nextLife.chessCleared,6);assert.equal(nextLife.materials.apertureSelectScrolls,1);assert.deepEqual(nextLife.pity,sg.pity)
 const rawObj=JSON.parse(production)
 const v20Raw=JSON.stringify({...rawObj,schemaVersion:20}); const v20=index(rows,v20Raw,books);assert.equal(v20.state,'legacyReadOnly');assert.equal(v20.raw,v20Raw);assert.equal(v20.overlay,null)
 const badHistory=JSON.stringify({...rawObj,worldBoss:{...rawObj.worldBoss,records:{[boss]:{...rawObj.worldBoss.records[boss],claimedBarMilestones:[]}}}})
 assert.equal(parseSave(badHistory,clock),null);assert.equal(index(rows,badHistory,books).state,'isolated')
 const rawUnknown=JSON.stringify({...rawObj,futureRune:{owner:'demo',count:37},starCoreShards:'37?'}),q=index(rows,rawUnknown,books)
 assert.ok(q.state==='isolated'||q.overlay?.find(r=>r.key==='starCoreShards')?.kind==='quarantined');assert.equal(q.raw,rawUnknown)
 const odd=readOnlyCard(rows.find(x=>x.id==='starCoreShards')!,{starCoreShards:'37?'},books);assert.equal(odd.kind,'quarantined')
 const discrete=rows.find(r=>r.id==='tokens')!, continuousQi=rows.find(r=>r.id==='qi')!
 const invalidCounts=[0.5,1.5,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'2',{a:2}]
 for(const n of invalidCounts)assert.equal(readOnlyCard(discrete,{immortalSeekTokens:n},books).kind,'quarantined')
 assert.equal(readOnlyCard(continuousQi,{qi:1.5},books).value,1.5)
 assert.equal(readOnlyCard(rows.find(r=>r.id==='spirit')!,{spirit:2.375},books).value,2.375)
 const halfRaw=JSON.stringify({...rawObj,immortalSeekTokens:1.5});const h=index(rows,halfRaw,books);assert.equal(h.raw,halfRaw);assert.ok(h.state==='isolated'||h.overlay?.find(r=>r.key==='tokens')?.kind==='quarantined')
 const foreignTrace={...rawObj,starGuardians:{...rawObj.starGuardians,materials:{...rawObj.starGuardians.materials,traces:{...sg.materials.traces,newFaction:2}}}}; const foreignRaw=JSON.stringify(foreignTrace);let foreign=index(rows,foreignRaw,books);assert.equal(foreign.raw,foreignRaw);assert.ok(foreign.state==='isolated'||foreign.overlay?.find(r=>r.key==='traces')?.kind==='quarantined')
 const missing={...rawObj};delete missing.starDust
 const incomplete=index(rows,JSON.stringify(missing),books);assert.ok(incomplete.overlay);assert.equal(incomplete.overlay.find(r=>r.key==='starDust')?.kind,'notRecorded')
 for(const bad of ['{broken',JSON.stringify({...rawObj,schemaVersion:99})]){const result=index(rows,bad,books);assert.equal(result.state,'isolated');assert.equal(result.raw,bad)}
 const tests=PUZZLES.map(p=>{let b=createTrial(p.id);for(const token of p.solution)b=stepBattle(b,token==='end'||token==='switch'?{type:token}:{type:'play',uid:b.hand.find(c=>c.id===token)?.uid??-1})
   assert.equal(b.result,'won');return b.result})
 const one=eligibility(tests.every(v=>v==='won')?'realSwordWin':'realSwordLoss',[],'本档永久','五试已证')
 assert.ok(one.accepted);assert.equal(eligibility('realSwordWin',one.spent,'本档永久','五试已证').accepted,false)
 for(const p of ['oldChessMarker','unknownLegacy','realSwordLoss'] as const)assert.equal(eligibility(p,[],'本档永久','候选').accepted,false)
 assert.equal(authorizeDormantSweeps(s,{enabled:false,target:boss,reserve:0,max:2}).next,s)
 assert.equal(authorizeDormantSweeps(s,{enabled:true,target:'另一个未授权首领',reserve:0,max:2}).next,s)
 const zero={...s,worldBoss:{...s.worldBoss!,records:{}}};assert.equal(authorizeDormantSweeps(zero,{enabled:true,target:boss,reserve:0,max:2}).next,zero)
 const invalidBudgets=[0.5,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]
 for(const n of invalidBudgets){ for(const o of [{reserve:n,max:2},{reserve:0,max:n}]){const response=authorizeDormantSweeps(s,{enabled:true,target:boss,...o});assert.equal(response.next,s);assert.equal(response.receipts.length,0)}}
 const cap=authorizeDormantSweeps(s,{enabled:true,target:boss,reserve:1,max:2});assert.equal(cap.receipts.length,1);assert.equal(cap.next.worldBoss?.tickets,1)
 const safe=authorizeDormantSweeps(cap.next,{enabled:true,target:boss,reserve:1,max:2});assert.equal(safe.next,cap.next)
 assert.equal(cap.next.worldBoss?.records[boss]?.lifeSlain,false);assert.equal(cap.next.worldBoss?.records[boss]?.everSlain,false)
 const all=authorizeDormantSweeps(s,{enabled:true,target:boss,reserve:0,max:2});assert.deepEqual(all.receipts,[2,2]);assert.equal(all.next.worldBoss?.tickets,0)
 const latest=serializeSave(cap.next,clock), latestView=index(rows,latest,books);assert.ok(latestView.overlay);assert.equal(latestView.raw,latest);assert.notEqual(latestView.raw,production);assert.equal(parseSave(latestView.raw,clock)?.worldBoss?.tickets,1)
 const again=serializeSave(decoded,clock),againParsed=parseSave(again,clock);assert.ok(againParsed)
 assert.deepEqual(readStarGuardians(againParsed).materials,sg.materials);assert.deepEqual(againParsed.herbs,decoded.herbs)
 return {scope:'合法 V21 合成盘：先过生产编解码，再做只读投影；未知/损坏包另测。辅助书册为不透明字节哨兵，未声称完整重放原局。',clock,v21ProductionCodecAccepted:true,validSyntheticV20RetainedReadOnly:true,inconsistentBarMilestonesRefused:true,
   sameInputByteStable:true,rawBytesAfterDroppingOverlay:Buffer.byteLength(production),pristineByteForByteUndo:true,auxiliaryBookBytesUnchanged:true,
   nativeTokenInvariant:9,nativeShardsRemainSeparate:[7,13],factionsKept:sg.materials.traces,
   pityCarried:nextLife.pity,unknownTopLevelRetained:true,fractionalQiSpiritPreserved:[1.5,2.375],rejectedDiscreteValues:invalidCounts.length,unrecognizedFactionIsolated:true,wrongLeafQuarantined:true,missingNotZero:true,badJsonAndFutureSchemaIsolated:true,
   rejectUnknownLegacyAndChessAsVictory:true,realSwordTrialPositive:tests.length,duplicateLifetimeReceiptRejected:true,
   automatedSweep:{malformedReserveMaxNoSpendCases:invalidBudgets.length*2,offNoSpend:true,otherBossNoSpend:true,withoutHistoryNoSpend:true,reserve:1,spent:cap.receipts.length,
       cash:cap.receipts,remaining:cap.next.worldBoss?.tickets,sweepDoesNotCreateFirstKill:true,repeatedAtReservePaysZero:true,approvedTwoOriginalReceipts:all.receipts,rollbackAfterActualSpendKeepsLatestBalance:true}}
}
