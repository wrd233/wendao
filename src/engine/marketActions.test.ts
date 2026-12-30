import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import v19 from '../../scripts/v8-01/fixtures/v19.json';
import v21 from '../../docs/development/V8-03B/v21-paid-kiln.json';
import { actGathering, actGhost } from '../store/marketActions';
import { createSaveSession, saveSession } from '../store/saveSession';
import { useGameStore } from '../store/useGameStore';
import { BAZAAR_REFRESH_RESET_SEC } from '../data/bazaar';
import { REALMS } from '../data/realms';
import { reconcileCurios } from './curioEngine';
import { gatheringView } from './gatheringEngine';
import { ghostView, marketSession, PRESSURE_DEMON } from './ghostMarketEngine';
import { readGameBackup } from './historicalSave';
import { createInitialState, encodeSave, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from './saveEngine';

const now = v21.lastSavedAt;
const get = useGameStore.getState;

// Synthetic V20 wire: the common V19 fields + the pre-sword V20 evidence
// used by V8-03B/save-compat.test.ts and the real migrateV20ToV21 reader.
// No V21 sword trials, towerInk, V5 drills, or optional market ledgers.
const v20 = {
  ...v19, schemaVersion: 20, realmIndex: 7, lastSavedAt: now,
  unlockedSystems: REALMS[7].unlocksSystems, spirit: 8000, spiritStones: 200_000,
  retreatIntent: 'alchemy', leylineLevel: 8, swordVaultLevel: 6, sweepSerial: 96,
  daoTiers: { gear_soul: 3, sect_court: 3 }, awakenedSingularities: ['gear_soul'],
  everAwakenedSingularities: ['gear_soul'], activeSingularities: ['gear_soul'],
  sectRts: { firstClearedVeins: ['jade_spring'], everVictories: 17,
    everClearedRoots: ['wood'], bestClearSec: { jade_spring: 41.28 } },
  herbs: { ...v19.herbs, green_spirit_grass: 2 },
  alchemy: { ...v19.alchemy, batch: { recipeId: 'qi_gathering_pill', fireMode: 'gentle',
    autoWarm: true, elapsedSec: 42.25, durationSec: 105, failChance: 0, corrupted: false } },
  bazaar: { ...v19.bazaar, slots: v19.bazaar.slots.map((slot, index) => ({ ...slot, locked: index === 0 })),
    seeds: { crimson_ginseng: 9 }, blueprints: { wind_bell_pavilion: 2 } },
  gacha: { ...v19.gacha, upTechniqueId: 'tech_qingyun_sword', upMissTechnique: 1, pityEpic: 4, pityMythic: 14 },
};

const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.spyOn(Date, 'now').mockReturnValue(now);
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});
afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function load(raw = serializeSave({ ...createInitialState(now), realmIndex: 7,
  unlockedSystems: REALMS[7].unlocksSystems, spiritStones: 200_000, herbs: { green_spirit_grass: 100 } }, now)) {
  storage.set(SAVE_KEY, raw);
  const loaded = saveSession.load();
  expect(loaded.saveStatus).toBe('ready');
  useGameStore.setState({ ...loaded.state, saveStatus: loaded.saveStatus });
  return marketSession(loaded.state, now);
}

describe.each([v20, v21])('仙坊 · 合成旧卷 V$schemaVersion', (input) => {
  it('原键和备份码不需要新字段；赴会只追加本场，不动已付丹炉、锁货或定轨', () => {
    const raw = JSON.stringify(input);
    const session = load(raw);
    const old = readGameBackup(encodeSave(raw), now)!.state;
    expect(old.bazaar).toEqual(input.bazaar);
    expect(old.gacha).toEqual(input.gacha);
    if (input.schemaVersion === 20) expect(old.legacyV20Privileges).toMatchObject({ natalSlot: true, sectInfusion: true });
    expect(storage.get(SAVE_KEY)).toBe(raw);
    expect(actGhost({ kind: 'open', session })).toBe(true);
    const reopened = createSaveSession();
    const { state } = reopened.load();
    expect(reopened.previous()).toBe(raw);
    expect(state.bazaar.ghost).toMatchObject({ session, deals: {} });
    expect(state.bazaar.gathering).toBeUndefined();
    expect(state).toEqual({ ...old, ...reconcileCurios(old), bazaar: { ...old.bazaar, ghost: state.bazaar.ghost } });
    expect(state.alchemy.batch).toMatchObject(input.alchemy.batch!);
    expect(ghostView(state, now)).toEqual(ghostView(get(), now));
  });
});

