// On demand: provenance rules for browsing, never a list of rolled rewards or a write path.
import { ARENA_MASTERS } from '../../data/arena';
import { TREASURE_POOL } from '../../data/gacha';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { getItemIdentity, listItemCatalog, type ItemKind } from '../itemCatalog';
import { encounterTowerWindow } from './encounter23';

export function readArenaItemSource(kind:ItemKind,id:string) {
  const identity=getItemIdentity(kind,id);
  if (!identity) return null;
  const item=kind==='relic' && TREASURE_POOL.find(x=>x.kind==='relic' && x.itemId===id);
  const window=item ? encounterTowerWindow(RELIC_MAP[id].dropWave) : null;
  const newRoutes:string[]=[];
  if(window) newRoutes.push('linked-relic');
  if(window && identity.curatedOptionId || kind==='codex' && identity.curatedOptionId) newRoutes.push('distinct-choice');
  if(kind==='resource' && id==='relicEssence') newRoutes.push('material');
  if(kind==='resource' && id==='pendingCuratedPicks') newRoutes.push('distinct-choice-only');
  const fixedMasters=ARENA_MASTERS.filter(({reward:r})=>r.prize?.kind===kind && r.prize.itemId===id ||
    kind==='blueprint' && r.bonusBlueprint===id || kind==='spirit-fire' && r.spiritFire===id).map(m=>m.id);
  return {kind,id,fixedMasters,formerFullRewardOption:identity.curatedOptionId,
    retainOldQueue:identity.curatedOptionId!==null,newRoutes,
    stage:window ? {eligibleTowerFrontier:window,upperOnly:!!item&&!!item.upperRealm,
      requires:'new-or-replica-or-phantom;native-slot-usable;not-disciple-held;not-dissolved'} : null,
    reportedRoll:null};
}
export function readArenaSourceIndex(){return listItemCatalog().map(x=>readArenaItemSource(x.kind,x.id)!);}
