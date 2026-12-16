import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorldStore } from '../../store/worldStore';
import { createSaveSession, saveSession } from '../../store/saveSession';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import type { GameState } from '../../types/game';
import { decodeSave, encodeSave, createInitialState, parseSave, SAVE_KEY, serializeSave } from '../saveEngine';
import { rebirthLegacy, resetMortalLife } from '../prestigeEngine';
import { elapseLives, livesOf } from '../chronicle/livesClock';
import { actLives } from '../chronicle/lives';
import { bind, decode, type Paper } from './paper';
import { readStars, starAction, starActStatus, starResonance, starWait, type StarCommand } from './index';

const old = (): GameState => ({
  ...createInitialState(1000), realmIndex: 6, bestTowerWave: 50, unlockedSystems: ['talents', 'combat', 'cave'],
});
const op: StarCommand = {
  type: 'predict', pair: ['well', 'tower'], sign: 'tower', guess: 'moon', revision: 0,
};
function apply(s: GameState, command: StarCommand) {
  const patch = starAction(s, command);
  expect(patch).not.toBeNull();
  return { ...s, ...patch };
}
const pass = (s: GameState) => ({ ...s, lives: elapseLives(s, 12) });
const reveal = (s: GameState) => apply(pass(s), { type: 'reveal', revision: readStars(s).revision });
const waiting = () => apply(old(), op);
const answered = () => reveal(waiting());
const signed = () => apply(answered(), { type: 'choose', act: 'well', choice: 0, revision: 2 });
const reenter = (s: GameState) => parseSave(serializeSave(s, 1000), 1000)!;
const get = useWorldStore.getState;
function boot(s: GameState) {
  const { storage } = createCombatTestEnvironment();
  storage.set(SAVE_KEY, serializeSave(s, Date.now()));
  useWorldStore.setState({ ...saveSession.load().state, saveEpoch: 0, saveStatus: 'ready' });
  return storage;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useWorldStore.setState({ ...createInitialState(1000), saveEpoch: 0, saveStatus: 'ready' });
});

