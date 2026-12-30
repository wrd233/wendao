// An on-demand overlay for the parallel item catalogue. Do not mutate its registry, item IDs,
// source labels for unrelated systems, old receipts or provenance to manufacture availability.
import { getItemIdentity, listItemCatalog, type ItemKind } from '../itemCatalog';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { towerRelicFloor } from './tower';

export function readTowerItemSource(kind: ItemKind, id: string) {
  const item=getItemIdentity(kind,id);
  if (!item) return null;
  const r=kind==='relic'?RELIC_MAP[id]:undefined;
  const former=r?.dropWave, frontier=r?towerRelicFloor(id):undefined;
  const hasAdvance=former!==undefined && former<=23 && frontier!==undefined && frontier>23 && !r?.upperRealm;
  const ingress=r && frontier!==undefined?['completed-frontier',...(hasAdvance?['advance-at-hall-23']:[])]:[];
  if (r?.sweepMinWave) ingress.push('sweep-serial',...(r.upperRealm?['upper-boss-roll']:[]));
  if (id==='relic_silk_sword') ingress.push('first-fifth-if-fourth-overtaken');
  if (id==='relic_iron_cleaver') ingress.push('fifth-king','entrusted-fifth-king');
  return {kind,id, sources:item.sources, uses:item.uses,offers:item.marketOffers,oldSourceGate:item.sourceGate,
    sourceGate:frontier===undefined?item.sourceGate:{...item.sourceGate,towerWave:frontier},
    priorTower:r && former!==undefined?{minimum:former,cumulative:true}:null,
    tower:r?{exactFirstFrontier:frontier??null,advanceHall:hasAdvance?23:null,sweepMinimum:r.sweepMinWave??null,upperOnly:!!r.upperRealm,ingress}:null};
}
export function readTowerSourceIndex(){return listItemCatalog().map(x=>readTowerItemSource(x.kind,x.id)!);}
