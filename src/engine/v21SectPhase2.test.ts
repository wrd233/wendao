import { afterEach, describe, expect, it } from 'vitest';
import { DAO_IDS } from '../data/daoLadder';
import { RELICS } from '../data/relicsAndTechniques';
import { REALMS } from '../data/realms';
import { FAITH_CAP, SECT_TACTICS, SPIRIT_VEINS, VEIN_MAP } from '../data/sect';
import { useGameStore } from '../store/useGameStore';
import type { GameState } from '../types/game';
import type { DiscipleJob, SectTactic } from '../types/longLife';
import { caveDemolitionRefund, createEmptyCaveGrid } from './caveGrid';
import { closedDaoTrial, settleClosedDaoTrial } from './daoExamEngine';
import { advanceDaoTier, daoTierDetail, daoTierStatus } from './daoLadderEngine';
import { canDissolveRelic } from './gearDepthEngine';
import { equipRelicSlot } from './gearSetEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { canInheritRelic, resetMortalLife } from './prestigeEngine';
import { retreatQiAllowance } from './progressionEngine';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from './saveEngine';
import { advanceSect, availableVein, foundSect, infuseDisciple } from './sectEngine';
import { claimSectLegacy, hereditaryVeinRates, sectElderSpeed, sectLegacyReward } from './sectLegacyEngine';
import { buildSectRtsContext, settleSectRts } from './sectRtsBridge';
import { createSectRts, sectRtsOutcome } from './sectRtsEngine';
import { sectGiftCandidates, sectTacticalBudget, sectTeamBonus } from './sectTeachingEngine';
import { sectBoutOpponent, sectOpponentStance, sectStakeChoices, sectTeamAura } from './sectTournamentEngine';
import { sectSealProduction, singularityContributions, singularitySeats } from './singularityEngine';

const now = 12_000;
const relic = RELICS.find(({ rarity }) => rarity === 'mythic')!;
const art = { techniqueId: 'tech_qingyun_sword', score: 3 } as const;
const supplies = { kind: 'pill', id: 'battle_wind_fine' } as const;
const win = { won: true, clearSec: 55, flankTriggered: false, recaptureTriggered: false };
const veinIds = SPIRIT_VEINS.map(({ id }) => id);
const ready = (realmIndex = 8, tier = 3): GameState => {
  const base = createInitialState(now);
  const jobs: DiscipleJob[] = ['guard', 'mine', 'garden', 'expedition', 'guard', 'mine'];
  return { ...base, realmIndex, unlockedSystems: [...new Set([...REALMS[realmIndex].unlocksSystems, 'prestige' as const])],
    daoTiers: { sect_court: tier }, everDaoTiers: { sect_court: tier }, chiefDiscipleId: 1,
    spiritStones: 10_000_000, qi: REALMS[realmIndex].qiCap,
    sect: { ...base.sect, name: '听潮宗', serial: 6, disciples: jobs.map((job, index) => ({
      id: index + 1, name: `弟子${index + 1}`, root: index < 2 ? 'water' : 'earth',
      trait: 'steady_hand', rank: 6, job, progressSec: 0,
    })) },
  };
};
const initialStore = useGameStore.getState();
const game = useGameStore.getState;
const load = (state: GameState) => useGameStore.setState(state);
afterEach(() => useGameStore.setState(initialStore, true));

function withVeins(state: GameState, ids: string[]) {
  return { ...state, sect: { ...state.sect, controlledVeins: ids }, sectRts: { ...state.sectRts, firstClearedVeins: ids } };
}

function winExam(state: GameState) {
  const exam = { kind: 'exam', dao: 'sect_court' } as const;
  const ticket = closedDaoTrial(state, exam)!;
  expect(ticket).toBeTruthy();
  expect(settleClosedDaoTrial(state, exam, ticket, 'defeat')).toBeNull();
  return { ...state, ...settleClosedDaoTrial(state, exam, ticket, 'victory') };
}

