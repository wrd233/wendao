import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { STORY_CHAPTERS } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import { PILL_MAP } from '../data/pills';
import { useGameStore } from '../store/useGameStore';
import { createCombatTestEnvironment } from '../test/combatHarness';
import type { GameState } from '../types/game';
import { alchemyPlan } from './alchemyEngine';
import { recordMasterVictory } from './arenaRules';
import { evaluateCaveGrid } from './caveGrid';
import { resolveCuratedPick } from './curatedPickEngine';
import { collectRelics } from './equipmentCollection';
import { grantTreasure } from './gachaEngine';
import { readChapterLoot, readLootReceipt, readOfflineLoot, readOfflineSummary,
  readTowerSettlement, type TowerLegReceipt } from './lootReceipt';
import { compareLootLoadouts } from './loadoutPreview';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, redeemLongevityChests } from './offlineEngine';
import { resetMortalLife } from './prestigeEngine';
import { chooseStoryPath, recordStoryVictory } from './questEngine';
import { createInitialState } from './saveEngine';
import { advanceTowerAuto } from './towerAutoEngine';
import { runInkDuel } from './towerInk';

const fresh = () => createInitialState(1700000000000);
const silk = 'relic_silk_sword', cleaver = 'relic_iron_cleaver';
const source = { kind: 'treasure' } as const;
const read = useGameStore.getState;
const plan = { form: 'sword', stance: 'A', auto: true } as const;
const delta = (r: ReturnType<typeof readLootReceipt>, id: string) => r.amounts.find(x => x.id === id)?.delta ?? 0;
const at = (n: number): GameState => ({ ...fresh(), realmIndex: n, unlockedSystems: [...REALMS[n].unlocksSystems] });

