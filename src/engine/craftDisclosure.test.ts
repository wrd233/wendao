import { describe, expect, it } from 'vitest';
import { GOLDEN_CORE_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import type { GameState } from '../types/game';
import { createEmptyCaveGrid } from './caveGrid';
import { alchemyDisclosure, caveDisclosure, marketDisclosure } from './craftDisclosure';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, caveWondersUnlocked, pocketCoresUnlocked } from './progressionUnlocks';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

const now = 1_790_000_000_000;
function novice(tier = 0): GameState {
  return {
    ...createInitialState(now), realmIndex: 3, unlockedSystems: REALMS[3].unlocksSystems,
    daoTiers: { market_tycoon: tier, cave_world: tier, alchemy_sage: tier },
  };
}
const noMarket = { appraisal: false, night: false, gathering: false, seeking: false };
const noCave = { defense: false, wonders: false, blueprints: false, expansion: false, pocket: false };
const noKiln = { experiments: false, advanced: false };

describe('百艺逐阶披露 · 只读当前与历世证据，不写回权限', () => {
  it.each([0, 1, 2, 3, 4])('三道各自达到 %i 阶时，只出现本阶及之前的入口', tier => {
    const state = novice(tier);
    expect(marketDisclosure(state)).toEqual({ appraisal: tier >= 2, night: tier >= 2, gathering: tier >= 3, seeking: tier >= 4 });
    expect(caveDisclosure(state)).toEqual({ defense: tier >= 2, wonders: tier >= 2, blueprints: tier >= 2, expansion: tier >= 3, pocket: tier >= 3 });
    expect(alchemyDisclosure(state)).toEqual({ experiments: tier >= 2, advanced: tier >= 3 });
  });

  it('金丹灵识只点亮夜渡，炼虚只额外恢复洞天；一境不替别境升阶', () => {
    const state = { ...novice(1), realmIndex: GOLDEN_CORE_REALM_INDEX };
    expect(marketDisclosure(state)).toEqual({ ...noMarket, appraisal: true, night: true });
    expect(caveDisclosure(state)).toEqual(noCave);
    expect(alchemyDisclosure(state)).toEqual(noKiln);
    expect(alchemyExperimentsUnlocked(state)).toBe(true);
    expect(caveWondersUnlocked(state)).toBe(true);
    expect(caveDisclosure({ ...state, realmIndex: VOID_REALM_INDEX })).toEqual(caveDisclosure(novice(3)));
    state.daoTiers = { market_tycoon: 4 };
    expect(caveDisclosure(state)).toEqual(noCave);
    expect(alchemyDisclosure(state)).toEqual(noKiln);
  });

  it('历世已开的页签跨存读保留，不冒充今世阶位或修改旧册', () => {
    const old = novice();
    old.everDaoTiers = { market_tycoon: 4, cave_world: 3, alchemy_sage: 3 };
    const state = parseSave(serializeSave(old, now), now)!;
    expect(state).not.toBeNull();
    const before = structuredClone(state);
    expect(marketDisclosure(state)).toEqual(marketDisclosure(novice(4)));
    expect(caveDisclosure(state)).toEqual(caveDisclosure(novice(3)));
    expect(alchemyDisclosure(state)).toEqual(alchemyDisclosure(novice(3)));
    expect(pocketCoresUnlocked(state)).toBe(false);
    expect(alchemyFireUnlocked(state)).toBe(false);
    expect(state).toEqual(before);
  });

  it('旧印与已唤醒大道也保留入口', () => {
    const state = novice();
    state.legacyV20Privileges = { fullSeals: ['market_tycoon'], natalSlot: false, sectInfusion: false };
    state.everAwakenedSingularities = ['cave_world'];
    state.awakenedSingularities = ['alchemy_sage'];
    expect(marketDisclosure(state)).toEqual(marketDisclosure(novice(4)));
    expect(caveDisclosure(state)).toEqual(caveDisclosure(novice(3)));
    expect(alchemyDisclosure(state)).toEqual(alchemyDisclosure(novice(3)));
  });
});

