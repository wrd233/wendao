import { describe, expect, it } from 'vitest';
import { CONCORD_REALM_INDEX, getRealmByIndex } from '../data/realms';
import type { GameState } from '../types/game';
import { meridianDisclosure, starDisclosure, swordDisclosure } from './cultivationDisclosure';
import { extraordinaryMeridiansUnlocked, natalSlotUnlocked, starExtensionsUnlocked } from './progressionUnlocks';
import { createInitialState } from './saveEngine';

const fresh = (patch: Partial<GameState> = {}): GameState => ({ ...createInitialState(1_000, () => .5), ...patch });
const ranks = (tier: number) => ({ gear_soul: tier, meridian_innate: tier, talent_sovereign: tier });
const disclosed = (s: GameState) => [swordDisclosure(s), starDisclosure(s), meridianDisclosure(s)];

describe('修身三境 · 现有进度只加不减，是否能用仍看原规则', () => {
  it.each([0, 1, 2, 3, 4])('只有本世 %i 阶时逐层显露，不改档', tier => {
    const s = fresh({ daoTiers: ranks(tier) });
    const before = JSON.stringify(s);
    const middle = tier >= 2, late = tier >= 3;
    expect(disclosed(s)).toEqual([
      { arts: tier >= 1, sets: middle, lock: middle, combos: middle, natal: late, inscriptions: late, scrolls: late },
      { extensions: middle, fusion: middle, laws: late },
      { regular: middle, temper: middle, extraordinary: late, routes: late },
    ]);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('历世高阶、已觉醒或旧版完整道印都可回看，不能凭回忆越阶操作', () => {
    const seals: GameState['awakenedSingularities'] = ['gear_soul', 'meridian_innate', 'talent_sovereign'];
    const full = disclosed(fresh({ daoTiers: ranks(4) }));
    for (const s of [
      fresh({ everDaoTiers: ranks(3) }), fresh({ everAwakenedSingularities: seals }),
      fresh({ awakenedSingularities: seals }),
      fresh({ legacyV20Privileges: { fullSeals: seals, natalSlot: false, sectInfusion: false } }),
    ]) {
      expect(disclosed(s)).toEqual(full);
      expect(natalSlotUnlocked(s) || starExtensionsUnlocked(s) || extraordinaryMeridiansUnlocked(s)).toBe(false);
    }
  });

  it('没有记录阶位也能认出实物：三境均可展开，但不把有宝物当成已升阶', () => {
    const s = fresh({
      weaponForgeTier: { relic_cloud_sword: 2 }, techniqueBranch: { tech_qingyun_sword: 'b' },
      trials: { activeId: null, completed: ['lone_sword'] }, swordGrimoire: ['echo'],
      relicInscriptions: { relic_cloud_sword: { id: 'thunder', tierId: 'jade' } },
      learnedLaws: ['sumeru_wheel'], ownedStarCores: ['sword_core'], unlockedTalents: ['fusion_sword'],
      unlockedMeridians: ['great_cycle'],
    });
    expect(disclosed(s)).toEqual(disclosed(fresh({ daoTiers: ranks(4) })));
    expect(s.daoTiers).toEqual({});
  });

  it('剑道锁住第 0 条、待选洗练、旧本命位及器灵各自保护，不串开别的内容', () => {
    const s = fresh();
    expect(swordDisclosure(fresh({ relicLockedAffix: { relic_cloud_sword: 0 } })))
      .toMatchObject({ lock: true, natal: false, scrolls: false });
    expect(swordDisclosure(fresh({ pendingRelicRoll: {
      relicId: 'relic_cloud_sword', affixes: [{ id: 'keen', grade: 1 }, { id: 'qi', grade: 2 }],
    } })).lock).toBe(true);
    expect(swordDisclosure(fresh({ legacyV20Privileges: { fullSeals: [], natalSlot: true, sectInfusion: false } })))
      .toMatchObject({ natal: true, combos: false });
    expect(swordDisclosure({ ...s, trackedGearSetId: 'qingming' }).sets).toBe(true);
    expect(swordDisclosure(fresh({ boundSwordSpirits: { relic_cloud_sword: 'lone' } })).scrolls).toBe(true);
    expect(swordDisclosure(fresh({ daoEvidence: { combatCombos: ['combo'] } })).combos).toBe(true);
    expect(swordDisclosure(fresh({ swordTrials: { ...s.swordTrials, thunderProof: true } })).inscriptions).toBe(true);
  });

  it('星核、已亮或在位的星宿、旧星图均可找回；星核碎片不当整枚', () => {
    for (const s of [
      fresh({ ownedStarCores: ['sword_core'] }), fresh({ starCoreSockets: [null, 'body_core'] }),
      fresh({ litConstellations: ['tianji'] }), fresh({ activeConstellations: ['baihu'] }),
      fresh({ talentPresets: [null, { name: '初星', talentRanks: {}, activeConstellations: [], starCoreSockets: ['body_core'] }] }),
    ]) expect(starDisclosure(s)).toEqual({ extensions: true, fusion: false, laws: false });
    expect(starDisclosure(fresh({ starCoreShards: 1 })).extensions).toBe(false);
  });

  it('合体、已悟、已织或已有亲证各自能找回十二法则', () => {
    expect(starDisclosure(fresh({ realmIndex: CONCORD_REALM_INDEX - 1 })).laws).toBe(false);
    for (const s of [
      fresh({ realmIndex: CONCORD_REALM_INDEX }), fresh({ learnedLaws: ['wall_word'] }),
      fresh({ equippedLaws: ['sumeru_wheel'] }), fresh({ daoEvidence: { verifiedLaws: ['mirror_imprint'] } }),
    ]) expect(starDisclosure(s).laws).toBe(true);
  });

  it('百会、正经、淬体或真有溢灵才提前展开中层，恰好满气不算溢出', () => {
    const cap = getRealmByIndex(0).qiCap;
    expect(meridianDisclosure(fresh({ qi: cap })).temper).toBe(false);
    for (const s of [
      fresh({ qi: cap + 1 }), fresh({ unlockedMeridians: ['small_cycle'] }),
      fresh({ unlockedMeridians: ['taiyin_hand'] }), fresh({ bodyTemperExp: 1 }),
    ]) expect(meridianDisclosure(s)).toEqual({ regular: true, temper: true, extraordinary: false, routes: false });
  });

  it('任督、已通奇经、继承道证与曾经行气都保留路线入口', () => {
    for (const s of [
      fresh({ unlockedMeridians: ['great_cycle'] }), fresh({ unlockedMeridians: ['yang_qiao'] }),
      fresh({ greaterMeridianRoute: 'body' }), fresh({ daoEvidence: { previousMeridianRoute: 'thunder' } }),
      fresh({ daoEvidence: { usedMeridianRoutes: ['sword'] } }), fresh({ carriedProofId: 'meridian_innate' }),
      fresh({ meridianOverclockLevel: 1 }),
    ]) expect(meridianDisclosure(s)).toEqual({ regular: true, temper: true, extraordinary: true, routes: true });
  });
});
