import type { GameState } from '../../../types/game'
import {createInitialState} from '../../saveEngine'
import {applyLifetime,type LifeAction23} from './actions'
import {readLifetime,newOriginal,projectLifetime} from './core'
export const now=1798471800000,wood='relic_wooden_sword',first='old:'+wood
export function apply(s:GameState,a:LifeAction23){
 const t=applyLifetime(s,a);if(!t.ok)throw Error(t.reason+':'+JSON.stringify(a))
 return {...s,...t.patch}
}
// A deliberately synthetic three-object snapshot used only for fault isolation. The end-to-end audit actually pays each smith recipe.
export function freshTwinState():GameState{
 const s={...createInitialState(now),realmIndex:6,bestTowerWave:5,spiritStones:7000,relicEssence:120},b=readLifetime(s)
 for(const [i,innate] of ['twin','swift'].entries()){
  const o=newOriginal(b,wood,'synthetic:'+innate,innate)
  Object.assign(o,i?{stars:5,refine:5,forge:3,spirit:550}:{stars:3,refine:2,forge:2,spirit:220})
  b.seq++;b.items.push(o)
 }
 return {...s,...projectLifetime(s,b)}
}
