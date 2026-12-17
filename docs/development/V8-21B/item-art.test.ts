import { describe, expect, it } from 'vitest';
import { RELICS } from '../../../src/data/relicsAndTechniques';
import { getItemArtInfo, loadItemArt } from '../../../src/data/itemArt';

describe('ID-addressed external item art', () => {
  it('maps all 49 actual configured identities to different external, non-inline plates', async () => {
    expect(RELICS).toHaveLength(49);
    const plates = await Promise.all(RELICS.map(r => loadItemArt('relic:'+r.id, 96)));
    expect(plates.every(p => p?.family === 'relic-portrait' && p.reading === 'individual' && !p.url.startsWith('data:'))).toBe(true);
    expect(new Set(plates.map(p => p?.url)).size).toBe(49);
  });
  it('distinguishes small category art from individual identity and the nine resource marks', async () => {
    const ids = ['qi','spirit','spiritStones','timeDew','immortalSeekTokens','talentPoints','daoEssence','relicEssence','heavenShards'];
    const marks = await Promise.all(ids.map(i => loadItemArt('resource:'+i,16)));
    expect(marks.every(p => p?.family === 'resource-mark')).toBe(true);
    expect(new Set(marks.map(p=>p?.url)).size).toBe(9);
    expect(getItemArtInfo('category:herb',16)?.reading).toBe('category');
    expect(getItemArtInfo('relic:relic_wooden_sword',24)?.reading).toBe('compact-portrait');
    expect(getItemArtInfo('relic:relic_wooden_sword',48)?.reading).toBe('individual');
  });
  it('will not fetch traversal, a wrong kind, a translated name, bad size or missing art', async () => {
    for (const k of [null,'resource:herb','category:spirit','relic:青竹本命剑','resource:../portraits/relic_wooden_sword','relic:relic_missing']) {
      expect(await loadItemArt(k, 48)).toBeNull();
    }
    for (const n of [0,-1,Infinity,NaN]) expect(getItemArtInfo('resource:qi',n)).toBeNull();
  });
});
