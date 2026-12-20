import { describe,expect,it } from 'vitest';
import type { GameState } from '../../types/game';
import { createInitialState } from '../saveEngine';
import { awardOrigin23,collectWithOrigin } from './origin23';
import { readRecovery27,recoverBattle27 } from './recovery27';

const species='relic_venom_gourd';
function passed() {
  const fresh=createInitialState(1730000000000,()=>.5);
  const current:GameState={...fresh,bestTowerWave:31,towerPeakWave:31,unlockedSystems:[...fresh.unlockedSystems,'combat'],
    towerInk:{...fresh.towerInk,started:true,seen:[4],conquered:[4],bouts:1}};
  const earlier='relic_silk_sword';
  return {...current,...collectWithOrigin(current,[earlier],awardOrigin23(current,'tower','4','frontier'))};
}
describe('positive proof of a missed fixed source',()=>{
  it('requires a legal level and provenance, not a constructed historical floor or a trophy name',()=>{
    const s=passed();
    expect(readRecovery27(s,23,species).status).toBe('recoverable');
    expect(readRecovery27({...s,relicLifetime:undefined},23,species).status).toBe('unproven');
    expect(readRecovery27({...s,bestTowerWave:21},23,species).status).toBe('closed');
    expect(readRecovery27(s,22,species).status).toBe('not-source');
    expect(readRecovery27(s,23,'__proto__').status).toBe('not-source');
  });
  it('rechecks admission, no payment for a newly acquired copy, no replay after a sale or receipt eviction',()=>{
    const s=passed(),paid={...s,...recoverBattle27(s,s,23)};
    const o=paid.relicLifetime!.items.find(x=>x.species===species)!;
    expect(o.source).toBe('tower:23:0:0:tower:23:recover27-relic_venom_gourd:0');
    expect(recoverBattle27(s,paid,23)).toBeUndefined();
    expect(recoverBattle27(paid,s,23)).toBeUndefined();
    const afterSale={...paid,ownedRelics:paid.ownedRelics.filter(x=>x!==species),
      relicLifetime:{...paid.relicLifetime!,awardReceipts:[],items:paid.relicLifetime!.items.map(x=>x.id===o.id?{...x,phase:'absent' as const,holder:null}:x)}};
    expect(readRecovery27(afterSale,23,species).status).toBe('paid');
    expect(recoverBattle27(afterSale,afterSale,23)).toBeUndefined();
  });
  it('declines an ambiguous old history rather than interpreting a blank bag or a vanished receipt as an unpaid floor',()=>{
    const s=passed(),withoutOrigin={...s,historicalRelics:[...s.historicalRelics,species]};
    expect(readRecovery27(withoutOrigin,23,species).status).toBe('unproven');
    expect(recoverBattle27(withoutOrigin,withoutOrigin,23)).toBeUndefined();
  });
});
