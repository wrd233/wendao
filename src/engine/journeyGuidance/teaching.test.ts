import { afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../audio/inkSynth';
import { DAO_IDS } from '../../data/daoLadder';
import { LAWS } from '../../data/laws';
import { SCENE_LORE } from '../../data/lore';
import { REALMS } from '../../data/realms';
import { useGameStore } from '../../store/useGameStore';
import { createCombatTestEnvironment, seedCombatRandom } from '../../test/combatHarness';
import { canOpenPrologue } from '../chronicle/livesClock';
import { inscribeOpening } from '../chronicle/livesPrologue';
import { readTowerSettlement } from '../lootReceipt';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { runInkDuel } from '../towerInk';
import { beginTaskPursuit, resumeTaskPursuit } from './taskRoutes';
import { assessTeaching, teachingSystems } from './disclosure';
import { advanceTeachingVisit, startTeachingVisit, teachingObservations, type TeachingEvent, type TeachingVisit } from './teaching';

const sword = 'relic_silk_sword';
const wood = 'relic_wooden_sword';
const now = 1790000000000;
const get = useGameStore.getState;
type Input = TeachingEvent extends infer E ? E extends TeachingEvent ? Omit<E, 'key' | 'seq'> : never : never;
afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks(); vi.unstubAllGlobals(); inkSynth.enabled = true;
});
function harness(epoch = 10) {
  createCombatTestEnvironment(); seedCombatRandom(31);
  useGameStore.setState({ ...createInitialState(now), saveEpoch: epoch });
  let v = startTeachingVisit(epoch, get());
  const apply = (event: Input, status = 'accepted') => {
    const update = advanceTeachingVisit(v, { ...event, key: v.key, seq: v.seq + 1 }, get());
    expect(update.status, JSON.stringify({ type: event.type, status: update.status })).toBe(status);
    v = update.visit;
    return v;
  };
  const scene = (location: 'gear' | 'combat' | 'hub') => apply({ type: 'arrived', location, via: 'guide' });
  const fight = (floor: number, auto: boolean) => {
    const setup = get().beginInk({ form: 'sword', stance: 'A', auto }, floor);
    if (!setup || !get().launchInk(setup)) throw new Error('launch: ' + floor);
    apply({ type: 'bout-start', floor, mode: auto ? 'auto' : 'manual', bout: get().towerInk.bouts });
    expect(assessTeaching(get(), v).focus).toBeNull();
    const result = runInkDuel(setup), before = get();
    if (!get().settleInk(setup, result)) throw new Error('settle: ' + floor);
    const settled = readTowerSettlement(before, get(), { floor, won: result.won });
    if (!settled) throw new Error('receipt: ' + floor);
    apply({ type: 'bout-end', leg: settled.leg });
    return { result, ...settled };
  };
  return { apply, fight, scene, read: () => v, assess: () => assessTeaching(get(), v) };
}