describe('万宝仙坊 · 各自有据才露签', () => {
  it('鬼市旧簿与雅集青眼各自恢复，不牵连问剑', () => {
    const state = novice();
    state.bazaar.ghost = { session: 1, seed: 1, realm: 3, deals: {}, grudges: [] };
    expect(marketDisclosure(state)).toEqual({ ...noMarket, appraisal: true, night: true });
    delete state.bazaar.ghost;
    state.bazaar.gathering = { session: 1, favor: { herbalist: 1 }, invitations: {}, exchanged: {}, embers: 0 };
    expect(marketDisclosure(state)).toEqual({ ...noMarket, gathering: true });
  });

  it('令、残片、定轨、寻宝历史任一项均可单独续接问剑', () => {
    const state = novice();
    const expected = { ...noMarket, seeking: true };
    expect(marketDisclosure({ ...state, immortalSeekTokens: 1 })).toEqual(expected);
    for (const item of [{ heavenShards: 1 }, { totalDraws: 1 }, { pityEpic: 1 },
      { upTechniqueId: 'tech_qingyun_sword' }, { upRelicId: 'relic_wooden_sword' }]) {
      expect(marketDisclosure({ ...state, gacha: { ...state.gacha, ...item } })).toEqual(expected);
    }
  });

  it('主线、浮层和正在浏览的末令页不丢焦；常市奇匣、许愿不误开高阶', () => {
    const state = novice();
    for (const route of [{ guide: 'market-gacha' }, { tab: 'seeking' }, { sheet: 'market:exchange' },
      { sheet: 'market:up:relic' }, { sheet: 'market:up:technique' }]) {
      expect(marketDisclosure(state, route)).toEqual({ ...noMarket, seeking: true });
    }
    expect(marketDisclosure(state, { tab: 'night' })).toEqual({ ...noMarket, appraisal: true, night: true });
    expect(marketDisclosure(state, { tab: 'gathering' })).toEqual({ ...noMarket, gathering: true });
    expect(marketDisclosure(state, { guide: 'market-oddity', sheet: 'market:slot:7' })).toEqual(noMarket);
    expect(marketDisclosure(state, { sheet: 'market:wish' })).toEqual(noMarket);
    expect(marketDisclosure(state)).toEqual(noMarket);
  });
});

describe('五方洞府 · 不挡寻龙、落位与复阵', () => {
  it('真实图纸、已建奇观、阵图与继承权，低阶仍可回看', () => {
    const state = novice();
    const grid = createEmptyCaveGrid();
    grid[0][0].buildingId = 'taiji_pool';
    const cases: Partial<GameState>[] = [
      { bazaar: { ...state.bazaar, blueprints: { sword_corridor: 1 } } },
      { caveGrid: grid }, { caveBlueprint: grid.map(row => row.map(cell => cell.buildingId)) },
      { daoUpgrades: { dao_cave_blueprint: 1 } }, { immortalTalents: { everlasting_chart: 1 } },
      { carriedProofId: 'cave_world' }, { daoEvidence: { placedWonder: true } },
      { daoClues: [{ dao: 'cave_world', source: 'cave', anchor: { row: 1, col: 1 }, verified: false }] },
    ];
    for (const proof of cases) expect(caveDisclosure({ ...state, ...proof })).toEqual(caveDisclosure(novice(2)));
    state.bazaar.blueprints.taiji_pool = 0;
    expect(caveDisclosure(state)).toEqual(noCave);
  });

  it('六方阵、封装旧证与在库洞天分别恢复高阶', () => {
    const cases: Partial<GameState>[] = [
      { caveGrid: createEmptyCaveGrid(6) }, { daoEvidence: { sealedCore: 1 } },
      { pocketCores: [{ id: 1, generation: 1, qiPerSec: 1, spiritPerSec: 1, relicExpPerSec: 1 }] },
    ];
    for (const proof of cases) expect(caveDisclosure({ ...novice(), ...proof })).toEqual(caveDisclosure(novice(3)));
  });

  it('单次跳转只展开目标；基础阵谱与灵田不误开奇观', () => {
    const state = novice();
    for (const route of [{ guide: 'cave-wonders' }, { guide: 'cave-building-taiji_pool' },
      { sheet: 'cave:wonders' }, { sheet: 'cave:building:sword_corridor' }]) {
      expect(caveDisclosure(state, route)).toEqual({ ...noCave, wonders: true });
    }
    for (const route of [{ guide: 'pocket-seal' }, { guide: 'pocket-place-1' }, { guide: 'pocket-prepare' },
      { sheet: 'cave:pocket' }, { sheet: 'cave:pocket-confirm' }, { sheet: 'cave:pocket-core:1' }]) {
      expect(caveDisclosure(state, route)).toEqual({ ...noCave, pocket: true });
    }
    expect(caveDisclosure(state, { sheet: 'cave:blueprint' })).toEqual({ ...noCave, blueprints: true });
    expect(caveDisclosure(state, { guide: 'cave-expansion' })).toEqual({ ...noCave, expansion: true });
    expect(caveDisclosure(state, { sheet: 'cave:expansion' })).toEqual({ ...noCave, expansion: true });
    expect(caveDisclosure(state, { guide: 'cave-layout', sheet: 'cave:layout' })).toEqual(noCave);
    expect(caveDisclosure(state, { guide: 'cave-building-herb_plot', sheet: 'cave:building:herb_plot' })).toEqual(noCave);
    expect(caveDisclosure(state)).toEqual(noCave);
  });
});

