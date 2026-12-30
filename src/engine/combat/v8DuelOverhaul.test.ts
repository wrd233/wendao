import { expect, it, vi } from 'vitest';
import { DUEL_PATTERN_LABEL } from '../../components/combat/DuelStage';
import { ARENA_MASTERS } from '../../data/arena';
import { heartDemonChallenger, immortalRankChallenger } from '../../data/heartDemon';
import { KARMA_REALM_MAP } from '../../data/karmaRealms';
import { STORY_CHAPTERS } from '../../data/mainQuest';
import { duelPlayerStats } from '../arenaEngine';
import { createInitialState } from '../saveEngine';
import { resolveCombatForm } from './combatForm';
import { DUEL_LIGHTNING_RODS } from './duelArena';
import { DUEL_STEP, DUEL_STYLE_SKILLS, DuelEngine, type DuelOptions, type DuelStyle } from './DuelEngine';
import type { DuelOpponent, DuelPatternId } from './duelPatterns';

function duel(pattern: DuelPatternId, primaryStyle: DuelStyle = 'sword', opponent: Partial<DuelOpponent> = {}, options: DuelOptions = {}) {
  return new DuelEngine({
    id: pattern, name: '试剑傀儡', maxHp: 50_000, damage: 20, speed: 0,
    preferredRange: 220, patterns: [pattern, pattern, pattern], openingLine: '', awakeningLine: '', ...opponent,
  }, { combatForm: resolveCombatForm(createInitialState()), primarySwords: 1, toxicity: 0, primaryStyle, maxHp: 1000, swordDamage: 24, swordInterval: 100, ultimateDamage: 60, damageReduction: 0 }, options);
}

function advance(fight: DuelEngine, seconds: number) {
  for (let tick = 0; tick < Math.ceil(seconds / DUEL_STEP); tick++) fight.step();
}

function until(fight: DuelEngine, check: () => boolean) {
  for (let tick = 0; tick < 700 && !check(); tick++) fight.step();
  expect(check()).toBe(true);
}

it('滑步逐帧前进、以六重残影收势，角色和飞剑都按 alpha 插值', () => {
  const fight = duel('golden_reflect', 'sword', { speed: 105 });
  advance(fight, .25);
  const before = fight.getView().player.x;
  expect(fight.triggerDash()).toBe(true);
  expect(fight.getView().player.x).toBe(before);
  fight.step();
  const current = fight.getView();
  const frame = fight.getView(.5);
  for (const [point, projected] of [[current.player, frame.player], [current.opponent, frame.opponent], [current.shots[0], frame.shots[0]]]) {
    expect(projected.x).toBeCloseTo((point.prevX + point.x) / 2, 8);
  }
  expect(fight.getView().player.x - before).toBeLessThan(12);
  advance(fight, .13);
  expect(fight.getView().player.x - before).toBeCloseTo(146);
  expect(fight.getView().dashTrail).toHaveLength(6);
});

it('五系 Q 各自出招，主修来自现有流派装备与天赋', () => {
  const start = createInitialState();
  expect(duelPlayerStats(start).primaryStyle).toBe('sword');
  expect(duelPlayerStats({ ...start, equippedTechniques: ['tech_thunder_gate'] }).primaryStyle).toBe('thunder');
  expect(duelPlayerStats({ ...start, unlockedTalents: [...start.unlockedTalents, 'body_reflect'] }).primaryStyle).toBe('body');
  expect(duelPlayerStats({ ...start, equippedTechniques: ['tech_qingyun_sword', 'tech_poison_sutra', 'tech_toad_codex'],
    equippedRelics: ['relic_spider_ring', 'relic_venom_gourd'] }).primaryStyle).toBe('poison');

  const sword = duel('golden_reflect');
  const poison = duel('golden_reflect', 'poison');
  const formation = duel('golden_reflect', 'formation');
  const thunder = duel('golden_reflect', 'thunder');
  const body = duel('quake_slam', 'body');
  const aim = { x: 327, y: 180 };
  formation.setPointerTarget(aim);
  advance(poison, .95);
  until(thunder, () => thunder.getHud().charging !== null);
  until(body, () => body.getHud().charging !== null);
  const poisonHp = poison.getHud().opponentHp;
  const thunderHp = thunder.getHud().opponentHp;
  const bodyBefore = body.getHud();
  for (const [style, fight] of Object.entries({ sword, poison, formation, thunder, body })) {
    const { name, cooldown } = DUEL_STYLE_SKILLS[style as DuelStyle];
    expect(fight.castStyleSkill()).toBe(true);
    expect(fight.castStyleSkill()).toBe(false);
    expect(fight.getHud()).toMatchObject({ skillName: name, skillCooldown: cooldown, skillMaxCooldown: cooldown });
  }
  expect(sword.getView().shots.filter(({ kind }) => kind === 'skill')).toHaveLength(5);
  until(sword, () => sword.getHud().poise < 100);
  expect(sword.getHud().poise).toBeLessThanOrEqual(91);
  expect(poison.getView().field?.kind).toBe('poison');
  expect(poisonHp - poison.getHud().opponentHp).toBeCloseTo(24 * 1.22);
  expect(formation.getView().field).toMatchObject({ ...aim, kind: 'formation', timeLeft: 4.5 });
  advance(formation, .2);
  expect(formation.getHud().poise).toBeLessThan(100);
  expect(thunder.getHud()).toMatchObject({ charging: null, stunTimeLeft: .64 });
  advance(thunder, .5);
  expect(thunderHp - thunder.getHud().opponentHp).toBeCloseTo(24 * 1.08 * 3);
  until(body, () => body.getHud().opponentHp < bodyBefore.opponentHp);
  expect(body.getHud().playerHp).toBe(bodyBefore.playerHp);
  expect(bodyBefore.opponentHp - body.getHud().opponentHp).toBeCloseTo(20 * 1.18 * 2.2);
});

