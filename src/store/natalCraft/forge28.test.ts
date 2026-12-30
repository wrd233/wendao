import {afterEach,expect,it,vi} from 'vitest'
import {awardOrigin23,collectWithOrigin} from '../../engine/battleRewards/origin23'
import {projectLifetime,readLifetime} from '../../engine/natalCraft/lifetime/core'
import {SAVE_KEY,createInitialState,parseSave,serializeSave} from '../../engine/saveEngine'
import {seededRandom} from '../../utils/random'
import {saveSession} from '../saveSession'
import {useGameStore} from '../useGameStore'
import {create28,type ActionKind28,type Query28,type Request28} from './forge28'

const clock=1798471800000,species='relic_water_mirror'
function prepare(realm=4) {
  vi.spyOn(Date,'now').mockReturnValue(clock)
  vi.spyOn(performance,'now').mockReturnValue(500)
  const src=createInitialState(clock,seededRandom(17))
  src.herbs={green_spirit_grass:4,corrosive_vine:2}
  src.realmIndex=realm;src.spiritStones=100;src.relicEssence=12;src.soundEnabled=false
  const b=readLifetime(src), id=b.slots.weapon!
  const old=b.items.find(x=>x.id===id)!
  old.used=3;old.bonded=true;b.contract=id
  Object.assign(src,projectLifetime(src,b))
  Object.assign(src,collectWithOrigin(src,[species],awardOrigin23(src,'tower','31','frontier')))
  const sourceId=readLifetime(src).items.find(x=>x.species===species)!.id
  const disk=new Map([[SAVE_KEY,serializeSave(src,clock)]])
  let denied=false
  const storage={getItem:(k:string)=>disk.get(k)??null,setItem:(k:string,v:string)=>{
    if(denied&&k===SAVE_KEY)throw new Error('disk quota')
    disk.set(k,v)
  }}
  vi.stubGlobal('localStorage',storage);vi.stubGlobal('window',{localStorage:storage})
  const loaded=saveSession.load()
  expect(loaded.saveStatus).toBe('ready')
  useGameStore.setState({...loaded.state,saveEpoch:useGameStore.getState().saveEpoch+1,saveStatus:'ready'})
  const api=create28(useGameStore)
  const q:Query28={view:'compare',objectId:sourceId,floor:1}
  function call(q:Query28,row:string,k:ActionKind28,confirmed?:boolean):Request28 {
    const page=api.read(q)
    const found=page.rows.find(r=>r.id===row)
    const action=found?.actions.find(a=>a.kind===k)
    expect(action).toBeDefined()
    return {q,revision:page.revision,rowId:row,actionId:action!.id,confirmed}
  }
  return {api,call,q,sourceId,id,raw:()=>disk.get(SAVE_KEY),fail:()=>{denied=true}}
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})

it('produces deterministic, JSON-only rows and a real three-arm free trial with no reward or grant',async()=>{
  const {api,q,call,sourceId,raw}=prepare()
  const initial=raw(), before=useGameStore.getState()
  const actual=api.read(q)
  expect(JSON.parse(JSON.stringify(actual))).toEqual(actual)
  expect(api.read(q)).toEqual(actual)
  expect(actual.rows).toHaveLength(4)
  const preview=call(q,'compare:keep:'+sourceId,'try')
  expect(await api.act(preview)).toMatchObject({ok:true,guide:'unpaid-tower-rehearsal'})
  const observed=api.read(q)
  expect(observed.rows.filter(r=>r.facts.arm!=='shape').every(r=>r.facts.authority==='unpaid-tower-rehearsal'&&Number(r.facts.ticks)>0)).toBe(true)
  expect(raw()).toBe(initial);expect(useGameStore.getState()).toBe(before)
  expect(await api.act(preview)).toEqual({ok:false,reason:'stale-revision'})
})

it('compares original, new body, and a genuinely forged path under the same nominal budget',async()=>{
  const {api,q,call,sourceId,id,raw}=prepare()
  const before=raw(), row='compare:shape:'+sourceId
  const c=call(q,row,'try')
  expect(await api.act(c)).toMatchObject({ok:true,objectId:id})
  expect(raw()).toBe(before)
  expect(api.read(q).rows.find(r=>r.id===row)?.facts).toMatchObject({authority:'unpaid-tower-rehearsal',
    herbCost:'green_spirit_grass:1',oldWon:true,sourceWon:true,shapeWon:true})
  const commit=call(q,row,'keep',true)
  expect(await api.act(commit)).toMatchObject({ok:true,objectId:id})
  expect(parseSave(raw()!)?.herbs.green_spirit_grass).toBe(parseSave(before!)!.herbs.green_spirit_grass-1)
  expect(await api.act(commit)).toEqual({ok:false,reason:'stale-revision'})
})