describe('观星手记 · 跟人走，不跟浏览器走', () => {
  it.each([20, 21])('旧卷 V%i 阅读无写入，初次落字才有手记；原字段、原选择与主线照旧', version => {
    const s = old();
    const legacy = parseSave(JSON.stringify({ ...s, schemaVersion: version }), 1000)!;
    const before = serializeSave(legacy, 1000);
    expect(readStars(legacy)).toMatchObject({ damaged: false, total: 0, pending: null, choices: {} });
    expect(serializeSave(legacy, 1000)).toBe(before);
    expect(before).not.toContain('"starDao"');
    const a = apply(legacy, op);
    expect(Object.keys(a).sort()).toEqual(Object.keys(legacy).sort());
    const after = reenter(a);
    expect(readStars(after).pending).toEqual(readStars(a).pending);
    expect(serializeSave({ ...after, lives: legacy.lives }, 1000)).toBe(before);
  });

  it('原码与导入码往返不掉字，且在手记中不能冒领旧法则的实证', () => {
    const s = signed();
    const code = encodeSave(serializeSave(s, 1000));
    const back = decodeSave(code)!;
    expect(readStars(back)).toEqual(readStars(s));
    expect(starActStatus(readStars(back), 'well')).toBe('read');
    expect(starAction(back, { type: 'choose', act: 'well', choice: 1, revision: 3 })).toBeNull();
    expect(back.daoEvidence).toEqual({});
    expect(back.equippedLaws).toEqual([]);
    expect(starResonance(readStars(back), 'sumeru_wheel')).toBeTruthy();
  });

  it('亲传、修行和飞升保留同一世手记；旧版兵解另开本世，不借往世的预断', () => {
    const s = signed();
    const admit = actLives(s, { type: 'admit', id: '1:qingxuan' });
    expect(admit).toBeTruthy();
    const withStudents = reenter({ ...pass(s), ...admit });
    expect(withStudents.lives?.students).toHaveLength(1);
    expect(readStars(withStudents)).toEqual(readStars(s));
    const upper = reenter({ ...withStudents, ...rebirthLegacy(withStudents, old()) });
    expect(readStars(upper)).toEqual(readStars(s));
    const reborn = reenter(resetMortalLife(withStudents, createInitialState(1000), null, 0));
    expect(readStars(reborn)).toMatchObject({ total: 0, choices: {}, damaged: false });
    expect(reborn.lives?.history[0].students).toHaveLength(1);
    expect(starAction(reborn, { type: 'reveal', revision: 1 })).toBeNull();
  });

  it('没有共同的浏览器索引：同刻同种子两份存档互不借字，换卷和重置后旧字不可重放', () => {
    const storage = boot(signed());
    const first = get().exportSaveBase64();
    const second = encodeSave(serializeSave(old(), Date.now()));
    expect(get().importSaveBase64(second)).toBe(true);
    expect(readStars(get())).toMatchObject({ total: 0, choices: {} });
    expect(get().chronicleAction(s => starAction(s, { type: 'choose', act: 'well', choice: 0, revision: 3 }))).toBe(false);
    expect(get().importSaveBase64(first)).toBe(true);
    expect(readStars(get()).choices).toEqual({ well: 0 });
    get().hardReset();
    expect(readStars(get())).toMatchObject({ total: 0, pending: null, damaged: false });
    expect(storage.get(SAVE_KEY)).not.toContain('"starDao"');
    expect([...storage.keys()].sort()).toEqual([SAVE_KEY, SAVE_KEY + ':beforeReplace', SAVE_KEY + ':previous']);
  });

  it('两页初看同一卷；一页先揭晓，另一页即使时刻相同也不覆盖原卷', () => {
    const storage = boot(pass(waiting()));
    const other = createSaveSession();
    const there = other.load().state;
    const command = { type: 'reveal', revision: 1 } as const;
    expect(get().chronicleAction(s => starAction(s, command))).toBe(true);
    const saved = storage.get(SAVE_KEY)!;
    expect(get().chronicleAction(s => starAction(s, command))).toBe(false);
    expect(other.write(serializeSave(apply(there, command), Date.now()))).toBe('stale');
    expect(storage.get(SAVE_KEY)).toBe(saved);
    expect(readStars(parseSave(saved)!)).toMatchObject({ revision: 2, total: 1, pending: null });
  });

  it('另一页先恢复同时间的不同存档，旧页的首次立断也不污染新档', () => {
    const storage = boot(old());
    const replacement = serializeSave({ ...old(), qi: 3333 }, Date.now());
    storage.set(SAVE_KEY, replacement);
    expect(get().chronicleAction(s => starAction(s, op))).toBe(false);
    expect(get().saveStatus).toBe('stale');
    expect(readStars(get()).pending).toBeNull();
    expect(storage.get(SAVE_KEY)).toBe(replacement);
  });

  it('主卷写入失败时，先前决定不挪动；解除空间限制后同一决定最多写入一次', () => {
    const storage = boot(answered());
    const before = storage.get(SAVE_KEY);
    const fail = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === SAVE_KEY) throw new Error('no space');
      storage.set(key, value);
    });
    const choose = () => get().chronicleAction(s => starAction(s, { type: 'choose', act: 'well', choice: 1, revision: 2 }));
    expect(choose()).toBe(false);
    expect(readStars(get()).choices).toEqual({});
    expect(get().saveStatus).toBe('unavailable');
    expect(storage.get(SAVE_KEY)).toEqual(before);
    fail.mockRestore();
    expect(choose()).toBe(true);
    expect(choose()).toBe(false);
    expect(readStars(parseSave(storage.get(SAVE_KEY)!)!).choices).toEqual({ well: 1 });
  });
});

