import { describe, expect, it } from 'vitest';
import { CODEX_ENTRIES } from '../data/codex';
import { REALMS } from '../data/realms';
import { DISCIPLE_TRAITS, FAITH_CAP, VEIN_MAP } from '../data/sect';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import {
  advanceSect, applyDiscipleTraitReroll, assignDisciple, autoAssignOuterDisciples, disciplePower,
  dismissDisciple, foundSect, generateRecruitPool, infuseDisciple, infusionCost, innerDiscipleLimit,
  isInnerDisciple, manifestAtVein, manifestationCost, recruitDisciple, recruitFromPool,
  refreshRecruitPool, rollTraitChoices, setDiscipleTier, startExpedition, totalDiscipleLimit,
} from './sectEngine';
import { meetsBreakthroughRequirements } from './tribulationEngine';
import type { GameState } from '../types/game';

function deity(index = 6): GameState {
  return { ...createInitialState(), daoTiers: { sect_court: 3 }, realmIndex: index, realmSubStage: 2, unlockedSystems: REALMS[index].unlocksSystems,
    qi: REALMS[index].qiCap, spirit: REALMS[index].breakthroughReq.spiritMin, spiritStones: 280_000, towerManualFirstClears: [80], bestTowerWave: 80, imprintedSweepWave: 44 };
}

function withSect() {
  const state = deity();
  const adjusted = { ...state, ...foundSect(state, '听松宗')! };
  return { ...adjusted, ...recruitDisciple(adjusted, () => 0)!.nextState };
}

