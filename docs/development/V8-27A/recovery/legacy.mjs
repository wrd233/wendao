// Thresholds and legacy rights: build from a fresh zero-floor control, never roll a late character back.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,isAbsolute,resolve} from 'node:path'
import {E,get,mount,plan,clock,tx} from '../../V8-26B/research/fixture.mjs'
import {engine} from '../../V8-22B/combat/api.mjs'
const R=await engine("export * from './src/engine/battleRewards/recovery27';export * from './src/engine/battleRewards/tower';export {REALMS} from './src/data/realms'")
const out=process.argv[2];assert(isAbsolute(out)&&!out.startsWith(resolve('.')+'/'));await mkdir(out,{recursive:false})
let now=clock;Date.now=()=>now;Math.random=E.seededRandom(17)
const logs=[],starter=seed=>E.createInitialState(clock,E.seededRandom(seed))
const start=(life=0)=>{const s=starter(17);return mount(E.serializeSave({...s,realmIndex:10,unlockedSystems:R.REALMS[10].unlocksSystems,
 reincarnationCount:life},clock))}
const owns=k=>E.readLifetime(get()).items.filter(o=>o.species===k&&o.phase==='body'&&o.holder==='self')
function fight(f,tape=[]){const a=get().beginInk(plan,f);assert(a&&get().launchInk(a),'open '+f)
 const r=E.runInkDuel(a,tape);assert(get().settleInk(a,r));assert(r.won);return {floor:f,ticks:r.ticks,reason:r.reason}}
function waitUntil(floor,allowHands=false){
 if(!get().towerAuto.enabled)get().toggleTowerAuto()
 for(let i=0;i<3600&&get().bestTowerWave<floor;i++){
  const before=get().bestTowerWave;now+=1000;get().tick(1)
  if(allowHands&&get().bestTowerWave===before&&get().towerAuto.blockedBossWave===before+1&&before+1!==floor){fight(before+1)}
 }
 assert(get().bestTowerWave>=floor,'did not cross '+floor);get().saveNow()
}
const g='relic_venom_gourd',silk='relic_silk_sword',iron='relic_iron_cleaver'
// 4th skipped and 5th manually cleared: two legally different grants, one persisted patch.
let disk=start();fight(1);waitUntil(4);assert.equal(owns(silk).length,0);assert(R.eligibleMissedFourth(get()))
const before=[get().spiritStones,get().daoEssence],q=fight(5,[{tick:1,input:{type:'q'}}])
assert.equal(owns(silk).length,1);assert.equal(owns(iron).length,1);const oldKeys=[owns(silk)[0].source,owns(iron)[0].source];assert(oldKeys[0].includes('missed-fourth'));assert(!oldKeys.some(v=>v.includes('recover27')))
const firstPurse=[get().spiritStones,get().daoEssence];assert(firstPurse[0]>before[0]);const originalBytes=disk.raw();mount(originalBytes);fight(5)
assert.deepEqual([get().spiritStones,get().daoEssence],firstPurse)
assert.deepEqual([owns(silk)[0].source,owns(iron)[0].source],oldKeys)
await writeFile(join(out,'fifth-v21.json'),originalBytes);logs.push({id:'fourth-and-fifth',oldKeys,before,firstPurse,q})
// Actual 23rd hall in a declared life where one of its lots is due later. Pick the life before playing.
const life=Array.from({length:256},(_,i)=>i).find(i=>{const x=R.towerHallTarget({...starter(17),reincarnationCount:i},23);return x&&R.towerRelicFloor(x)<=32})
assert(life!==undefined);disk=start(life);for(let f=1;f<=23;f++)fight(f)
const target=R.towerHallTarget(get(),23),due=R.towerRelicFloor(target),early=owns(target)
assert.equal(early.length,1);assert(get().clearedSpecialFloors.includes(23));assert(early[0].source.startsWith('tower:23:'))
await writeFile(join(out,'actual-advance-on-23.json'),disk.raw())
const pupil=(life+1)+':qingxuan'
assert(get().chronicleAction(s=>E.actLives(s,{type:'admit',id:pupil})))
tx({type:'life',action:{kind:'gift',id:early[0].id,to:pupil}});assert.equal(owns(target).length,0)
waitUntil(due,true);const status=R.readRecovery27(get(),due,target).status;assert(['held','paid'].includes(status));const later=fight(due)
assert.equal(owns(target).length,0);const gift=get().lives.students.find(p=>p.id===pupil).gift
assert.equal(gift.originalId,early[0].id);assert(!E.readLifetime(get()).items.some(o=>o.species===target&&o.source.includes(':recover27-')))
logs.push({id:'advanced-gift',life,target,original:early[0].id,origin:early[0].source,due,atDue:status,later,retained:gift.originalId})
await writeFile(join(out,'received-on-23-then-gifted.json'),disk.raw())
// This old callback cannot turn a numeric best-floor report into our verified return-win entitlement.
disk=start();const initial=disk.raw(),o=owns(g).length;get().recordCombatProgress(99,{spiritStones:0,herbs:{},newCodexIds:[]},false)
assert.equal(owns(g).length,o);assert.equal(get().bestTowerWave,99);assert.notEqual(disk.raw(),initial);const legacyStatus=R.readRecovery27(get(),23,g).status;assert.equal(legacyStatus,'unproven');const legacyWin=fight(23);assert.equal(owns(g).length,o);logs.push({id:'legacy-jump',reported:99,actual:99,beforeReturn:legacyStatus,verified:legacyWin,originals:o})
await writeFile(join(out,'result.json'),JSON.stringify(logs,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(logs))