it('keeps the exact sword, charges a true loan lesson once, and reversing a hand never refunds it',async()=>{
  const {api,q,call,sourceId,id,raw}=prepare()
  const row='compare:borrow:'+sourceId
  const f=api.read(q).rows.find(r=>r.id===row)?.facts
  expect(f).toMatchObject({cost:48,unit:'spirit-stones',essence:4,keeper:id,lessonOrigin:sourceId,retainsSource:true})
  const p=call(q,row,'keep')
  expect(await api.act(p)).toEqual({ok:false,reason:'not-confirmed'})
  expect(await api.act({...p,confirmed:true})).toMatchObject({ok:true})
  expect(await api.act({...p,confirmed:true})).toEqual({ok:false,reason:'stale-revision'})
  expect(parseSave(raw()!)).toMatchObject({spiritStones:52,relicEssence:8})
  const undo=call(q,'compare:keep:'+sourceId,'undo',true)
  expect(await api.act(undo)).toMatchObject({ok:true})
  expect(await api.act(undo)).toEqual({ok:false,reason:'stale-revision'})
  const reloaded=parseSave(raw()!)!
  expect(reloaded).toMatchObject({spiritStones:52,relicEssence:8})
  const learned=readLifetime(reloaded).items.find(x=>x.id===id)?.study26
  expect(learned?.lessons[0].originId).toBe(sourceId)
  expect(learned?.fitted).toBeFalsy()
})

it('never publishes a failed terminal write, nor replays a selection after changing saves',async()=>{
  const {api,q,call,sourceId,raw,fail}=prepare()
  const p=call(q,'compare:equip:'+sourceId,'keep',true)
  const s=useGameStore.getState(), bytes=raw()
  useGameStore.setState({saveEpoch:s.saveEpoch+1})
  expect(await api.act(p)).toEqual({ok:false,reason:'stale-revision'})
  const n=call(q,'compare:equip:'+sourceId,'keep',true)
  fail()
  expect(await api.act(n)).toEqual({ok:false,reason:'write-not-committed'})
  expect(raw()).toBe(bytes)
  expect(useGameStore.getState().saveStatus).toBe('unavailable')
  expect(readLifetime(useGameStore.getState()).slots).toEqual(readLifetime(s).slots)
})

it('does not promise a three-arm trial when the found mirror cannot legally be worn yet',async()=>{
  const {api,q,call,sourceId,raw}=prepare(2)
  const before=raw(), row='compare:shape:'+sourceId
  const shape=api.read(q).rows.find(r=>r.id===row)!
  expect(shape.facts.trialReason).toBe('slot-or-trial')
  expect(shape.actions.find(a=>a.kind==='try')).toMatchObject({enabled:false,reason:'slot-or-trial'})
  expect(shape.actions.find(a=>a.kind==='keep')).toMatchObject({enabled:true,confirm:true})
  expect(await api.act(call(q,row,'try'))).toEqual({ok:false,reason:'slot-or-trial'})
  expect(raw()).toBe(before)
})

it('reports manual lock separately from unique protection and preserves the identical UID on toggles',async()=>{
  const {api,call,sourceId,raw}=prepare()
  const q:Query28={view:'vault',objectId:sourceId}, item:Query28={view:'item',objectId:sourceId}
  const row='vault:'+sourceId, loss='release:'+sourceId
  expect(api.read(item).rows[0].facts).toMatchObject({locked:false,protected:true})
  expect(api.read(q).rows.find(r=>r.id===row)?.facts).toMatchObject({locked:false,protected:true})
  const bytes=raw()
  expect(await api.act(call(q,loss,'release',true))).toMatchObject({ok:false})
  expect(raw()).toBe(bytes)
  const p=call(q,row,'protect')
  expect(await api.act(p)).toEqual({ok:false,reason:'not-confirmed'})
  expect(await api.act({...p,confirmed:true})).toEqual({ok:true,objectId:sourceId})
  expect(api.read(item).rows[0].facts).toMatchObject({locked:true,protected:true})
  expect(await api.act({...p,confirmed:true})).toEqual({ok:false,reason:'stale-revision'})
  expect(await api.act(call(q,row,'unprotect',true))).toMatchObject({ok:true,objectId:sourceId})
  expect(api.read(item).rows[0].facts).toMatchObject({locked:false,protected:true})
  expect(parseSave(raw()!)?.relicLifetime?.items.some(o=>o.id===sourceId)).toBe(true)
})

it('keeps a still-affordable fixed offer readable while passive income rises',async()=>{
  const {api,call,id,raw}=prepare()
  const q:Query28={view:'item',objectId:id}
  const row='growth:'+id+':care'
  const p=call(q,row,'keep',true)
  useGameStore.setState({spiritStones:101})
  expect(api.read(q).revision).toBe(p.revision)
  expect(await api.act(p)).toMatchObject({ok:true,objectId:id})
  expect(parseSave(raw()!)?.spiritStones).toBe(89)
})

it('rejects invented actions, stale control inputs, cross-query confirmations and a live issued turn',async()=>{
  const {api,q,call,sourceId}=prepare()
  const p=call(q,'compare:equip:'+sourceId,'keep',true)
  expect(await api.act({...p,actionId:'invent:item'})).toEqual({ok:false,reason:'unknown-action'})
  expect(await api.act({...p,q:{...q,floor:2}})).toEqual({ok:false,reason:'stale-revision'})
  const state=useGameStore.getState()
  const setup=state.beginInk({form:'sword',stance:'A',auto:true},1,'chosen')
  expect(setup).not.toBeNull()
  try{
    expect(await api.act(p)).toEqual({ok:false,reason:'stale-revision'})
    const fresh=call(q,'compare:equip:'+sourceId,'keep',true)
    expect(await api.act(fresh)).toEqual({ok:false,reason:'battle-active'})
  }finally{if(setup)state.leaveInk(setup)}
  vi.mocked(performance.now).mockReturnValue(120_500)
  expect(await api.act(p)).toEqual({ok:false,reason:'stale-revision'})
})
