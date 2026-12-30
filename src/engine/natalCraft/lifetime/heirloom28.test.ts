import {describe,expect,it} from 'vitest'
import {applyLifetime} from './actions'
import {readLifetime,projectLifetime} from './core'
import {readThunder28,thunderCommand28,readLegacy28,readGrowth28} from './heirloom28'
import {recordBattleUse} from './battle'
import {wood,now,first,freshTwinState,apply} from './testKit'
import {parseSave,serializeSave} from '../../saveEngine'
import {applyGrowth} from '../growth'
import {equipRelicSlot} from '../../gearSetEngine'
import {readFittedBuild} from '../combat/fitted'
import {prepareWorld} from '../../../../docs/development/V8-22B/identity/rites'
import {startTribulation} from '../../tribulationEngine'
import {finishRite23} from './rites'
import type {GameState} from '../../../types/game'

function witness() {
 const s=prepareWorld(freshTwinState(),'breakthrough',1),tr=startTribulation(s)
 const w=tr.companion23!;expect(w.objects).toContain(first)
 const p=finishRite23({...s,tribulation:tr},w,true)
 return {s:{...s,...p},rite:w.id}
}
describe('28B owned rite and instrument biography',()=>{
 it('permanent explicit decline differs from both reversible old decline and saved deferral',()=>{
  const {s,rite}=witness(),snap=serializeSave(s,now)
  expect(readThunder28(s,wood)).toBeNull()
  expect(thunderCommand28(s,'r1',rite,'refine')).toBeNull()
  const a=thunderCommand28(s,first,rite,'decline');if(a?.type!=='life')throw Error()
  const pass=applyLifetime(s,a.action);if(!pass.ok)throw Error(pass.reason)
  const off={...s,...pass.patch},reopened=parseSave(serializeSave(off,now),now)!
  expect(readThunder28(reopened,first)).toMatchObject({used:0,declined:1,remaining:8,installed:0,rows:[{rite,undoable:false}]})
  expect(applyLifetime(reopened,{kind:'undo',id:first,rite})).toEqual({ok:false,reason:'sealed-or-installed'})
  expect(readThunder28(apply(s,{kind:'decline',id:first,rite}),first)?.rows[0].undoable).toBe(true)
  const later=apply(s,{kind:'defer',id:first,rite}),take=apply(later,{kind:'take',id:first,rite})
  expect(readThunder28(later,first)?.deferred).toBe(1)
  expect(take.spiritStones).toBe(later.spiritStones-2);expect(take.relicEssence).toBe(later.relicEssence-1)
  const back=apply(take,{kind:'undo',id:first,rite});expect(readThunder28(back,first)?.rows[0].choice).toBe('open')
  expect(applyLifetime(back,{kind:'undo',id:first,rite}).ok).toBe(false)
  expect(serializeSave(s,now)).toBe(snap)
 })
 it('unrepresentable purchase or refund cannot mint resources or erase a paid source',()=>{
  const {s,rite}=witness()
  for(const [stones,ess] of [[2**60,10],[10,2**60]]) {
   const high={...s,spiritStones:stones,relicEssence:ess}
   expect(applyLifetime(high,{kind:'take',id:first,rite})).toEqual({ok:false,reason:'unrepresentable-payment'})
   const before=apply(s,{kind:'take',id:first,rite}),withFunds={...before,spiritStones:stones,relicEssence:ess}
   expect(applyLifetime(withFunds,{kind:'undo',id:first,rite})).toEqual({ok:false,reason:'unrepresentable-payment'})
  }
  const frac={...s,spiritStones:99.25,relicEssence:8}
  expect(apply(frac,{kind:'take',id:first,rite}).spiritStones).toBe(97.25)
  const growth=applyGrowth({...s,spiritStones:2**60},{kind:'enhance',objectId:first})
  expect(growth.ok).toBe(false)
 })
 it('never destroys a spare for an uncredited refund or reveals a paid hidden roll at an uncreditable wallet',()=>{
  const base=freshTwinState(),raw={...base,herbs:{green_spirit_grass:20},spiritStones:1000,relicEssence:2**60}
  const r=applyGrowth(raw,{kind:'smith',species:wood,method:'plain',keep:'all'});if(!r.ok||!r.receipt.target)throw Error('plain')
  const s={...raw,...r.patch},snapshot=serializeSave(s,now)
  expect(applyGrowth(s,{kind:'reclaim',objectId:r.receipt.target})).toEqual({ok:false,reason:'unrepresentable-payment'})
  const forge=applyGrowth(s,{kind:'smith',species:wood,method:'field',keep:'special'})
  if(!forge.ok)throw Error(forge.reason)
  expect(forge.receipt).toMatchObject({retainWhenCreditUnrepresentable:true,essenceReturned:0})
  expect(forge.receipt.target).toBeTruthy()
  expect(forge.patch.relicEssence).toBe(s.relicEssence)
  expect(applyLifetime(s,{kind:'reshape',id:first})).toEqual({ok:false,reason:'unrepresentable-payment'})
  expect(serializeSave(s,now)).toBe(snapshot)
  expect(applyGrowth(s,{kind:'smith',species:wood,method:'field',keep:'all'}).ok).toBe(true)
  expect(applyGrowth({...s,relicEssence:0},{kind:'reclaim',objectId:r.receipt.target}).ok).toBe(true)
 })
 it('tracks actual bench and return by UID, then non-victory without inventing a floor',()=>{
  const s=freshTwinState(),id=readLifetime(s).items[1].id
  expect(readLegacy28(s,first)?.events).toHaveLength(0)
  const t=apply(s,{kind:'equip',id}),old=readLegacy28(t,first)!
  expect(old.events.map(x=>x.kind)).toContain('benched')
  expect(readLegacy28(t,id)?.events.some(x=>x.kind==='returned')).toBe(false)
  const t2=apply(t,{kind:'equip',id:first}),ret=readLegacy28(t2,first)!
  expect(ret.events.filter(x=>x.kind==='returned')).toHaveLength(1)
  const defeat={...t2,...recordBattleUse(t2,t2,[first],undefined,new Map())}
  expect(readLegacy28(defeat,first)?.events.filter(x=>x.kind==='setback')).toEqual([{kind:'setback',life:1,epoch:0,evidence:'tower:nonvictory'}])
  expect(readLegacy28(defeat,id)?.events.some(x=>x.kind==='setback')).toBe(false)
  expect(readLegacy28(defeat,first)?.unknown).toContain('origin')
  expect(parseSave(serializeSave(defeat,now),now)).not.toBeNull()
  const n=applyGrowth(defeat,{kind:'enhance',objectId:first});if(!n.ok)throw Error(n.reason)
  expect(readLegacy28({...defeat,...n.patch},first)?.events.find(e=>e.kind==='trained')?.evidence).toBe('enhance:0:1')
 })
 it('a legacy single-item toggle records a real seat change, never an inspection or an ambiguous twin',()=>{
  const s=freshTwinState(),base=readLifetime(s);base.items=base.items.slice(0,1)
  const g={...s,...projectLifetime(s,base)},p=equipRelicSlot(g,'weapon',null)!
  const removed={...g,...p},worn={...removed,...equipRelicSlot(removed,'weapon',wood)}
  expect(readLegacy28(g,first)?.events).toHaveLength(0)
  expect(readLegacy28(worn,first)?.events.map(x=>x.kind)).toEqual(['benched','returned'])
  expect(equipRelicSlot(s,'weapon',wood)).toBeNull()
 })
 it('closes a refundable installed source only at actual paid combat participation, not dry rehearsal',()=>{
  const fx=witness(),s=fx.s,b=readLifetime(s),o=b.items[0]
  b.contract=o.id;o.bonded=true;o.used=2;o.scars[0].choice='taken';o.scars[0].undo=b.rites
  o.installed={shape:{payload:'thunder',trigger:'return',aim:'origin',branches:0,tether:false,hold:0},sources:[fx.rite]}
  const g={...s,...projectLifetime(s,b)};expect(readFittedBuild(g)?.objectId).toBe(o.id)
  expect(g.relicLifetime!.items[0].scars[0].undo).toBe(b.rites)
  const settled={...g,...recordBattleUse(g,g,[o.id],1,new Map())};
  expect(settled.relicLifetime!.items[0].scars[0].undo).toBeUndefined()
  expect(g.relicLifetime!.items[0].scars[0].undo).toBe(b.rites)
 })
 it('tells farming cost and reserve without advancing the furnace, switching stock or charging the main route',()=>{
  const s=freshTwinState(),g={...s,herbs:{},spiritStones:15},before=serializeSave(g,now)
  const rows=readGrowth28(g,first);expect(rows.some(r=>r.id==='care'&&r.enabled)).toBe(true)
  const hunt=rows.find(r=>r.id==='field')!;expect(hunt.enabled).toBe(false);expect(hunt.facts.material).toBe('green_spirit_grass')
  expect(hunt.facts.cost).toBe(40);expect(rows.some(r=>r.id==='directed:twin')).toBe(true)
  expect(serializeSave(g,now)).toBe(before)
 })
 it('does not accept future, missing rest, malformed history or claim paid growth was free',()=>{
  const s=freshTwinState(),b=readLifetime(s),o=b.items[0]
  for(const fault of [{returned:[1,0,'weapon']},{benched:[88,0,'weapon']},{setback:[1,0,'tower:9']},{trained:[1,0,'enhance:0:9']},{xyz:[1,0,'absent']}]){
   const g={...s,relicLifetime:{...b,items:[{...o,trail28:fault},...b.items.slice(1)]}} as GameState
   expect(parseSave(serializeSave(g,now),now)).toBeNull()
  }
 })
})
