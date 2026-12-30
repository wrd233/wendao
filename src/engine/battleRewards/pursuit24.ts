// On demand: destinations, not entitlements. No hypothetical grant or roll touches the host.
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { isStock, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import { TREASURE_POOL } from '../../data/gacha';
import type { GameState } from '../../types/game';
import { openInkFloor } from '../towerFusion';
import { getItemAvailability } from '../itemAvailability';
import { arenaVictoryTerms, arenaMasterUnlocked } from '../arenaRules';
import { readTowerItemSource } from './towerSources';
import { readArenaItemSource } from './arenaSources';
import { eligibleMissedFourth, excludedTowerRelics, towerGatheringSites } from './tower';

/** May inspect all existing relics including sweep-only species; only six real smith patterns have a bill. */
export function readBattlePursuit(s:GameState,species:string) {
  if (!Object.hasOwn(RELIC_MAP,species)) return null;
  const material=isStock(species)?ore[species]:null, target=readTowerItemSource('relic',species)!, arena=readArenaItemSource('relic',species)!;
  const stages=Object.entries(towerGatheringSites).find(([id])=>id===material)?.[1]??[];
  const floor=target.tower?.exactFirstFrontier ?? null, imprint=target.tower?.sweepMinimum ?? null,held=excludedTowerRelics(s).has(species);
  const seed=material?getItemAvailability(s,'seed',material):null;
  const farm=seed?.use.find(a=>a.mode==='sequence'&&a.action==='plant');
  return {
    species, material, heldMaterial:material?s.herbs[material]??0:null, nativeSlot:RELIC_MAP[species].slot,
    ordinary:floor===null?null:{floor,unpaid:s.bestTowerWave<floor&&!held,canEnter:openInkFloor(s,floor),repeatOrigin:false},
    catchup:species==='relic_silk_sword'&&eligibleMissedFourth(s)?{floor:5,canEnter:openInkFloor(s,5),requires:'verified-first-fifth-win' as const}:null,
    gathering:stages.map(n=>({floor:n,unpaid:s.bestTowerWave<n,canEnter:openInkFloor(s,n),
      condition:'actual-target-or-one-rolled-green' as const})),
    hall:target.tower?.advanceHall??null,
    sweep:imprint===null?null:{minimum:imprint,imprinted:s.imprintedSweepWave>=imprint,random:true},
    king:species==='relic_iron_cleaver'?{floor:5,requested:s.towerInk.requested===5,entrusted:s.towerInk.trusted===5}:null,
    arena:{fixed:arena.fixedMasters.map(id=>({id,open:arenaMasterUnlocked(s,id),withoutPact:arenaVictoryTerms(s,id,0).fullReward})),
      conditional:arena.stage, repayment:'native-master-terms' as const},
    market:{offers:target.offers,treasurePool:TREASURE_POOL.some(x=>x.kind==='relic'&&x.itemId===species),
      open:s.unlockedSystems.includes('market'),guaranteedStock:false},
    farm:material?{safeNow:!!farm?.ready&&!seed?.cropReplaced,originalCrop:seed?.cropReplaced??null,
      blockers:seed?.blockers??[],cost:seed?.needed.seedStones??null}:null,
  };
}