describe('控火丹房 · 残卷与丹劫不混', () => {
  it('承证、残方、已悟古方与在炉试药分别恢复试药', () => {
    const state = novice();
    const cases: Partial<GameState>[] = [
      { carriedProofId: 'alchemy_sage' }, { learnedRecipes: ['hidden_frost_breath'] },
      { daoClues: [{ dao: 'alchemy_sage', source: 'clones', verified: false }] },
      { daoEvidence: { experimentalRecipes: ['hidden_void_bloom'] } },
      { alchemy: { ...state.alchemy, batch: { recipeId: 'waste_pill', elapsedSec: 1, durationSec: 6,
        fireMode: 'gentle', corrupted: false, failChance: 1, experiment: true } } },
    ];
    for (const proof of cases) expect(alchemyDisclosure({ ...state, ...proof })).toEqual({ ...noKiln, experiments: true });
  });

  it('已有火种、战备丹本体及上品、战备位和成功或失败丹劫均放行；零库存不算', () => {
    const cases: Partial<GameState>[] = [
      { spiritFire: 'lotus' }, { spiritFires: ['lotus'] }, { discoveredSpiritFires: ['thunder'] },
      { inheritedSpiritFire: 'moon' }, { pills: { battle_focus: 1 } }, { pills: { battle_life_fine: 1 } },
      { battlePillSlots: ['battle_fury', null] }, { daoEvidence: { potionTrials: 1 } },
      { daoEvidence: { failedPotionTrials: 1 } }, { daoClues: [{ dao: 'alchemy_sage', source: 'alchemy', verified: false }] },
    ];
    for (const proof of cases) expect(alchemyDisclosure({ ...novice(), ...proof })).toEqual({ ...noKiln, advanced: true });
    expect(alchemyDisclosure({ ...novice(), pills: { battle_life: 0, qi_gathering_pill: 5 } })).toEqual(noKiln);
  });

  it('试药、火匣与战备各自跟随聚光；普通玉瓶、炉务不展开', () => {
    const state = novice();
    for (const route of [{ guide: 'alchemy-experiment' }, { guide: 'alchemy-clues' }, { sheet: 'alchemy:experiment' }, { sheet: 'alchemy:clues' }]) {
      expect(alchemyDisclosure(state, route)).toEqual({ ...noKiln, experiments: true });
    }
    for (const route of [{ guide: 'alchemy-fires' }, { guide: 'alchemy-battle-0' },
      { sheet: 'alchemy:fire:lotus' }, { sheet: 'alchemy:fires' }, { sheet: 'alchemy:battle:1' }]) {
      expect(alchemyDisclosure(state, route)).toEqual({ ...noKiln, advanced: true });
    }
    expect(alchemyDisclosure(state, { guide: 'alchemy-pills', sheet: 'alchemy:pills' })).toEqual(noKiln);
    expect(alchemyDisclosure(state, { guide: 'furnace-fierce', sheet: 'alchemy:settings' })).toEqual(noKiln);
    expect(alchemyDisclosure(state)).toEqual(noKiln);
  });
});

it('相生、旧册或指定跳转可单独显露对应小游戏', () => {
  const state = novice();
  for (const visit of [{ generating: true }, { history: true }, { guide: 'cave-defense' }, { sheet: 'cave:defense' }])
    expect(caveDisclosure(state, visit)).toEqual({ ...noCave, defense: true });
  for (const visit of [{ history: true }, { guide: 'market-appraisal' }, { sheet: 'market:appraisal' }])
    expect(marketDisclosure(state, visit)).toEqual({ ...noMarket, appraisal: true });
});