describe('破损与久远的卷页', () => {
  it('破损的伴生页不拖坏旧存档，不当作空白卷重新结算，也不改写原文', () => {
    const { lives, ...s } = waiting();
    const book = livesOf({ ...s, lives });
    for (const raw of [null, 'blank', [], 1, { paper: null, seal: 0 }, { paper: {}, seal: 1 },
      { ...('starDao' in book ? book.starDao as object : {}), seal: -1 }]) {
      const leaf = { ...book, starDao: raw };
      const loaded = reenter({ ...s, lives: leaf });
      expect(loaded).not.toBeNull();
      expect(readStars(loaded)).toMatchObject({ damaged: true, pending: null, entries: [] });
      expect(starWait(loaded).ready).toBe(false);
      expect(starAction(loaded, op)).toBeNull();
      expect(serializeSave(loaded, 1000)).toBe(serializeSave({ ...s, lives: leaf }, 1000));
    }
  });

  it('即使重新算过墨印，同地比对、假年份、假幕次、倒签、先领奖后再等和无关法则也不认', () => {
    const s = signed();
    for (const change of [
      p => { p.leaves[0].pair = ['well', 'well']; },
      p => { p.leaves[0].pair = ['well', 'ferry']; },
      p => { p.start++; },
      p => { p.life++; },
      p => { p.leaves[0].before.tick = 13_000; },
      p => { p.leaves[0].after.tick = 0; },
      p => { p.leaves[0].after.bouts = -1; },
      p => { p.readings[0].tick = 0; },
      p => { p.readings[0].page = 2; },
      p => { p.readings[0].choice = 9 as 0; },
      p => { p.earlier.laws = ['fake']; },
      p => { p.leaves[0].links = ['reverse_venom']; },
      p => { p.leaves[0].links = ['sumeru_wheel', 'wall_word', 'wall_word']; },
    ] satisfies ((p: Paper) => void)[]) {
      const paper = structuredClone(decode(s)!.paper);
      change(paper);
      const forged = { ...s, ...bind(s, paper) };
      expect(readStars(forged).damaged).toBe(true);
      expect(starAction(forged, op)).toBeNull();
    }
  });

  it('只按同一页复用只读投影；期间微小的天地变化不重排旧文', () => {
    const s = signed();
    expect(readStars(pass(s))).toBe(readStars(s));
    expect(readStars(reenter(s))).not.toBe(readStars(s));
    expect(readStars(reenter(s))).toEqual(readStars(s));
    expect(readStars({ ...s, lives: { ...s.lives!, elapsed: 0 } }).damaged).toBe(true);
  });

  it('八十次观候仍留初三折、近二十一页、破妄与法则；长卷不涨成无界存档', () => {
    let s = old();
    const remembered = new Set<string>();
    for (let i = 0; i < 80; ++i) {
      const revision = readStars(s).revision;
      s = reveal(apply(s, { ...op, revision, guess: i === 3 ? 'moon' : 'channel', sign: i === 4 ? 'kiln' : null }));
      if (i === 4) s = apply(s, { type: 'choose', act: 'well', choice: 1, revision: readStars(s).revision });
      s = reenter(s);
      const b = readStars(s);
      expect(b.damaged).toBe(false);
      expect(b.total).toBe(i + 1);
      expect(b.broken).toBe(i >= 3);
      b.entries[0].lawIds.forEach(id => remembered.add(id));
      for (const id of remembered) expect(starResonance(b, id)).toBeTruthy();
    }
    const b = readStars(s);
    expect(b.entries.map(e => e.round)).toEqual([...Array.from({ length: 21 }, (_, i) => 80 - i), 3, 2, 1]);
    expect(b.folded).toBe(56);
    expect(b.choices.well).toBe(1);
    expect(JSON.stringify(s.lives).length).toBeLessThan(32_768);
  });
});
describe('实走归来再验', () => {
  it('第三说拿两处真景对照：同一卷，播种多一畦先应，空候则推翻其因', () => {
    const s = old();
    s.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 20, plantedAt: 150 } };
    s.caveGrid[2][1] = { row: 2, col: 1, buildingId: 'herb_plot' };
    s.realmIndex = 9;
    s.talentRanks = { path_breath: 3, fusion_sword: 1 };
    s.unlockedTalents = ['path_breath', 'fusion_sword'];
    s.litConstellations = ['pojun'];
    s.starCoreSockets[0] = 'sword_core';
    s.ownedStarCores = ['sword_core'];
    s.daoTiers.talent_sovereign = 3;
    s.everDaoTiers.talent_sovereign = 3;
    s.learnedLaws = ['sumeru_wheel'];
    s.equippedLaws = ['sumeru_wheel'];
    s.daoEvidence = { verifiedLaws: ['sumeru_wheel'], fusionTriggered: true, constellationTriggered: true };
    const before = (g: GameState) => structuredClone({
      ranks: g.talentRanks, unlocked: g.unlockedTalents, lit: g.litConstellations, cores: g.starCoreSockets,
      proof: g.daoEvidence, learned: g.learnedLaws, equipped: g.equippedLaws, tiers: g.daoTiers, ever: g.everDaoTiers,
      points: g.talentPoints, idle: g.starIdlePointsEarned, dust: g.starDust, shards: g.starCoreShards,
    });
    const initial = before(s);
    const storage = boot(s);
    expect(get().chronicleAction(state => starAction(state, {
      ...op, sign: 'garden', pair: ['well', 'garden'], guess: 'calendar',
    }))).toBe(true);
    const original = storage.get(SAVE_KEY)!;
    const draft = readStars(get()).pending;
    useWorldStore.setState(saveSession.load().state);
    expect(readStars(get()).pending).toEqual(draft);
    expect(starWait(get()).ready).toBe(false);
    const coins = get().spiritStones;
    get().selectSeed('green_spirit_grass');
    get().clickCaveCell(2, 1);
    expect(get().caveGrid[2][1].farm?.herbId).toBe('green_spirit_grass');
    expect(get().spiritStones).toBeLessThan(coins);
    expect(starWait(get()).ready).toBe(true);
    const afterSowing = get().spiritStones;
    expect(get().chronicleAction(state => starAction(state, { type: 'reveal', revision: 1 }))).toBe(true);
    const now = parseSave(storage.get(SAVE_KEY)!)!;
    const planted = readStars(now).entries[0];
    const quiet = readStars(reveal(parseSave(original)!)).entries[0];
    expect(planted.guess).toEqual(quiet.guess);
    expect(quiet.verdict).toBe('refuted');
    expect(planted).toMatchObject({ verdict: 'answered' });
    expect(planted.evidence).toContain('新添了1畦');
    expect(planted.observation).toContain('再看2畦');
    expect(now.spiritStones).toBe(afterSowing);
    expect(before(now)).toEqual(initial);
  });

  it('隔许多观才读三折，进行到半途亦可赴约；折起旧页后，三次抉择仍能依次还原', () => {
    let s = old();
    for (let i = 0; i < 90; i++) {
      s = apply(s, { ...op, revision: readStars(s).revision, sign: null, guess: 'channel' });
      if (i === 8 || i === 33 || i === 56) {
        const act = i === 8 ? 'well' : i === 33 ? 'ferry' : 'river';
        expect(starActStatus(readStars(s), act)).toBe('ready');
        s = apply(pass(s), { type: 'choose', act, choice: i === 33 ? 0 : 1, revision: readStars(s).revision });
        s = reenter(s);
        expect(readStars(s).pending?.round).toBe(i + 1);
      }
      s = reenter(reveal(s));
      expect(readStars(s).damaged).toBe(false);
    }
    const final = readStars(s);
    expect(final.total).toBe(90);
    expect(final.choices).toEqual({ well: 1, ferry: 0, river: 1 });
    expect(final.revision).toBe(183);
    for (const act of ['well', 'ferry', 'river'] as const) {
      expect(starActStatus(final, act)).toBe('read');
      expect(starAction(s, { type: 'choose', act, choice: 0, revision: final.revision })).toBeNull();
    }
  });
});

