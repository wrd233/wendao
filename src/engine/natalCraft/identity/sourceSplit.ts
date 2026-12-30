import type { GameState } from '../../../types/game';
import { computeDerivedStats } from '../../modifierEngine';
import { resolveGearMechanisms, towerTrainingState } from '../../towerInk/attunement';
import { participantForBattle } from './v21';
import { readCraftFacts } from './ledger';
import type { Ledger } from './types';
/** Read independently for diagnostics, not in a per-frame UI loop.
 * A V21 multiplier is not evidence of an emitted projectile; a registered
 * effect is not evidence that the occurrence condition actually fired. */
export function splitThunderSources(s:GameState,l:Ledger,who:string,object:string) {
  const stats=computeDerivedStats(s),f=readCraftFacts(l,object),registrations:{type:string;id:string}[]=[];
  const tower=resolveGearMechanisms(towerTrainingState(s),(key,type,id)=>{if(key==='storm')registrations.push({type,id});});
  return {derivedRegistrations:stats.activeTriggers.filter(x=>['crit_spawn_thunder','inscribed_thunder','ultimate_thunderstorm',
    'thunder_gain_sword_intent'].includes(x.effectKey)).map(x=>({id:x.id,when:x.event,effect:x.effectKey})),
    nativeGear:{dash:stats.gear?.dashThunder??false,tribulation:stats.gear?.thunderTribulation??false,echo:stats.gear?.thunderEcho??false},
    towerStormRank:tower.storm,towerRegistrations:registrations,nativeMultiplier:stats.thunderDamageMultiplier,
    laboratory:participantForBattle(l,s,object,who)?f?.activeThunderSources??[]:[],actuallyFired:null};
}
