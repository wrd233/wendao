import { afterEach, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { decide } from '../../engine/swordDeck/audit';
import { closedDaoTrial, swordTombBoonChoices } from '../../engine/daoExamEngine';
import { createInitialState, parseSave, serializeSave, SAVE_KEY } from '../../engine/saveEngine';
import { useWorldStore } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import type { GameState } from '../../types/game';
import { openPage, owner, packPage, readPage } from './checkpoint';
import { advance, currentBattle, emptyProfile, recordOutcome, settlement, startJourney, type Journey, type Plan } from './journey';
import { exam, proofPatch, sealVictory, swordKit, takeBoon } from './world';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const base: Plan = { mode: 'tomb', index: 6, from: 0, seed: 4206, form: 'flying_sword', secondary: 'heavy_melee' };
const profile = emptyProfile();
const relic = 'relic_wooden_sword';
function ready(): GameState {
  const w = createInitialState(1790000000000);
  return {
    ...w, realmIndex: 6, unlockedSystems: REALMS[6].unlocksSystems,
    daoTiers: { gear_soul: 4 }, everDaoTiers: { gear_soul: 4 },
    natalWeaponId: relic, equippedRelics: [relic], ownedRelics: [relic],
    equippedBySlot: { ...w.equippedBySlot, weapon: relic },
    relicStars: { [relic]: 5 }, relicLockedAffix: { [relic]: 0 },
    tamedSwordSpirits: ['blood'], boundSwordSpirits: { [relic]: 'blood' },
    idleClock: { seed: 2054, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0 },
  };
}
function mount(w: GameState) {
  createCombatTestEnvironment();
  useWorldStore.setState({ ...w, saveStatus: 'ready', saveEpoch: 44 });
  expect(saveSession.write(serializeSave(w))).toBe('ready');
}
function resolve(s: GameState, j: Journey) {
  let current = j;
  for (let i = 0; i < 200; i++) {
    const b = currentBattle(current)!;
    const next = advance(current, decide(b, 'read'), s)!;
    if (currentBattle(next)!.result !== 'playing') return { result: next, ticket: settlement(current, next) };
    current = next;
  }
  throw Error('局势未收束');
}
function examWorld(): GameState {
  const w = ready();
  return { ...w, daoTiers: { gear_soul: 1 }, realmIndex: 3, daoEvidence: { lockedMythic: true } };
}

it('按主卷真实条件折算，单格、双格、器魂和残卷均不得越阶', () => {
  const w = ready();
  const kit = swordKit(w, 'flying_sword', 'heavy_melee', ['flying_sword']);
  expect(kit).toMatchObject({ spirits: ['blood'], soul: true, lockId: 'sunder', scrolls: [], secondary: undefined });
  expect(kit.maxHp).toBeLessThanOrEqual(89);
  const higher: GameState = { ...w, daoTiers: { gear_soul: 6 }, equippedGrimoire: ['echo', 'heart'], swordGrimoire: ['echo'] };
  expect(swordKit(higher, 'flying_sword', 'heavy_melee', ['flying_sword', 'orbit_array']))
    .toMatchObject({ secondary: 'heavy_melee', scrolls: ['echo', 'flying_sword'] });
  expect(startJourney(w, profile, { ...base, index: 15 })).toBeUndefined();
  expect(startJourney({ ...w, boundSwordSpirits: {} }, profile, base)).toBeUndefined();
});

it('从真实存档条件进入寒山，旁席切磋不颁道证，正式两相应考只记一次且不抬塔', () => {
  const s = examWorld();
  mount(s);
  expect(closedDaoTrial(s, exam)?.tier).toBe(2);
  const practice = startJourney(s, profile, { ...base, mode: 'exam', index: 1 })!;
  const spare = resolve(s, practice);
  expect(spare.result.battle?.result).toBe('won');
  expect(spare.ticket).toBeUndefined();
  expect(proofPatch(s, { kind: 'exam', level: 2, gap: 1 }, spare.result.battle!)).toBeNull();
  const real = startJourney(s, profile, { ...base, mode: 'exam', index: 2 })!;
  const { ticket, result } = resolve(s, real);
  expect(ticket).toEqual({ kind: 'exam', level: 2, gap: 1 });
  expect(result.battle?.proof).toMatchObject({ phase: 2, hit: true, gap: 1 });
  expect(sealVictory(44, ticket!, result.battle!)).toBe(true);
  expect(sealVictory(44, ticket!, result.battle!)).toBe(false);
  const saved = parseSave(localStorage.getItem(SAVE_KEY)!);
  expect(saved?.swordTrials.exams.gear_soul).toEqual({ 2: 1 });
  expect(saved?.bestTowerWave).toBe(s.bestTowerWave);
  expect(saved?.imprintedSweepWave).toBe(s.imprintedSweepWave);
  expect(saved?.daoTiers.gear_soul).toBe(1);
});

it('旧世、其他页签和空间不足都不能把尚未落下的一剑变成道证', () => {
  const s = examWorld();
  mount(s);
  const real = startJourney(s, profile, { ...base, mode: 'exam', index: 2 })!;
  const { ticket, result } = resolve(s, real);
  const raw = saveSession.original()!;
  expect(sealVictory(43, ticket!, result.battle!)).toBe(false);
  localStorage.setItem(SAVE_KEY, raw + ' ');
  expect(sealVictory(44, ticket!, result.battle!)).toBe(false);
  localStorage.setItem(SAVE_KEY, raw);
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw Error('空间不足'); });
  expect(sealVictory(44, ticket!, result.battle!)).toBe(false);
  expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
  expect(useWorldStore.getState().swordTrials.exams.gear_soul).toBeUndefined();
});

