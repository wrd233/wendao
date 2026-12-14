// 现版内存探针。使用真实入口及编解码，不接触磁盘档与用户存储。
import {readProject} from './read-project.mjs'
import {ok,equal,deepEqual} from 'node:assert/strict'
await readProject(async get=>{
 const {createInitialState,serializeSave,parseSave}=await get('engine/saveEngine')
 const {phantomStage}=await get('engine/phantomEngine')
 const {canInheritRelic}=await get('engine/prestigeEngine')
 const {holdsTrueRelic}=await get('engine/equipmentCollection')
 const {equipRelicSlot}=await get('engine/gearSetEngine')
 const {sectGiftCandidates}=await get('engine/sectTeachingEngine')
 const {grantTreasure}=await get('engine/gachaEngine')
 const {completeAscension,validEpochInheritance,returnToMortalRealm}=await get('engine/ascensionEngine')
 const {ASCENSION_RITE}=await get('data/ascension')
 const {RELIC_MAP}=await get('data/relicsAndTechniques')
 const {useGameStore:game}=await get('store/useGameStore')
 const now=1700000000000,base=createInitialState(now),id='relic_cloud_sword'
 const choice={kind:'relic',id}, {slot,name,rarity}=RELIC_MAP[id]
 const student={id:1,name:'问叶',rank:6,root:'wood',trait:'steady_hand',job:'guard',progressSec:0,tier:'inner'}
 const seed={...base,realmIndex:10,realmSubStage:2,daoTiers:{sect_court:2},everDaoTiers:{sect_court:2},
   sect:{...base.sect,name:'问泉',disciples:[student],serial:1}, daoEvidence:{...base.daoEvidence,sectTournamentWon:true},
   ownedRelics:[...base.ownedRelics,id],historicalRelics:[...base.historicalRelics,id],phantomRelicIds:[id],
   inheritedRelicIds:[id],epochInheritance:choice, relicInscriptions:{[id]:{id:'reflux_etch',tierId:'silver'}},
   sectTeaching:{1:{art:{techniqueId:'tech_qingyun_sword',score:1},practiceSec:300,supply:{kind:'pill',id:'battle_fury'}}},
   pills:{battle_fury:1}}
 ok(!base.ownedRelics.includes(id))
 const load=s=>parseSave(serializeSave(s,now),now)
 const start=load({...seed,...equipRelicSlot(seed,slot,id)})
 ok(start.equippedRelics.includes(id))
 function inspect(s){
   const entry=s.sectTeaching[1]
   return {n:s.ownedRelics.filter(item=>item===id).length,stage:s.ownedRelics.includes(id)?phantomStage(s,id):null,
    trueRelic:holdsTrueRelic(s,id),giftable:sectGiftCandidates(s).includes(id),packable:canInheritRelic(s,id),
    ascendable:!!validEpochInheritance(s,choice),canWear:!!equipRelicSlot(s,slot,id),isWorn:s.equippedRelics.includes(id),
    isPacked:s.inheritedRelicIds.includes(id),isChosen:s.epochInheritance?.id===id,
    isEntrusted:entry?.relicId===id,disciple:s.sect.disciples.length,lesson:entry?.art?.techniqueId??null,
    provision:entry?.supply?.id??null,history:s.historicalRelics.includes(id),star:s.relicStars[id]??null,
    life:s.reincarnationCount+1,era:s.ascensionCount,entries:s.reincarnationChronicle.length}
 }
 const results={id,name,slot,rarity,bytes:Buffer.byteLength(serializeSave(base,now)),start:inspect(start)}
 game.setState({...start,saveNow:()=>{}})
 ok(game.getState().setSectLesson(1,choice))
 const gifted=load(game.getState())
 results.gifted=inspect(gifted)
 ok(game.getState().setSectLesson(1,{kind:'relic',id:null}))
 results.recalled=inspect(load(game.getState()))
 const {result,nextState}=grantTreasure(gifted,{kind:'relic',itemId:id,rarity})
 results.grant=result
 const broken=load({...gifted,...nextState})
 results.received=inspect(broken)
 const trial={strike:ASCENSION_RITE.lightning.length,hp:1,insight:0,inheritance:null}
 for(const won of [true,false]){
   const state={...broken,ascensionTrial:trial,daoEvidence:{...broken.daoEvidence,sectTournamentWon:won}}
   const upper=completeAscension(state,trial,base)
   const back=returnToMortalRealm(load(upper),base)
   results[won?'sectKept':'sectLeft']={upper:inspect(load(upper)),back:inspect(load(back))}
 }
 const old={...base,realmIndex:7,schemaVersion:20,daoTiers:{gear_soul:3,sect_court:3},awakenedSingularities:['gear_soul']}
 const oldRead=s=>parseSave(JSON.stringify(s),now)
 const converted=oldRead(old)
 const conflict={...gifted,inheritedRelicIds:[id]}
 results.versions={futureRead:!!oldRead({...base,schemaVersion:22}),privileges:converted.legacyV20Privileges,tiers:converted.daoTiers,
   retried:!!load(converted),conflictAccepted:!!load(conflict),
   extraFieldsOn20:!!oldRead({...conflict,schemaVersion:20}),reloadedAs21:!!load(oldRead({...conflict,schemaVersion:20}))}
 equal(results.start.stage,4)
 equal(results.start.trueRelic,false)
 equal(results.start.giftable,true)
 equal(results.received.canWear,false)
 equal(results.received.trueRelic,true)
 equal(results.recalled.canWear,true)
 deepEqual([results.sectKept.upper.disciple,results.sectLeft.upper.disciple],[1,0])
 equal(results.sectKept.back.entries,1)
 console.log(JSON.stringify(results,null,2))
})