it('E 弹回雷阵斩击，回怒和减 CD，命中压定力直到出现双倍破防窗口', () => {
  const onParry = vi.fn();
  const fight = duel('cross_grid', 'sword', {}, { onParry });
  for (let counter = 0; counter < 4; counter++) {
    until(fight, () => fight.getView().hazards.some(({ warning, startsIn }) => warning && startsIn < .13));
    const before = fight.getHud();
    expect(fight.triggerParry()).toBe(true);
    until(fight, () => onParry.mock.calls.length > counter);
    const caught = fight.getHud();
    expect(caught.playerHp).toBe(before.playerHp);
    expect(caught.parryCooldown).toBe(1.2);
    expect(caught.rage).toBeGreaterThanOrEqual(Math.min(100, before.rage + 35));
    expect(fight.getView().slowTimeLeft).toBe(.18);
    expect(fight.getView().shots.some(({ kind }) => kind === 'parry')).toBe(true);
    until(fight, () => !fight.getView().shots.some(({ kind }) => kind === 'parry'));
    expect(fight.getHud().poise).toBeCloseTo(Math.max(0, before.poise - 30));
  }
  const broken = fight.getHud();
  expect(broken).toMatchObject({ poise: 0, maxPoise: 100, staggerTimeLeft: 3, charging: null });
  expect(fight.castUltimate()).toBe(true);
  expect(broken.opponentHp - fight.getHud().opponentHp).toBeCloseTo(120);
  advance(fight, 3.06);
  expect(fight.getHud()).toMatchObject({ poise: 100, staggerTimeLeft: 0 });
});

it('乾坤轰炸只留生门，引雷锁点贴柱时改为 Boss 受创并削 40% 定力', () => {
  const safe = duel('safe_eye');
  const outside = duel('safe_eye');
  until(safe, () => safe.getHud().charging === 'safe_eye');
  advance(outside, safe.getView().elapsed);
  const { shape } = safe.getView().hazards[0];
  if (shape.kind !== 'safe_eye') throw new Error('缺少乾坤生门');
  safe.setPointerTarget(shape.center);
  advance(safe, 1.58);
  advance(outside, 1.58);
  expect(safe.getHud().playerHp).toBe(1000);
  expect(outside.getHud().playerHp).toBeLessThan(1000);

  const thunder = duel('thunder_pillars', 'sword', { arenaMechanic: 'lightning_rods' });
  thunder.setPointerTarget(DUEL_LIGHTNING_RODS[0]);
  until(thunder, () => thunder.getHud().charging === 'thunder_pillars');
  const before = thunder.getHud();
  advance(thunder, 1);
  expect(thunder.getHud().playerHp).toBe(before.playerHp);
  expect(thunder.getHud().poise).toBeCloseTo(before.poise - 40);
  expect(thunder.getView().feedback.numbers.some(({ text }) => text === '引雷反震')).toBe(true);
});

it('五秘境与五仙尊按规格出招，其他宿敌与天骄均有独立招组', () => {
  const karma = Object.values(KARMA_REALM_MAP).map(({ opponent }) => opponent);
  expect(karma.map(({ arenaMechanic, patterns }) => [arenaMechanic, ...patterns])).toEqual([
    ['sword_graves', 'blink_slash', 'orbit_blades', 'sword_rain', 'mirror_clones'],
    ['venom_pools', 'toxic_tide', 'hazard_zones', 'vortex_pull', 'spiral_barrage'],
    ['five_nodes', 'safe_eye', 'turret_summon', 'vortex_pull', 'expanding_rings'],
    ['lightning_rods', 'thunder_pillars', 'cross_grid', 'quake_slam', 'safe_eye'],
    ['star_eyes', 'star_beams', 'safe_eye', 'mirror_clones', 'expanding_rings'],
  ]);
  const ranks = [1, 2, 3, 4, 5].map((rank) => immortalRankChallenger(rank)!);
  expect(ranks.map(({ patterns }) => patterns)).toEqual([
    ['golden_reflect', 'quake_slam', 'expanding_rings', 'vortex_pull'],
    ['blink_slash', 'orbit_blades', 'sword_rain', 'spiral_barrage'],
    ['golden_reflect', 'safe_eye', 'quake_slam', 'mirror_clones'],
    ['vortex_pull', 'star_beams', 'toxic_tide', 'turret_summon'],
    ['star_beams', 'safe_eye', 'sword_rain', 'mirror_clones'],
  ]);
  const mirrors = (Object.keys(DUEL_STYLE_SKILLS) as DuelStyle[]).map((style) => heartDemonChallenger(5, style));
  const story = STORY_CHAPTERS.map(({ opponent }) => opponent);
  for (const [group, count] of [[karma, 5], [ranks, 5], [mirrors, 5], [story, 12], [ARENA_MASTERS, 18]] as const) {
    expect(group).toHaveLength(count);
    expect(new Set(group.map(({ patterns }) => patterns.join(','))).size).toBe(count);
    expect(group.every(({ patterns, arenaTheme }) => patterns.length === 4 && new Set(patterns).size === 4 && arenaTheme)).toBe(true);
  }
  const all = new Set([...karma, ...ranks, ...mirrors, ...story, ...ARENA_MASTERS].flatMap(({ patterns }) => patterns));
  expect(all).toEqual(new Set(Object.keys(DUEL_PATTERN_LABEL)));
  expect(all.size).toBe(16);
});
