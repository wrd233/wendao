import type { GameState } from '../../../types/game';
import { gearSlots } from '../../gearSetEngine';
// Compare values, not mutable references or a wall-clock timestamp. Slow/offline
// resources are separate; do not credit them to the laboratory's reserved budget.
export const currentToken=(s:GameState,species?:string)=>JSON.stringify([s.schemaVersion,s.reincarnationCount,s.ascensionCount,
  s.realmIndex,gearSlots(s,s.trials.completed),s.equippedBySlot,s.natalWeaponId,
  s.ownedRelics,s.phantomRelicIds,s.starterReplicaIds,s.inheritedRelicIds,s.epochInheritance,
  s.retreatIntent,s.spiritStones,s.relicEssence,s.pendingRelicRoll?.relicId??null,
  Object.entries(s.sectTeaching).flatMap(([id,v])=>v.relicId?[[id,v.relicId]]:[]),
  species?[s.relicStars[species]??null,s.relicRefineLevels[species]??null,s.weaponForgeTier[species]??null,
    s.relicInscriptions[species]??null]:null]);