function endBout(ids: number[], wantWin = true) {
  const previous = game().sectTournament!;
  for (let move = 0; move < 3; move++) {
    const meet = game().sectTournament!;
    const { tactic } = sectBoutOpponent(meet);
    const response = wantWin ? (Object.keys(SECT_TACTICS) as SectTactic[]).find((key) => SECT_TACTICS[key].beats === tactic)!
      : SECT_TACTICS[tactic].beats;
    expect(game().playSectExchange(ids, response, 'counter')).toBe(true);
    const next = game().sectTournament!;
    if (next.results.length !== previous.results.length || next.round !== previous.round || next.status !== 'active') {
      expect(next.lastBout?.won).toBe(wantWin);
      return;
    }
  }
  throw new Error('未结算本局');
}

describe('V21 宗道第二期', () => {
  it('贯通七阶、实证先于对应解锁，五阶禁止化神初期越两境', () => {
    let state = ready(5, 0);
    state.sect.name = null;
    state.daoEvidence = { journeyChoice: true, cloneService: true };
    state = { ...state, ...advanceDaoTier(state, 'sect_court')! };
    expect(state.daoTiers.sect_court).toBe(1);
    expect(foundSect(state, '听潮宗')).toBeNull();
    state = { ...state, ...ready(6, 1), daoEvidence: state.daoEvidence };
    expect(availableVein(withVeins(state, ['jade_spring', 'bamboo_glen']), 'eastern_tide')).toBe(false);
    expect(daoTierStatus(state, 'sect_court').ready).toBe(false);
    const launch = buildSectRtsContext(state, 1, 'jade_spring', 'conquest')!;
    state = { ...state, ...settleSectRts(state, launch, win) };
    state = { ...state, ...advanceDaoTier(state, 'sect_court') };
    expect(state.daoTiers.sect_court).toBe(2);
    state = { ...state, daoEvidence: { sectRescueWon: true }, daoClues: [{ dao: 'sect_court', source: 'clones', verified: true }],
      sectTeaching: { 1: { art, relicId: 'relic_wooden_sword' }, 2: { art, relicId: relic.id } } };
    expect(daoTierStatus(state, 'sect_court').canExam).toBe(true);
    state = winExam(state);
    state = { ...state, ...advanceDaoTier(state, 'sect_court') };
    expect(state.daoTiers.sect_court).toBe(3);
    expect(infuseDisciple(state, 1)?.sect.disciples[0].rank).toBe(7);
    state = withVeins(state, veinIds.slice(0, 7));
    state.daoEvidence.sectTournamentWon = true;
    state = winExam(state);
    state = { ...state, ...advanceDaoTier(state, 'sect_court') };
    expect(state.awakenedSingularities).toContain('sect_court');
    load(state);
    expect(game().inscribeDiscipleStele(1)).toBe(true);
    state = game();
    expect(daoTierDetail(state, 'sect_court', 5).realmMet).toBe(false);
    state = winExam({ ...state, realmIndex: 7 });
    state = { ...state, ...advanceDaoTier(state, 'sect_court') };
    expect(state.daoTiers.sect_court).toBe(5);
    state = withVeins({ ...state, realmIndex: 8 }, veinIds);
    state = { ...state, ...advanceSect(state, 1).nextState };
    const defense = buildSectRtsContext(state, 1, state.sectInvasion!.veinId, 'defense')!;
    expect(createSectRts(defense.mapId, defense.root, defense.ai, defense.attackBonus, defense.trait, defense).activeSides).toHaveLength(3);
    state = { ...state, ...settleSectRts(state, defense, win), sectSteles: [1, 2, 3].map((id) => ({
      ...state.sectSteles[0], id: `1:${id}`, discipleId: id,
    })) };
    state.sect.faith = FAITH_CAP;
    state = winExam(state);
    state = { ...state, ...advanceDaoTier(state, 'sect_court') };
    expect(state.daoTiers.sect_court).toBe(6);
    state.daoEvidence.sectChampionshipWon = true;
    const finalTrial = closedDaoTrial(state, { kind: 'exam', dao: 'sect_court' })!;
    expect(finalTrial.opponent.name).toBe('九州老祖联军');
    const next = winExam(state);
    expect(next.sect).toBe(state.sect);
    expect(next.towerManualFirstClears).toBe(state.towerManualFirstClears);
    expect(advanceDaoTier(next, 'sect_court')).toMatchObject({ daoTiers: { sect_court: 7 }, sectCauldronLife: 1 });
  });

  it('宗印释能逐阶释放，化神初期香火至多增加 15%，旧档保底有效', () => {
    const state: GameState = { ...withVeins(ready(6, 4), ['jade_spring']), activeSingularities: ['sect_court'] };
    expect(sectSealProduction(state).court).toBeCloseTo(1 + 1.5 * .72 * .57);
    expect(sectSealProduction(state).faith).toBe(1.15);
    expect(advanceSect(state, 3600).report.veinFaith).toBeCloseTo(VEIN_MAP.jade_spring.faithRate * 3600 * 1.15);
    expect(sectSealProduction({ ...state, realmIndex: 10, daoTiers: { sect_court: 7 } })).toEqual({ court: 2.5, faith: 2.5 });
    expect(sectSealProduction({ ...state, legacyV20Privileges: { fullSeals: ['sect_court'], natalSlot: false, sectInfusion: false } }).faith).toBe(2.5);
  });

  it('一艺一宝，唯一真身从本体、炼魄、继承及他徒池移除，收回即归还', () => {
    const state = ready(7, 2);
    state.ownedRelics = [...state.ownedRelics, relic.id];
    state.inheritedRelicIds = [relic.id];
    Object.assign(state, equipRelicSlot(state, relic.slot, relic.id));
    load(state);
    expect(game().setSectLesson(1, { kind: 'art', id: art.techniqueId })).toBe(true);
    expect(game().setSectLesson(1, { kind: 'art', id: 'unknown' })).toBe(false);
    expect(game().setSectLesson(1, { kind: 'relic', id: relic.id })).toBe(true);
    expect(game().equippedRelics).not.toContain(relic.id);
    expect(game().inheritedRelicIds).not.toContain(relic.id);
    expect(game().equipRelicSlot(relic.slot, relic.id)).toBe(false);
    expect(canDissolveRelic(game(), relic.id)).toBe(false);
    expect(canInheritRelic(game(), relic.id)).toBe(false);
    expect(sectGiftCandidates(game())).not.toContain(relic.id);
    expect(game().setSectLesson(2, { kind: 'relic', id: relic.id })).toBe(false);
    expect(game().setSectLesson(1, { kind: 'relic', id: null })).toBe(true);
    expect(game().equipRelicSlot(relic.slot, relic.id)).toBe(true);
  });

  it('共享外力封顶，RTS 开战冻结并且战备仅入账一次', async () => {
    const state = ready(8, 4);
    state.ownedRelics.push(relic.id);
    state.relicStars[relic.id] = 50;
    state.weaponForgeTier[relic.id] = 3;
    state.discipleTraining[1] = 1e9;
    state.pills[supplies.id] = 2;
    state.sectTeaching[1] = { art, supply: supplies, relicId: relic.id };
    const budget = sectTacticalBudget(state, 1, supplies, .12);
    expect(budget).toMatchObject({ solo: .10, gift: expect.any(Number) });
    expect(budget.gift).toBeLessThanOrEqual(.06);
    expect(budget.external).toBeLessThanOrEqual(.12);
    expect(sectTeamBonus([.1, .1, .1])).toBe(.065);
    const launch = buildSectRtsContext(state, 1, 'jade_spring', 'conquest', { ...computeDerivedStats(state), swordDamage: 1e30 })!;
    expect(launch.attackBonus).toBeLessThanOrEqual(.22);
    expect(launch.supply).toEqual(supplies);
    load(state);
    expect(game().pills[supplies.id]).toBe(2);
    expect(game().commitSectRts(launch)).toBe(true);
    expect(game().commitSectRts(launch)).toBe(false);
    expect(game().pills[supplies.id]).toBe(1);
    const battle = createSectRts(launch.mapId, launch.root, launch.ai, launch.attackBonus, launch.trait, launch);
    battle.result = 'player';
    const outcome = sectRtsOutcome(battle)!;
    expect(await game().finishSectRts(launch, outcome)).toMatchObject({ faith: 120 });
    expect(await game().finishSectRts(launch, outcome)).toBe(false);
    expect(game().pills[supplies.id]).toBe(1);
  });

  it('八强三轮 BO3、三人羁绊、决胜换将，刷新可续且冠军不重发灵脉首胜', () => {
    const state = withVeins(ready(8, 6), veinIds.slice(0, 7));
    state.pills[supplies.id] = 1;
    state.sectTeaching[1] = { art, supply: supplies };
    load(state);
    expect(sectTeamAura(state, state.sect.disciples.slice(0, 3))).toBeTruthy();
    expect(game().startSectMeet('regular', 'eastern_tide')).toBe(true);
    expect(game().playSectExchange([2], 'guard', 'counter')).toBe(false);
    const { tactic } = sectBoutOpponent(game().sectTournament!);
    expect(game().playSectExchange([1], SECT_TACTICS[tactic].beats, 'counter')).toBe(true);
    expect(game().pills[supplies.id]).toBe(0);
    load(parseSave(serializeSave(game(), now), now)!);
    expect(game().sectTournament?.bout?.names).toEqual(['弟子1']);
    endBout([1], false);
    endBout([1, 2, 3]);
    expect(game().sectTournament?.results).toEqual([false, true]);
    endBout([4]);
    for (let round = 1; round <= 2; round++) {
      expect(game().sectTournament?.round).toBe(round);
      endBout([1]);
      endBout([1, 2, 3]);
    }
    expect(game().sectTournament?.status).toBe('won');
    expect(game().daoEvidence.sectTournamentWon).toBe(true);
    expect(game().sect.faith).toBe(1200);
    expect(game().sectRts).toEqual(state.sectRts);
    expect(game().spiritStones).toBe(state.spiritStones);
    expect(game().startSectMeet('champion', null)).toBe(true);
    for (let round = 0; round < 3; round++) { endBout([1]); endBout([1, 2, 3]); }
    expect(game().daoEvidence.sectChampionshipWon).toBe(true);
  });

  it('押注只亏亲夺边脉，强攻或单挑可以夺回而不再发首赏', () => {
    const state = { ...withVeins(ready(), veinIds), hereditaryVeinId: 'western_gold' };
    load(state);
    const stake = sectStakeChoices(state);
    for (const protectedId of ['jade_spring', 'western_gold', 'nine_horizons', 'broken_tide']) {
      expect(stake).not.toContain(protectedId);
      expect(game().startSectMeet('regular', protectedId)).toBe(false);
    }
    expect(game().startSectMeet('regular', 'eastern_tide')).toBe(true);
    endBout([1], false);
    endBout([1, 2, 3], false);
    expect(game().sect.controlledVeins).toEqual(veinIds.filter((id) => id !== 'eastern_tide'));
    const launch = buildSectRtsContext(game(), 1, 'eastern_tide', 'conquest')!;
    expect(launch.duration).toBe(60);
    expect(game().startSectMeet('challenge', 'eastern_tide')).toBe(true);
    endBout([4]);
    expect(game().sect.controlledVeins).toContain('eastern_tide');
    expect(game().spiritStones).toBe(state.spiritStones);
    expect(game().sect.faith).toBe(0);
  });

  it('留碑保持世号与双词条，后世可观碑并替换当世授业', () => {
    const state = ready(8, 4);
    state.sectTeaching[1] = { art };
    load(state);
    expect(game().inscribeDiscipleStele(1)).toBe(true);
    expect(game().inscribeDiscipleStele(1)).toBe(false);
    const next = resetMortalLife(game(), createInitialState(now), null, 0);
    expect(next.sectTeaching).toEqual({});
    expect(next.sectSteles).toEqual([expect.objectContaining({ id: '1:1', art, traits: ['steady_hand', 'tireless'] })]);
    load({ ...ready(6, 2), reincarnationCount: next.reincarnationCount, sectSteles: next.sectSteles });
    expect(game().setSectLesson(1, { kind: 'art', id: art.techniqueId })).toBe(true);
    expect(game().setSectLesson(1, { kind: 'stele', id: '1:1' })).toBe(true);
    expect(game().sectTeaching[1]).toMatchObject({ art: { ...art, steleId: '1:1' }, practiceSec: 180 });
  });

  it('遗泽按可复核快照限领一次，绑定种、石不会进入主账', () => {
    const state = withVeins(ready(8, 5), veinIds);
    state.sect.faith = FAITH_CAP;
    const reborn = resetMortalLife(state, createInitialState(now), null, 0);
    expect(claimSectLegacy(reborn)).toBeNull();
    expect(sectLegacyReward(4500, 7)).toEqual({ stones: 217, grass: 5, fragments: 1, pages: 0 });
    load({ ...reborn, realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems, spiritStones: 0 });
    expect(game().claimAncestralSupplies()).toBe(true);
    expect(game().claimAncestralSupplies()).toBe(false);
    expect(game().sectLegacySupplies).toEqual({ stones: 432, grass: 11, fragments: 3, pages: 1 });
    expect(game().placeCaveBuilding(0, 0, 'herb_plot')).toBe(true);
    const cell = game().caveGrid[0][0];
    expect(caveDemolitionRefund(cell)).toBe(0);
    cell.farm = undefined;
    game().clickCaveCell(0, 0);
    expect(game().caveGrid[0][0].farm?.herbId).toBe('green_spirit_grass');
    expect(game().sectLegacySupplies.grass).toBe(10);
    expect(game().spiritStones).toBe(0);
  });

  it('双长老只加农田与演练，闭关灵气、补灵用额及扫塔不变', () => {
    const farm = createEmptyCaveGrid();
    farm[0][0] = { row: 0, col: 0, buildingId: 'herb_plot', farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: now } };
    const fresh = { ...ready(2), caveGrid: farm, timeWarpRemainingSec: 300 };
    const elders = ['1:1', '1:2'];
    const accelerated = { ...fresh, sectLegacyElders: elders };
    const a = calculateOfflineProgress(fresh, 28800, () => .51);
    const b = calculateOfflineProgress(accelerated, 28800, () => .51);
    expect(sectElderSpeed(accelerated)).toBe(1.15);
    expect(b.summary.herbsHarvested.green_spirit_grass).toBeGreaterThan(a.summary.herbsHarvested.green_spirit_grass);
    expect(b.summary.qiGained).toBe(a.summary.qiGained);
    expect(b.summary.effectiveSec).toBe(a.summary.effectiveSec);
    expect(b.summary.towerAutoToWave).toBe(a.summary.towerAutoToWave);
    expect(retreatQiAllowance(accelerated)).toBe(retreatQiAllowance(fresh));
    const school = ready(6);
    school.sectTeaching[1] = { art };
    const ordinary = advanceSect(school, 295);
    const mentored = advanceSect({ ...school, sectLegacyElders: elders }, 295);
    expect(ordinary.nextState.discipleTraining?.[1]).toBeUndefined();
    expect(mentored.nextState.discipleTraining?.[1]).toBe(20);
    expect(ordinary.report).toEqual(mentored.report);
  });

  it('轮回鼎后世五席齐备才增尊印，祖脉亲夺首脉后独立释能', () => {
    const state = { ...withVeins(ready(10, 7), veinIds), sectCauldronLife: 4, reincarnationCount: 3 };
    expect(singularitySeats(state)).toBe(5);
    const next = resetMortalLife(state, createInitialState(now), null, 0);
    expect(singularitySeats(next)).toBe(6);
    expect(next.hereditaryVeinId).toBe('taixuan_apex');
    const candidate: GameState = { ...next, realmIndex: 6, sect: { ...next.sect, name: '再立宗' } };
    expect(hereditaryVeinRates(candidate)).toEqual({ faith: 0, stones: 0 });
    const active = withVeins(candidate, ['jade_spring']);
    for (const [step, faith, stones] of [[6, 84.24, 528], [7, 180, 1584], [8, 480, 4224], [9, 1368.9, 8580], [10, 2106, 13200]]) {
      const rates = hereditaryVeinRates({ ...active, realmIndex: step });
      expect(rates.faith * 3600).toBeCloseTo(faith);
      expect(rates.stones * 3600).toBeCloseTo(stones);
    }
    expect(advanceSect(active, 1).nextState.sect?.controlledVeins).toEqual(['jade_spring']);
    expect(hereditaryVeinRates(withVeins(active, ['jade_spring', 'taixuan_apex'])).faith).toBe(0);
    const ids = DAO_IDS.slice(0, 6);
    const six = { ...active, awakenedSingularities: ids, activeSingularities: [...ids, ids[0]], daoTiers: Object.fromEntries(ids.map((id) => [id, 4])) };
    expect(singularityContributions(six)).toHaveLength(6);
    expect(singularityContributions(six).every(({ points }) => Number.isFinite(points))).toBe(true);
  });

  it('V20 与 V21 第一阶段缺字段时保留原宗门，补全默认值并稳定往返', () => {
    expect(SAVE_KEY).toBe('wendao_changsheng_save_v1');
    const state = withVeins(ready(8, 4), ['jade_spring', 'ember_valley']);
    const { sectTeaching, sectSteles, sectLegacyPending, sectLegacySupplies, sectLegacyElders, sectCauldronLife,
      hereditaryVeinId, sectTournament, ...old } = state;
    const defaults = { sectTeaching, sectSteles, sectLegacyPending, sectLegacySupplies, sectLegacyElders, sectCauldronLife, hereditaryVeinId, sectTournament };
    for (const version of [20, 21]) {
      const loaded = parseSave(JSON.stringify({ ...old, schemaVersion: version }), now)!;
      expect(loaded).toMatchObject({ schemaVersion: 21, sect: state.sect, sectRts: state.sectRts, ...defaults });
      expect(parseSave(serializeSave(loaded, now), now)).toEqual(loaded);
    }
  });

  it('大比轻舞台提供二选一起手势预兆、照魂灵瞳窥破、专武共鸣与回合拆解', () => {
    const state = withVeins(ready(8, 3), veinIds.slice(0, 5));
    state.ownedRelics.push('relic_roaring_sword');
    state.sectTeaching[1] = { art, relicId: 'relic_roaring_sword' };
    // Lower chief power so powerReveal doesn't trigger; test 2-of-3 stance first
    state.sect.disciples[0].rank = 2;
    load(state);
    expect(game().startSectMeet('regular', null)).toBe(true);
    const meet = game().sectTournament!;
    const opp = sectBoutOpponent(meet);
    const hidden = sectOpponentStance(game(), meet, [game().sect.disciples[0]]);
    expect(hidden.revealed).toBe(false);
    expect(hidden.candidates).toContain(opp.tactic);
    expect(hidden.excluded).not.toBe(opp.tactic);

    // Spirit eye reveals exact tactic
    const eyeDisciple = { ...game().sect.disciples[0], trait: 'spirit_eye' };
    const revealed = sectOpponentStance(game(), meet, [eyeDisciple]);
    expect(revealed.revealed).toBe(true);
    expect(revealed.exact).toBe(opp.tactic);

    // Play an exchange and verify numerical breakdown + signature bonus
    const counter = (Object.keys(SECT_TACTICS) as SectTactic[]).find((k) => SECT_TACTICS[k].beats === opp.tactic)!;
    expect(game().playSectExchange([1], counter, 'counter')).toBe(true);
    const breakdown = game().sectTournament?.bout?.lastExchange;
    expect(breakdown).toBeDefined();
    expect(breakdown!.signatureDelta).toBeCloseTo(0.03);
    expect(breakdown!.tacticDelta).toBeCloseTo(0.22);
    expect(breakdown!.won).toBe(true);
  });
});