describe('visit scoped host observations', () => {
  it('reads a fresh first life: opening overlaid, breath, insufficient qi, first legal node, autonomous and real losing attempt, no invented comparison', () => {
    const h = harness(0); const initial = serializeSave(get());
    expect(canOpenPrologue(get(), null, '?prologue=1', true)).toBe(true);
    expect(canOpenPrologue(get(), initial, '?prologue=1', true)).toBe(false);
    h.apply({ type: 'native-open', owner: 'prologue' });
    expect(h.assess()).toMatchObject({ quiet: 'local-owner', focus: null });
    const choice = inscribeOpening(get(), 'sword'); expect(choice).not.toBeNull(); useGameStore.setState(choice!);
    h.apply({ type: 'native-close', openedAt: 1 });
    expect(h.assess().opening.next?.reason).toBe('first-breath');
    get().manualMeditate();
    expect(h.assess().opening.meditation.recorded).toBe('recorded');
    expect(h.assess().opening.next?.reason).toBe('gather-for-node');
    get().unlockMeridian('qi_1'); expect(get().unlockedMeridians).not.toContain('qi_1');
    for (let n = 0; n < 50 && h.assess().opening.next?.reason === 'gather-for-node'; n++) get().manualMeditate();
    get().unlockMeridian('qi_1'); expect(get().unlockedMeridians).toContain('qi_1');
    h.scene('combat');
    expect(h.fight(1, true).result.won).toBe(true);
    expect(h.fight(2, false).result.won).toBe(true); // a genuinely winnable no-operation encounter
    let firstLoss = 0;
    for (let floor = 3; floor <= 20 && !firstLoss; floor++) if (!h.fight(floor, false).result.won) firstLoss = floor;
    expect(firstLoss).toBeGreaterThan(2);
    expect(h.assess().opening.tower.observed).toBe('manual');
    expect(h.read().compared).toBeNull();
    const after = serializeSave(get());
    expect(assessTeaching(get(), h.read()).opening.comparison).toBeNull();
    expect(serializeSave(get())).toBe(after);
    expect(parseSave(initial)!.lives?.prologue).toBeUndefined();
    expect(parseSave(after)!.lives?.prologue).toBe('sword');
  });

  it('uses only the actual bout drop; keep or equip-and-revert, then another completed bout, then return', () => {
    const h = harness();
    h.scene('combat');
    for (let floor = 1; floor <= 4; floor++) expect(h.fight(floor, true).result.won).toBe(true);
    expect(h.read().acquired).toMatchObject({ id: sword, bout: 4 });
    expect(h.read().compared).toBeNull();
    h.apply({ type: 'decision', id: sword, choice: 'kept' }, 'bad-order');
    h.apply({ type: 'compare', id: sword });
    h.apply({ type: 'decision', id: sword, choice: 'equipped' }, 'no-evidence');
    h.apply({ type: 'decision', id: sword, choice: 'kept' });
    expect(get().equippedBySlot.weapon).toBe(wood);
    expect(get().equipRelicSlot('weapon', sword)).toBe(true);
    h.apply({ type: 'decision', id: sword, choice: 'equipped' });
    h.apply({ type: 'decision', id: sword, choice: 'reverted' }, 'no-evidence');
    expect(get().equipRelicSlot('weapon', wood)).toBe(true);
    h.apply({ type: 'decision', id: sword, choice: 'reverted' });
    expect(h.read().compared?.retried).toBeNull();
    // A separate real losing retry is enough. Declining an upgrade is not a blocker.
    const a = h.fight(5, false); expect(a.result.won).toBe(false);
    expect(h.read().compared).toMatchObject({ decision: 'reverted', retried: 'manual' });
    h.apply({ type: 'bout-end', leg: a.leg }, 'bad-order');
    expect(teachingObservations(h.read()).returnedHome).toBe(false);
    h.scene('hub');
    expect(teachingObservations(h.read()).returnedHome).toBe(true);
    expect(get().equippedBySlot.weapon).toBe(wood);
  });

  it('isolates imports of the same life and new lives, rejected/duplicate callbacks, close-after-reopen', () => {
    const h = harness(); h.scene('gear');
    const v = h.apply({ type: 'native-open', owner: 'specialist', system: 'gear' });
    h.apply({ type: 'native-open', owner: 'specialist', system: 'gear' });
    h.apply({ type: 'native-close', openedAt: v.seq }, 'bad-order');
    expect(h.assess().quiet).toBe('local-owner');
    const s = h.read();
    expect(advanceTeachingVisit(s, { key: s.key, seq: s.seq, type: 'dismiss' }, get()).visit).toBe(s);
    expect(advanceTeachingVisit(s, { key: s.key, seq: NaN, type: 'dismiss' }, get()).visit).toBe(s);
    const renewed = startTeachingVisit(10, get(), 1);
    expect(advanceTeachingVisit(renewed, { key: s.key, seq: 1000, type: 'dismiss' }, get()).visit).toBe(renewed);
    const fresh = startTeachingVisit(11, get());
    expect(advanceTeachingVisit(fresh, { key: s.key, seq: 1000, type: 'dismiss' }, get()).status).toBe('wrong-visit');
    useGameStore.setState({ saveEpoch: 11 });
    expect(assessTeaching(get(), s)).toMatchObject({ quiet: 'wrong-visit', focus: null, localOwner: null });
    expect(assessTeaching(get(), fresh).quiet).not.toBe('wrong-visit');
    useGameStore.setState({ reincarnationCount: 1 });
    expect(assessTeaching(get(), fresh).quiet).toBe('wrong-visit');
  });

  it('changing explicit pursuits retires prior help; real rebirth cuts off both the old ticket and old specialist', () => {
    const h = harness();
    useGameStore.setState({ realmIndex: 5, unlockedSystems: [...REALMS[5].unlocksSystems] });
    h.apply({ type: 'request-help', system: 'gear' });
    expect(h.assess().focus?.system).toBe('gear');
    const query = { source: 'chapter', target: { kind: 'goal', id: 'tower_two' } } as const;
    expect(assessTeaching(get(), h.read(), query)).toMatchObject({ focus: null, quiet: 'explicit-pursuit' });
    h.apply({ type: 'pursuit-selected' });
    expect(h.assess().focus?.kind).not.toBe('requested-help');
    const old = h.read(), ticket = beginTaskPursuit(get().saveEpoch, query.target);
    expect(get().performReincarnation()).toBe(true);
    expect(get().saveEpoch).toBe(old.epoch + 1);
    expect(assessTeaching(get(), old, query)).toMatchObject({ quiet: 'wrong-visit', focus: null });
    expect(teachingObservations(old, get())).toEqual({ dismissed: true });
    expect(advanceTeachingVisit(old, { type: 'request-help', system: 'gear', key: old.key, seq: old.seq + 10 }, get()).status).toBe('wrong-visit');
    expect(resumeTaskPursuit(get(), old.epoch, ticket)).toEqual({ ok: false, reason: 'session-changed' });
    const next = startTeachingVisit(get().saveEpoch, get());
    expect(assessTeaching(get(), next)).toMatchObject({ quiet: 'confirmation', focus: null });
    get().chooseDestiny(get().pendingDestinyChoices[0]);
    expect(assessTeaching(get(), next)).toMatchObject({ quiet: 'returning', focus: null });
    expect(next.finished).toEqual([]);
  });

  it('reading, closing, skipping and actually finishing a specialist have different evidence', () => {
    const h = harness(); h.scene('gear');
    get().setActiveTab('gear'); get().rememberSceneIntro('gear'); // normal engine rejects a locked gear scene
    expect(get().sceneIntrosSeen).not.toContain('gear');
    h.apply({ type: 'native-open', owner: 'specialist', system: 'gear', lesson: 'sect-march' }, 'bad-order');
    useGameStore.setState({ realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems });
    get().setActiveTab('gear'); get().rememberSceneIntro('gear');
    const local = () => h.assess().systems.find(row => row.system === 'gear')!;
    expect(local()).toMatchObject({ introRegistered: true, finishedPractice: [] });
    const opened = h.apply({ type: 'native-open', owner: 'specialist', system: 'gear', lesson: 'sword-deck' });
    h.apply({ type: 'native-close', openedAt: opened.seq });
    h.apply({ type: 'practice-finished', openedAt: opened.seq }, 'bad-order');
    expect(local().finishedPractice).toEqual([]);
    const next = h.apply({ type: 'native-open', owner: 'specialist', system: 'gear', lesson: 'sword-deck' });
    h.apply({ type: 'practice-finished', openedAt: next.seq });
    expect(local().finishedPractice).toEqual(['sword-deck']);
    expect(get().sceneIntrosSeen).toEqual(['gear']);
    expect(assessTeaching(get(), startTeachingVisit(10, get())).systems.find(row => row.system === 'gear')?.finishedPractice).toEqual([]);
  });

  it('leaving a launched fight neither settles the choice nor traps the following real fight', () => {
    const h = harness(); h.scene('combat');
    const setup = get().beginInk({ form: 'sword', stance: 'A', auto: true }, 1)!;
    expect(get().launchInk(setup)).toBe(true);
    const bout = get().towerInk.bouts;
    h.apply({ type: 'bout-start', bout, floor: 1, mode: 'auto' });
    get().leaveInk(setup); h.apply({ type: 'bout-left', bout });
    expect(h.read().attempt?.outcome).toBe('left');
    expect(h.read().acquired).toBeNull(); expect(get().bestTowerWave).toBe(0);
    h.fight(1, true); h.apply({ type: 'bout-left', bout }, 'bad-order');
    expect(get().bestTowerWave).toBe(1);
  });

  it('fifth invitation requires all four observations, a real return, sole qi deficit, cave production and no competing focus', () => {
    const h = harness();
    // Controlled companion to the natural replay: only this setup supplies Foundation and a productive field.
    const s = createInitialState(now);
    Object.assign(s, { realmIndex: 2, unlockedSystems: [...REALMS[2].unlocksSystems], bestTowerWave: 15,
      qi: 0, spirit: 10000, spiritStones: 10000, ownedRelics: [wood, sword], unlockedMeridians: ['dantian', 'qi_1'] });
    s.caveGrid[0][0].buildingId = 'spirit_spring'; useGameStore.setState(s);
    h.scene('gear'); h.apply({ type: 'compare', id: sword });
    expect(h.assess().opening.comparison?.comparison).toBe('seen');
    h.apply({ type: 'decision', choice: 'kept', id: sword });
    h.scene('combat'); h.fight(1, true);
    expect(h.assess().opening.invitationBlock).toBe('not-home');
    h.scene('hub'); const v = h.read();
    expect(h.assess().focus).toMatchObject({ kind: 'opening', system: 'cave', reason: 'cave-qi' });
    for (const [patch, reason] of [
      [{ qi: 99e9 }, 'no-qi-gap'], [{ spiritStones: 0 }, 'no-qi-gap'],
      [{ tracking: 'off' as const }, 'tracking-off'],
      [{ caveGrid: createInitialState(now).caveGrid }, 'no-cave-income'],
    ] as const) {
      const actual = assessTeaching({ ...get(), ...patch }, v);
      expect(actual.opening.nextSystem).toBeNull();
      // When already ready, a real breakthrough may correctly take precedence.
      if (reason !== 'no-qi-gap') expect(actual.opening.invitationBlock).toBe(reason);
    }
    h.apply({ type: 'confirmation-open' }); expect(h.assess().focus).toBeNull();
    h.apply({ type: 'confirmation-close', openedAt: v.seq + 1 });
    h.apply({ type: 'arrived', location: 'cave', via: 'chosen' }); expect(h.assess().focus).toBeNull();
    h.scene('hub'); h.apply({ type: 'dismiss' }); expect(h.assess().focus).toBeNull();
  });
});