describe('宗门、灌顶和版图', () => {
  it('化神后可立宗，招募随机灵根与词条，灌顶按实际灵气扣费', () => {
    const state = deity();
    expect(foundSect({ ...state, realmIndex: 5 }, '听松宗')).toBeNull();
    expect(foundSect(state, '  ')).toBeNull();
    const founded = foundSect(state, ' 听松宗 ')!;
    expect(founded.spiritStones).toBe(state.spiritStones - Math.round(.12 * REALMS[6].breakthroughReq.spiritStones!));
    const adjusted = { ...state, ...founded };
    expect(foundSect(adjusted, '改名')).toBeNull();
    const recruit = recruitDisciple(adjusted, () => 0)!;
    const other = recruitDisciple(adjusted, () => .99)!;
    expect(recruit.disciple.root).not.toBe(other.disciple.root);
    expect(recruit.disciple.trait).not.toBe(other.disciple.trait);
    expect(DISCIPLE_TRAITS[recruit.disciple.trait]).toBeDefined();
    const ready = { ...adjusted, ...recruit.nextState };
    const cost = infusionCost(ready, recruit.disciple);
    expect(infuseDisciple({ ...ready, qi: cost - 1 }, recruit.disciple.id)).toBeNull();
    const promoted = infuseDisciple(ready, recruit.disciple.id)!;
    expect(promoted.qi).toBe(ready.qi - cost);
    expect(disciplePower(promoted.sect.disciples[0])).toBeGreaterThan(disciplePower(recruit.disciple));
    const oldMine = advanceSect(ready, 300).report.stones;
    expect(advanceSect({ ...ready, ...promoted }, 300).report.stones).toBeGreaterThan(oldMine);
  });

  it('守关老祖要求弟子战力或本体法相，法相只可对待援灵脉结算一次', () => {
    const state = withSect();
    const id = state.sect.disciples[0].id;
    expect(startExpedition(state, 'jade_spring', id)).toBeNull();
    state.sect = assignDisciple(state, id, 'guard')!;
    expect(startExpedition(state, 'dragon_crown', id)).toBeNull();
    state.sect = startExpedition(state, 'jade_spring', id)!;
    expect(assignDisciple(state, id, 'mine')).toBeNull();
    const result = advanceSect(state, VEIN_MAP.jade_spring.seconds);
    const blocked = { ...state, ...result.nextState };
    expect(result.report.contestedVeinId).toBe('jade_spring');
    expect(manifestAtVein({ ...blocked, spirit: 0 }, computeDerivedStats(blocked))).toBeNull();
    const stats = { ...computeDerivedStats(blocked), swordDamage: 800, swordCount: 4, swordAttackSpeed: 2 };
    const taken = manifestAtVein(blocked, stats)!;
    expect(taken.qi).toBe(blocked.qi - manifestationCost(blocked));
    expect(taken.sect.controlledVeins).toEqual(['jade_spring']);
    expect(manifestAtVein({ ...blocked, ...taken }, stats)).toBeNull();
  });

  it('在线和离线共享争夺与产出，灵脉获胜前不会预发香火', () => {
    const state = withSect();
    const discipleId = state.sect.disciples[0].id;
    state.sect = assignDisciple(state, discipleId, 'guard')!;
    state.sect.disciples[0].rank = 3;
    state.sectRts.firstClearedVeins = ['jade_spring'];
    const garden = recruitDisciple(state, () => .35)!;
    Object.assign(state, garden.nextState);
    state.sect = assignDisciple(state, garden.disciple.id, 'garden')!;
    state.sect = startExpedition(state, 'jade_spring', discipleId)!;
    const first = advanceSect(state, 120);
    expect(first.report.veinFaith).toBe(0);
    const split = advanceSect({ ...state, ...first.nextState }, 480);
    const whole = advanceSect(state, 600);
    expect(whole.report.veinFaith).toBeCloseTo((600 - 180) * VEIN_MAP.jade_spring.faithRate);
    expect(split.nextState.sect).toEqual(whole.nextState.sect);
    expect(whole.report.herbs.crimson_ginseng).toBeGreaterThan(0);
    const night = calculateOfflineProgress(state, 28800);
    expect(night.summary.sect.securedVeinId).toBe('jade_spring');
    expect(night.summary.sect.faith).toBeGreaterThan(1000);
    expect(night.summary.sect.stones).toBe(night.summary.spiritStonesBreakdown.sect);
    const advanced = { ...state, ...night.nextState };
    expect(computeDerivedStats(advanced).sectFormationDps).toBeGreaterThan(100);
    expect(advanceSect({ ...advanced, sect: { ...advanced.sect, faith: FAITH_CAP } }, 3600).report.faith).toBe(0);
  });

  it('炼虚门槛同时检验塔层、图鉴、香火、占领与淬铭', () => {
    const ready = deity(7);
    ready.sect = { ...ready.sect, name: '听松宗', faith: 5600, controlledVeins: ['jade_spring', 'ember_valley'] };
    ready.sectRts.firstClearedVeins = [...ready.sect.controlledVeins];
    ready.discoveredCodex = CODEX_ENTRIES.slice(0, 36).map((entry) => entry.id);
    ready.relicInscriptions = { relic_wooden_sword: { id: 'reflux_etch', tierId: 'silver' } };
    expect(meetsBreakthroughRequirements(ready)).toBe(true);
    expect(meetsBreakthroughRequirements({ ...ready, bestTowerWave: 79 })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, discoveredCodex: [] })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, sect: { ...ready.sect, faith: 4499 } })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, sect: { ...ready.sect, controlledVeins: ['jade_spring'] } })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, relicInscriptions: {} })).toBe(false);
  });

  it('进行中的宗门出征可往返', () => {
    const current = withSect();
    current.sect = assignDisciple(current, current.sect.disciples[0].id, 'guard')!;
    current.sect = startExpedition(current, 'jade_spring', current.sect.disciples[0].id)!;
    const ticked = { ...current, ...advanceSect(current, 41.2).nextState };
    expect(parseSave(serializeSave(ticked))!.sect).toEqual(ticked.sect);
  });

  it('内外门分层、招贤榜三选一、放归红尘与洗髓重悟可稳定往返', () => {
    let state = withSect();
    state.sect.faith = 1200;
    expect(innerDiscipleLimit(state)).toBe(7); // daoTier 3 -> 7 inner seats
    expect(totalDiscipleLimit(state)).toBe(18);

    // Recruit board with bias root
    state = { ...state, ...refreshRecruitPool({ ...state, sect: { ...state.sect, freeRecruitRefreshes: 2 } }, 'free', 'fire', () => 0.4)! };
    expect(state.sect.recruitPool).toHaveLength(3);
    expect(state.sect.recruitPool![0].root).toBe('fire');

    const pickedUid = state.sect.recruitPool![0].uid;
    const rec = recruitFromPool(state, pickedUid, () => 0.2)!;
    state = { ...state, ...rec.nextState };
    expect(rec.disciple.root).toBe('fire');
    expect(isInnerDisciple(rec.disciple)).toBe(true);

    // Fill remaining inner seats then overflow into outer
    for (let i = 0; i < 8; i++) {
      const next = recruitDisciple(state, () => (i * 0.11) % 0.99)!;
      state = { ...state, ...next.nextState };
    }
    const inner = state.sect.disciples.filter(isInnerDisciple);
    const outer = state.sect.disciples.filter((d) => !isInnerDisciple(d));
    expect(inner).toHaveLength(7);
    expect(outer).toHaveLength(3);

    // Outer auto-assign & production
    const reassigned = autoAssignOuterDisciples(state);
    if (reassigned) state = { ...state, sect: reassigned };
    const outerReport = advanceSect(state, 300).report;
    expect(outerReport.stones + outerReport.faith).toBeGreaterThan(0);

    // Demote inner to outer returns relic/supply & clears chief
    const targetId = inner[0].id;
    state.chiefDiscipleId = targetId;
    state.sectTeaching[targetId] = { art: { techniqueId: 'tech_qingyun_sword', score: 1 }, relicId: 'relic_wooden_sword' };
    state = { ...state, ...setDiscipleTier(state, targetId, 'outer')! };
    expect(state.chiefDiscipleId).toBeNull();
    expect(state.sectTeaching[targetId]?.relicId).toBeUndefined();

    // Promote an outer back to inner
    state = { ...state, ...setDiscipleTier(state, outer[0].id, 'inner')! };
    expect(state.sect.disciples.filter(isInnerDisciple)).toHaveLength(7);

    // Trait reroll keeps rank & deducts faith
    const rerollTarget = state.sect.disciples.find((d) => d.id === outer[0].id)!;
    const choices = rollTraitChoices(rerollTarget, () => 0.3);
    expect(choices).toHaveLength(3);
    expect(choices).not.toContain(rerollTarget.trait);
    const faithBefore = state.sect.faith;
    state = { ...state, ...applyDiscipleTraitReroll(state, rerollTarget.id, choices[0])! };
    expect(state.sect.faith).toBe(faithBefore - 300);
    expect(state.sect.disciples.find((d) => d.id === rerollTarget.id)!.trait).toBe(choices[0]);

    // Dismiss disciple removes from roster & refunds
    const countBefore = state.sect.disciples.length;
    const dis = dismissDisciple(state, targetId)!;
    state = { ...state, ...dis.nextState };
    expect(state.sect.disciples).toHaveLength(countBefore - 1);
    expect(state.sectTeaching[targetId]).toBeUndefined();

    // Save round-trip with new fields
    state.sect.recruitPool = generateRecruitPool(state, () => 0.5);
    const roundTrip = parseSave(serializeSave(state))!;
    expect(roundTrip.sect.disciples).toEqual(state.sect.disciples);
    expect(roundTrip.sect.recruitPool).toEqual(state.sect.recruitPool);
  });
});
