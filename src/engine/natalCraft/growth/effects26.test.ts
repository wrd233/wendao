import {describe,it,expect} from 'vitest'
import {RELICS} from '../../../data/relicsAndTechniques'
import type {GameState} from '../../../types/game'
import {createInitialState} from '../../saveEngine'
import {makeHordeSetup} from '../../towerFusion'
import {equipRelicSlot} from '../../gearSetEngine'
import {equipDecision,previewLoadout} from '../../loadoutPreview'
import {newOriginal,projectLifetime,readLifetime} from '../lifetime/core'
import type {Original23} from '../lifetime/types'
import {readTraditionalProgress25} from './milestone'

const wood='relic_wooden_sword',uid='old:'+wood,silk='relic_silk_sword'
function fresh():GameState {return {...createInitialState(1024,()=>.35),realmIndex:6,bestTowerWave:60,daoTiers:{gear_soul:4}}}
function add(s:GameState,species:string,seat:boolean,opts:Partial<Original23>={}):[GameState,string]{
 const b=readLifetime(s),o=newOriginal(b,species,'test:26');Object.assign(o,opts);b.seq++;b.items.push(o)
 if(seat)b.slots[RELICS.find(r=>r.id===species)!.slot]=o.id
 return [{...s,...projectLifetime(s,b)},o.id]
}
function patch(s:GameState,id:string,opts:Partial<Original23>,contract=false):GameState {
 const b=readLifetime(s),o=b.items.find(o=>o.id===id)!;Object.assign(o,opts);if(contract)b.contract=id
 return {...s,...projectLifetime(s,b)}
}
const progress=(s:GameState,id:string)=>readTraditionalProgress25(s,id)!
const row=(s:GameState,id:string,key:string)=>progress(s,id).effects26.find(v=>v.key===key)!
describe('实名原物、实际全套和触发条件',()=>{
 it('跨器借训覆盖分剑，不覆盖原物首击；训练报价、封场和重复读数不串账',()=>{
  let [s]=add(fresh(),silk,false,{stars:5,refine:10});s=patch(s,uid,{enhance:5})
  const raw=JSON.stringify(s),p=progress(s,uid);expect(p.next).toMatchObject({kind:'star',from:1,to:2,channel:'opening-echo'})
  expect(row(s,uid,'split')).toMatchObject({personal:0,effective:2,state:'masked'})
  const real=makeHordeSetup(s,s.towerInk,55)
  expect(row(s,uid,'opening-echo')).toMatchObject({objectId:uid,personal:.12,effective:real.gear!.openingEcho,state:'active'})
  const improved=patch(s,uid,{stars:2});expect(p.next?.laterValue).toBe(makeHordeSetup(improved,s.towerInk,55).gear!.openingEcho)
  expect(JSON.stringify(s)).toBe(raw)
 })
 it('同型异物一席、传奇优势覆盖、试炼裁掉第二席都按实名判断',()=>{
  const [s,spare]=add(fresh(),wood,false,{enhance:5});expect(row(s,spare,'opening-echo')).toMatchObject({personal:.12,effective:0,state:'unworn'})
  const strong=RELICS.find(r=>r.slot==='armor'&&r.legendaryEffect==='sword_echo')!
  const [withArmor,aid]=add(s,strong.id,true,{enhance:3});const dual=patch(withArmor,uid,{enhance:3})
  expect(row(dual,uid,'opening-echo')).toMatchObject({personal:.08,effective:.45,state:'masked'})
  expect(row(dual,aid,'on-hit-answer')).toMatchObject({personal:.08,effective:.08,state:'active'})
  const limited={...dual,trials:{...dual.trials,activeId:'lone_sword' as const}}
  expect(row(limited,aid,'on-hit-answer')).toMatchObject({state:'unavailable',effective:makeHordeSetup(limited,limited.towerInk,55).gear!.retaliation})
  expect(readTraditionalProgress25(s,wood)).toBeNull()
 })
 it('宝与饰各读正式机制；铭文、器灵按已解锁真身认领，被卸下不虚报命中',()=>{
  let s=patch(fresh(),uid,{enhance:3,forge:3,used:1,bonded:true,inscription:{id:'storm_etch',tierId:'silver'}},true),aid='',oid=''
  ;[s,aid]=add(s,RELICS.find(r=>r.slot==='artifact')!.id,true);[s,oid]=add(s,RELICS.find(r=>r.slot==='ornament')!.id,true)
  const setup=makeHordeSetup(s,s.towerInk,55)
  for(const id of [aid,oid]){const p=progress(s,id),r=row(s,id,p.mechanism.key)
   expect(r.objectId).toBe(id);expect(r.effective).toBe(setup.mechanisms![p.mechanism.key]);expect(r.personal).toBeGreaterThan(0)
   expect(p.effects26.find(x=>x.key==='on-hit-answer')).toBeUndefined()}
  expect(row(s,uid,'etch:storm_etch')).toMatchObject({personal:1,effective:setup.mechanisms!.storm})
  expect(setup.natalSpirit?.relicId).toBe(wood);expect(row(s,uid,'natal-spirit')).toMatchObject({personal:setup.natalSpirit!.damageScale,effective:setup.natalSpirit!.damageScale,state:'active'})
  const off={...s,...equipRelicSlot(s,'weapon',null)};expect(row(off,uid,'natal-spirit')).toMatchObject({state:'unworn',effective:0})
  expect(row(off,uid,'etch:storm_etch').state).toBe('unworn')
 })
 it('重包撤回票不可复活；装备出去再换回仍是旧票；新票只真正换一次',()=>{
  const [s]=add(fresh(),silk,false),ctx={floor:5,plan:s.towerInk,saveEpoch:1}
  const open=(live:GameState)=>{const p=previewLoadout(live,{kind:'owned',id:silk},ctx);if(p.status!=='ready'||!p.action)throw Error('issue');return p.action}
  let state=s,writes=0
  const get=()=>({...state,saveStatus:'ready',saveEpoch:1,equipRelicSlot:(slot:Parameters<typeof equipRelicSlot>[1],id:string|null)=>{
   const change=equipRelicSlot(state,slot,id);if(!change)return false;state={...state,...change};writes++;return true}})
  const first=open(state);expect(equipDecision(first,get)('keep')).toBe('keep');expect(equipDecision(first,get)('confirm')).toBe('closed')
  const old=open(state);state={...state,...equipRelicSlot(state,'weapon',silk)};state={...state,...equipRelicSlot(state,'weapon',wood)}
  expect(equipDecision(old,get)('confirm')).toBe('stale');expect(writes).toBe(0)
  const valid=open(state);expect(equipDecision(valid,get)('confirm')).toBe('equipped');expect(equipDecision(valid,get)('confirm')).toBe('closed');expect(writes).toBe(1)
 })
})
