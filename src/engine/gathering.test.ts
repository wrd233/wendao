import { describe, expect, it } from 'vitest';
import { HERB_MAP } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState, RecipeSignature } from '../types/game';
import { creditAlchemyResult, startAlchemyBatch, suppressedAlchemyResult } from './alchemyEngine';
import { evaluateGameCave } from './caveGrid';
import { collectRelics } from './equipmentCollection';
import { advanceGarden, GARDEN_YEAR_SEC, tendCave } from './farmEngine';
import { gatheringView, resolveGathering } from './gatheringEngine';
import { marketEndsAt, marketSession } from './ghostMarketEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { advanceSuppression, dispatchSuppression } from './towerSuppression';

const start = 1_790_000_000_000;
const period = 7_200_000;
function guest(): GameState {
  return { ...createInitialState(start), realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems,
    herbs: { green_spirit_grass: 100, crimson_ginseng: 3, jade_dew_orchid: 16 },
    pills: { qi_gathering_pill: 12, spirit_focus_pill: 2 }, bestTowerWave: 15, relicEssence: 225.25 };
}
const offer = (s: GameState, who: string, prefix: string, when = start) =>
  gatheringView(s, when).merchants.find(m => m.id === who)?.offers.find(o => o.id.startsWith(prefix));
const trade = (s: GameState, merchantId: string, offerId: string, now = start) =>
  resolveGathering(s, { session: marketSession(s, now), merchantId, offerId }, now);
function paid(s: GameState, who: string, id: string, now = start): GameState {
  const patch = trade(s, who, id, now);
  expect(patch, who + ' / ' + id).not.toBeNull();
  return { ...s, ...patch };
}
const reload = (s: GameState, now = start) => parseSave(serializeSave(s, now), now)!;

