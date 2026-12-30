import { afterEach, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { openBook } from '../../engine/chronicle/biography';
import { exportTiandao } from '../../engine/chronicle/tiandaoExport';
import { advanceRefining } from '../../engine/refiningEngine';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { decide } from '../../engine/swordDeck/audit';
import { TRIBULATION_GUARD_WINDOW } from '../../engine/tribulationEngine';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import type { GameState } from '../../types/game';
import { swordRecords } from '../../engine/gearMechanisms';
import { openPage } from './checkpoint';
import { recordFame, readEmbers } from './glory';
import { advance, currentBattle, emptyProfile, startJourney, type Journey, type Plan } from './journey';
import { observeHighRefining } from './refiningEmber';
import { stamp } from './swordOwner';

const { gloryKey, readArchive, swordAnnals } = swordRecords;
const get = useWorldStore.getState;
const fixed = 1790000000000;
const id = 'relic_wooden_sword';
const initial: Plan = { mode: 'tomb', form: 'flying_sword', secondary: 'heavy_melee', index: 6, seed: 4206, from: 0 };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function mount() {
  const { storage } = createCombatTestEnvironment();
  const world = createInitialState(fixed);
  useWorldStore.setState({
    ...world, realmIndex: 7, unlockedSystems: REALMS[7].unlocksSystems, saveEpoch: 3, saveStatus: 'ready',
    daoTiers: { gear_soul: 7 }, everDaoTiers: { gear_soul: 7 },
    qi: 22_000_000, spirit: 2600, spiritStones: 200000, heartDemon: 190,
    natalWeaponId: id, relicStars: { [id]: 5 }, relicRefineLevels: { [id]: 2 }, relicLockedAffix: { [id]: 0 },
    boundSwordSpirits: { [id]: 'blood' }, tamedSwordSpirits: ['blood'],
    battlePillSlots: ['battle_life', 'battle_pierce'], pills: { battle_life: 2, battle_pierce: 2 },
    swordTrials: { ...world.swordTrials, tombCleared: 6 },
    idleClock: { seed: 2054, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0 },
  });
  expect(saveSession.write(serializeSave(get(), fixed))).toBe('ready');
  return storage;
}

function begin(tier: 'silver' | 'violet' | 'karmic') {
  const price = get().spiritStones;
  get().beginRefinement(id, tier, 'stones');
  expect(get().refiningTrial?.tierId).toBe(tier);
  expect(get().spiritStones).toBeLessThan(price);
  expect(observeHighRefining()).toBe(true);
}

function fail(tier: 'silver' | 'violet' | 'karmic') {
  begin(tier);
  // A single foreground tick may cross several strikes.
  get().tick(40);
  expect(get().refiningResult).toMatchObject({ relicId: id, inscription: null });
  get().dismissRefinementResult();
}
it('清霆失手、紫霄护成均无余烬；紫霄与业火失手各一枚，重读不涨、最多两枚', () => {
  mount();
  fail('silver');
  expect(readEmbers(get())).toBe(0);
  begin('violet');
  for (let i = 0; i < 9; ++i) {
    get().tick(get().refiningTrial!.strikeTimeLeft - TRIBULATION_GUARD_WINDOW / 2);
    get().defendRefinement('spirit');
    get().tick(.4);
  }
  expect(get().refiningResult?.inscription?.tierId).toBe('violet');
  get().dismissRefinementResult();
  expect(readEmbers(get())).toBe(0);
  for (const [index, tier] of (['violet', 'karmic', 'violet'] as const).entries()) {
    fail(tier);
    const expected = Math.min(index + 1, 2);
    expect(readArchive(get())?.page.pending).toBeUndefined();
    expect(readArchive(get())?.page.embers).toBe(expected);
    expect(readEmbers(get())).toBe(expected);
    expect(readEmbers(get())).toBe(expected);
  }
  expect(localStorage.getItem(SAVE_KEY)).not.toMatch(/sword-glory|seedTempered|["]embers["]/);
});

it('离线淬宝凭原定铭文与真结算辨成败，换卷与未结都不补发', () => {
  const storage = mount();
  begin('karmic');
  const before = get();
  expect(readEmbers(before)).toBe(0);
  const saved = parseSave(saveSession.original()!, fixed)!;
  expect(saved.refiningTrial?.tierId).toBe('karmic');
  const ended = advanceRefining(saved, 40);
  expect(ended.result?.inscription).toBeNull();
  const offline: GameState = { ...saved, ...ended.nextState, lastSavedAt: fixed + 40000 };
  expect(readEmbers(offline)).toBe(1);
  const etch = { id: before.refiningTrial!.affixId, tierId: before.refiningTrial!.tierId };
  expect(readEmbers({ ...offline, relicInscriptions: { [id]: etch } })).toBe(0);
  storage.set(SAVE_KEY + ':beforeReplace', '后来的一卷');
  expect(readEmbers(offline)).toBe(0);
  useWorldStore.setState({ saveEpoch: before.saveEpoch + 1 });
});

it('引雷台实付失手 → 入冢一枚有温余烬 → 亲手温成零费破劫斩；刷新不重扣', () => {
  mount();
  fail('violet');
  const s = get();
  const embers = readEmbers(s);
  expect(embers).toBe(1);
  const entry = startJourney(s, emptyProfile(), { ...initial, embers })!;
  expect(entry.run!.deck.filter(c => c.seedEmber)).toMatchObject([{ id: 'ember', warmth: 1 }]);
  expect(readEmbers(s)).toBe(1);
  const page = openPage(s);
  let j = advance(entry, { type: 'lane', index: 0 }, s)!;
  for (let i = 0; i < 5; i++) {
    const b = currentBattle(j)!;
    const scar = b.hand.find(c => c.seedEmber);
    if (!scar) { j = advance(j, { type: 'end' }, s)!; continue; }
    const after = advance(j, { type: 'play', uid: scar.uid }, s)!;
    expect(currentBattle(after)!.hand.find(c => c.uid === scar.uid)?.id).toBe('tempered');
    expect(after.run!.seedTempered).toBe(1);
    expect(page.store(emptyProfile(), after)).toBe(true);
    expect(recordFame(s, j, after)).toBe(true);
    expect(readEmbers(s)).toBe(0);
    expect(openPage(s).active).toEqual(after);
    expect(swordAnnals(s).map(n => n.title)).toEqual(['百炼破劫斩']);
    fail('karmic');
    expect(recordFame(get(), j, after)).toBe(true);
    expect(readEmbers(get())).toBe(1);
    expect(swordAnnals(get())).toHaveLength(1);
    return;
  }
  throw Error('五合后未抽到带温余烬');
});

function finish(s: GameState, j: Journey) {
  for (let count = 0; count < 400; ++count) {
    const battle = currentBattle(j)!;
    if (battle.result !== 'playing') return j;
    const next = advance(j, decide(battle, 'read'), s)!;
    expect(recordFame(s, j, next)).toBe(true);
    j = next;
  }
  throw Error('未收局');
}

it('寒山初胜只记一次，实际通关的六关和十五关落笔；天道底稿只见雅名与纪年', () => {
  mount();
  const s = get();
  const save = saveSession.original();
  const profile = emptyProfile();
  for (let repeat = 0; repeat < 2; repeat++) {
    const j = startJourney(s, profile, { ...initial, mode: 'exam', index: 1, seed: repeat + 45 })!;
    expect(finish(s, j).battle?.result).toBe('won');
  }
  expect(swordAnnals(s).filter(n => n.title.startsWith('寒山初胜'))).toHaveLength(1);
  for (const route of [[0, 0, 0, 1, 1, 0], [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0]]) {
    let j = startJourney(s, profile, { ...initial, index: route.length })!;
    for (const lane of route) {
      j = advance(j, { type: 'lane', index: lane }, s)!;
      if (j.run?.phase === 'camp') j = advance(j, { type: 'camp', index: 1 }, s)!;
      j = finish(s, j);
      expect(j.run?.phase).not.toBe('lost');
      if (j.run?.phase === 'reward') j = advance(j, { type: 'reward', index: -1 }, s)!;
    }
    expect(j.run?.phase).toBe('complete');
  }
  const raw = localStorage.getItem(gloryKey);
  const paragraphs = openBook(s).pages[0].paragraphs.join('');
  for (const phrase of ['寒山问剑', '沉潭六关', '深处十五关']) expect(paragraphs).toContain(phrase);
  const entries = exportTiandao(s).sword;
  expect(entries.map(n => n.title)).toEqual(expect.arrayContaining(['寒山初胜 · 第一剑', '古剑冢 · 沉潭六关', '古剑冢 · 深冢十五关']));
  expect(entries.some(n => n.path)).toBe(true);
  expect(JSON.stringify(entries)).not.toMatch(/seed|owner|replaced|burns|strike|flying_sword|relic_/);
  expect(localStorage.getItem(gloryKey)).toBe(raw);
  expect(localStorage.getItem(SAVE_KEY)).toBe(save);
});

it('损坏、伪造流派名、异卷和旧写者不能把外来文字印进长生录', () => {
  const storage = mount();
  const s = get();
  const j = startJourney(s, emptyProfile(), { ...initial, mode: 'exam', index: 1 })!;
  const outcome = finish(s, j);
  expect(swordAnnals(s)).toHaveLength(1);
  const records = readArchive(s)!.page;
  const injected = { ...records, notes: [{ ...records.notes[0], path: '不能导出的私名' }] };
  storage.set(gloryKey, JSON.stringify({ ...injected, check: stamp(JSON.stringify(injected)) }));
  expect(swordAnnals(s)).toEqual([]);
  expect(exportTiandao(s).sword).toEqual([]);
  storage.set(gloryKey, '{"version":');
  expect(openBook(s).pages[0].paragraphs.join('')).not.toMatch(/寒山问剑|不能导出的私名/);
  expect(outcome.battle?.result).toBe('won');
});