describe('tower: synchronous settlement, not UI text or an elapsed wallet', () => {
  beforeEach(() => {
    createCombatTestEnvironment();
    useGameStore.setState({ ...at(4), saveEpoch: 1, saveStatus: 'ready' });
  });
  afterEach(() => {
    useGameStore.setState(useGameStore.getInitialState(), true);
    vi.restoreAllMocks(); vi.unstubAllGlobals(); inkSynth.enabled = true;
  });
  function live(floor: number, auto: boolean, prior?: TowerLegReceipt) {
    const setup = read().beginInk({ ...plan, auto }, floor)!;
    expect(read().launchInk(setup)).toBe(true);
    const result = runInkDuel(setup);
    const before = read();
    expect(before.settleInk(setup, result)).toBe(true);
    const after = read();
    const receipt = readTowerSettlement(before, after, { floor, won: result.won }, prior);
    if (!receipt) throw new Error('no settled bout');
    return { before, after, result, setup, ...receipt };
  }
  it('real first leg yields two actual weapon IDs; ignores inter-bout income and replayed recap', () => {
    let ledger: TowerLegReceipt | undefined;
    let confirmedStones = 0;
    for (let floor = 1; floor <= 5; floor++) {
      const p = live(floor, true, ledger);
      expect(p.result.won).toBe(true);
      ledger = p.leg;
      confirmedStones += p.after.spiritStones - p.before.spiritStones;
      expect(readTowerSettlement(p.before, p.after, { floor, won: true }, ledger)?.leg).toBe(ledger);
      expect(p.after.settleInk(p.setup, p.result)).toBe(false);
      useGameStore.setState({ spiritStones: read().spiritStones + 9876 });
    }
    expect(ledger?.newRelicIds).toEqual([silk, cleaver]);
    expect(ledger?.bouts.map(b => b.receipt.newRelicIds)).toEqual([[], [], [], [silk], [cleaver]]);
    const shortlist = compareLootLoadouts(read(), ledger!, { floor: 6, plan, saveEpoch: read().saveEpoch });
    expect(shortlist.candidates.map(e => e.id).sort()).toEqual([silk, cleaver].sort());
    expect(ledger?.totals.find(x => x.id === 'spiritStones')?.delta).toBe(confirmedStones);
    expect(ledger?.bouts[4].receipt.curated.added).toBe(0);
    const old = live(4, true);
    expect(old.result.won).toBe(true);
    expect(old.leg.bouts[0].wasFrontier).toBe(false);
    expect(old.receipt.newRelicIds).toEqual([]);
    expect(old.receipt.amounts).toEqual([]);
  });
  it('verified defeat is a bout, not a payout; stale session and unlaunched snapshots do not append', () => {
    useGameStore.setState({ ...at(0), unlockedSystems: [...REALMS[0].unlocksSystems, 'combat'],
      bestTowerWave: 4, towerPeakWave: 4 });
    const loss = live(5, false);
    expect(loss.result.won).toBe(false);
    expect(loss.receipt.amounts).toEqual([]);
    expect(loss.receipt.newRelicIds).toEqual([]);
    expect(loss.receipt.frontier).toMatchObject({ before: 4, after: 4 });
    expect(readTowerSettlement(loss.after, loss.after, { floor: 5, won: false })).toBeNull();
    expect(readTowerSettlement(loss.before, { ...loss.after, saveStatus: 'stale' }, { floor: 5, won: false })).toBeNull();
    expect(readTowerSettlement(loss.before, { ...loss.after, saveEpoch: 9 }, { floor: 5, won: false })).toBeNull();
    expect(readTowerSettlement(loss.before, loss.after, { floor: 5, won: true }, loss.leg)).toBeNull();
  });
  it.each([[25, [], 3], [39, ['relic_danhuo_robe'], 0], [45, ['relic_roaring_sword'], 0]] as const)('frontier %i: same degree of progress is not an inventory', (floor, due, essence) => {
    // Controlled high damage for a background advance, not a human clear or a lottery of drops.
    useGameStore.setState({ ...at(4), bestTowerWave: floor - 1, towerPeakWave: floor - 1 });
    const before = read();
    const prepared = { ...before, towerAuto: { ...before.towerAuto, enabled: true } };
    const auto = advanceTowerAuto(prepared, floor % 5 ? 8 : 12,
      { ...computeDerivedStats(prepared), swordDamage: 1e10 });
    const autoReceipt = readLootReceipt(prepared, { ...prepared, ...auto }, { kind: 'background-tower' });
    expect(autoReceipt.frontier.after).toBe(floor);
    expect(autoReceipt.newRelicIds).toEqual([]);
    // A bare legacy report cannot mint any new-policy reward. Run the same floor via a
    // real, deterministic, verified duel under a controlled high-realm test loadout.
    before.recordCombatProgress(floor, { herbs: {}, spiritStones: 7, newCodexIds: [] });
    expect(read().ownedRelics).toEqual(before.ownedRelics);
    useGameStore.setState({ ...at(10), bestTowerWave: floor - 1, towerPeakWave: floor - 1,
      daoUpgrades: { dao_sword_mult: 12 }, bodyTemperExp: 2_000_000 });
    const p = live(floor, true);
    expect(p.result.won).toBe(true);
    const {receipt:r,after} = p;
    expect(after.ownedRelics).toEqual([...p.before.ownedRelics, ...due]);
    expect(r.newRelicIds).toEqual(due);
    expect(after.relicEssence - p.before.relicEssence).toBe(essence);
    expect(r.newRelicIds).toEqual(after.ownedRelics.filter(id => !p.before.ownedRelics.includes(id)));
    expect(r.curated.after.count).toBe(0);
    expect(r.equipment.every(e => e.starGain === 0)).toBe(true);
    expect(delta(r, 'spiritStones')).toBe(after.spiritStones - p.before.spiritStones);
  });
});