describe('雅集 · 一人一约，赴旧约不必守时', () => {
  it('只看茶帖不落档；草、丹与原仙坊货位分别真扣真发，重进不重换', () => {
    const state = guest();
    const before = structuredClone(state);
    const view = gatheringView(state, start);
    expect(view.merchants.map(m => m.title)).toEqual(['北岸采药翁', '游方道姑', '冷面剑客', '炼器老匠']);
    expect(view.merchants.every(m => m.favor === 0 && m.offers.every(o => o.kind !== 'private'))).toBe(true);
    const tea = paid(state, 'herbalist', 'green');
    const medicine = paid(tea, 'taoist', 'qi');
    expect(state).toEqual(before);
    expect(medicine.herbs.green_spirit_grass).toBe(76);
    expect(medicine.pills.qi_gathering_pill).toBe(0);
    expect(medicine.bazaar.blueprints).toEqual({ wind_bell_pavilion: 1 });
    expect(medicine.bazaar.seeds).toEqual({ crimson_ginseng: 3 });
    expect(medicine.bazaar.slots).toEqual(before.bazaar.slots);
    expect(medicine.spiritStones).toBe(before.spiritStones);
    expect(medicine.marketTurnover).toBe(before.marketTurnover);
    const back = reload(medicine);
    expect(back.bazaar.gathering?.favor).toEqual({ herbalist: 1, taoist: 1 });
    expect(offer(back, 'herbalist', 'done:trade')?.receipt).toContain('养剑风阁');
    expect(trade(back, 'herbalist', 'green')).toBeNull();
    expect(trade(back, 'taoist', 'qi')).toBeNull();
  });

  it('同场不借青眼提前取私藏；隔场先赴约，独享物入图鉴，重得不扣', () => {
    const state = guest();
    expect(trade(state, 'herbalist', 'orchid')).toBeNull();
    const gift = paid(state, 'herbalist', 'warmth');
    expect(gift.herbs.crimson_ginseng).toBe(1);
    expect(gift.bazaar.gathering?.favor).toEqual({ herbalist: 2 });
    expect(trade(gift, 'herbalist', 'warmth')).toBeNull();
    expect(trade(gift, 'herbalist', 'orchid')).toBeNull();
    const next = marketEndsAt(marketSession(gift, start));
    expect(offer(gift, 'herbalist', 'orchid', next - 1)).toBeUndefined();
    expect(offer(gift, 'herbalist', 'orchid', next)?.reward).toBe('丹火星核');
    const later = reload(gift, next + 10 * period);
    const star = paid(later, 'herbalist', 'orchid', next + 10 * period);
    expect(star.herbs.jade_dew_orchid).toBe(8);
    expect(star.ownedStarCores).toContain('alchemy_core');
    expect(star.discoveredCodex).toContain('codex_core_alchemy_core');
    expect(star.bazaar.gathering?.favor.herbalist).toBe(3);
    expect(trade(star, 'herbalist', 'orchid', next + 11 * period)).toBeNull();
    expect(offer(star, 'taoist', 'scale', next + 11 * period)).toBeUndefined();
  });

  it('相识两次也能赴约；交情各有归属，私藏古董与图纸各落一处', () => {
    const state = guest();
    state.herbs.star_purple_lingzhi = 7;
    state.herbs.ancient_star_lotus = 41;
    state.herbs.thunder_fungus = 120;
    state.herbs.snowbell = 2;
    const t1 = paid(state, 'herbalist', 'green');
    const t2 = paid(t1, 'herbalist', 'green', start + period);
    expect(offer(t2, 'herbalist', 'orchid', start + period)).toBeUndefined();
    expect(offer(t2, 'herbalist', 'orchid', start + 2 * period)).toBeDefined();
    const a = paid(paid(paid(state, 'taoist', 'ferry'), 'swordsman', 'wash'), 'smith', 'anchor');
    const t = start + period;
    const b = paid(paid(paid(a, 'taoist', 'scale', t), 'swordsman', 'lotus', t), 'smith', 'thunder', t);
    expect(b.herbs).toMatchObject({ star_purple_lingzhi: 2, ancient_star_lotus: 1, thunder_fungus: 10 });
    expect(b.ownedCurios).toContain('merchant_weights');
    expect(b.discoveredCodex).toContain('codex_curio_merchant_weights');
    expect(b.bazaar.blueprints).toEqual({ sword_corridor: 1, thunder_hall: 1 });
    expect(trade(b, 'taoist', 'scale', t + period)).toBeNull();
  });

  it('越过旧约、时钟回拨、伪造茶帖、盗换他席、损坏记录、缺一株均不交割', () => {
    const state = guest();
    const action = { session: marketSession(state, start), merchantId: 'herbalist', offerId: 'green' };
    expect(resolveGathering(state, action, start + period)).toBeNull();
    expect(resolveGathering(state, action, Number.NaN)).toBeNull();
    expect(trade(createInitialState(start), 'herbalist', 'green')).toBeNull();
    expect(trade(state, '__proto__', 'green')).toBeNull();
    expect(trade(state, 'smith', 'green')).toBeNull();
    expect(trade(state, 'herbalist', 'grow')).toBeNull();
    expect(trade(state, 'taoist', 'inscribe')).toBeNull();
    expect(trade({ ...state, herbs: { green_spirit_grass: 23 } }, 'herbalist', 'green')).toBeNull();
    expect(trade({ ...state, herbs: { green_spirit_grass: Number.POSITIVE_INFINITY } }, 'herbalist', 'green')).toBeNull();
    const done = paid(state, 'herbalist', 'green', start + period);
    expect(resolveGathering(done, action, start)).toBeNull();
    expect(trade(done, 'herbalist', 'green', start)).toBeNull();
    done.bazaar.gathering!.embers = -1;
    expect(trade(done, 'taoist', 'qi', start + period)).toBeNull();
  });
});

