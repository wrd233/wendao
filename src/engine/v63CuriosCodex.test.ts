import { describe, expect, it } from 'vitest';
import { CODEX_ENTRIES, CODEX_MAP, CODEX_SYNERGIES } from '../data/codex';
import { CURIOS, CURIO_RESONANCES, SYNTHESIS_RECIPES } from '../data/curios';
import { HERB_MAP } from '../data/herbs';
import { activeCurioResonances, claimCodexMilestone, curioSlots, displayCurio, reconcileCurios, synthesizeRecipe } from './curioEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

const base = () => ({ ...createInitialState(1000), daoTiers: { market_tycoon: 2 }, realmIndex: 8 });

describe('V6.3 博古架与万象仙录', () => {
  it('图鉴覆盖新物品，羁绊与合炼引用有效', () => {
    expect(CURIOS).toHaveLength(30);
    expect(CURIO_RESONANCES).toHaveLength(8);
    expect(SYNTHESIS_RECIPES).toHaveLength(16);
    expect(CODEX_ENTRIES.length).toBeGreaterThanOrEqual(160);
    expect(CODEX_SYNERGIES).toHaveLength(22);
    expect(SYNTHESIS_RECIPES.flatMap(({ materials }) => materials.filter(([kind, id]) => kind === 'herb' && !Object.hasOwn(HERB_MAP, id)).map((material) => String(material[1])))).toEqual([]);
    expect(CODEX_SYNERGIES.flatMap((synergy) => synergy.requiredCodexIds).filter((id) => !CODEX_MAP[id])).toEqual([]);
  });

  it('合炼先检查整张配方，扣款、奖励、图鉴一次落档', () => {
    const state = { ...base(), herbs: { jade_dew_orchid: 4 }, spirit: 115 };
    expect(synthesizeRecipe(state, 'verdant_core')).toBeNull();
    expect(state.herbs.jade_dew_orchid).toBe(4);
    const funded = { ...state, spirit: 120 };
    const patch = synthesizeRecipe(funded, 'verdant_core')!;
    expect(patch).toMatchObject({ spirit: 0, herbs: { jade_dew_orchid: 0 }, ownedStarCores: ['alchemy_core'] });
    expect(patch.discoveredCodex).toContain('codex_core_alchemy_core');
    expect(synthesizeRecipe({ ...funded, ...patch }, 'verdant_core')).toBeNull();
  });

  it('合炼只消耗多余图纸，已收录的奇观仍可建造', () => {
    const state = { ...base(), clones: { ...base().clones, fragments: 4 } };
    const blueprint = (count: number) => ({ ...state, bazaar: { ...state.bazaar, blueprints: { wind_bell_pavilion: count } } });
    expect(synthesizeRecipe(blueprint(2), 'cave_core')).toBeNull();
    expect(synthesizeRecipe(blueprint(3), 'cave_core')?.bazaar?.blueprints.wind_bell_pavilion).toBe(1);
  });

  it('不同活动授予奇珍，展品共鸣进入战力，奖励不能重复领取', () => {
    const state = { ...base(), towerPeakWave: 20, defeatedMasters: ['lu_qingsong'] as ReturnType<typeof base>['defeatedMasters'] };
    const next = reconcileCurios(state, ['jade_dew_orchid']);
    expect(next.ownedCurios).toEqual(expect.arrayContaining(['bronze_mirror', 'sword_rubbing', 'hero_tassel', 'seed_amber']));
    let show = { ...state, ...next };
    show = { ...show, ...displayCurio(show, 'sword_rubbing', true) };
    show = { ...show, ...displayCurio(show, 'hero_tassel', true) };
    expect(displayCurio(show, 'bronze_mirror', true)).toBeNull();
    expect(activeCurioResonances(show).map(({ id }) => id)).toEqual(['sword_tomb']);
    expect(computeDerivedStats(show).swordDamage).toBeGreaterThan(computeDerivedStats({ ...show, equippedCurios: [] }).swordDamage);
    expect(parseSave(serializeSave(show, 1000), 1000)?.equippedCurios).toEqual(show.equippedCurios);
    const collector = { ...show, discoveredCodex: CODEX_ENTRIES.slice(0, 80).map(({ id }) => id) };
    const claim = claimCodexMilestone(collector, 80)!;
    expect(curioSlots({ ...collector, ...claim })).toBe(6);
    expect(claimCodexMilestone({ ...collector, ...claim }, 80)).toBeNull();
  });
});
