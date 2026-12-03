import { describe, expect, it } from 'vitest';
import { CONSTELLATIONS } from '../data/constellations';
import { GOLDEN_CORE_REALM_INDEX, REALMS } from '../data/realms';
import { STAR_CORES } from '../data/starCores';
import { STAR_PALACES, TALENT_MAP, TALENT_NODES } from '../data/talents';
import { StarBattle } from './combat/starBattle';
import { constellationAffinity, constellationSlots, lightConstellation, setConstellationActive, socketStarCore } from './constellationEngine';
import { advanceDaoTier } from './daoLadderEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { applyTalentPreset, saveTalentPreset, talentUnlockStatus, unlockTalent } from './talentEngine';

const base = () => ({ ...createInitialState(1000), daoTiers: { talent_sovereign: 3 }, realmIndex: 8, talentPointsEarned: 96, talentPoints: 96 });
const ranks = (...ids: string[]) => ids.reduce((state, id) => {
  const patch = unlockTalent(state, id);
  expect(patch, id).toBeTruthy();
  return { ...state, ...patch };
}, base());
const sword = () => ranks('path_breath', 'sword_pair', 'sword_warmth', 'sword_break', 'sword_streak', 'sword_infinite', 'sword_return');

describe('V6.1 问道星盘', () => {
  it('节点数量、坐标、星宫分叉与终极基石', () => {
    expect(TALENT_NODES).toHaveLength(135);
    expect(new Set(TALENT_NODES.map(({ id }) => id)).size).toBe(135);
    expect(TALENT_NODES.every(({ x, y }) => x >= 0 && x <= 100 && y >= 0 && y <= 100)).toBe(true);
    for (const palace of STAR_PALACES) {
      const nodes = TALENT_NODES.filter(({ branch }) => branch === palace);
      expect(nodes).toHaveLength(16);
      expect(nodes.filter(({ apex }) => apex)).toHaveLength(1);
      expect(new Set(nodes.flatMap(({ exclusiveGroup }) => exclusiveGroup ? [exclusiveGroup] : [])).size).toBe(2);
    }
    expect(CONSTELLATIONS).toHaveLength(12);
    expect(STAR_CORES).toHaveLength(14);
    const gold = { ...base(), realmIndex: GOLDEN_CORE_REALM_INDEX, unlockedSystems: REALMS[GOLDEN_CORE_REALM_INDEX].unlocksSystems, daoTiers: {} };
    const allocation = ['path_breath', 'sword_pair', 'sword_warmth', 'sword_break', 'sword_streak', 'sword_many', 'sword_upper']
      .reduce((state, id) => ({ ...state, ...unlockTalent(state, id) }), gold);
    expect(advanceDaoTier(allocation, 'talent_sovereign')).toMatchObject({ daoTiers: { talent_sovereign: 1 } });
  });

  it('多重投入、星宫放大和方案还原可进入实际面板数值', () => {
    const start = sword();
    const mid = { ...start, ...unlockTalent(start, 'sword_upper') };
    const next = { ...mid, ...unlockTalent(mid, 'sword_upper') };
    expect(next.talentRanks.sword_upper).toBe(2);
    expect(next.unlockedTalents.filter((id) => id === 'sword_upper')).toHaveLength(1);
    expect(computeDerivedStats(next).swordDamage).toBeGreaterThan(computeDerivedStats(mid).swordDamage);
    const owned = { ...next, ownedStarCores: ['sword_core' as const] };
    const equipped = { ...owned, ...socketStarCore(owned, 0, 'sword_core') };
    expect(computeDerivedStats(equipped).swordDamage).toBeGreaterThan(computeDerivedStats(next).swordDamage);
    const saved = { ...equipped, ...saveTalentPreset(equipped, 0, '青冥') };
    const restored = parseSave(serializeSave(saved, 1000), 1000)!;
    expect(restored.talentRanks).toEqual(equipped.talentRanks);
    expect(applyTalentPreset(restored, 0)?.starCoreSockets[0]).toBe('sword_core');
  });

  it('破界只允许一枚断开节点，且不可跳过终极基石前置', () => {
    const owned = { ...base(), reincarnationCount: 1, ownedStarCores: ['boundary_core' as const] };
    const equipped = { ...owned, ...socketStarCore(owned, 0, 'boundary_core') };
    expect(talentUnlockStatus(equipped, TALENT_MAP.sword_apex)).toBe('prerequisite');
    const bypassed = { ...equipped, ...unlockTalent(equipped, 'sword_upper') };
    expect(talentUnlockStatus(bypassed, TALENT_MAP.thunder_upper)).toBe('prerequisite');
    expect(unlockTalent(bypassed, 'sword_upper')?.talentRanks.sword_upper).toBe(2);
  });

  it('星宿消费、亲和、席位和提频生效', () => {
    const start = sword();
    expect(constellationAffinity(start).pojun).toBe(6);
    const lit = { ...start, ...lightConstellation(start, 'pojun') };
    expect(lit.talentPoints).toBe(start.talentPoints - 2);
    const active = { ...lit, ...setConstellationActive(lit, 'pojun', true) };
    expect(constellationSlots(active)).toBe(3);
    expect(constellationSlots({ ...active, realmIndex: 11, ascensionCount: 1 })).toBe(4);
    const stars = computeDerivedStats(active).stars;
    expect(new StarBattle().advance(8, stars, 100)).toBe(true);
    const owned = { ...active, ownedStarCores: ['constellation_core' as const] };
    const enhanced = { ...owned, ...socketStarCore(owned, 0, 'constellation_core') };
    expect(new StarBattle().advance(6, computeDerivedStats(enhanced).stars, 100)).toBe(true);
  });
});