it('浅层六关须逐一实战，借招与营火跨刷新，旧关重来不再给残卷', () => {
  const s = ready();
  mount(s);
  const latest = () => useWorldStore.getState();
  const reload = (j: Journey) => {
    const page = openPage(latest());
    expect(page.store(profile, j)).toBe(true);
    const rebuilt = openPage(latest()).active;
    expect(rebuilt).toEqual(j);
    return rebuilt!;
  };
  let j = startJourney(s, profile, base)!;
  for (const [level, index] of [0, 0, 0, 1, 1, 0].entries()) {
    j = advance(j, { type: 'lane', index }, latest())!;
    if (j.run?.phase === 'camp') {
      expect(latest().swordTrials.tombCleared).toBe(level);
      j = reload(advance(j, { type: 'camp', index: 1 }, latest())!);
      expect(j.run?.phase).toBe('battle');
      expect(latest().swordTrials.tombCleared).toBe(level);
    }
    const { result, ticket } = resolve(latest(), j);
    expect(ticket).toEqual({ kind: 'tomb', level, gap: 0 });
    expect(sealVictory(44, ticket!, result.run!.battle!)).toBe(true);
    expect(sealVictory(44, ticket!, result.run!.battle!)).toBe(false);
    expect(latest().swordTrials.tombCleared).toBe(level + 1);
    if (level === 5) break;
    j = reload(advance(reload(result), { type: 'reward', index: -1 }, latest())!);
    expect(advance(j, { type: 'lane', index: 0 }, latest())).toBeUndefined();
    expect(takeBoon(44, swordTombBoonChoices(latest())[0])).toBe(true);
    j = reload(j);
  }
  const saved = parseSave(localStorage.getItem(SAVE_KEY)!);
  expect(saved?.swordGrimoire).toEqual(['lake', 'echo', 'heart']);
  expect(saved?.swordTrials.tombCleared).toBe(6);
  expect(saved?.swordTrials.tombBoons).toHaveLength(5);
  expect(startJourney(latest(), profile, base)?.formal).toBe(false);
  expect(saved?.towerPeakWave).toBe(s.towerPeakWave);
});

it('伴生笺只能回放合法步序，改手牌、改胜负、伪造步序、换档或换世均不得续战', () => {
  const w = ready();
  const j = advance(startJourney(w, profile, base)!, { type: 'lane', index: 0 }, w)!;
  const who = owner(w, null);
  const packed = packPage(who, profile, j);
  const read = (raw: string) => readPage(w, who, raw).active;
  expect(read(packed)).toEqual(j);
  expect(read(packed.slice(0, -2))).toBeUndefined();
  expect(readPage(w, owner(w, '另一世'), packed).active).toBeUndefined();
  expect(readPage(w, { ...who, life: 4 }, packed).active).toBeUndefined();
  expect(readPage(w, { ...who, seed: 8 }, packed).active).toBeUndefined();
  expect(readPage({ ...w, relicStars: {} }, who, packed).active).toBeUndefined();
  const modified = structuredClone(j);
  modified.run!.battle!.hand[0].id = 'tempered';
  expect(read(packPage(who, profile, modified))).toBeUndefined();
  modified.run!.battle!.result = 'won';
  expect(read(packPage(who, profile, modified))).toBeUndefined();
  expect(read(packPage(who, profile, { ...j, actions: [{ type: 'lane', index: 100 }] }))).toBeUndefined();
});

it('深冢十五关三幕，断点后沿同一路走完，只收主兵形残卷，不抬浅层与塔层', () => {
  const s: GameState = { ...ready(), daoTiers: { gear_soul: 7 }, everDaoTiers: { gear_soul: 7 },
    relicRefineLevels: { [relic]: 2 }, battlePillSlots: ['battle_life', 'battle_pierce'],
    pills: { battle_life: 2, battle_pierce: 2 } };
  const initial = structuredClone(s);
  const who = owner(s, null);
  let j = startJourney(s, profile, { ...base, index: 15 })!;
  expect(j.formal).toBe(false);
  for (const [floor, index] of [0,0,1,1,0, 0,1,1,0,0, 0,0,1,0,0].entries()) {
    j = advance(j, { type: 'lane', index }, s)!;
    if (j.run!.phase === 'camp') j = advance(j, { type: 'camp', index: 1 }, s)!;
    expect(j.run!.phase).toBe('battle');
    if (floor % 5 === 4) {
      const recovered = readPage(s, who, packPage(who, profile, j)).active;
      expect(recovered).toEqual(j);
      j = recovered!;
    }
    const { result, ticket } = resolve(s, j);
    expect(ticket).toBeUndefined();
    expect(result.run?.floor, '第' + (floor + 1) + '关').toBe(floor + 1);
    if (floor === 14) {
      j = result;
    } else {
      expect(recordOutcome(result, profile)).toEqual(profile);
      j = advance(result, { type: 'reward', index: -1 }, s)!;
    }
  }
  const earned = recordOutcome(j, profile);
  expect(j.run?.phase).toBe('complete');
  expect(earned.scrolls).toEqual(['flying_sword']);
  expect(recordOutcome(j, earned)).toEqual(earned);
  expect(readPage(s, who, packPage(who, earned)).profile).toEqual(earned);
  expect(s).toEqual(initial);
});

it('同页留笺以最新一步为准，重导主卷即使种子相同也不续上他世残局', () => {
  const s = ready();
  mount(s);
  const old = openPage(s);
  const page = openPage(s);
  const j = startJourney(s, profile, base)!;
  expect(page.store(profile, j)).toBe(true);
  expect(old.fresh()).toBe(false);
  expect(old.store(profile)).toBe(false);
  expect(openPage(s).active).toEqual(j);
  expect(saveSession.write(serializeSave(s), true)).toBe('ready');
  expect(openPage(s).active).toBeUndefined();
});