describe('receipt identity and evidence boundaries', () => {
  it('separates first encounter, historical recollection, rather than assigning a held item again', () => {
    const base = fresh();
    const before = { ...base, historicalRelics: [...base.historicalRelics, silk], relicStars: { ...base.relicStars, [silk]: 3 } };
    const r = readLootReceipt(before, { ...before, ...collectRelics(before, [silk, cleaver]) }, source);
    expect(r.equipment.map(e => [e.id, e.acquired, e.starGain])).toEqual([[silk, 'recollected', 0], [cleaver, 'first', 0]]);
    expect(r.newRelicIds).toEqual([silk, cleaver]);
  });
  it('real reset separates shadow vs lost possession; real grant restores shadow and may also add a star', () => {
    const initial = fresh();
    const before = { ...initial, ...collectRelics(initial, [silk]), inheritedRelicIds: [silk] };
    const next = resetMortalLife(before, fresh(), null, 0);
    expect(next.phantomRelicIds).toContain(silk);
    const reset = readLootReceipt(before, next, { kind: 'rebirth' });
    expect(reset.newRelicIds).toEqual([]);
    expect(reset.equipment.find(e => e.id === silk)).toMatchObject({ before: { holding: 'true' }, after: { holding: 'phantom' } });
    const grant = grantTreasure(next, { kind: 'relic', itemId: silk, rarity: 'rare' });
    const restored = readLootReceipt(next, { ...next, ...grant.nextState }, source, [grant.result]);
    expect(grant.result.isNew).toBe(false);
    expect(restored.equipment[0]).toMatchObject({ acquired: 'restored-phantom', starGain: 1, overflowShards: 0 });
    expect(restored.newRelicIds).toEqual([silk]);
    const bamboo = grantTreasure(next, { kind: 'relic', itemId: 'relic_wooden_sword', rarity: 'rare' });
    expect(readLootReceipt(next, { ...next, ...bamboo.nextState }, source, [bamboo.result]).equipment[0].acquired).toBe('replaced-replica');
  });
  it('preserves two identical actual grant IDs including last star, refine, overflow; cannot guess capped identity from a wallet', () => {
    const s = fresh();
    const id = 'relic_wooden_sword', item = { kind: 'relic', itemId: id, rarity: 'rare' } as const;
    const before = { ...s, relicStars: { [id]: 4 }, relicRefineLevels: { [id]: 9 } };
    const one = grantTreasure(before, item), mid = { ...before, ...one.nextState };
    const two = grantTreasure(mid, item), cap = { ...mid, ...two.nextState };
    const receipt = readLootReceipt(before, cap, source, [one.result, two.result]);
    expect(receipt.equipment).toHaveLength(1);
    expect(receipt.equipment[0]).toMatchObject({ id, acquired: null, starGain: 1, refineGain: 1, overflowShards: 2,
      grants: [{ fromStar: 4, toStar: 5 }, { fromStar: 5, toStar: 5 }] });
    expect(receipt.newRelicIds).toEqual([]);
    const third = grantTreasure(cap, item), end = { ...cap, ...third.nextState };
    const alone = readLootReceipt(cap, end, source);
    expect(alone.equipment).toEqual([]);
    expect(delta(alone, 'heavenShards')).toBe(2);
    expect(delta(alone, 'relicEssence')).toBe(16);
    expect(readLootReceipt(cap, end, source, [third.result]).equipment[0]).toMatchObject({ id, refineGain: 0, overflowShards: 2 });
  });
  it('existing, queued and opened chest are distinct from an item already paid, even at max refinement', () => {
    const s = at(4);
    const win = recordMasterVictory(s, 'lu_qingsong', [], () => .42)!;
    const first = { ...s, ...win };
    expect(readLootReceipt(s, first, { kind: 'arena', masterId: 'lu_qingsong' })).toMatchObject({
      newRelicIds: [], curated: { before: { count: 0 }, after: { count: 1 }, added: 1, headOrigin: 'issued' },
      collection: expect.arrayContaining([{ kind: 'star-core', id: 'fortune_core', before: false, after: true }]),
    });
    expect(recordMasterVictory(first, 'lu_qingsong', [], () => .42)).toBeNull();
    expect(readLootReceipt(first, first, { kind: 'arena', masterId: 'lu_qingsong' }).curated).toMatchObject({
      before: { count: 1 }, after: { count: 1 }, added: 0, removed: 0, headOrigin: 'retained' });
    const id = 'relic_jiuxiao_armor';
    const option = 'relic:' + id;
    const packed: GameState = { ...first, ...collectRelics(first, [id]), relicStars: { [id]: 5 }, relicRefineLevels: { [id]: 10 },
      pendingCuratedPick: { optionIds: [option, 'relic:relic_sun_furnace', 'relic:relic_star_cannon'] }, queuedCuratedPicks: ['sword'] };
    const opened = resolveCuratedPick(packed, option, () => .42)!;
    expect(opened).not.toBeNull();
    const after = { ...packed, ...opened };
    const receipt = readLootReceipt(packed, after, { kind: 'curated', optionId: option });
    expect(receipt).toMatchObject({ newRelicIds: [], equipment: [{ id, acquired: null, starGain: 0, refineGain: 0, overflowShards: 3 }],
      curated: { before: { count: 2 }, after: { count: 1 }, selectedOptionId: option, removed: 1, added: 0, headOrigin: 'queue' } });
    expect(delta(receipt, 'relicEssence')).toBe(36);
    expect(receipt.curated.after.head).toEqual(after.pendingCuratedPick?.optionIds);
    // Synthetic collision of option content: the confirmed spent head cannot be retained.
    const sameThree = { ...after, pendingCuratedPick: packed.pendingCuratedPick };
    expect(readLootReceipt(packed, sameThree, { kind: 'curated', optionId: option }).curated.headOrigin).toBe('queue');
  });
  it('rejects capped chapter rewards before payment, then records the whole reward and independent boss award', () => {
    const base = at(4);
    const chapter = STORY_CHAPTERS[0];
    const mainQuest = Object.fromEntries(chapter.goals.map(id => [id, 'claimed']));
    for (const timeDew of [119, 120]) {
      const capped = { ...base, mainQuest, timeDew };
      const rejected = chooseStoryPath(capped, 'awakening', 'mercy');
      expect(rejected).toBeNull();
      expect(readChapterLoot(capped, rejected, 'awakening')).toBeNull();
      expect(recordStoryVictory(capped, 'awakening')).toBeNull();
      expect(capped.storyChoices.awakening).toBeUndefined();
      expect(capped.spiritStones).toBe(base.spiritStones);
      expect(capped.timeDew).toBe(timeDew);
    }
    const before = { ...base, mainQuest, timeDew: 117 };
    const p = chooseStoryPath(before, 'awakening', 'mercy');
    const a = readChapterLoot(before, p, 'awakening')!;
    expect(delta(a, 'spiritStones')).toBe(120);
    expect(delta(a, 'timeDew')).toBe(3);
    expect(a.newRelicIds).toEqual([]);
    const after = { ...before, ...p };
    expect(readChapterLoot(after, chooseStoryPath(after, 'awakening', 'mercy'), 'awakening')).toBeNull();
    const b = readChapterLoot(after, recordStoryVictory(after, 'awakening'), 'awakening')!;
    expect([delta(b, 'talentPoints'), delta(b, 'spiritStones')]).toEqual([2, 90]);
  });
  it('a previously owned chapter core is not a new physical core', () => {
    const base = at(6), chapter = STORY_CHAPTERS[3];
    const resolve = chapter.choices.resolve;
    if (resolve.type !== 'core') throw new Error('expected chapter core');
    const before: GameState = { ...base, mainQuest: Object.fromEntries(chapter.goals.map(id => [id, 'claimed'])),
      storyMarks: [...chapter.goals], ownedStarCores: [resolve.reward] };
    const p = chooseStoryPath(before, chapter.id, 'resolve');
    expect(p).not.toBeNull();
    expect(readChapterLoot(before, p, chapter.id)?.collection).toEqual([]);
  });
  it('offline harvest is gross, not net; the furnace can really consume existing herb stock', () => {
    const before = at(4), id = 'green_spirit_grass', pill = PILL_MAP.qi_gathering_pill;
    before.herbs = { [id]: 6 };
    before.alchemy = { ...before.alchemy, autoCraft: true, batch: alchemyPlan(pill, 'gentle', 0, evaluateCaveGrid(before.caveGrid)) };
    const applied = calculateOfflineProgress(before, 600, () => 0);
    const { receipt, production } = readOfflineLoot(before, applied);
    expect(production.harvested[id] ?? 0).toBe(0);
    expect(receipt.amounts.find(row => row.kind === 'herb' && row.id === id)).toMatchObject({ before: 6, after: 0, delta: -6 });
    expect(production.brewed[pill.id]).toBeGreaterThan(0);
    expect(receipt.amounts.find(row => row.kind === 'pill' && row.id === pill.id)?.delta).toBe(production.brewed[pill.id]);
    expect(production.identityEvidence).toBe('reported-sweep-ids-only');
  });
  it('sweep IDs come from its own report; retained longevity chest is not a curated box or paid contents', () => {
    const s = { ...at(4), bestTowerWave: 10, imprintedSweepWave: 10, towerPeakWave: 10, sweepRelicPity: 100,
      longevityChests: { 2: 1 } };
    s.towerAuto.enabled = false;
    const offline = calculateOfflineProgress(s, 600, () => .04);
    const snapshot = JSON.stringify([s, offline]);
    const { receipt, production } = readOfflineLoot(s, offline);
    expect(production.sweep.relicIds.length).toBe(1);
    expect(production.sweep.relicIds).toEqual(offline.summary.relicDrops);
    expect(receipt.newRelicIds).toEqual(production.sweep.relicIds);
    expect(receipt.curated.added).toBe(0);
    expect(receipt.longevityByRealm).toEqual([]);
    expect(readOfflineSummary(offline.summary)).toEqual(production);
    expect(delta(receipt, 'spiritStones')).toBe(offline.summary.spiritStonesGained);
    expect(JSON.stringify([s, offline])).toBe(snapshot);
    const after = { ...s, ...offline.nextState };
    const opened = redeemLongevityChests(after)!;
    const redemption = readLootReceipt(after, { ...after, ...opened.nextState }, { kind: 'longevity' });
    expect(redemption.amounts).toContainEqual({ kind: 'resource', id: 'longevityChests', before: 1, after: 0, delta: -1 });
    expect(redemption.longevityByRealm).toEqual([{ realmIndex: 2, before: 1, after: 0, delta: -1 }]);
    expect(redemption.curated.after.count).toBe(0);
    expect(delta(redemption, 'spiritStones')).toBe(opened.rewards.spiritStones);
  });
});
