import { afterEach, expect, it, vi } from 'vitest';
import { MORTAL_MASTERS } from '../../data/arena';
import { REALMS } from '../../data/realms';
import { decide } from '../../engine/swordDeck/audit';
import { closedDaoTrial, swordTombBoonChoices } from '../../engine/daoExamEngine';
import { createInitialState, parseSave, serializeSave, SAVE_KEY } from '../../engine/saveEngine';
import { useWorldStore } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import type { GameState } from '../../types/game';
import { openPage, owner, packPage, readPage, stamp } from './checkpoint';
import { recordFame, readEmbers } from './glory';
import { updateArchive } from './keepsake';
import { advance, currentBattle, emptyProfile, recordOutcome, settlement, startJourney, type Journey, type Plan } from './journey';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { battlePower } from '../../engine/arenaRules';
import { commitSwordVictory, exam, proofPatch, sealVictory, swordKit, takeBoon } from './world';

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
  expect(startJourney({ ...w, boundSwordSpirits: {} }, profile, base)?.formal).toBe(false);
});

it('从真实存档条件进入寒山，旁席切磋不颁道证，正式两相应考只记一次且不抬塔', () => {
  const s = examWorld();
  mount(s);
  expect(closedDaoTrial(s, exam)?.tier).toBe(2);
  const practice = startJourney({ ...s, realmIndex: 4 }, profile, { ...base, mode: 'exam', index: 1 })!;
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
    const submit = () => commitSwordVictory(44, result.run!.battle!, ticket, result.run);
    expect(submit()?.reward).toContain(level === 5 ? '飞剑 +1' : '攻速 +4%');
    expect(submit()).toBeNull();
    expect(sealVictory(44, ticket!, result.run!.battle!)).toBe(false);
    expect(latest().swordTrials.tombCleared).toBe(level + 1);
    expect(latest().swordTrials.shallowBestStage).toBe(level + 1);
    if (level === 5) break;
    j = reload(advance(reload(result), { type: 'reward', index: -1 }, latest())!);
    expect(advance(j, { type: 'lane', index: 0 }, latest())).toBeUndefined();
    expect(takeBoon(44, swordTombBoonChoices(latest())[0])).toBe(true);
    j = reload(j);
  }
  const saved = parseSave(localStorage.getItem(SAVE_KEY)!);
  expect(saved?.swordGrimoire).toEqual(['lake', 'echo', 'heart']);
  expect(saved?.swordTrials.tombCleared).toBe(6);
  expect(saved?.swordTrials.shallowBestStage).toBe(6);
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
  mount(s);
  const finish = () => commitSwordVictory(44, j.run!.battle!, undefined, j.run);
  expect(finish()?.reward).toContain('×1.15');
  expect(finish()?.reward).toBe('');
  expect(parseSave(localStorage.getItem(SAVE_KEY)!)?.swordTrials).toMatchObject({
    deepClearedCount: 1, shallowBestStage: 0, tombCleared: 0,
  });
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

it('旧剑笺保留访胜、五试与残卷，不把旧手牌套在新剑谱上，也不改主卷', () => {
  const s = ready();
  const who = owner(s, null);
  const saved = serializeSave(s, s.lastSavedAt);
  const earlier = { serial: 6, trials: [1, 5], visits: [2], scrolls: ['heavy_melee'] };
  const legacy = (version: number, active?: object) => {
    const body = { version, owner: who, profile: earlier, active };
    return JSON.stringify({ ...body, check: stamp(JSON.stringify(body)) });
  };
  expect(readPage(s, who, legacy(1))).toEqual({ profile: earlier });
  const oldBattle = legacy(1, { ...base, actions: [], run: { phase: 'map' } });
  const page = readPage(s, who, oldBattle);
  expect(page.profile).toEqual(earlier);
  expect(page.note).toContain('剑谱已换');
  expect(page.active).toBeUndefined();
  expect(readPage(s, who, oldBattle.replace('"serial":6', '"serial":7')).profile).toEqual(profile);
  expect(readPage(s, who, legacy(99)).profile).toEqual(profile);
  expect(readPage(s, { ...who, replaced: 42 }, oldBattle).profile).toEqual(profile);
  expect(packPage(who, page.profile)).toContain('"version":2');
  expect(serializeSave(s, s.lastSavedAt)).toEqual(saved);
});

it('未悟兵形不能循开局入口绕过，但问剑五试照常借招', () => {
  const s = createInitialState(1790000000000);
  const locked = { ...base, form: 'heavy_melee', index: 1 } as const;
  expect(startJourney(s, profile, { ...locked, mode: 'exam' })).toBeUndefined();
  expect(startJourney(s, profile, { ...locked, mode: 'trial' })?.battle?.trial).toBe(1);
  const learnt = { ...s, realmIndex: 4, historicalRelics: ['relic_iron_cleaver'] };
  expect(startJourney(learnt, profile, { ...locked, mode: 'exam' })?.battle?.form).toBe('heavy_melee');
});

it('两枚引雷余烬，温养其一后续战仍是一剑一烬；回放不再燃尽，不借给试剑台', () => {
  const s: GameState = { ...ready(), daoTiers: { gear_soul: 7 } };
  mount(s);
  // The real forge is tested independently: these two sparks
  // represent the already recorded source, not two fabricated victories.
  expect(updateArchive(s, p => { p.embers = 2; })).toBe(true);
  const plan = { ...base, index: 15, seed: 4208, embers: readEmbers(s) };
  expect(startJourney(s, profile, { ...plan, embers: 3 })).toBeUndefined();
  const intro = startJourney(s, profile, plan)!;
  expect(intro.run?.deck.filter(c => c.seedEmber)).toHaveLength(2);
  const first = advance(intro, { type: 'lane', index: 0 }, s)!;
  const battle = currentBattle(first)!;
  const scar = battle.hand.find(c => c.uid === battle.warmedUid)!;
  expect(scar).toMatchObject({ id: 'ember', seedEmber: true });
  const next = advance(first, { type: 'play', uid: scar.uid }, s)!;
  expect(next.run?.seedTempered).toBe(1);
  expect(openPage(s).store(profile, next)).toBe(true);
  expect(recordFame(s, first, next)).toBe(true);
  expect(readEmbers(s)).toBe(1);
  const resumed = openPage(s).active!;
  expect(resumed).toEqual(next);
  expect(currentBattle(resumed)?.hand.find(c => c.uid === scar.uid)?.id).toBe('tempered');
  expect(recordFame(s, first, next)).toBe(true);
  expect(readEmbers(s)).toBe(1);
  const again = startJourney(s, profile, { ...plan, embers: readEmbers(s) })!;
  expect(again.run?.deck.filter(c => c.seedEmber)).toHaveLength(1);
  const examBattle = startJourney(s, profile, { ...plan, mode: 'exam', index: 1 })!.battle!;
  expect([...examBattle.draw, ...examBattle.hand].some(c => c.seedEmber)).toBe(false);
});

it('深冢守关后，奇器和剑简同取舍；重读不会多发，也不收不存在的第三件', () => {
  const s: GameState = { ...ready(), daoTiers: { gear_soul: 7 },
    relicRefineLevels: { [relic]: 2 }, battlePillSlots: ['battle_life', 'battle_pierce'],
    pills: { battle_life: 2, battle_pierce: 2 } };
  const who = owner(s, null);
  let j = startJourney(s, profile, { ...base, index: 15 })!;
  for (const index of [0, 0, 1, 1, 0]) {
    j = advance(j, { type: 'lane', index }, s)!;
    if (j.run?.phase === 'camp') j = advance(j, { type: 'camp', index: 1 }, s)!;
    j = resolve(s, j).result;
    if (j.run!.floor < 5) j = advance(j, { type: 'reward', index: -1 }, s)!;
  }
  expect(j.run?.relicChoices).toHaveLength(2);
  expect(advance(j, { type: 'reward', index: 0, relicIndex: 2 }, s)).toBeUndefined();
  const chosen = advance(j, { type: 'reward', index: 1, relicIndex: 1 }, s)!;
  expect(chosen.run!.deck.at(-1)?.id).toBe(j.run!.rewards[1]);
  expect(chosen.run!.relics).toEqual([...j.run!.relics, j.run!.relicChoices[1]]);
  expect(readPage(s, who, packPage(who, profile, chosen)).active).toEqual(chosen);
  expect(advance(chosen, { type: 'reward', index: 1, relicIndex: 1 }, s)).toBeUndefined();
});

it.each([1,2])('境界 %i 五试首破发一次物资，浅潭六战落盘且不冒领正式道证', realmIndex => {
  const s = { ...createInitialState(1790000000000), realmIndex };
  mount(s);
  const read = () => useWorldStore.getState();
  const stats = computeDerivedStats(s);
  const puzzle = startJourney(s,profile,{...base,mode:'trial',index:1})!;
  const a = advance(puzzle,{type:'play',uid:2},s)!;
  const b = advance(a,{type:'play',uid:4},s)!.battle!;
  expect(b.result).toBe('won');
  expect(commitSwordVictory(44,b)?.reward).toContain('6%');
  expect(commitSwordVictory(44,b)?.reward).toBe('');
  expect(read().spiritStones).toBe(s.spiritStones+100);
  expect(read().relicEssence).toBe(s.relicEssence+2);
  expect(computeDerivedStats(read()).swordDamage).toBeCloseTo(stats.swordDamage*1.06);
  expect(startJourney(s,profile,{...base,mode:'exam',index:1})).toBeUndefined();
  expect(startJourney(s,profile,{...base,index:15})).toBeUndefined();
  let j = startJourney(read(),profile,base)!;
  expect(j.formal).toBe(false);
  for (const [floor,index] of [0,0,0,1,1,0].entries()) {
    j = advance(j,{type:'lane',index},read())!;
    if (j.run?.phase === 'camp') j = advance(j,{type:'camp',index:1},read())!;
    const { result, ticket } = resolve(read(), j);
    expect(ticket).toBeUndefined();
    expect(result.run!.battle!.result).toBe('won');
    expect(commitSwordVictory(44,result.run!.battle!,ticket,result.run)?.reward).toContain('4%');
    expect(commitSwordVictory(44,result.run!.battle!,ticket,result.run)?.reward).toBe('');
    expect(read().swordTrials.shallowBestStage).toBe(floor+1);
    if (floor < 5) j = advance(result,{type:'reward',index:-1},read())!;
  }
  const saved = parseSave(localStorage.getItem(SAVE_KEY)!)!;
  expect(saved.swordTrials).toMatchObject({puzzlesCleared:[1],shallowBestStage:6,tombCleared:0,exams:{},tombBoons:[]});
  const after = computeDerivedStats(saved);
  expect(after.swordAttackSpeed).toBeCloseTo(stats.swordAttackSpeed*1.24);
  expect(after.swordTrueFraction).toBeCloseTo(stats.swordTrueFraction+.06);
  expect(after.swordCount).toBe(stats.swordCount+1);
  expect(battlePower(after)).toBeGreaterThan(1.5*battlePower(stats));
});

it('金丹寒山首胜与正式考核同写，旧会话不能领剑意', () => {
  const pair = ['tech_qingyun_sword', 'tech_sword_rain_intent'];
  const s: GameState = { ...ready(), realmIndex: 4, daoTiers: { gear_soul: 2 },
    mainTechniqueId: pair[0], unlockedTechniques: pair, equippedTechniques: pair,
    daoEvidence: { combatCombos: ['sky_swords:' + pair[0]] }, lifeDefeatedMasters: [MORTAL_MASTERS[0].id] };
  mount(s);
  expect(closedDaoTrial(s, exam)?.tier).toBe(3);
  const { ticket, result } = resolve(s, startJourney(s, profile, { ...base, mode: 'exam', index: 3 })!);
  expect(ticket?.level).toBe(3);
  expect(commitSwordVictory(43, result.battle!, ticket)).toBeNull();
  expect(useWorldStore.getState().swordTrials.examinersCleared).toEqual([]);
  expect(commitSwordVictory(44, result.battle!, ticket)?.reward).toContain('0.08');
  const saved = parseSave(localStorage.getItem(SAVE_KEY)!)!;
  expect(saved.swordTrials.exams.gear_soul).toEqual({ 3: 1 });
  expect(saved.swordTrials.examinersCleared).toEqual([3]);
  expect(computeDerivedStats(saved).critMultiplier).toBeCloseTo(computeDerivedStats(s).critMultiplier + .08);
});