describe('雅集 · 要的是你拿出的那一件', () => {
  it('实际田中留满千年才可指名采珍；不拔根、不吞余获、不再多领一次', () => {
    const state = guest();
    const herb = HERB_MAP.green_spirit_grass;
    const plot = { herbId: herb.id, progressSec: 0, plantedAt: start - 2_000, keptSec: 0 };
    const wait = 1000 * GARDEN_YEAR_SEC;
    const cell = state.caveGrid[1][2];
    cell.buildingId = 'herb_plot';
    cell.farm = advanceGarden(plot, herb, wait - 1, 1, true).farm;
    expect(offer(state, 'herbalist', 'aged:')).toBeUndefined();
    cell.farm = advanceGarden(cell.farm, herb, 1, 1, true).farm;
    const id = offer(state, 'herbalist', 'aged:')!.id;
    expect(offer(state, 'herbalist', id)?.note).toContain('第2行第3列');
    const altered = structuredClone(state);
    altered.caveGrid[1][2].farm!.plantedAt++;
    expect(trade(altered, 'herbalist', id)).toBeNull();
    expect(trade(paid(state, 'herbalist', 'green'), 'herbalist', id)).toBeNull();
    const next = reload(paid(state, 'herbalist', id));
    expect(cell.farm.keptSec).toBe(wait);
    expect(next.caveGrid[1][2].farm).toEqual(plot);
    expect(next.herbs).toMatchObject({ green_spirit_grass: 100, jade_dew_orchid: 18 });
    expect(next.farmMutationRecords).toEqual(state.farmMutationRecords);
    expect(next.bazaar.blueprints).toEqual({ taiji_pool: 1 });
    expect(tendCave(next, { type: 'pluck', row: 1, col: 2 })).toBeNull();
    expect(trade(next, 'herbalist', id, start + period)).toBeNull();
  });

  it('真的题名上品和普通丹不混瓶，残片凑三合火，刷新不能再领，已有火改得洗练石', () => {
    let state = guest();
    const base = 'qi_gathering_pill';
    const key = base + '_warm_fine';
    const signature: RecipeSignature = { name: '江灯', note: 'warm' };
    state.alchemy.signatures = { [base]: signature };
    state.alchemy.mastered = { [base]: 'fierce' };
    state.pills[base + '_fine'] = 99;
    expect(offer(state, 'taoist', 'signed:')).toBeUndefined();
    for (let n = 0; n < 8; n++) {
      const brew = startAlchemyBatch(PILL_MAP[base], 'fierce', state.herbs, 0, evaluateGameCave(state), 1, false, 'lotus')!;
      const result = suppressedAlchemyResult({ ...brew.batch, signature }, 0, 0, () => .8);
      expect(result).toEqual({ pillId: key, count: 2 });
      state = { ...state, ...creditAlchemyResult({ ...state, herbs: brew.herbs }, result) };
    }
    const signed = offer(state, 'taoist', 'signed:')!;
    expect(signed.give).toBe('上品·加神识·江灯');
    expect(signed.need).toBe(4);
    for (let n = 0; n < 3; n++) {
      const time = start + n * period;
      state = reload(paid(state, 'taoist', signed.id, time), time);
      expect(state.bazaar.gathering?.embers).toBe((n + 1) % 3);
      expect(state.spiritFires.includes('nether')).toBe(n === 2);
      expect(state.pills[key]).toBe(12 - 4 * n);
      expect(state.pills[base + '_fine']).toBe(99);
      expect(state.pills[base]).toBe(12);
      expect(trade(state, 'taoist', 'qi', time)).toBeNull();
      expect(trade(state, 'taoist', signed.id, time)).toBeNull();
    }
    expect(state.discoveredSpiritFires).toEqual(['nether']);
    const later = start + 3 * period;
    expect(trade(state, 'taoist', signed.id, later)).toBeNull();
    const final = paid(state, 'taoist', offer(state, 'taoist', 'signed:', later)!.id, later);
    expect(final.spiritFires).toEqual(['nether']);
    expect(final.reforgeStones).toBe(1);
    expect(final.pills[key]).toBe(0);
  });

  it('派驻十五层真收幽蝎草，三页合为同一部天门劫书，未用余时不动', () => {
    const state = guest();
    state.towerInk = dispatchSuppression(state, 15)!;
    const patrol = { ...state, ...advanceSuppression(state, 3607) };
    expect(patrol.herbs.scorpion_grass).toBe(12);
    let step = patrol;
    for (let n = 0; n < 3; n++) {
      step = paid(step, 'swordsman', 'patrol', start + period * n);
      expect(step.herbs.scorpion_grass).toBe(8 - n * 4);
      expect(step.bazaar.scrolls.tech_thunder_gate).toBe((n + 1) % 3);
      expect(step.unlockedTechniques.includes('tech_thunder_gate')).toBe(n === 2);
    }
    expect(step.towerInk.suppressionSeconds).toBe(7);
    expect(step.techniqueStars.tech_thunder_gate).toBe(1);
    expect(step.discoveredCodex).toContain(TECHNIQUE_MAP.tech_thunder_gate.codexId);
  });

  it('未持有的器谱、佩身、赠徒、虚影、传承、淬炼与本命都不可换；只收指定闲器', () => {
    const original = guest();
    const id = 'relic_silk_sword';
    const state = { ...original, ...collectRelics(original, [id, 'relic_earth_seal']) };
    const key = 'relic:' + id;
    for (const patch of [
      { ownedRelics: ['relic_wooden_sword'] }, { equippedRelics: [id] },
      { equippedBySlot: { ...state.equippedBySlot, weapon: id } },
      { sectTeaching: { 1: { relicId: id } } }, { phantomRelicIds: [id] }, { inheritedRelicIds: [id] },
      { starterReplicaIds: [id] }, { natalWeaponId: id }, { relicStars: { [id]: 2 } }, { relicSpiritExp: { [id]: 7 } },
    ]) expect(trade({ ...state, ...patch }, 'swordsman', key)).toBeNull();
    const result = paid(state, 'swordsman', key);
    expect(result.ownedRelics).toEqual(['relic_wooden_sword', 'relic_earth_seal']);
    expect(result.historicalRelics).toContain(id);
    expect(result.relicEssence).toBe(state.relicEssence);
    expect(result.bazaar.scrolls.tech_thunder_gate).toBe(1);
    expect(trade(result, 'swordsman', key, start + period)).toBeNull();
  });

  it('留草底线既约束换物也约束赠急；不占用门中物资，不舍掉器魄余数', () => {
    const state = guest();
    state.alchemy.reserve = 100;
    expect(offer(state, 'herbalist', 'green')?.disabled).toContain('须留');
    expect(trade(state, 'herbalist', 'green')).toBeNull();
    expect(trade(state, 'herbalist', 'warmth')).toBeNull();
    state.sectLegacySupplies.fragments = 7;
    expect(trade(state, 'smith', 'pieces')).toBeNull();
    state.clones.fragments = 4;
    const craft = paid(state, 'smith', 'pieces');
    expect(craft.clones.fragments).toBe(1);
    expect(craft.sectLegacySupplies.fragments).toBe(7);
    expect(craft.reforgeStones).toBe(1);
    expect(trade(craft, 'smith', 'essence')).toBeNull();
    const spare = paid(state, 'smith', 'essence');
    expect(spare.relicEssence).toBe(45.25);
    expect(spare.reforgeStones).toBe(1);
  });
});

