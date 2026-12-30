import {describe,expect,it} from 'vitest'
import {createInitialState,parseSave,serializeSave} from '../../engine/saveEngine'
import {readLifetime,projectLifetime} from '../../engine/natalCraft/lifetime/core'
import {createOriginalApi23,type OriginalAction23,type OriginalSession23} from './index'

const wood='relic_wooden_sword',original='old:'+wood
const ask:OriginalAction23={type:'growth',action:{kind:'train-to',axis:'star',to:3,
 objectId:original,credits:'use-held',goal:'mechanism'}}
const yes={deliberate:true} as const
describe('跨门槛训练复用同一 Store 账与确认',()=>{
 it('预览与撤销零改动，写失败不消耗第一份旧抵额；恢复只结一单；并行旧票无双扣',()=>{
  const seed={...createInitialState(1024,()=>.25),realmIndex:6,bestTowerWave:60,spiritStones:500,relicEssence:50}
  const b=readLifetime(seed);b.legacyStars={[wood]:1}
  let full=true
  let live:OriginalSession23={...seed,...projectLifetime(seed,b),saveStatus:'ready',saveEpoch:1,
   chronicleAction(reduce){const patch=reduce(live);if(!patch||full)return false
    const after={...live,...patch},raw=serializeSave(after,1024),verified=parseSave(raw,1024)
    if(!verified)return false;live=after;return true}}
  const api=createOriginalApi23(()=>live,()=>false)
  const query=()=>{const q=api.previewOriginalAction23(ask);if(!q.ok)throw Error(q.reason);return q}
  const frozen=JSON.stringify(live),cancelled=query();expect(api.cancelOriginalAction23(cancelled.ticket)).toBe(true)
  expect(api.commitOriginalAction23(cancelled.ticket,yes)).toMatchObject({ok:false});const q=query(),stale=query()
  expect(q.preview.wallet).toMatchObject({stones:-36,essence:-9})
  expect(api.commitOriginalAction23(q.ticket,yes)).toMatchObject({ok:false});expect(JSON.stringify(live)).toBe(frozen)
  expect(api.readOriginalDebit24(q.ticket)).toBeNull()
  full=false;expect(api.commitOriginalAction23(q.ticket,yes)).toMatchObject({ok:true,duplicate:false})
  expect(api.readOriginalDebit24(q.ticket)).toMatchObject({objectId:original,action:'train-to',changes:[
    {resource:'stones',change:-36},{resource:'essence',change:-9}]})
  const durable=JSON.stringify(live);expect(api.commitOriginalAction23(q.ticket,yes)).toMatchObject({ok:true,duplicate:true})
  expect(api.commitOriginalAction23(stale.ticket,yes)).toMatchObject({ok:false});expect(api.readOriginalDebit24(stale.ticket)).toBeNull()
  expect(JSON.stringify(live)).toBe(durable)
  const reopened=parseSave(serializeSave(live,1024),1024)!;expect(readLifetime(reopened).legacyStars?.[wood]).toBe(0)
  expect(readLifetime(reopened).items.find(i=>i.id===original)?.stars).toBe(3)
 })
})
