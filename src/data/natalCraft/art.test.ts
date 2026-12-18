import {describe,it,expect} from 'vitest';
import {listItemCatalog,getMarketItemIdentity} from '../../engine/itemCatalog';
import {PILL_MAP} from '../pills';
import {getNatalPlate,getNatalPlateByArtKey,getStudyPlate,loadNatalPlate,STUDY_PLATES} from './art';

describe('optional, identity-addressed V8-22B optical plates',()=>{
  it('resolves all 569 fixed-snapshot records; unknowns are never substituted',()=>{
    const all=listItemCatalog(); expect(all).toHaveLength(569);
    for(const item of all) for(const px of [16,24,32,48,96]){
      const p=getNatalPlate(item,px);expect(p?.item).toEqual({kind:item.kind,id:item.id});
      expect(p?.basis).not.toBe('missing'); expect(p?.plate).toBeTruthy();
    }
    for (const p of [-1,0,NaN,Infinity]) expect(getNatalPlate({kind:'resource',id:'qi'},p)).toBeNull();
    for(const id of ['../qi','__proto__','missing','qi.png']) expect(getNatalPlate({kind:'resource',id},16)).toBeNull();
    expect(getNatalPlateByArtKey('relic:relic_iron_cleaver:extra',96)).toBeNull();
    expect(getNatalPlateByArtKey('category:resource',16)).toBeNull();
  });
  it('retains all 64 exact old keys and exposes a deliberately separate independent micro cut',async()=>{
    const keys=[...new Set(listItemCatalog().flatMap(x=>x.artKey?[x.artKey]:[]))];expect(keys).toHaveLength(64);
    for(const key of keys)expect(getNatalPlateByArtKey(key,16)?.basis).not.toBe('missing');
    const a=getNatalPlateByArtKey('relic:relic_silk_sword',16),b=getNatalPlateByArtKey('relic:relic_silk_sword',32);
    expect(a?.layer).toBe('micro');expect(b?.layer).toBe('regular');
    expect(await loadNatalPlate(a)).not.toBe(await loadNatalPlate(b));
    expect(getNatalPlateByArtKey('relic:relic_iron_cleaver',24)?.basis).toBe('legacy');
    expect(getNatalPlateByArtKey('resource:qi',24)?.basis).toBe('authored');
  });
  it('covers each resource, plant, seed, flame, star, curio and derived pill with an ink-cut, not a single generic tint',()=>{
    for(const [kind,count] of [['resource',24],['herb',19],['seed',16],['spirit-fire',5],['star-core',14],['curio',30],['pill',108]] as const){
      const rows=listItemCatalog(kind);expect(rows).toHaveLength(count);
      const marks=rows.map(r=>getNatalPlate(r,16)!);expect(new Set(marks.map(p=>p.plate)).size).toBe(count);
      expect(marks.every(p=>p.basis==='authored'&&p.layer==='micro')).toBe(true);
    }
    expect(new Set(listItemCatalog('pill').map(r=>PILL_MAP[r.id].basePillId??r.id)).size).toBe(17);
    expect(getNatalPlate({kind:'herb',id:'snowbell'},24)?.plate).not.toBe(getNatalPlate({kind:'seed',id:'snowbell'},24)?.plate);
  });
  it('distinguishes merchandise from the delivered entity; a queued choice is not a codex acquisition',()=>{
    for(const x of listItemCatalog('offer')){
      const p=getNatalPlate(x,24)!,m=getMarketItemIdentity(x.id)!;
      if (m.queuesChoice){expect(p.family).toBe('queued-choice');expect(p.plate).toBe('resource--pendingCuratedPicks');}
      else{expect(p.family).toBe('sold-entity');expect(p.sourceItem).toEqual({kind:m.receipt!.kind,id:m.receipt!.id});}
    }
    expect(getNatalPlate(listItemCatalog('codex')[0],24)?.reason).toBe('codex-record');
  });
  it('never pictures an unchosen refinement just because an item has a history',async()=>{
    expect(getNatalPlate({kind:'relic',id:'relic_wooden_sword'},48)?.plate).toBe('relic:relic_wooden_sword');
    const urls=await Promise.all(STUDY_PLATES.map(t=>loadNatalPlate(getStudyPlate(t,32))));
    expect(new Set(urls).size).toBe(6);expect(urls.every(u=>u&&!u.startsWith('data:'))).toBe(true);
    expect(getStudyPlate('bamboo-deep',512)).toBeNull(); // Opening a detail page must not enlarge a compact study.
    expect(await loadNatalPlate(null)).toBeNull();
  });
});
