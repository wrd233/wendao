import { describe,expect,it } from 'vitest'
import { createInitialState,parseSave,serializeSave } from '../saveEngine'
import { seededRandom } from '../../utils/random'
import { collectRelics } from '../equipmentCollection'
import { applyLifetime } from '../natalCraft/lifetime/actions'
import { newOriginal,projectLifetime,readLifetime } from '../natalCraft/lifetime/core'
import { confirmForge23,quoteForge23 } from '../natalCraft/combat/formalForge'
import { readFittedBuild } from '../natalCraft/combat/fitted'
import { runInkDuel,createArena,stepArena } from './index'
import { relicTrail } from './lifetime'
import { autoHordeSetup,autoSetup,makeHordeSetup } from '../towerFusion'
import type { Shape } from '../natalCraft/combat/shaping'
import { replayTower } from '../natalCraft/combat/replay'
import { useGameStore } from '../../store/useGameStore'
import { hasIssuedTower23 } from '../../store/towerActions'
import type { GameState } from '../../types/game'
const sword='relic_wooden_sword',blade='relic_iron_cleaver',silk='relic_silk_sword'
const plan={form:'sword',stance:'B',auto:true} as const,now=1761000000000
function prep(){
 const s=createInitialState(now,seededRandom(23)); s.realmIndex=4;s.bestTowerWave=90;s.towerPeakWave=90
 const b=readLifetime(s),o=b.items.find(x=>x.species===sword)!
 o.used=2;o.scars=[{id:'1/0/breakthrough/2/1',kind:'breakthrough',life:1,target:'2',choice:'taken'}]
 b.contract=o.id;b.slots.weapon=o.id;b.methods=['silk-tether'];b.rites=1
 const twin=newOriginal(b,sword,'synthetic-inspected','twin');b.seq++;b.items.push(twin)
 return {s:{...s,...projectLifetime(s,b),herbs:{...s.herbs,green_spirit_grass:12,corrosive_vine:12}},id:o.id,newId:twin.id}
}
const shape:Shape={payload:'thunder',trigger:'return',aim:'origin',hold:0,branches:0,tether:false}
function fit(s:GameState,id:string,a:Shape){
 const q=quoteForge23(s,id,a,'fresh:'+a.aim)
 const c=confirmForge23(s,q,true);if(!c.ok)throw Error(c.reason);return {...s,...c.patch}
}
function wear(s:GameState,id:string){const p=applyLifetime(s,{kind:'equip',id});if(!p.ok)throw Error(p.reason);return {...s,...p.patch}}
describe('独立原物进入真实固定步长与发放边界',()=>{
 it('已穿真身、在场且已问契才能布入深炼；换同型新剑只读其先天，绝不套旧剑',()=>{
  const {s,id,newId}=prep(),f=fit(s,id,shape),first=makeHordeSetup(f,plan,41)
  expect(first.living?.map(x=>[x.objectId,x.source])).toEqual([[id,undefined]])
  const other=wear(f,newId),right=makeHordeSetup(other,plan,41)
  expect(right.living?.map(x=>[x.objectId,x.source,x.trait])).toEqual([[newId,'innate','twin']])
  expect(right.living?.[0].sources).toEqual([]);expect(right.fingerprint).not.toBe(first.fingerprint)
  expect(other.relicLifetime!.contract).toBe(id)
  const back=wear(other,id)
  expect(makeHordeSetup(back,plan,41).living).toEqual(first.living)
  expect(runInkDuel(makeHordeSetup(back,plan,41))).toEqual(runInkDuel(first))
 })
 it('同一已落锤稿再次试演只装一份；解契、赠出去、借出与未真正使用都不照搬深炼',()=>{
  const {s,id}=prep(),f=fit(s,id,shape),build=readFittedBuild(f)!
  const natural=replayTower(f,{floor:41,plan})
  const trial=replayTower(f,{floor:41,plan,build})
  expect(trial.trace).toEqual(natural.trace)
  expect(trial.log).toEqual(natural.log)
  for(const change of [(o:typeof f.relicLifetime)=>{o!.contract=null},(b:typeof f.relicLifetime)=>{b!.items[0].holder='pupil:elsewhere'},
    (b:typeof f.relicLifetime)=>{b!.items[0].owner='pupil:elsewhere'},(b:typeof f.relicLifetime)=>{b!.items[0].used=0}]){
     const other=structuredClone(f);change(other.relicLifetime)
     expect(readFittedBuild(other)).toBeUndefined();expect(makeHordeSetup(other,plan,41).living).toBeUndefined()
  }
 })
 it('几何落点在真实时序内改掉下一拍，不是改过战报；终局仅余消散而无鬼击',()=>{
  const {s,id}=prep(),f=fit(s,id,shape),armed=createArena(makeHordeSetup(f,plan,61)),control=createArena(makeHordeSetup(s,plan,61))
  let first=-1
  while(armed.tick<2400&&armed.status==='running'&&control.status==='running'){
   stepArena(armed);stepArena(control)
   const h=armed.living![0].channel.log.find(e=>e.phase==='hit'&&e.amount>0)
   if(h){first=h.tick;const foe=armed.enemies.find(e=>e.id===h.target)!,otherwise=control.enemies.find(e=>e.id===h.target)!
    expect(foe.hp).toBeLessThan(otherwise.hp);stepArena(armed);stepArena(control);expect(foe.hp).toBeLessThan(otherwise.hp);break}
  }
  expect(first).toBeGreaterThan(0)
  stepArena(armed,14400);const length=armed.log.length,events=relicTrail(armed)
  expect(events.every(x=>x.tick<=armed.tick)).toBe(true);expect(armed.living![0].channel.flights).toEqual([])
  stepArena(armed,100);expect(armed.log.length).toBe(length)
 })
 it('普通原物无新机制保持全部旧战斗状态；昂贵构筑只承认特定身位、兵形及原物的无药无人局',()=>{
  const bare=createInitialState(now,seededRandom(23)),withBook={...bare,...projectLifetime(bare,readLifetime(bare))}
  expect(makeHordeSetup(withBook,plan,5)).toEqual(makeHordeSetup(bare,plan,5))
  const a=createArena(makeHordeSetup(withBook,plan,5)),b=createArena(makeHordeSetup(bare,plan,5))
  for(let i=0;i<330;i++){stepArena(a);stepArena(b);expect(a).toEqual(b)}
  const {s,id}=prep(),f=fit(s,id,shape)
  expect(autoSetup(f,plan,41)).toEqual(autoHordeSetup(f,plan,41))
  expect(autoSetup(f,plan,41).fingerprint).not.toEqual(autoSetup(s,plan,41).fingerprint)
 })
 it('开阵实票禁止换同名；失效落盘不留所得、不记参战、出现新奖仍仅原物增加次数',()=>{
  const backup=useGameStore.getState(),get=useGameStore.getState; const {s,id,newId}=prep()
  let saveFailed=false,latest=''
  function load(){useGameStore.setState({...s,bestTowerWave:4,saveStatus:'ready',saveEpoch:backup.saveEpoch+9,saveNow:()=>{
   if(saveFailed)useGameStore.setState({saveStatus:'unavailable'});else latest=serializeSave(get(),now)
  }})}
  try{
   load();const first=get().beginInk(plan,5)!;expect(first).not.toBeNull();expect(hasIssuedTower23(get())).toBe(true)
   useGameStore.setState(wear(s,newId));expect(get().launchInk(first)).toBe(false)
   get().leaveInk(first);expect(hasIssuedTower23(get())).toBe(false)
   load()
   const ticket=get().beginInk(plan,5)!;expect(get().launchInk(ticket)).toBe(true)
   const result=runInkDuel(ticket,[{tick:1,input:{type:'q'}}]);expect(result.won).toBe(true)
   const beforeSave=latest,stones=get().spiritStones,used=readLifetime(get()).items.find(o=>o.id===id)!.used
   saveFailed=true;expect(get().settleInk(ticket,result)).toBe(false);expect(get().spiritStones).toBe(stones)
   expect(readLifetime(get()).items.find(o=>o.id===id)!.used).toBe(used);expect(latest).toBe(beforeSave)
   expect(get().ownedRelics).not.toContain(blade)
   saveFailed=false;load();const live=get().beginInk(plan,5)!;expect(get().launchInk(live)).toBe(true)
   expect(get().settleInk(live,runInkDuel(live,result.tape))).toBe(true);expect(get().settleInk(live,result)).toBe(false)
   const restored=parseSave(latest,now);expect(restored).toBeTruthy()
   const o=readLifetime(restored!).items
   expect(o.find(k=>k.id===id)?.used).toBe(used+1);expect(o.find(k=>k.id===newId)?.used).toBe(0)
   expect(o.find(k=>k.species===blade)).toMatchObject({used:0,source:expect.stringMatching(/^tower:5:/)})
  }finally{useGameStore.setState(backup,true)}
 })
 it('开打以后同一个实位、同一原物也不能偷偷改炼后申请旧局奖励',()=>{
  const backup=useGameStore.getState(),get=useGameStore.getState,{s,id}=prep(),start=fit(s,id,shape)
  try{
   useGameStore.setState({...start,saveStatus:'ready',saveEpoch:backup.saveEpoch+19,saveNow:()=>{}})
   const ticket=get().beginInk(plan,41)!;expect(get().launchInk(ticket)).toBe(true)
   const result=runInkDuel(ticket),b=structuredClone(get().relicLifetime!),o=b.items.find(o=>o.id===id)!
   o.installed!.shape={...o.installed!.shape,hold:2};useGameStore.setState({relicLifetime:b})
   const pre=get().spiritStones;expect(get().settleInk(ticket,result)).toBe(false)
   expect(get().spiritStones).toBe(pre);expect(get().relicLifetime!.items.find(k=>k.id===id)?.used).toBe(2)
  }finally{useGameStore.setState(backup,true)}
 })
 it('模型权属不随未实际装备的丝剑移动，也不把法衣槽开放前的虚穿当作出手',()=>{
  const {s,id}=prep(),f=fit(s,id,shape),q={...f,...collectRelics(f,[silk])},b=readLifetime(q)
  const t=b.items.find(o=>o.species===silk)!;t.innate='reach'
  const orig=makeHordeSetup(f,plan,41);expect(makeHordeSetup({...q,...projectLifetime(q,b)},plan,41).living).toEqual(orig.living)
 })
})