describe('仙坊 · 单次落契', () => {
  it('未开市、旧席与残损茶帖均不发起写入，也不发布新状态', () => {
    const session = load(serializeSave(createInitialState(now), now));
    const write = vi.spyOn(saveSession, 'write');
    const fresh = get();
    expect(actGhost({ kind: 'open', session })).toBe(false);
    expect(actGathering({ session, merchantId: 'herbalist', offerId: 'green' })).toBe(false);
    expect(get()).toBe(fresh);
    load();
    const before = get();
    expect(actGhost({ kind: 'open', session: session - 1 })).toBe(false);
    expect(actGathering({ session: session - 1, merchantId: 'herbalist', offerId: 'green' })).toBe(false);
    expect(get()).toBe(before);
    load(serializeSave({ ...before, bazaar: { ...before.bazaar, gathering: {
      session, favor: { herbalist: -1 }, exchanged: {}, invitations: {}, embers: 0,
    } } }, now));
    const damaged = get();
    expect(gatheringView(damaged, now).merchants.flatMap(m => m.offers).every(o => o.disabled)).toBe(true);
    expect(actGathering({ session, merchantId: 'herbalist', offerId: 'green' })).toBe(false);
    expect(get()).toBe(damaged);
    expect(write).not.toHaveBeenCalled();
  });

  it('损坏的鬼市旧簿能安全查看，不清空旧席重开或覆盖原件', () => {
    const session = load();
    expect(actGhost({ kind: 'open', session })).toBe(true);
    const opened = JSON.parse(storage.get(SAVE_KEY)!);
    const ledger = opened.bazaar.ghost;
    const write = vi.spyOn(saveSession, 'write');
    for (const ghost of [null, { ...ledger, deals: null }, { ...ledger, seed: -1 },
      { ...ledger, deals: { 0: { inspected: true, closed: 'lost' } } },
      { ...ledger, deals: { 0: { inspected: true, receipt: { dialogue: {} } } } },
      { ...ledger, grudges: [{ session, foe: [], item: '旧鞘', text: '留字' }] }]) {
      const raw = JSON.stringify({ ...opened, bazaar: { ...opened.bazaar, ghost } });
      load(raw);
      const damaged = get();
      const view = ghostView(damaged, now);
      expect(view.corrupt).toBe(true);
      expect(view.lots.every(lot => lot.closed)).toBe(true);
      expect(actGhost({ kind: 'open', session })).toBe(false);
      expect(actGhost({ kind: 'inspect', session, index: 0 })).toBe(false);
      expect(get()).toBe(damaged);
      expect(storage.get(SAVE_KEY)).toBe(raw);
    }
    expect(write).not.toHaveBeenCalled();
  });

  it('先写后显：神识鉴照、买断、换草同档可重读，结算监听者看不到中间态', () => {
    const session = load();
    const seen: boolean[] = [];
    const stop = useGameStore.subscribe(state => seen.push(storage.get(SAVE_KEY) === serializeSave(state, now)));
    try {
      expect(actGhost({ kind: 'open', session })).toBe(true);
      const first = ghostView(get(), now);
      expect(actGhost({ kind: 'inspect', session, index: 0 })).toBe(true);
      expect(actGhost({ kind: 'buy', session, index: 0 })).toBe(true);
      const swap = { session, merchantId: 'herbalist', offerId: 'green' } as const;
      expect(actGathering(swap)).toBe(true);
      const wire = storage.get(SAVE_KEY)!;
      const state = parseSave(wire, now)!;
      expect(state.spiritStones).toBe(200_000 - first.lots[0].price);
      expect(state.bazaar.ghost).toMatchObject({ session, seed: first.seed, deals: { 0: { receipt: { method: 'buy' } } } });
      expect(state.bazaar.gathering).toMatchObject({ session, favor: { herbalist: 1 } });
      expect(state.bazaar.blueprints.wind_bell_pavilion).toBe(1);
      expect(state.herbs.green_spirit_grass).toBe(76);
      expect(readGameBackup(encodeSave(wire), now)?.state).toEqual(state);
      expect(actGhost({ kind: 'buy', session, index: 0 })).toBe(false);
      expect(actGathering(swap)).toBe(false);
      expect(storage.get(SAVE_KEY)).toBe(wire);
      expect(seen).toEqual([true, true, true, true]);
    } finally {
      stop();
    }
  });

  it('当前键写入失败不从背包拿药，不给图纸或青眼；恢复后仅兑现一次', () => {
    const session = load();
    const action = { session, merchantId: 'herbalist', offerId: 'green' } as const;
    const state = get();
    const old = storage.get(SAVE_KEY);
    const failure = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === SAVE_KEY) throw new Error('quota');
      storage.set(key, value);
    });
    expect(actGathering(action)).toBe(false);
    expect(get()).toEqual({ ...state, saveStatus: 'unavailable' });
    expect(storage.get(SAVE_KEY)).toBe(old);
    expect(saveSession.original()).toBe(old);
    failure.mockRestore();
    expect(actGathering(action)).toBe(true);
    expect(actGathering(action)).toBe(false);
    expect(get().saveStatus).toBe('ready');
    expect(createSaveSession().load().state.herbs.green_spirit_grass).toBe(76);
  });

  it('同一时刻另一页已写入，旧页不能扣石、发宝或用自动保存盖回去', () => {
    const session = load();
    expect(actGhost({ kind: 'open', session })).toBe(true);
    expect(actGhost({ kind: 'inspect', session, index: 0 })).toBe(true);
    const own = get();
    const other = createSaveSession();
    const newer = serializeSave({ ...other.load().state, spiritStones: 91_999 }, now);
    expect(other.write(newer)).toBe('ready');
    expect(actGhost({ kind: 'buy', session, index: 0 })).toBe(false);
    expect(get()).toEqual({ ...own, saveStatus: 'stale' });
    get().saveNow();
    expect(storage.get(SAVE_KEY)).toBe(newer);
  });

  it('截拍半价、心魔、结怨与收据同笔落档，失败和重读都不多记一次', () => {
    const stones = 1_000_000;
    const session = load(serializeSave({ ...createInitialState(now), realmIndex: 9,
      unlockedSystems: REALMS[9].unlocksSystems, spiritStones: stones, spirit: 50_000 }, now));
    expect(actGhost({ kind: 'open', session })).toBe(true);
    const { index } = ghostView(get(), now).lots.find(lot => lot.auction)!;
    expect(actGhost({ kind: 'inspect', session, index })).toBe(true);
    const { pressurePrice } = ghostView(get(), now).lots[index];
    expect(pressurePrice).toBe(Math.ceil(ghostView(get(), now).lots[index].price / 2));
    const strike = { kind: 'pressure', session, index } as const;
    const previous = storage.get(SAVE_KEY)!;
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
    expect(actGhost(strike)).toBe(false);
    expect(storage.get(SAVE_KEY)).toBe(previous);
    expect(serializeSave(get(), now)).toBe(previous);
    expect(actGhost(strike)).toBe(true);
    expect(saveSession.previous()).toBe(previous);
    const committed = storage.get(SAVE_KEY)!;
    const restored = createSaveSession().load().state;
    expect(restored.spiritStones).toBe(stones - pressurePrice);
    expect(restored.heartDemon).toBe(PRESSURE_DEMON);
    expect(restored.bazaar.ghost?.grudges).toHaveLength(1);
    expect(restored.bazaar.ghost?.deals[index].receipt).toMatchObject({ method: 'pressure', paid: pressurePrice });
    useGameStore.setState(restored);
    expect(actGhost(strike)).toBe(false);
    expect(storage.get(SAVE_KEY)).toBe(committed);
  });

  it('锁货、免费换摊、闭关和新场轮转，旧席不得借新场复用', () => {
    const session = load();
    expect(get().toggleLockBazaarSlot(0)).toBe(true);
    const booked = get().bazaar.slots[0];
    expect(actGhost({ kind: 'open', session })).toBe(true);
    expect(actGathering({ session, merchantId: 'herbalist', offerId: 'green' })).toBe(true);
    const { ghost, gathering } = get().bazaar;
    expect(get().rerollBazaar('stones')).toBe(true);
    const later = now + BAZAAR_REFRESH_RESET_SEC * 1000;
    const resumed = resumeCultivation(parseSave(storage.get(SAVE_KEY)!, now)!, later);
    expect(resumed.bazaar.slots[0]).toEqual(booked);
    expect(resumed.bazaar.ghost).toEqual(ghost);
    expect(resumed.bazaar.gathering).toEqual(gathering);
    useGameStore.setState(resumed);
    vi.mocked(Date.now).mockReturnValue(later);
    expect(actGhost({ kind: 'inspect', session, index: 0 })).toBe(false);
    expect(actGathering({ session, merchantId: 'herbalist', offerId: 'green' })).toBe(false);
    expect(actGhost({ kind: 'open', session: session + 1 })).toBe(true);
    vi.mocked(Date.now).mockReturnValue(now);
    expect(marketSession(get(), now)).toBe(session + 1);
    expect(actGhost({ kind: 'open', session })).toBe(false);
    expect(actGathering({ session, merchantId: 'herbalist', offerId: 'green' })).toBe(false);
    expect(parseSave(storage.get(SAVE_KEY)!, later)?.bazaar.gathering).toEqual(gathering);
  });
});
