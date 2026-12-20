// Test instruments around the unmodified game authority. No method here grants a target.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {E,get,mount,clock,plan} from '../../V8-26B/research/fixture.mjs'
import {engine} from '../../V8-22B/combat/api.mjs'
export {E,get,mount,clock,plan}
export const R=await engine(`
 export {readRecovery27,readHuntCapacity27} from './src/engine/battleRewards/recovery27';
 export {eligibleMissedFourth,towerRelicFloor} from './src/engine/battleRewards/tower';
 export {affordableMeridians} from './src/engine/meridianEngine';
 export {resumeCultivation} from './src/engine/saveEngine';
 export {readTreasureChoices27} from './src/engine/treasures27/choice';
`)
export const table=[[4,'relic_silk_sword'],[5,'relic_iron_cleaver'],[23,'relic_venom_gourd'],[26,'relic_earth_seal'],[29,'relic_jiuxiao_armor'],[31,'relic_water_mirror']]
export const hash=raw=>createHash('sha256').update(raw).digest('hex')
export const pretty=obj=>JSON.stringify(obj,null,2)+'\n'
export const held=(s,species)=>E.readLifetime(s).items.filter(o=>o.species===species&&o.form===species&&o.phase==='body'&&o.owner==='self'&&o.holder==='self')
export function getOwned(s,sp){
 const rows=held(s,sp);assert.equal(rows.length,1,'one exact held original: '+sp)
 assert(s.ownedRelics.includes(sp)&&!s.phantomRelicIds.includes(sp)&&!s.starterReplicaIds.includes(sp));return rows[0]
}
let now=clock
export function reset(time,seed=17){now=time;Date.now=()=>now;Math.random=E.seededRandom(seed)}
export function setTime(time){now=Math.round(time)}
export function readTime(){return now}
export function load(raw){const p=JSON.parse(raw);reset(p.lastSavedAt);return mount(raw)}
export function fresh(){
 reset(clock); const raw=E.serializeSave(E.createInitialState(clock,E.seededRandom(17)),clock)
 return mount(raw)
}
export function opened(floor,style=plan){
 const before=get(),q=before.beginInk(style,floor,'chosen')
 assert(q&&q.floor===floor&&before.launchInk(q),'declared floor unavailable: '+floor)
 return q
}
export function native(floor,{tape=[],style=plan,expectWin=true}={}){
 const q=opened(floor,style);const r=E.runInkDuel(q,tape);assert.equal(r.won,expectWin,'native win/loss '+floor)
 assert(get().settleInk(q,r),'declared fight not accepted: '+floor)
 return {floor,fingerprint:q.fingerprint,tape:r.tape??[],manual:r.manual,won:r.won,ticks:r.ticks,reason:r.reason,hp:r.hp,enemyHp:r.enemyHp}
}
export function waitSeconds(seconds){setTime(now+seconds*1000);get().tick(seconds)}
export function newFrontier(){
 const d=fresh(),arr=[],byFloor=new Map()
 if(get().towerAuto.enabled)get().toggleTowerAuto()
 for(let f=1;f<=31;f++){
  get().manualMeditate();for(const m of R.affordableMeridians(get()))if(m.id!=='mingmen')get().unlockMeridian(m.id)
  get().attemptBreakthrough();if(get().realmCelebration)get().dismissRealmCelebration()
  const before=d.raw(),row=native(f);assert.equal(get().bestTowerWave,f)
  arr.push(row);byFloor.set(f,{before,after:d.raw()})
  if(f===1){setTime(now+600000);const resumed=R.resumeCultivation(get(),now);const raw=E.serializeSave(resumed,now);const x=mount(raw);Object.assign(d,x)}
  else waitSeconds(row.ticks/120)
 }
 return {turns:arr,byFloor}
}
