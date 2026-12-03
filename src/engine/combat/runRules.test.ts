import { describe, expect, it } from 'vitest';
import { CODEX_ENTRIES, CODEX_MAP, CODEX_SYNERGIES } from '../../data/codex';
import { HERB_MAP } from '../../data/herbs';
import { BOON_MAP, ENCOUNTERS, ROGUELIKE_BOONS } from '../../data/roguelike';
import type { CombatProfile } from '../../types/combat';
import { encounterLock, resolveEncounter, rollBoonChoices, rollEncounter, towerDamage } from './runRules';

const low: CombatProfile = { archetypes: [], realmIndex: 0, spirit: 25, spiritStones: 40 };

describe('神通、奇遇与锁妖塔分段', () => {
  it('神通签按阶段及流派加权，抽取不重复并排除已获得签', () => {
    const picks = rollBoonChoices(2, { ...low, archetypes: ['sword', 'sword'] }, [ROGUELIKE_BOONS[0]], () => 0);
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((p) => p.id)).size).toBe(3);
    expect(picks).not.toContain(ROGUELIKE_BOONS[0]);
    expect(picks.every((p) => (p.minWave ?? 0) <= 2)).toBe(true);
    const countSword = (profile: CombatProfile) => Array.from({ length: 200 }, (_, index) =>
      rollBoonChoices(15, profile, [], () => (index + .5) / 200)[0].archetype,
    ).filter((tag) => tag === 'sword').length;
    expect(countSword({ ...low, archetypes: ['sword', 'sword'] })).toBeGreaterThan(countSword(low));
  });

  it('奇遇阶段和威压条款严格生效，赌石有明确成功与失败结算', () => {
    expect(rollEncounter(2, new Set(), () => 0)).toBeNull();
    expect(rollEncounter(8, new Set([ENCOUNTERS[0].id]), () => 0)).toBe(ENCOUNTERS[1]);
    expect(encounterLock(ENCOUNTERS[0].choices[2], low)).toMatch(/110/);
    expect(encounterLock(ENCOUNTERS[1].choices[2], low)).toBe('需要筑基境界');
    const gamble = ENCOUNTERS[1].choices[1];
    expect(encounterLock(gamble, { ...low, spiritStones: 65 })).toBeNull();
    expect(resolveEncounter(gamble, () => .34).reward.herb).toEqual(['star_purple_lingzhi', 1]);
    expect(resolveEncounter(gamble, () => .35)).toEqual({ succeeded: false, reward: { heal: -.16 } });
  });

  it('重甲、净毒和阈值减伤的切换在边界层数生效', () => {
    expect(towerDamage(35, 100, 1000, 'sword')).toBe(100);
    expect(towerDamage(36, 100, 1000, 'sword')).toBeCloseTo(62);
    expect(towerDamage(36, 100, 1000, 'true')).toBe(100);
    expect(towerDamage(55, 100, 1000, 'poison')).toBe(100);
    expect(towerDamage(56, 100, 1000, 'poison')).toBeCloseTo(45);
    expect(towerDamage(76, 54, 1000, 'true')).toBeCloseTo(27);
    expect(towerDamage(76, 55, 1000, 'true')).toBe(55);
  });

  it('新内容的图鉴、套装、灵药与神通引用完整且唯一', () => {
    expect(ROGUELIKE_BOONS.length).toBeGreaterThanOrEqual(30);
    expect(CODEX_ENTRIES.length).toBeGreaterThanOrEqual(40);
    expect(CODEX_SYNERGIES.length).toBeGreaterThanOrEqual(10);
    expect(Object.keys(BOON_MAP)).toHaveLength(ROGUELIKE_BOONS.length);
    expect(Object.keys(CODEX_MAP)).toHaveLength(CODEX_ENTRIES.length);
    for (const synergy of CODEX_SYNERGIES) {
      expect(synergy.requiredCodexIds.every((id) => CODEX_MAP[id])).toBe(true);
    }
    for (const event of ENCOUNTERS) {
      expect(CODEX_MAP[event.codexId]).toBeDefined();
      expect(event.choices[0]).not.toHaveProperty('costStones');
      for (const choice of event.choices) {
        if (choice.reward.boonId) expect(BOON_MAP[choice.reward.boonId]).toBeDefined();
        if (choice.reward.herb) expect(HERB_MAP[choice.reward.herb[0]]).toBeDefined();
      }
    }
  });
});
