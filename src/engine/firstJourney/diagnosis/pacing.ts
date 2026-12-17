// Isolated scheduling candidate. Gives a host a suggestion, never changes a standing assignment.
import { CLONE_JOBS, JOURNEY_MAP } from '../../../data/clones';
import type { GameState } from '../../../types/game';
import { assignClone, cloneCapacity, cloneJobSpeed } from '../../cloneEngine';
import { daoTierStatus } from '../../daoLadderEngine';
import { MAHAYANA_REALM_INDEX } from '../../../data/realms';
import { installedPocketIds, placePocketCore } from '../../pocketCosmosEngine';
import { activeLaws, lawSlots, toggleLaw, verifiedActiveLaws } from '../../lawEngine';
import { breakthroughGates } from '../../tribulationEngine';

export function planFirstSectService(s: GameState, policy: 'sequential' | 'spare-seat') {
  const d = daoTierStatus(s, 'sect_court');
  if (d.tier !== 0 || !d.detail?.realmMet || d.familiar || !s.unlockedSystems.includes(d.system)) return null;
  // An unopened, non-auction letter can already supply the proof. Never prescribe more travel for that.
  const waitingForLetter = !s.daoEvidence.journeyChoice && !s.clones.notices.some(n => JOURNEY_MAP[n.eventId]?.kind === 'journey');
  const active = s.clones.slots.slice(0, cloneCapacity(s));
  const jobs = active.map(c => c.job);
  const next = waitingForLetter && !jobs.includes('travel') ? 'travel' :
    !s.daoEvidence.cloneService && !jobs.some(j => j === 'tower' || j === 'furnace') && s.imprintedSweepWave > 0 &&
    (policy === 'spare-seat' || !waitingForLetter) ? 'tower' : null;
  const slot = active.findIndex(c => c.job === 'idle');
  if (!next || slot < 0 || !assignClone(s, slot, next)) return null;
  return {slot,job:next,system:'clones' as const,requiresConfirmation:true as const,
    // Nominal active work only, not a promise about the timing of the next offline settlement.
    baseJobSeconds:CLONE_JOBS[next].seconds, effectiveJobSeconds:CLONE_JOBS[next].seconds / cloneJobSpeed(s,next)};
}


/** Optional recovery at the last mortal gate. Never proposes new purchases, tears down a building,
 * unequips a law or replaces the incumbent two-generation threshold with a cheaper one. */
export function planOwnedFinalProof(s: GameState) {
  if (s.realmIndex!==MAHAYANA_REALM_INDEX || s.realmSubStage!==2 || s.pendingDestinyChoices.length || s.tribulation ||
    s.refiningTrial || s.ascensionTrial || s.realmCelebration || s.ascensionResult) return null;
  const gaps=breakthroughGates(s).filter(g=>g.current<g.required);
  const requiredCore=gaps.find(g=>g.id==='pocket');
  if(requiredCore){
    const installed=installedPocketIds(s.caveGrid);
    const candidates=s.pocketCores.filter(c=>c.generation>=requiredCore.required&&!installed.has(c.id)).sort((a,b)=>a.generation-b.generation||a.id-b.id);
    for(const core of candidates)for(const row of s.caveGrid)for(const cell of row){
      if(cell.buildingId||!placePocketCore(s,core.id,cell.row,cell.col))continue;
      return {kind:'install-earned-core' as const,system:'cave' as const,id:core.id,row:cell.row,col:cell.col,
        before:requiredCore.current,after:core.generation,needsConfirmation:true as const};
    }
  }
  const law=gaps.find(g=>g.id==='laws');
  if(law && activeLaws(s).length<lawSlots(s)){
    for(const id of s.daoEvidence.verifiedLaws??[]){
      if(s.equippedLaws.includes(id))continue;
      const change=toggleLaw(s,id);
      if(change&&verifiedActiveLaws({...s,...change}).length>law.current) return {
        kind:'equip-earned-law' as const,system:'laws' as const,id,before:law.current,after:law.current+1,needsConfirmation:true as const};
    }
  }
  return null;
}
