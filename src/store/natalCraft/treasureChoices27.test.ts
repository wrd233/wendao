import {afterEach,expect,it,vi} from 'vitest'
import {createInitialState,serializeSave,SAVE_KEY} from '../../engine/saveEngine'
import {awardOrigin23,collectWithOrigin} from '../../engine/battleRewards/origin23'
import {projectLifetime,readLifetime} from '../../engine/natalCraft/lifetime/core'
import {seededRandom} from '../../utils/random'
import {saveSession} from '../saveSession'
import {useWorldStore} from '../worldStore'
import {commitOriginalAction23,previewOriginalAction23,readOriginalDebit24} from './index'
import {quoteTreasureChoice27,readTreasureUndo27} from './treasureChoices27'

const clock=1798471800000,keeperId='old:relic_wooden_sword',mirror='relic_water_mirror',get=useWorldStore.getState
function prepare(){
  vi.spyOn(Date,'now').mockReturnValue(clock)
  const s=createInitialState(clock,seededRandom(17));s.realmIndex=4;s.relicEssence=12;s.spiritStones=100
  const b=readLifetime(s),o=b.items.find(x=>x.id===keeperId)!;o.used=3;o.bonded=true;b.contract=o.id
  Object.assign(s,projectLifetime(s,b))
  Object.assign(s,collectWithOrigin(s,[mirror],awardOrigin23(s,'tower','31','frontier')))
  const map=new Map([[SAVE_KEY,serializeSave(s,clock)]])
  const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)}
  vi.stubGlobal('localStorage',storage);vi.stubGlobal('window',{localStorage:storage})
  const loaded=saveSession.load();expect(loaded.saveStatus).toBe('ready')
  useWorldStore.setState({...loaded.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready'})
  return {map,pick:{sourceId:s.relicLifetime!.items.find(x=>x.species===mirror)!.id,keeperId}}
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
it('never undoes an unpaid decision; after an actual debit it restores a hand, not the lesson price',()=>{
 const {pick,map}=prepare(),before=map.get(SAVE_KEY)
 const q=quoteTreasureChoice27(pick,'borrow')
 if(!q?.ok||!q.requiresWrite)throw Error('no live quote')
 expect(map.get(SAVE_KEY)).toBe(before);expect(readTreasureUndo27(q.ticket).ok).toBe(false)
 expect(commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true)
 expect(readOriginalDebit24(q.ticket)?.changes.map(c=>c.change)).toEqual([-48,-4])
 const undo=readTreasureUndo27(q.ticket)
 if(!undo.ok)throw Error(undo.reason)
 expect(undo).toMatchObject({paidLessonRetained:true,refund:{stones:0,essence:0},
   steps:[{type:'study',action:{kind:'unfit',objectId:keeperId}}]})
 const reverse=previewOriginalAction23(undo.steps[0]);if(!reverse.ok)throw Error(reverse.reason)
 expect(commitOriginalAction23(reverse.ticket,{deliberate:true}).ok).toBe(true)
 expect(readLifetime(get()).items.find(x=>x.id===keeperId)?.study26?.lessons).toHaveLength(1)
 expect([get().spiritStones,get().relicEssence]).toEqual([52,8])
 expect(readTreasureUndo27(q.ticket)).toEqual({ok:false,reason:'state-changed'})
})
it('reverses just the empty armor slot and leaves the original sword in the weapon slot',()=>{
 const {pick}=prepare(), q=quoteTreasureChoice27(pick,'equip')
 if(!q?.ok||!q.requiresWrite)throw Error('no equip quote')
 expect(commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true)
 const undo=readTreasureUndo27(q.ticket)
 expect(undo).toMatchObject({ok:true,steps:[{type:'life',action:{kind:'unwear',id:pick.sourceId}}]})
 if(!undo.ok)throw Error('no reversal')
 const reverse=previewOriginalAction23(undo.steps[0]);if(!reverse.ok)throw Error(reverse.reason)
 expect(commitOriginalAction23(reverse.ticket,{deliberate:true}).ok).toBe(true)
 expect(readLifetime(get()).slots).toMatchObject({weapon:keeperId})
 expect(readLifetime(get()).slots.armor).toBeUndefined()
})
