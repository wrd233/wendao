import { describe, expect, it } from 'vitest';
import { CODEX_ENTRIES } from '../data/codex';
import { REALMS } from '../data/realms';
import { DISCIPLE_TRAITS, FAITH_CAP, SECT_FOUNDING_COST, VEIN_MAP } from '../data/sect';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, SCHEMA_VERSION, serializeSave } from './saveEngine';
import {
  advanceSect, assignDisciple, disciplePower, foundSect, infuseDisciple, infusionCost, manifestAtVein,
  manifestationCost, recruitDisciple, startExpedition,
} from './sectEngine';
import { meetsBreakthroughRequirements } from './tribulationEngine';
import type { GameState } from '../types/game';

function deity(index = 6): GameState {
  return { ...createInitialState(), realmIndex: index, realmSubStage: 2, unlockedSystems: REALMS[index].unlocksSystems,
    qi: REALMS[index].qiCap, spirit: 3250, spiritStones: 80000, bestTowerWave: 52, imprintedSweepWave: 44 };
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
    expect(founded.spiritStones).toBe(state.spiritStones - SECT_FOUNDING_COST);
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
    expect(night.summary.sect.stones).toBeGreaterThan(1000);
    const advanced = { ...state, ...night.nextState };
    expect(computeDerivedStats(advanced).sectFormationDps).toBeGreaterThan(100);
    expect(advanceSect({ ...advanced, sect: { ...advanced.sect, faith: FAITH_CAP } }, 3600).report.faith).toBe(0);
  });

  it('炼虚门槛同时检验塔层、图鉴、香火、占领与淬铭', () => {
    const ready = deity(7);
    ready.sect = { ...ready.sect, name: '听松宗', faith: 5600, controlledVeins: ['jade_spring', 'ember_valley'] };
    ready.discoveredCodex = CODEX_ENTRIES.slice(0, 36).map((entry) => entry.id);
    ready.relicInscriptions = { relic_wooden_sword: { id: 'reflux_etch', tierId: 'silver' } };
    expect(meetsBreakthroughRequirements(ready)).toBe(true);
    expect(meetsBreakthroughRequirements({ ...ready, bestTowerWave: 49 })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, discoveredCodex: [] })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, sect: { ...ready.sect, faith: 4499 } })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, sect: { ...ready.sect, controlledVeins: ['jade_spring'] } })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...ready, relicInscriptions: {} })).toBe(false);
  });

  it('V1 化神存档原样保留境界和资源，并开启新系统；进行中的出征可往返', () => {
    const current = withSect();
    current.sect = assignDisciple(current, current.sect.disciples[0].id, 'guard')!;
    current.sect = startExpedition(current, 'jade_spring', current.sect.disciples[0].id)!;
    const ticked = { ...current, ...advanceSect(current, 41.2).nextState };
    expect(parseSave(serializeSave(ticked))!.sect).toEqual(ticked.sect);
    const legacy = { ...current, schemaVersion: 2, sect: undefined, relicInscriptions: undefined, refiningTrial: undefined };
    const restored = parseSave(JSON.stringify(legacy))!;
    expect(restored).toMatchObject({ schemaVersion: SCHEMA_VERSION, realmIndex: 6, qi: current.qi,
      bestTowerWave: current.bestTowerWave, spiritStones: current.spiritStones, sect: { name: null, disciples: [], faith: 0 } });
    expect(restored.unlockedSystems).toEqual(expect.arrayContaining(['sect', 'refining']));
  });
});