describe('雅集 · 留得一盏余火', () => {
  it('改方后旧瓶不冒名；别处先得幽冥毒火，旧片明示随下次换物折石一次', () => {
    const state = guest();
    state.pills.qi_gathering_pill_warm = 16;
    state.alchemy.signatures = { qi_gathering_pill: { name: '兰雪', note: 'clear' } };
    const ancient = offer(state, 'taoist', 'signed:')!;
    expect(ancient.give).toBe('加神识·聚气丹');
    const a = paid(state, 'taoist', ancient.id);
    expect(a.bazaar.gathering?.embers).toBe(1);
    const b: GameState = { ...a, spiritFires: ['nether'], discoveredSpiritFires: ['nether'] };
    const t = start + period;
    const newTerms = offer(b, 'taoist', 'signed:', t)!;
    expect(newTerms.reward).toBe('极品洗练石 ×2');
    expect(trade(b, 'taoist', ancient.id, t)).toBeNull();
    const c = paid(b, 'taoist', newTerms.id, t);
    expect(c.bazaar.gathering?.embers).toBe(0);
    expect(c.reforgeStones).toBe(2);
    expect(c.pills.qi_gathering_pill_warm).toBe(0);
    expect(trade(c, 'taoist', newTerms.id, t)).toBeNull();
  });

  it('既不吞超限图纸、洗练石、残卷，也不把一件重复登记的法宝交出两次', () => {
    const state = guest();
    state.bazaar.blueprints.wind_bell_pavilion = Number.MAX_SAFE_INTEGER;
    state.reforgeStones = Number.MAX_SAFE_INTEGER;
    state.bazaar.scrolls.tech_thunder_gate = 3;
    state.herbs.scorpion_grass = 12;
    expect(trade(state, 'herbalist', 'green')).toBeNull();
    expect(trade(state, 'smith', 'essence')).toBeNull();
    expect(trade(state, 'swordsman', 'patrol')).toBeNull();
    state.bazaar.scrolls.tech_thunder_gate = 0;
    state.ownedRelics.push('relic_silk_sword', 'relic_silk_sword');
    expect(trade(state, 'swordsman', 'relic:relic_silk_sword')).toBeNull();
  });
});
