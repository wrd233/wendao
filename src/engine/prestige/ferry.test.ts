import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import type { GameState } from '../../types/game';
import { returnToMortalRealm } from '../ascensionEngine';
import { elapseLives, livesOf, YEAR_SEC } from '../chronicle/livesClock';
import { resetMortalLife } from '../prestigeEngine';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../saveEngine';
import { saveSession } from '../../store/saveSession';
import { useWorldStore as store } from '../../store/worldStore';
import { seededRandom } from '../../utils/random';
import { actLives } from '../chronicle/lives';
import { collectRelics } from '../equipmentCollection';
import { readStars, starAction, starSky } from '../starDao';
import { ferryCommit, ferryProjection, ferryTier } from './ferry';

const state = (): GameState => ({ ...createInitialState(1000), realmIndex: 5 });
const vessel = 'relic_venom_gourd';
const gift = 'relic_star_cannon';

function packed(): GameState {
  const s = state();
  return {
    ...s, bestTowerWave: 37, lifeManualTowerWave: 29, towerPeakWave: 98, towerRewardWave: 90,
    ownedRelics: [vessel, gift], natalWeaponId: vessel, inheritedRelicIds: [vessel],
    ownedCurios: ['bronze_mirror'], inheritedCurios: ['bronze_mirror'],
    spiritFires: ['lotus'], inheritedSpiritFire: 'lotus',
    ownedStarCores: ['sword_core'], inheritedStarCores: ['sword_core'],
    sect: { ...s.sect, name: '照溪门' },
    lives: {
      ...livesOf(s), start: 1, elapsed: YEAR_SEC * 7,
      students: [{ id: 'first', name: '清玄', admitted: 2, life: 1, persona: 'qingxuan' }],
      plan: { sect: true, gift: { id: 'first', item: gift } },
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe('渡口 · 本世卷', () => {
  it.each([
    [5, 0, 0, 0, 1], [5, 0, 1, 0, 2], [0, 0, 2, 1, 2],
    [10, 1, 1, 0, 2], [10, 2, 0, 0, 3], [11, 0, 0, 1, 3],
  ] as const)('境 %i·%i，已轮回 %i、飞升 %i 次，见第 %i 幕', (realmIndex, realmSubStage, reincarnationCount, ascensionCount, tier) => {
    expect(ferryTier({ ...state(), realmIndex, realmSubStage, reincarnationCount, ascensionCount })).toBe(tier);
  });

  it('本世塔迹、亲传与题名不借旧世；重读不污染实物、时钟或签池', () => {
    const s = packed();
    const before = structuredClone(s);
    const random = vi.spyOn(Math, 'random');
    const page = { name: '松雪回澜', named: { life: 1, start: 1, year: 6 } };
    const view = ferryProjection(s, page);
    expect(s).toEqual(before);
    expect(random).not.toHaveBeenCalled();
    expect(view).toMatchObject({ life: 1, year: 8, canFast: false, hasHome: true, available: true, stale: false });
    expect(view.highlights.length).toBeGreaterThanOrEqual(3);
    expect(view.highlights.length).toBeLessThanOrEqual(5);
    const ink = view.highlights.map(h => h.text).join('');
    for (const fact of ['元婴出窍', '37', '幽冥万毒葫芦', '照溪门', '清玄', '松雪回澜']) expect(ink).toContain(fact);
    expect(ink).not.toMatch(/98|90/);
    for (const named of [null, { life: 2, start: 1, year: 6 }, { life: 1, start: 5, year: 6 }, { life: 1, start: 1, year: 9 }])
      expect(ferryProjection(s, { ...page, named }).highlights).not.toContainEqual(expect.objectContaining({ key: 'meridian' }));
    view.highlights[0].text = '试改';
    view.carried.pop();
    expect(ferryProjection(s, page).highlights[0].text).not.toBe('试改');
    expect(s).toEqual(before);
  });

  it('无记载时不编造；飞升自带的百层起点不是登塔战绩', () => {
    const s = { ...state(), reincarnationCount: 1, ascensionCount: 1, realmIndex: 11, bestTowerWave: 100, towerPeakWave: 156 };
    const view = ferryProjection(s);
    expect(view.highlights.length).toBeGreaterThanOrEqual(3);
    expect(view.highlights.map(h => h.text).join('')).not.toMatch(/100|156|清玄|开山|松雪回澜/);
    expect(view).toMatchObject({ hasHome: false, canFast: true, life: 2 });
    expect(ferryProjection({ ...s, reincarnationChronicle: [{
      lifeNumber: 2, ending: 'ascension', peakRealmIndex: 11, peakTowerWave: 87, natalWeaponId: null,
      doctrine: 'free', destinyId: null, natalForgeTier: 0, awakenedSingularities: [], clearedKarmaCount: 0, timestamp: 1,
    }] }).highlights.map(h => h.text).join('')).toContain('87');
  });

  it.each([5, 10, 11])('空经脉稀疏旧卷 · 境 %i 只用真道途与纪年补至三笔', (realmIndex) => {
    const raw = serializeSave({ ...state(), realmIndex, realmSubStage: 1, unlockedMeridians: [],
      unlockedSystems: REALMS[realmIndex].unlocksSystems }, 1000);
    const restored = parseSave(raw, 1000);
    expect(restored).not.toBeNull();
    if (!restored) throw new Error('旧卷没有恢复');
    const notes = ferryProjection(restored).highlights;
    expect(notes.map(n => n.key)).toEqual(['realm', 'doctrine', 'year']);
    expect(notes[1].text).toContain('无拘散修');
    expect(notes[0].text).not.toContain('大乘圆满');
  });

  it('星盘只取本世已经印证的因果，候时、换世、损坏的纸页皆不冒认', () => {
    let s: GameState = { ...state(), unlockedSystems: ['talents', 'combat', 'cave', 'alchemy', 'market', 'laws'] };
    const first = starAction(s, { type: 'predict', revision: 0, guess: 'moon', sign: null,
      pair: starSky(s).slice(0, 2).map(o => o.id) });
    expect(first).not.toBeNull();
    s = { ...s, ...first };
    const seen = (v: GameState) => ferryProjection(v).highlights.some(h => h.key === 'star');
    expect(seen(s)).toBe(false);
    s = { ...s, lives: elapseLives(s, 12) };
    const reveal = starAction(s, { type: 'reveal', revision: readStars(s).revision });
    expect(reveal).not.toBeNull();
    s = { ...s, ...reveal };
    expect(seen(s)).toBe(true);
    expect(seen({ ...s, reincarnationCount: 1 })).toBe(false);
    const damaged = { ...livesOf(s), starDao: { seal: 0 } };
    expect(seen({ ...s, lives: damaged })).toBe(false);
  });
});

describe('渡口 · 三去向', () => {
  it('行囊四类及留赠分开，实得与旧重修引擎同数，选中虚影不再算作散失', () => {
    const s = packed();
    const prev = structuredClone(s);
    const view = ferryProjection(s);
    const next = resetMortalLife(s, createInitialState(2000), null, 0);
    expect(s).toEqual(prev);
    expect(view.permanent).toEqual(['历世道果', '历世器谱', '已破试炼勋章', '《长生录》']);
    expect(view.carried).toHaveLength(4);
    for (const name of ['幽冥万毒葫芦', '剑魄星核', '照妖铜鉴', '青莲地心火'])
      expect(view.carried.join('')).toContain(name);
    expect(view.world.join('')).toMatch(/清玄.*聚灵星轨阵盘/);
    expect(view.world.join('')).toContain('照溪门');
    expect(view.lost.join('')).not.toMatch(/幽冥万毒葫芦|聚灵星轨阵盘/);
    expect(view.balance).toBe(next.daoFruits);
    expect(next.phantomRelicIds).toEqual([vessel]);
    expect(next.lives?.history.at(-1)?.students[0].gift?.id).toBe(gift);
    expect(next.lives?.history.at(-1)?.estate?.sect).toBe('照溪门');
  });

  it('36 枚正好够前世道忆；一枚之差、已满、已能点及升一层都分清', () => {
    const s = { ...state(), daoFruits: 8, daoUpgrades: { dao_qi_mult: 1 } };
    const view = ferryProjection(s);
    expect(view).toMatchObject({ fruits: 28, balance: 36 });
    expect(view.upgrades.find(u => u.id === 'dao_auto_meridian')).toMatchObject({ cost: 36, level: 1, newlyAffordable: true });
    expect(view.upgrades.find(u => u.id === 'dao_qi_mult')).toMatchObject({ cost: 9, level: 2, newlyAffordable: true });
    expect(view.upgrades.find(u => u.id === 'dao_sword_mult')?.newlyAffordable).toBe(false);
    for (const other of [{ ...s, daoFruits: 7 }, { ...s, daoUpgrades: { dao_auto_meridian: 1 } }])
      expect(ferryProjection(other).upgrades.some(u => u.id === 'dao_auto_meridian')).toBe(false);
    expect(ferryProjection({ ...s, pendingDestinyChoices: ['unselected'] })).toMatchObject({ available: false, fruits: 0 });
  });

  it('渡口与塔门沿用同一套深渊层号，不把 101 层写成 1 层', () => {
    const upper = { ...state(), realmIndex: 11, ascensionCount: 1, bestTowerWave: 101 };
    expect(ferryProjection(upper).highlights.map(h => h.text).join('')).toContain('深渊第101层');
  });

  it('不借已授的丹方冒认临行赠宝；未托看时，不在故园添陈设', () => {
    const s = packed();
    s.caveCare = { decor: ['tea'], autoGather: false, gentleSealUsed: false };
    const book = livesOf(s);
    s.lives = { ...book, students: [{ ...book.students[0],
      recipe: { id: 'qi_gathering_pill', name: '雨初歇', note: 'clear' } }] };
    const lines = ferryProjection(s).world;
    expect(lines).toContain('临行留给清玄：聚灵星轨阵盘');
    expect(lines).toContain('清玄已收下《雨初歇》');
    expect(lines.join('')).not.toMatch(/茶席|故园/);
  });

  it('门下无弟子仍可留署名丹方与故园；只留陈设不虚构珍株', () => {
    const s = packed();
    s.lives = { ...livesOf(s), students: [], plan: { recipe: 'qi_gathering_pill', cave: true } };
    s.alchemy = { ...s.alchemy, mastered: { qi_gathering_pill: 'gentle' },
      signatures: { qi_gathering_pill: { name: '雨初歇', note: 'clear' } } };
    s.caveCare = { decor: ['tea'], autoGather: false, gentleSealUsed: false };
    const text = ferryProjection(s).world.join('');
    expect(text).toContain('雨初歇');
    expect(text).toContain('茶席，留在故园');
    expect(text).not.toMatch(/草木|草药|珍株|清玄/);
    const leaf = resetMortalLife(s, createInitialState(2000), null, 0).lives?.history.at(-1);
    expect(leaf?.estate).toMatchObject({ cave: { decor: ['tea'], herbs: [] }, recipe: { name: '雨初歇' } });
  });

  it('每一道可点熟路都按实际成本筛选，不售满阶，不宣传旧说明里的固定倍率', () => {
    const view = ferryProjection({ ...state(), daoFruits: 100, daoUpgrades: { dao_sword_mult: 10 } });
    expect(view.upgrades.map(u => u.id).sort()).toEqual([
      'dao_auto_meridian', 'dao_cave_blueprint', 'dao_clone_slot', 'dao_core_pouch', 'dao_curio_pouch',
      'dao_offline_extend', 'dao_qi_mult', 'dao_sect_resonance', 'dao_spirit_cap',
    ]);
    expect(view.upgrades.map(u => u.description).join('')).not.toMatch(/×|[A-Za-z]/);
    expect(view.upgrades.every(u => !u.newlyAffordable)).toBe(true);
  });

  it('同物已选随身、赠礼失主或无效托付，不在卷上许下不存在的礼物', () => {
    const s = packed();
    for (const conflict of [
      { ...s, inheritedRelicIds: [gift] },
      { ...s, ownedRelics: [vessel] },
      { ...s, lives: { ...livesOf(s), students: [] } },
      { ...s, lives: { ...livesOf(s), plan: { ...livesOf(s).plan, recipe: 'lost' } } },
    ]) {
      const view = ferryProjection(conflict);
      expect(view.stale).toBe(true);
      expect(view.world.join('')).not.toContain('聚灵星轨阵盘');
      const action = vi.fn(() => true);
      expect(ferryCommit(() => host(conflict, action), null, 0)()).toBe(false);
      expect(action).not.toHaveBeenCalled();
    }
  });
});

type Leave = (trial?: string | null, calamity?: number) => boolean;
const host = (s: GameState, leave: Leave, back: Leave = () => false) => ({
  ...s, saveEpoch: 7, nextLifeDoctrine: s.lifeDoctrine, nextProofId: s.carriedProofId,
  performReincarnation: leave, beginMortalEpoch: back,
});

describe('渡口 · 最后一笔', () => {
  it.each([false, true])('看完、跳过和熟路直渡皆只托付一次；返凡=%s', immortal => {
    vi.spyOn(Date, 'now').mockReturnValue(2000);
    vi.spyOn(Math, 'random').mockReturnValue(.32);
    const s = packed();
    s.reincarnationCount = 1;
    s.lives = { ...livesOf(s), students: livesOf(s).students.map(p => ({ ...p, life: 2 })) };
    if (immortal) { s.realmIndex = 11; s.ascensionCount = 1; }
    const before = structuredClone(s);
    const expected = resetMortalLife(s, createInitialState(2000), 'no_pills', 1);
    for (const route of ['看完', '跳过', '直渡']) {
      let result: GameState | null = null;
      const normal = vi.fn<Leave>((trial = null, calamity = 0) => {
        result = resetMortalLife(s, createInitialState(2000), trial, calamity);
        return true;
      });
      const back = vi.fn<Leave>((trial, calamity) => {
        result = returnToMortalRealm(s, createInitialState(2000), trial, calamity);
        return !!result;
      });
      const close = ferryCommit(() => host(s, normal, back), 'no_pills', 1);
      expect(normal).not.toHaveBeenCalled();
      expect(back).not.toHaveBeenCalled();
      expect(close(), route).toBe(true);
      expect(close(), route).toBe(false);
      expect(normal).toHaveBeenCalledTimes(immortal ? 0 : 1);
      expect(back).toHaveBeenCalledTimes(immortal ? 1 : 0);
      expect(result, route).toEqual(expected);
    }
    expect(s).toEqual(before);
  });

  it('正常行气不打断告别；忙中再按、写入失败均不多结一次', () => {
    const s = packed();
    let nested = true;
    const action = vi.fn((): boolean => { nested = close(); return false; });
    const close: () => boolean = ferryCommit(() => host(s, action), null, 0);
    s.qi += 12;
    s.spiritStones += 1;
    s.lives = elapseLives(s, 24);
    expect(close()).toBe(false);
    expect(nested).toBe(false);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('若确认前一刻已换档，连第一下都不能借新档签字', () => {
    const action = vi.fn(() => true);
    const shown = host(packed(), action);
    const active = { ...shown, saveEpoch: shown.saveEpoch + 1 };
    expect(ferryCommit(() => active, null, 0, shown)()).toBe(false);
    expect(action).not.toHaveBeenCalled();
  });

  it('同世换档、道果数、行囊、托付、道途或重修资格改变时重新看过，不凭旧画面动手', () => {
    const action = vi.fn(() => true);
    const live = host(packed(), action);
    for (const change of [
      { saveEpoch: 8 }, { daoFruits: 99 }, { inheritedStarCores: [] }, { inheritedRelicIds: [] },
      { lives: { ...livesOf(live), plan: {} } }, { nextLifeDoctrine: 'sword' as const },
      { pendingDestinyChoices: ['unselected'] }, { lifeManualTowerWave: 70 },
    ]) {
      let current = structuredClone(packed());
      const source = () => ({ ...live, ...current });
      const commit = ferryCommit(source, null, 0);
      current = Object.assign(current, change);
      expect(commit()).toBe(false);
    }
    expect(ferryCommit(() => live, 'forged', 0)()).toBe(false);
    expect(ferryCommit(() => live, null, 2)()).toBe(false);
    expect(action).not.toHaveBeenCalled();
  });
});

/** In-memory V21 round trip through the actual synchronous host and its
 * compare-before-write session. No player profile, timers or browser needed. */
describe('渡口 · 三条入口共用的真实写入', () => {
  const now = 1_790_000_000_000;
  function memory() {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const seed = vi.spyOn(Math, 'random').mockImplementation(seededRandom(815));
    const next = resetMortalLife(state(), createInitialState(now), null, 0);
    const visitor: GameState = {
      ...next, soundEnabled: false, activeDestinyId: next.pendingDestinyChoices[0],
      pendingDestinyChoices: [], realmIndex: 5, sect: { ...next.sect, name: '照溪门' },
      ...collectRelics(next, [vessel, gift]), inheritedRelicIds: [vessel],
    };
    const id = '2:qingxuan';
    const admitted = { ...visitor, ...actLives(visitor, { type: 'admit', id }) };
    const plan = { gift: { id, item: gift }, sect: true };
    const sample = { ...admitted, ...actLives(admitted, { type: 'plan', plan }) };
    expect(sample.lives?.plan).toEqual(plan);
    const source = serializeSave(sample, now);
    seed.mockRestore();
    const files = new Map([[SAVE_KEY, source]]);
    const write = vi.fn((key: string, value: string) => { files.set(key, value); });
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', { getItem: (key: string) => files.get(key) ?? null, setItem: write });
    const loaded = saveSession.load();
    expect(loaded.saveStatus).toBe('ready');
    store.setState({ ...loaded.state, saveEpoch: 22, saveStatus: loaded.saveStatus, nextLifeDoctrine: 'sword', nextProofId: null });
    return { source, files, write };
  }

  const original = store.getState();
  afterEach(() => {
    store.setState(original);
    vi.unstubAllGlobals();
    saveSession.load();
  });

  it('同一时刻与随机流下，阅读 35 秒、中途跳过、直接签下，所得完整 V21 字节一致且可重读', () => {
    const inputs = new Set<string>();
    const snapshots = [35, 3, 0].map(seconds => {
      const { source, files, write } = memory();
      inputs.add(source);
      const shown = store.getState();
      const view = ferryProjection(shown);
      expect(view.canFast && view.available && !view.stale).toBe(true);
      const random = vi.spyOn(Math, 'random').mockImplementation(seededRandom(808));
      const sign = ferryCommit(store.getState, 'no_pills', 1, shown);
      if (seconds) store.setState({ lives: elapseLives(shown, seconds), qi: shown.qi + seconds });
      expect(random).not.toHaveBeenCalled();
      expect(write).not.toHaveBeenCalled();
      expect(sign()).toBe(true);
      expect(sign()).toBe(false);
      expect(write.mock.calls.filter(([key]) => key === SAVE_KEY)).toHaveLength(1);
      expect(saveSession.previous()).toBe(source);
      const raw = files.get(SAVE_KEY)!;
      const saved = parseSave(raw, now);
      expect(saved).toMatchObject({
        schemaVersion: 21, reincarnationCount: 2, lifeDoctrine: 'sword', daoFruits: view.balance,
        trials: { activeId: 'no_pills' }, calamityLevel: 1, phantomRelicIds: [vessel],
      });
      expect(saved?.pendingDestinyChoices).toHaveLength(3);
      expect(saved?.lives?.history.at(-1)).toMatchObject({
        life: 2, students: [{ name: '清玄', gift: { id: gift, onDeparture: true } }], estate: { sect: '照溪门' },
      });
      expect(saved?.ownedRelics).not.toContain(gift);
      expect(saveSession.load().saveStatus).toBe('ready');
      random.mockRestore();
      return raw;
    });
    expect(inputs.size).toBe(1);
    expect(new Set(snapshots).size).toBe(1);
  });

  it('另一页先写入，主卷仍由原宿主拒绝；老身、赠礼和原文不动', () => {
    const { source, files, write } = memory();
    const sign = ferryCommit(store.getState, null, 0);
    files.set(SAVE_KEY, source + ' ');
    expect(sign()).toBe(false);
    expect(store.getState()).toMatchObject({ saveStatus: 'stale', reincarnationCount: 1, saveEpoch: 22 });
    expect(store.getState().ownedRelics).toContain(gift);
    expect(files.get(SAVE_KEY)).toBe(source + ' ');
    expect(write).not.toHaveBeenCalled();
  });
});