describe('旧笺归处', () => {
  it('早期未注法名的星断仍循旧例；新断可换主景，既有预断与亲见均不重判', () => {
    const s = apply(old(), { ...op, pair: ['tower', 'well'], sign: null });
    const paper = structuredClone(decode(s)!.paper);
    delete paper.pending!.links;
    const legacy = reenter({ ...s, ...bind(s, paper) });
    expect(readStars(legacy).pending).toEqual(readStars(s).pending);
    const first = reenter(reveal(legacy));
    const last = readStars(first).entries[0], revised = readStars(reveal(s)).entries[0];
    expect(last.lawIds).toEqual(['sumeru_wheel', 'wall_word']);
    expect(revised.lawIds).toEqual(['sumeru_wheel', 'life_guard']);
    expect({ ...revised, lawIds: last.lawIds }).toEqual(last);
    const both = reenter(reveal(apply(first, { ...op, revision: 2 })));
    expect(readStars(both).entries.at(-1)).toEqual(last);
  });

  it('久远的那次破妄，仍与其所照之法相连，不把别卷也染作破妄', () => {
    let s = old();
    for (let i = 0; i < 30; i++) {
      s = reveal(apply(s, { ...op, revision: readStars(s).revision, guess: i === 3 ? 'moon' : 'channel',
        sign: i === 3 ? 'kiln' : i === 4 ? 'garden' : null }));
    }
    const b = readStars(reenter(s));
    expect(b.folded).toBe(6);
    expect(b.entries.every(entry => entry.verdict === 'answered')).toBe(true);
    expect(starResonance(b, 'reverse_venom')).toMatchObject({ broken: true });
    expect(starResonance(b, 'wall_word')).toMatchObject({ broken: true });
    expect(starResonance(b, 'emerald_rebirth')).toMatchObject({ broken: false });
    expect(starResonance(b, 'double_pupil')).toBeNull();
    const paper = structuredClone(decode(s)!.paper);
    paper.earlier.counterLaws = ['double_pupil'];
    expect(readStars({ ...s, ...bind(s, paper) }).damaged).toBe(true);
  });
});
