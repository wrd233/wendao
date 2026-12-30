import { afterEach, expect, it, vi } from 'vitest';
import { setBattleActive } from '../../engine/combat/battleActivity';
import { equipDecision, previewLoadout } from '../../engine/loadoutPreview';
import { newOriginal, projectLifetime, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { runInkDuel } from '../../engine/towerInk';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { seededRandom } from '../../utils/random';
import { commitOriginalAction23, previewOriginalAction23 } from '../natalCraft';
import { createSaveSession, saveSession } from '../saveSession';
import { useGameStore as game } from '../useGameStore';

const get = game.getState;
const wood = 'relic_wooden_sword', silk = 'relic_silk_sword';
const plan = { form: 'sword', stance: 'A', auto: true } as const;
const combat = {};
let epoch = 90;
afterEach(() => {
  setBattleActive(combat, false);
  game.setState(game.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function open() {
  const { storage } = createCombatTestEnvironment();
  const s = createInitialState(Date.now(), seededRandom(17));
  const fresh = { ...s, soundEnabled: false };
  storage.set(SAVE_KEY, serializeSave(fresh));
  game.setState({ ...saveSession.load().state, saveEpoch: ++epoch, saveStatus: 'ready' });
  let full = false, mainWrites = 0;
  const write = localStorage.setItem.bind(localStorage);
  vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
    if (key === SAVE_KEY && full) throw new Error('test disk full');
    if (key === SAVE_KEY) mainWrites++;
    write(key, value);
  });
  return {
    currentBytes: () => storage.get(SAVE_KEY)!,
    saved: () => parseSave(storage.get(SAVE_KEY)!)!,
    writes: () => mainWrites,
    full: (on: boolean) => { full = on; },
    resetFixture(next: ReturnType<typeof createInitialState>) {
      storage.set(SAVE_KEY, serializeSave(next));
      game.setState({ ...saveSession.load().state, saveEpoch: ++epoch, saveStatus: 'ready' });
    },
  };
}

function battleFive() {
  for (let floor = 1; floor <= 5; floor++) {
    const setup = get().beginInk(plan, floor)!;
    expect(setup?.floor).toBe(floor);
    expect(get().launchInk(setup)).toBe(true);
    const result = runInkDuel(setup);
    expect(result.won).toBe(true);
    expect(get().settleInk(setup, result)).toBe(true);
    get().leaveInk(setup);
  }
  expect(get().bestTowerWave).toBe(5);
  const bought = readLifetime(get()).items.find(row => row.species === silk);
  expect(bought).toMatchObject({ id: 'r1', phase: 'body' });
  expect(bought?.source).toMatch(/tower:4:frontier/);
  return bought!;
}

function rights(s: ReturnType<typeof get> | ReturnType<typeof createInitialState>) {
  return { slots: s.equippedBySlot, legacy: s.equippedRelics, book: s.relicLifetime,
    stones: s.spiritStones, essence: s.relicEssence, owned: s.ownedRelics };
}

it('new-file direct and quick unequip never publish or queue a failed write', () => {
  const disk = open();
  expect(get().equippedBySlot.weapon).toBe(wood);
  const before = rights(get()), original = disk.currentBytes();
  const observed: ReturnType<typeof rights>[] = [];
  const stop = game.subscribe(now => observed.push(rights(now)));
  try {
    disk.full(true);
    expect(get().equipRelicSlot('weapon', null)).toBe(false);
    expect(get().saveStatus).toBe('unavailable');
    get().toggleEquipRelic(wood);
    expect(rights(get())).toEqual(before);
    expect(disk.currentBytes()).toBe(original);
    expect(observed.length).toBeGreaterThan(0);
    for (const r of observed) expect(r).toEqual(before);
    disk.full(false);
    get().saveNow();
    expect(rights(get())).toEqual(before);
    expect(rights(disk.saved())).toEqual(before);
    const writes = disk.writes();
    expect(get().equipRelicSlot('weapon', null)).toBe(true);
    expect(disk.writes()).toBe(writes + 1);
    expect(disk.saved().equippedBySlot.weapon).toBeNull();
    get().toggleEquipRelic(wood);
    expect(disk.saved().equippedBySlot.weapon).toBe(wood);
  } finally { stop(); }
});

it('natural fifth-floor original is never replaced or published before commit; failed receipt consumes only the decision', () => {
  const disk = open(), found = battleFive();
  const quote = () => {
    const live = get();
    const view = previewLoadout(live, { kind: 'owned', id: silk }, { floor: 5, plan, saveEpoch: live.saveEpoch });
    expect(view.status).toBe('ready');
    if (view.status !== 'ready' || !view.action) throw new Error('expected a real fifth-floor choice');
    return equipDecision(view.action, get);
  };
  const before = rights(get()), oldBytes = disk.currentBytes();
  const blocked = quote();
  disk.full(true);
  expect(blocked('confirm')).toBe('save-unconfirmed');
  expect(blocked('confirm')).toBe('closed');
  expect(get().equipRelicSlot('weapon', silk)).toBe(false);
  expect(rights(get())).toEqual(before);
  expect(disk.currentBytes()).toBe(oldBytes);
  disk.full(false);
  get().saveNow();
  expect(disk.saved().equippedBySlot.weapon).toBe(wood);
  const expired = quote();
  game.setState({ saveEpoch: ++epoch });
  expect(expired('confirm')).toBe('stale');
  const confirm = quote(), writes = disk.writes();
  expect(confirm('confirm')).toBe('equipped');
  expect(confirm('confirm')).toBe('closed');
  expect(disk.writes()).toBe(writes + 1);
  expect(disk.saved().relicLifetime?.slots.weapon).toBe(found.id);
  expect(get().equipRelicSlot('weapon', wood)).toBe(true);
  expect(disk.saved().relicLifetime?.slots.weapon).toBe('old:' + wood);
  expect(readLifetime(disk.saved()).items.find(o => o.id === found.id)).toMatchObject({ species: silk, source: found.source });
});

it('held twins cannot be guessed by species, and a guarded named swap remains atomic', () => {
  const disk = open(), first = battleFive();
  const state = get(), book = readLifetime(state);
  const twin = newOriginal(book, silk, 'test-fixture-twin');
  book.seq++; book.items.push(twin);
  disk.resetFixture({ ...state, ...projectLifetime(state, book) });
  const before = rights(get()), oldBytes = disk.currentBytes();
  expect(get().equipRelicSlot('weapon', silk)).toBe(false);
  expect(rights(get())).toEqual(before);
  const named = () => previewOriginalAction23({ type: 'life', action: {kind: 'equip', id: twin.id, slot: 'weapon'} });
  const q = named();
  expect(q.ok).toBe(true);
  if (!q.ok) throw new Error(q.reason);
  disk.full(true);
  expect(commitOriginalAction23(q.ticket, { deliberate: true })).toMatchObject({ ok: false });
  expect(rights(get())).toEqual(before);
  expect(disk.currentBytes()).toBe(oldBytes);
  disk.full(false);
  get().saveNow();
  const p = named();
  if (!p.ok) throw new Error(p.reason);
  expect(commitOriginalAction23(p.ticket, { deliberate: true })).toMatchObject({ ok: true });
  expect(disk.saved().relicLifetime?.slots.weapon).toBe(twin.id);
  expect(readLifetime(disk.saved()).items.map(o => o.id)).toEqual(expect.arrayContaining([first.id, twin.id]));
});

it('trial equipment limit and active battle reject changes without attempting a disk write', () => {
  const disk = open();
  battleFive();
  const state = get();
  disk.resetFixture({ ...state, realmIndex: 6, trials: { ...state.trials, activeId: 'lone_sword' } });
  const before = rights(get()), writes = disk.writes();
  expect(get().equipRelicSlot('natal', silk)).toBe(false);
  setBattleActive(combat, true);
  try {
    expect(get().equipRelicSlot('weapon', null)).toBe(false);
    get().toggleEquipRelic(wood);
  } finally { setBattleActive(combat, false); }
  expect(disk.writes()).toBe(writes);
  expect(rights(get())).toEqual(before);
});

it('a separate save session wins before direct equip; the stale tab cannot publish gear', () => {
  const disk = open();
  const peer = createSaveSession();
  const state = peer.load().state, ours = rights(get());
  expect(peer.write(serializeSave({ ...state, qi: state.qi + 1 }))).toBe('ready');
  const latest = disk.currentBytes(), seen: ReturnType<typeof rights>[] = [];
  const stop = game.subscribe(now => seen.push(rights(now)));
  try {
    expect(get().equipRelicSlot('weapon', null)).toBe(false);
    expect(get().saveStatus).toBe('stale');
    expect(seen).toEqual([ours]);
    expect(disk.currentBytes()).toBe(latest);
    expect(disk.saved().equippedBySlot.weapon).toBe(wood);
  } finally { stop(); }
});
