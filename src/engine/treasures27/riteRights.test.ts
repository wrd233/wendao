import { describe, it, expect } from 'vitest'
import type { GameState } from '../../types/game'
import { seededRandom } from '../../utils/random'
import { createInitialState, serializeSave, parseSave } from '../saveEngine'
import { awardOrigin23, collectWithOrigin } from '../battleRewards/origin23'
import { applyLifetime, type LifeAction23 } from '../natalCraft/lifetime/actions'
import { readOriginalJourney24 } from '../natalCraft/lifetime/journey'
import { finishRite23, startRite23 } from '../natalCraft/lifetime/rites'
import { applyGrowth } from '../natalCraft/growth'
import { readLiveRelics } from '../towerInk/lifetime'
import { startTribulation } from '../tribulationEngine'
import { aspect27 } from './aspect'

const time=1798471800000,species='relic_jiuxiao_armor'
function act(s:GameState,a:LifeAction23) {
 const r=applyLifetime(s,a);if(!r.ok)throw Error(r.reason);return {...s,...r.patch}
}
function issued(){
 // Reducer-level fixture: genuine source admission at a pinned funded gate. The
 // independent Store replay actually plays F1–F29 and each gated mirror duel.
 const initial=createInitialState(time,seededRandom(8))
 let s:GameState={...initial,realmIndex:4,realmSubStage:2,bestTowerWave:29,spiritStones:3000,relicEssence:100,herbs:{...initial.herbs,crimson_ginseng:3}}
 s={...s,...collectWithOrigin(s,[species],awardOrigin23(s,'tower','29','frontier'))}
 const o=s.relicLifetime!.items.find(o=>o.species===species)!
 const f=applyGrowth(s,{kind:'smith',species,method:'plain',keep:'all'});if(!f.ok)throw Error(f.reason)
 s={...s,...f.patch};const twin=s.relicLifetime!.items.at(-1)!
 expect(aspect27(o)).toBe(2);expect(aspect27(twin)).toBe(0);expect(twin.id).not.toBe(o.id)
 return {s:act(s,{kind:'equip',id:o.id}),id:o.id,twin:twin.id}
}
describe('先天雷甲没有替玩家炼雷',()=>{
 it('同名旁观者不获权；真实同伴每次只记一次，十次经历只留九个自愿机会',()=>{
  let {s,id,twin}=issued()
  for(let i=0;i<10;i++) {
   const witness=startRite23(s,'breakthrough','5').companion23!
   expect(witness.objects).toContain(id);expect(witness.objects).not.toContain(twin)
   const during={...s,tribulation:{...startTribulation(s),companion23:witness}}
   expect(finishRite23(during,witness,false)).toEqual({})
   const applied=finishRite23(during,witness,true)
   expect(finishRite23({...during,...applied},witness,true)).toEqual({})
   s={...s,...applied}
  }
  const saved=parseSave(serializeSave(s,time),time)!
  expect(readOriginalJourney24(saved,id)).toMatchObject({rights:{issued:9,taken:0,open:9,installed:0},encounterFacts:{count:10},firstVoluntaryRefinement:null})
  expect(readOriginalJourney24(saved,twin)).toMatchObject({rights:{issued:0,taken:0,installed:0},encounterFacts:{count:0}})
  expect(readLiveRelics(saved)?.find(x=>x.objectId===id&&x.aspect27===2)).toMatchObject({sources:[],shape:{payload:'native'}})
 })
 it('个人选择只扣这个原件的真实材料；同名未在场者和已经拒绝的那一条不补发',()=>{
   let {s,id,twin}=issued()
   const w=startRite23(s,'breakthrough','5').companion23!
   const inProgress={...s,tribulation:{...startTribulation(s),companion23:w}}
   s={...s,...finishRite23(inProgress,w,true)}
   const snapshot=JSON.stringify(s)
   expect(applyLifetime(s,{kind:'take',id:twin,rite:w.id})).toEqual({ok:false,reason:'no-witness'})
   expect(JSON.stringify(s)).toBe(snapshot)
   const declined=act(s,{kind:'decline',id,rite:w.id})
   expect(declined.spiritStones).toBe(s.spiritStones)
   expect(applyLifetime(declined,{kind:'take',id,rite:w.id})).toEqual({ok:false,reason:'closed-choice'})
   const paid=act(s,{kind:'take',id,rite:w.id})
   expect([s.spiritStones-paid.spiritStones,s.relicEssence-paid.relicEssence]).toEqual([2,1])
   expect(readOriginalJourney24(paid,id)).toMatchObject({rights:{taken:1,installed:0},firstVoluntaryRefinement:{rite:w.id}})
   expect(aspect27(paid.relicLifetime!.items.find(o=>o.id===id))).toBe(2)
 })
})
