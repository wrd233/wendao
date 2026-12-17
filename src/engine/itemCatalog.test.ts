import { describe, expect, it } from 'vitest';
import { BAZAAR_PRODUCT_MAP } from '../data/bazaar';
import { RELICS, TECHNIQUES } from '../data/relicsAndTechniques';
import { HERBS } from '../data/herbs';
import { PILLS } from '../data/pills';
import { CURATED_OPTION_MAP } from './curatedPickEngine';
import { getItemIdentity, getMarketItemIdentity, listItemCatalog } from './itemCatalog';

// Independent, reviewed identity/slot vector for the frozen 49. Keeping names out of
// this expectation means a translation or an intentional display-name alias cannot move a piece.
const slots = {
  weapon: 'cloud_sword danhuo_fan iron_cleaver jiuxiao_spear jiuyou_blade mingwang_staff roaring_sword shennian_sword silk_sword taichu_edge taixu_blade tianji_sword wooden_sword zhoutian_ruler',
  armor: 'danhuo_robe dusk_brocade jiuxiao_armor jiuyou_robe mingwang_armor qingming_robe shennian_armor star_sail tianji_robe water_mirror zhoutian_robe',
  artifact: 'earth_seal heaven_drum ink_lantern lucent_vessel mingwang_pagoda primordial_gourd qingming_case star_cannon star_palace sun_furnace thunder_box venom_gourd wandering_seal',
  ornament: 'danhuo_beads hidden_jade jade_thunder_chime moon_bell qingming_mark shennian_mask spider_ring taixu_orbit tianji_coin wood_token zhoutian_beads',
} as const;

describe('scene-only item catalog', () => {
  it('matches the entire frozen ID/slot vector including all same-school different-slot relics', () => {
    const rows = listItemCatalog('relic');
    expect(rows).toHaveLength(49);
    for (const [slot, ids] of Object.entries(slots)) {
      expect(rows.filter(r => r.slot === slot).map(r => r.id).sort()).toEqual(ids.split(' ').map(id => 'relic_' + id).sort());
    }
    for (const r of RELICS) expect(getItemIdentity('relic', r.id)).toMatchObject({
      id: r.id, name: r.name, slot: r.slot, archetype: r.archetype, rarity: r.rarity, codexId: r.codexId, artKey: 'relic:' + r.id
    });
    expect(new Set(rows.map(r => r.artKey)).size).toBe(49);
  });

  it('covers all consumables, techniques and actual curated IDs, not just the 32 observed in the sample', () => {
    for (const [kind, source] of [['technique', TECHNIQUES], ['herb', HERBS], ['pill', PILLS]] as const) {
      expect(listItemCatalog(kind).map(x => x.id).sort()).toEqual(source.map(x => x.id).sort());
      for (const x of source) expect(getItemIdentity(kind, x.id)?.name).toBe(x.name);
    }
    for (const opt of Object.values(CURATED_OPTION_MAP)) expect(getItemIdentity(opt.kind, opt.targetId)?.curatedOptionId).toBe(opt.id);
    expect(listItemCatalog('relic').filter(r => r.curatedOptionId)).toHaveLength(37);
    const all = listItemCatalog(); expect(new Set(all.map(r => r.kind + ':' + r.id)).size).toBe(all.length);
    expect(getItemIdentity('herb', 'jade_dew_orchid')?.artKey).not.toBe(getItemIdentity('seed', 'jade_dew_orchid')?.artKey);
    expect(getItemIdentity('codex', 'codex_herb_jade_orchid')?.unit).toBe('entry');
  });

  it('matches each shop SKU to the actual immediate delivery, distinguishing a codex box from selected codex', () => {
    for (const p of Object.values(BAZAAR_PRODUCT_MAP)) {
      const i = getMarketItemIdentity(p.id);
      expect(i?.offer?.id).toBe(p.id);
      expect(i?.queuesChoice || i?.receipt !== null).toBe(true);
    }
    expect(getMarketItemIdentity('codex:codex_herb_jade_orchid')).toMatchObject({ receipt: null, queuesChoice: true });
    expect(getMarketItemIdentity('token:large')).toMatchObject({ receipt: { kind: 'resource', id: 'immortalSeekTokens' }, amount: 3 });
    expect(getMarketItemIdentity('relic-blank:relic_thunder_box')).toMatchObject({ receipt: { id: 'relic_thunder_box', kind: 'relic' } });
    expect(getItemIdentity('codex', 'codex_herb_jade_orchid')?.sources).not.toContain('market:codex:codex_herb_jade_orchid');
  });

  it('does not infer identity by names, by prototype properties, by material rarity or by archetype', () => {
    expect(getItemIdentity('relic', '青竹本命剑')).toBeNull();
    expect(getItemIdentity('relic', 'relic_wooden_sword ')).toBeNull();
    expect(getItemIdentity('herb', '__proto__')).toBeNull();
    expect(getMarketItemIdentity('constructor')).toBeNull();
    expect(getItemIdentity('relic', 'relic_qingming_case')?.slot).not.toBe('weapon');
    expect(getItemIdentity('relic', 'relic_shennian_mask')?.slot).not.toBe('armor');
    expect(getItemIdentity('technique', 'tech_cloud_step')?.slot).toBeNull();
    expect(getItemIdentity('pill', 'waste_pill')?.rarity).toBeNull();
    expect(getItemIdentity('resource', 'spirit')?.glossaryKey).not.toBe('spiritSense');
  });

  it('traces a source only to a matching target and links real consumers', () => {
    expect(getItemIdentity('relic', 'relic_shennian_mask')?.sources).toContain('side-quest:puppet_master');
    expect(getItemIdentity('relic', 'relic_qingming_case')?.sources).toContain('side-quest:four_swords');
    expect(getItemIdentity('relic', 'relic_qingming_robe')?.sources).toContain('synthesis:sword_robe');
    expect(getItemIdentity('relic', 'relic_wooden_sword')?.sources).not.toContain('tower-drop');
    expect(getItemIdentity('herb', 'green_spirit_grass')?.uses).toContain('alchemy:qi_gathering_pill');
    expect(getItemIdentity('herb', 'green_spirit_grass')?.uses).not.toContain('alchemy:qi_gathering_pill_fine');
    expect(getItemIdentity('star-core', 'sword_core')?.sources).toContain('tower-boss:20');
    expect(getItemIdentity('resource', 'relicEssence')?.sources.some(s => s.startsWith('chapter:'))).toBe(true);
  });
});