describe('existing entrances, seven paths and explicit review', () => {
  it('compares 12 realm opens with the actual list, not progression guessed from a realm', () => {
    const h = harness();
    for (const realm of REALMS) {
      const s = { ...get(), realmIndex: realm.index, unlockedSystems: [...realm.unlocksSystems] };
      const rows = assessTeaching(s, h.read()).systems;
      expect(rows.filter(r => r.unlocked).map(r => r.system).sort()).toEqual([...realm.unlocksSystems].sort());
      expect(rows.filter(r => r.recommendNow).length).toBeLessThanOrEqual(1);
    }
    expect(teachingSystems.slice().sort()).toEqual(Object.keys(SCENE_LORE).filter(k => k !== 'forge' && k !== 'annals').sort());
    const gear = h.assess().systems.find(x => x.system === 'gear');
    expect(gear).toMatchObject({ unlocked: false, normalEntrance: false, alternate: 'combat:prepare' });
    const foundation = { ...get(), realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems };
    expect(assessTeaching(foundation, h.read()).systems.find(x => x.system === 'arena'))
      .toMatchObject({ normalEntrance: false, actionEligibility: true });
  });

  it.each(teachingSystems)('%s can be voluntarily reviewed but not promoted over an active local lesson or confirmation', system => {
    harness(); const s = { ...get(), realmIndex: 9, unlockedSystems: [...REALMS[9].unlocksSystems],
      tracking: 'off' as const, bestTowerWave: 1, reincarnationCount: 1 };
    const fresh = startTeachingVisit(10, s);
    const help = advanceTeachingVisit(fresh, { key: fresh.key, seq: 1, type: 'request-help', system }, s).visit;
    expect(assessTeaching(s, fresh).focus).toBeNull();
    expect(assessTeaching(s, help).focus).toMatchObject({ kind: 'requested-help', system });
    for (const type of ['confirmation-open', 'native-open'] as const) {
      const newEvent = type === 'confirmation-open' ? { type } : { type, owner: 'prologue' as const };
      const busy = advanceTeachingVisit(help, { key: help.key, seq: 2, ...newEvent }, s).visit;
      expect(assessTeaching(s, busy).focus).toBeNull();
    }
  });
  it('all 15 systems expose a genuinely inspectable opportunity on a controlled rich save; action flags are not tutorial completion', () => {
    harness(); const state = get();
    const s = { ...state, realmIndex: 9, unlockedSystems: [...REALMS[9].unlocksSystems],
      ownedRelics: [wood, sword], discoveredCodex: [...state.discoveredCodex],
      bestTowerWave: 55, spiritStones: 1e7, spirit: 1e5, talentPoints: 99, daoTiers: { sect_court: 1 },
      learnedLaws: [LAWS[0].id], sceneIntrosSeen: [...teachingSystems] };
    s.caveGrid = s.caveGrid.map((r,i) => i ? r : r.map((c,j) => j ? c : { ...c, buildingId: 'spirit_spring' }));
    // A loaded rich save, not a session originally witnessed at the starting summit.
    const loaded = startTeachingVisit(10, s);
    for (const row of assessTeaching(s, loaded).systems) {
      expect(row.opportunity, row.system).not.toBeNull();
      expect(row.introRegistered).toBe(true);
      expect(row.recommendNow, row.system).toBe(false);
    }
    expect(assessTeaching(s, loaded).opening.comparison).toBeNull();
  });
  it.each(DAO_IDS)('tracks only the requested path %s and keeps historical familiarity separate from this life', id => {
    const h = harness();
    const probe = (visit: TeachingVisit, realm: number, tracking: 'dao' | 'off') => {
      const s = { ...get(), realmIndex: realm, unlockedSystems: [...REALMS[realm].unlocksSystems],
        tracking, trackedDaoId: id, everDaoTiers: { [id]: 3 } };
      return assessTeaching(s, visit);
    };
    expect(probe(h.read(), 0, 'off').daos.every(p => !p.recommended)).toBe(true);
    const picked = probe(h.read(), 9, 'dao').daos.filter(p => p.recommended);
    expect(picked).toHaveLength(1); expect(picked[0]).toMatchObject({ id, tier: 0, historyTier: 3 });
  });
});
