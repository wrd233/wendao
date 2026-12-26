import { describe, it, expect } from 'vitest';
import { createInitialState, parseSave, serializeSave } from '../../saveEngine';
import { collectRelics, type AwardOrigin23 } from '../../equipmentCollection';
import { grantTreasure } from '../../gachaEngine';
import { readLifetime } from '../../natalCraft/lifetime/core';
import { applyGrowth } from '../../natalCraft/growth';

const wood = 'relic_wooden_sword', saber = 'relic_iron_cleaver';
const stamp = 1790000000000;
const source: AwardOrigin23 = { source:'tower', sourceId:'5', eventKey:'life1:frontier:5' };

describe('typed existing payout origin ingress', () => {
  it('accepts old narrow Pick unchanged and never ties catalog sources to unknown pointers', () => {
    const s = createInitialState(stamp);
    const narrow = { ownedRelics:s.ownedRelics, historicalRelics:s.historicalRelics, relicStars:s.relicStars,
      phantomRelicIds:s.phantomRelicIds, starterReplicaIds:s.starterReplicaIds, discoveredCodex:s.discoveredCodex };
    expect(collectRelics(narrow,[saber],source)).toEqual(collectRelics(narrow,[saber]));
    expect(collectRelics(s,[saber],{ ...source, sourceId: 'floor 5' })).toEqual(collectRelics(s,[saber]));
    const one = { ...s, ...collectRelics(s,[saber],source) };
    expect(readLifetime(one).items.find(o=>o.species===saber)?.source).toBe('tower:5:life1:frontier:5:0');
    expect(readLifetime(parseSave(serializeSave(one,stamp),stamp)!).items).toEqual(readLifetime(one).items);
    expect(collectRelics(one,[saber],source).relicLifetime).toBeUndefined();
  });
  it('replays an explicit award only once, and a legacy duplicate remains named training credit, not another original', () => {
    let s = { ...createInitialState(stamp), spiritStones:500, relicEssence:100 };
    s.herbs = { green_spirit_grass: 2 };
    for (let i=0;i<2;i++){
      const a = applyGrowth(s,{kind:'smith',species:wood,method:'plain',keep:'all'});
      if (!a.ok) throw Error(a.reason);
      s = {...s,...a.patch};
    }
    const item = {kind:'relic',itemId:wood,rarity:'rare'} as const;
    const owned = readLifetime(s).items.map(o=>o.id);
    const receipt = {...source,eventKey:'life1:old-explicit-gacha-prize-1'};
    const g = grantTreasure(s,item,receipt);
    expect(g.result.toStar).toBe(2);
    s = {...s,...g.nextState};
    const prev = s;
    expect(grantTreasure(s,item,receipt).nextState).toEqual({});
    expect(s.relicLifetime?.legacyStars?.[wood]).toBe(1);
    for (let i=0;i<4;i++) s = {...s,...grantTreasure(s,item).nextState};
    expect(s.relicLifetime?.legacyStars?.[wood]).toBe(4);
    expect(s.relicLifetime?.legacyRefine?.[wood]).toBe(1);
    expect(s.gacha.heavenShards).toBeGreaterThan(prev.gacha.heavenShards);
    expect(readLifetime(s).items.map(o=>o.id)).toEqual(owned);
    expect(readLifetime(s).items.every(o=>o.stars===1 && o.refine===0)).toBe(true);
    const a=applyGrowth(s,{kind:'allocate-star',objectId:owned[2]});
    if(!a.ok)throw Error(a.reason);
    const b=readLifetime({...s,...a.patch});
    expect(b.items.map(o=>o.stars)).toEqual([1,1,2]);
    expect(b.legacyStars?.[wood]).toBe(3);
  });
});
