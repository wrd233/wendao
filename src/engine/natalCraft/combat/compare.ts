import type { GameState } from '../../../types/game'
import type { EquipmentSlot } from '../../../data/gearSets'
import type { RecordedInput } from '../../towerInk/types'
import { equipRelicSlot } from '../../gearSetEngine'
import { replayTower,type ReplayRequest } from './replay'
type Locked=Omit<ReplayRequest,'build'>
export type Intervention=
  | {kind:'equipment';slot:EquipmentSlot;item:string|null}
  | {kind:'operator';auto:boolean}
  | {kind:'form';form:Locked['plan']['form']}
  | {kind:'stance';stance:Locked['plan']['stance']}
  | {kind:'input';tape:readonly RecordedInput[]}
/** No caller-supplied "after" save. The intervention builder changes only one variable. */
export function compareOldEnemy(s:GameState,old:Locked,change:Intervention) {
  let right=s
  const req:Locked={...old,plan:{...old.plan}}
  switch(change.kind){
    case 'equipment':{
      const patch=equipRelicSlot(s,change.slot,change.item)
      if(!patch)return {ok:false as const,reason:'cannot-equip' as const}
      right={...s,...patch};break
    }
    case 'operator':req.plan.auto=change.auto;break
    case 'form':req.plan.form=change.form;break
    case 'stance':req.plan.stance=change.stance;break
    case 'input':req.tape=change.tape;break
  }
  const a=replayTower(s,old),b=replayTower(right,req)
  if(JSON.stringify(a.contract.roster)!==JSON.stringify(b.contract.roster))throw Error('敌人快照不一致')
  const betterOutcome=a.result.won!==b.result.won?(b.result.won?'turned-win':'turned-loss'):
    !a.result.won?'neither-won':a.result.ticks===b.result.ticks?'same-time':a.result.ticks>b.result.ticks?'faster':'slower'
  return {ok:true as const,intervention:change.kind,before:a,after:b,betterOutcome,
    changed:{ticks:b.result.ticks-a.result.ticks,hp:b.result.hp-a.result.hp,damageTaken:b.metrics.damageTaken-a.metrics.damageTaken,
    misses:b.metrics.misses-a.metrics.misses,criticalHits:b.metrics.criticals-a.metrics.criticals,breaks:b.metrics.breaks-a.metrics.breaks}}
}
