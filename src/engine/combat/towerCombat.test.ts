import { afterEach, describe, expect, it, vi } from 'vitest';
import { NO_MEDICINE } from '../../data/alchemyDepth';
import { inkSynth } from '../../audio/inkSynth';
import { BOON_MAP, getTowerSegment } from '../../data/roguelike';
import { TOWER_BEASTS, towerBeastAt, towerKingAt } from '../../data/towerBestiary';
import { chooseOpeningBoons, createCombatTestEnvironment, seedCombatRandom } from '../../test/combatHarness';
import type { CombatHudSnapshot, CombatProfile } from '../../types/combat';
import type { DerivedStats } from '../../types/modifiers';
import { startingEquipment } from '../gearSetEngine';
import { computeDerivedStats } from '../modifierEngine';
import { createInitialState } from '../saveEngine';
import { bossInsightBonuses } from '../sinkEngine';
import { CombatEngine } from './CombatEngine';
import { resolveCombatForm } from './combatForm';
import { latestTowerCheckpoint, scoreBoonForAuto, towerWorldLimit } from './runRules';

const disposables: CombatEngine[] = [];

function combat(overrides: Partial<DerivedStats> = {}, toxicity = 0, boonRerolls = 0, manualFirstClears?: number[], profile?: Partial<CombatProfile>) {
  const { canvas, frame } = createCombatTestEnvironment();
  seedCombatRandom(73);
  const stats = { ...computeDerivedStats(createInitialState()), swordCount: 0, ...overrides };
  let hud: CombatHudSnapshot;
  const getStats = vi.fn(() => stats);
  const onWaveClear = vi.fn();
  const onRunEnd = vi.fn();
  const consumeBattlePills = vi.fn(() => NO_MEDICINE);
  const engine = new CombatEngine(canvas, {
    getStats, onWaveClear, getToxicity: () => toxicity, screenShakeEnabled: () => false,
    getProfile: () => ({ realmIndex: 6, spirit: 2000, spiritStones: 1000, archetypes: ['sword'], boonRerolls, manualFirstClears, ...profile }),
    spendEncounterStones: () => false, onRunEnd, consumeBattlePills,
    onHudUpdate(snapshot) { hud = snapshot; },
  });
  disposables.push(engine);
  return {
    engine, getStats, onWaveClear, onRunEnd, consumeBattlePills, hud: () => hud,
    frames: (count: number) => { for (let i = 0; i < count; i++) frame(); },
  };
}

afterEach(() => {
  for (const engine of disposables.splice(0)) engine.destroy();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('前尘机缘', () => {
  it.each([[1, 0], [6, 0], [11, 1], [21, 2], [81, 3]])('第 %i 层开战前补抽 %i 张，不多清一层', (floor, count) => {
    const { engine, hud, frames, onWaveClear } = combat();
    engine.startRun(floor);
    expect(hud()).toMatchObject({ wave: floor, openingPicksLeft: count, pausedForBoon: count > 0 });
    if (count) {
      frames(60);
      expect(engine['enemies'].size).toBe(0);
    }
    chooseOpeningBoons(engine, hud);
    expect(hud()).toMatchObject({ wave: floor, openingPicksLeft: 0, pausedForBoon: false });
    expect(new Set(hud().activeBoons.map(({ id }) => id)).size).toBe(count);
    expect(onWaveClear).not.toHaveBeenCalled();
  });

  it('23 层默认续战 21 层，恰破 25 层则开放 26 层', () => {
    expect(latestTowerCheckpoint(23)).toBe(21);
    expect(latestTowerCheckpoint(25)).toBe(26);
  });

  it('镇妖碑换签每局一次，补抽不重复已有签，重入塔恢复次数', () => {
    const { engine, hud } = combat({}, 0, 1);
    engine.startRun(21);
    const originals = hud().pendingBoonChoices.map(({ id }) => id);
    expect(hud().boonRerollsLeft).toBe(1);
    engine.rerollBoons();
    const replacements = hud().pendingBoonChoices.map(({ id }) => id);
    expect(replacements.every((id) => !originals.includes(id))).toBe(true);
    expect(hud().boonRerollsLeft).toBe(0);
    engine.rerollBoons();
    expect(hud().pendingBoonChoices.map(({ id }) => id)).toEqual(replacements);
    engine.pickBoon(replacements[0]);
    expect(hud().boonRerollsLeft).toBe(0);
    expect(hud().pendingBoonChoices.every(({ id }) => id !== replacements[0])).toBe(true);
    engine.stopRun();
    engine.startRun(21);
    expect(hud().boonRerollsLeft).toBe(1);
  });
});

describe('妖兽生态和妖王两相', () => {
  it('七域有不同阵式，前十五尊妖王具名且深层轮换升阶', () => {
    expect([1, 21, 36, 56, 76, 101, 116].map((floor) => getTowerSegment(floor).biome))
      .toEqual(['verdant', 'forest', 'iron', 'glaze', 'king', 'chaos', 'abyss']);
    const monsters = new Set(Array.from({ length: 7 }, (_, i) => towerBeastAt(17, i, 'iron')));
    expect(monsters).toEqual(new Set(['grunt', 'wolf', 'shield', 'archer', 'brood']));
    const kings = Array.from({ length: 15 }, (_, i) => towerKingAt((i + 1) * 5).name);
    expect(new Set(kings).size).toBe(15);
    expect(towerKingAt(80).name).toContain(kings[0]);
  });

  it('狼从侧翼逼近，射手在中距停步，朱砂妖弹实际扣血', () => {
    const { engine, hud, frames } = combat();
    engine.startRun(11);
    chooseOpeningBoons(engine, hud);
    engine['activeBoons'].length = 0;
    engine['enemiesRemainingToSpawn'] = 0;
    engine['spawnEnemy']('archer', { x: 210, y: 240 });
    engine['spawnEnemy']('wolf', { x: 640, y: 240 });
    const [archer, wolf] = [...engine['enemies'].values()];
    frames(12);
    expect(archer.x).toBe(210);
    expect(wolf.y).not.toBe(240);
    engine['enemies'].delete(wolf.id);
    frames(80);
    expect(hud().playerHp).toBeLessThan(hud().playerMaxHp);
  });

  it('玄甲抗剑，蛊母死后分裂两到三只小蛊并可连锁毒爆', () => {
    const { engine, hud } = combat({
      poisonDamageMultiplier: 4,
      activeTriggers: [{ id: 'nova', name: '毒爆', effectKey: 'poison_explode_spread', event: 'onKill', description: '' }],
    }, 300);
    engine.startRun(36);
    chooseOpeningBoons(engine, hud);
    const stats = engine['getEffectiveCombatStats']();
    engine['spawnEnemy']('shield', { x: 600, y: 240 });
    engine['spawnEnemy']('brood', { x: 400, y: 240 });
    const [shield, brood] = [...engine['enemies'].values()];
    engine['damageEnemy'](shield, 30, false, 'sword', '#fff', stats);
    expect(shield.maxHp - shield.hp).toBeCloseTo(30 * TOWER_BEASTS.shield.swordFactor * .62);
    engine['damageEnemy'](brood, 1e6, false, 'true', '#fff', stats);
    expect(engine['kills']).toBeGreaterThanOrEqual(3);
    expect(engine['effects'].some(({ kind }) => kind === 'poison_nova')).toBe(true);
    expect(engine['orbs'].filter(({ kind }) => kind === 'stone')).toHaveLength(1);
  });

  it('1.5 秒亮相，跨过半血进入暴走，蓄力斩可被神通截断', () => {
    const { engine, hud, frames, onWaveClear } = combat();
    engine.startRun(5);
    engine['enemiesRemainingToSpawn'] = 1;
    frames(8);
    expect(hud().boss).toMatchObject({ name: '玄鳞妖蟒', entering: true, health: 100, enraged: false });
    const enemy = engine['boss']!.enemy;
    const stats = engine['getEffectiveCombatStats']();
    engine['damageEnemy'](enemy, 1e6, true, 'true', '#fff', stats);
    expect(enemy.hp / enemy.maxHp).toBeCloseTo(.51);
    frames(40);
    expect(hud().boss?.entering).toBe(true);
    frames(6);
    expect(hud().boss?.entering).toBe(false);
    engine['damageEnemy'](enemy, 1e6, true, 'true', '#fff', stats);
    expect(hud().boss).toMatchObject({ health: 50, enraged: true });
    frames(11);
    expect(engine['telegraphs'].map(({ kind }) => kind)).toContain('charge');
    engine['ultimateCharge'] = 100;
    engine.castUltimate();
    expect(engine['telegraphs']).toHaveLength(0);
    expect(engine['boss']?.stagger).toBeGreaterThan(0);
    expect(onWaveClear).not.toHaveBeenCalled();
  });

  it('暴走弹幕实际产生妖弹，召唤会加入两只护法', () => {
    const { engine, hud, frames } = combat();
    engine.startRun(20);
    chooseOpeningBoons(engine, hud);
    engine['enemiesRemainingToSpawn'] = 1;
    frames(60);
    const boss = engine['boss']!;
    engine['damageEnemy'](boss.enemy, boss.enemy.maxHp, false, 'true', '#fff', engine['getEffectiveCombatStats']());
    frames(110);
    expect(engine['enemyShots'].length).toBeGreaterThanOrEqual(6);
    frames(64);
    expect([...engine['enemies'].values()].filter(({ kind, summoned }) => kind === 'shield' && summoned)).toHaveLength(2);
  });
});

describe('战斗同屏预算', () => {
  it('飞剑溢出合入现有剑身，聚合伤害和暴击次数', () => {
    const { engine, hud } = combat({ swordCount: 16, swordDamage: 85, critChance: 1, critMultiplier: 2 });
    engine.startRun(1);
    chooseOpeningBoons(engine, hud);
    engine['spawnEnemy']('shield', { x: 760, y: 240 });
    const stats = engine['getEffectiveCombatStats']();
    for (let i = 0; i < 12; i++) engine['formAttack'](stats, engine['player'], engine['enemyAt'](0)!);
    const swords = engine['projectiles'];
    expect(swords).toHaveLength(112);
    expect(swords.reduce((sum, sword) => sum + sword.count, 0)).toBe(192);
    expect(swords.reduce((sum, sword) => sum + sword.critCount, 0)).toBe(192);
    expect(swords.reduce((sum, sword) => sum + sword.damage, 0)).toBe(192 * 170);
  });

  it('每帧只取一次快照，连锁击杀不会二次计算，特效与跳字有预算', () => {
    const { engine, getStats, frames } = combat({ caveLaserDps: 100_000 });
    engine.startRun(1);
    expect(getStats).toHaveBeenCalledTimes(1);
    getStats.mockClear();
    engine['spawnEnemy']('grunt', { x: 410, y: 240 });
    frames(1);
    expect(engine['kills']).toBe(1);
    expect(getStats).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 100; i++) engine['addEffect']({ kind: 'thunder', x: i, y: i, life: 1, maxLife: 1 });
    expect(engine['effects']).toHaveLength(40);
    for (let i = 0; i < 36; i++) engine['spawnEnemy']('grunt', { x: 50 + i, y: 160 });
    const [first] = engine['enemies'].values();
    engine['showDamage'](first, 5, false, '#fff');
    engine['showDamage'](first, 7, true, '#fff');
    const merged = engine['floatingNums'].filter((entry) => entry.enemyId === first.id);
    expect(merged).toMatchObject([{ text: '暴 12', damage: 12 }]);
    for (const enemy of engine['enemies'].values()) engine['showDamage'](enemy, 1, false, '#fff');
    expect(engine['floatingNums']).toHaveLength(32);
  });
});

it('主兵解析五种兵形，托管优先选契合的兵形签', () => {
  const state = createInitialState();
  const weapons = ['wooden_sword', 'iron_cleaver', 'jiuxiao_spear', 'jiuyou_blade', 'zhoutian_ruler'];
  expect(weapons.map((id) => resolveCombatForm({
    ...state, equippedBySlot: { ...state.equippedBySlot, weapon: `relic_${id}` },
  }).id)).toEqual(['flying_sword', 'heavy_melee', 'thunder_cast', 'venom_aura', 'orbit_array']);
  const context = { profile: { combatForm: 'heavy_melee' as const, archetypes: [], realmIndex: 2, spirit: 50, spiritStones: 0 },
    boons: [], health: .5 };
  expect(scoreBoonForAuto(BOON_MAP.boon_melee_blood, context))
    .toBeGreaterThan(scoreBoonForAuto(BOON_MAP.boon_sword_salvo, context));
});

it('镇雷枪主击暴击后累积剑意并触发追雷与装备追斩', () => {
  const initial = { ...createInitialState(), realmIndex: 4 };
  const gear = ['relic_jiuxiao_spear', 'relic_qingming_robe'];
  const loadout = { ...initial, ...startingEquipment(initial, gear), ownedRelics: [...initial.ownedRelics, ...gear] };
  const stats = computeDerivedStats(loadout);
  expect(stats.swordDamage).toBeGreaterThan(computeDerivedStats(initial).swordDamage);
  const { engine } = combat({ ...stats, critChance: 1, activeTriggers: [{
    id: 'test_thunder', name: '剑鸣引雷', event: 'onCrit', effectKey: 'crit_spawn_thunder', description: '',
  }] });
  engine.startRun(36);
  engine['activeBoons'] = [];
  engine['spawnEnemy']('grunt', { x: 195, y: 130 });
  const [target] = engine['enemies'].values();
  const effective = engine['getEffectiveCombatStats']();
  engine['formAttack'](effective, engine['player'], target);
  expect({
    intent: engine['swordIntentStacks'],
    echoUsed: !engine['gearBattle'].firstEcho,
    bonusDamage: target.maxHp - target.hp >
      Math.min(target.maxHp * .5, effective.swordDamage * effective.swordCount ** .72 * effective.thunderMult * .96 * effective.critMult),
  }).toEqual({ intent: 1, echoUsed: true, bonusDamage: true });
});

it('清完普通层立即推进，妖王与祭坛才停下选签', () => {
  const results = [2, 5, 37].map((wave) => {
    const { engine, hud, frames } = combat();
    engine.startRun(wave);
    chooseOpeningBoons(engine, hud);
    engine['enemiesRemainingToSpawn'] = 0;
    frames(8);
    return [hud().wave, hud().pendingBoonChoices.length];
  });
  expect(results).toEqual([[3, 0], [5, 3], [37, 3]]);
});

it('妖弹触发护体反伤击杀妖王后，清屏不会在绘制队列留下空位', () => {
  const stats = computeDerivedStats(createInitialState());
  const { engine, frames } = combat({ gear: { ...stats.gear!, retaliation: 1 } });
  engine.startRun(5);
  const player = engine['player'];
  engine['spawnEnemy']('boss', { x: player.x + 25, y: player.y });
  const [detail] = engine['bosses'].values();
  detail.introLeft = 0;
  detail.enraged = true;
  detail.enemy.hp = 1;
  engine['enemyShots'].push(
    { x: 80, y: 80, vx: 0, vy: 0, radius: 4, life: 1, damage: 1 },
    { ...player, vx: 0, vy: 0, radius: 4, life: 1, damage: 1 },
  );
  engine['updateEnemyShots'](.02, engine['getEffectiveCombatStats']());
  expect(engine['bosses'].size).toBe(0);
  expect(engine['enemyShots']).toEqual([]);
  expect(() => frames(1)).not.toThrow();
});

it('破阵剑意仅加强妖王第一相首次破定，退场只结算一次', () => {
  const { engine } = combat();
  const spend = vi.fn();
  engine['callbacks'].onSpendBossIntent = spend;
  engine.setControlMode('manual_kite');
  engine.startRun(5);
  engine['bossIntentPending'] = 4;
  engine['bossInsight'] = bossInsightBonuses(2, 4);
  const opening = engine['swordIntentStacks'];
  engine['markBossInput']();
  engine['markBossInput']();
  expect(engine['swordIntentStacks'] - opening).toBe(4);
  const player = engine['player'];
  engine['spawnEnemy']('boss', { x: player.x + 25, y: player.y });
  const [boss] = engine['bosses'].values();
  boss.introLeft = 0;
  engine['strikePoise'](boss.enemy, 1);
  expect(boss.formPoise).toBeGreaterThan(1.8);
  boss.enraged = true;
  boss.formPoise = 0;
  engine['strikePoise'](boss.enemy, 1);
  expect(boss.formPoise).toBeCloseTo(1.22);
  engine.stopRun();
  engine.stopRun();
  expect(spend).toHaveBeenCalledExactlyOnceWith(4);
});

it('初见妖王仍在半血相变期间阻止后续伤害', () => {
  const { engine, onWaveClear } = combat({ swordDamage: 1_000_000 }, 0, 0, []);
  engine.startRun(5);
  engine.setCursorTarget({ x: 390, y: 240 });
  engine['spawnEnemy']('boss', { x: 500, y: 240 });
  const [boss] = engine['bosses'].values();
  boss.introLeft = 0;
  const stats = engine['getEffectiveCombatStats']();
  engine['damageEnemy'](boss.enemy, 1_000_000, false, 'true', '#fff', stats);
  expect(boss.enemy.hp / boss.enemy.maxHp).toBeCloseTo(.5);
  expect(boss.phaseGuard).toBe(1.75);
  engine['damageEnemy'](boss.enemy, 1_000_000, false, 'true', '#fff', stats);
  expect(boss.enemy.hp / boss.enemy.maxHp).toBeCloseTo(.5);
  expect(onWaveClear).not.toHaveBeenCalled();
});

it('托管可打完初见妖王两相并随时切回手动', () => {
  const { engine, frames, hud, onWaveClear } = combat({ swordDamage: 1_000_000, swordCount: 8 }, 0, 0, []);
  engine.setControlMode('auto_pilot');
  engine.startRun(5);
  expect(engine.isFighting()).toBe(true);
  engine.setControlMode('manual_kite');
  expect(hud().controlMode).toBe('manual_kite');
  engine.setControlMode('auto_pilot');
  for (let tick = 0; tick < 60 && !onWaveClear.mock.calls.length; tick++) frames(30);
  expect(onWaveClear).toHaveBeenCalledExactlyOnceWith(5, expect.objectContaining({ spiritStones: expect.any(Number) }), false);
  expect(hud()).toMatchObject({ running: true, pausedForBoon: true, maxWaveReachedInRun: 5 });
});

it.each([
  [false, 0, 100], [true, 0, 115], [true, 1, 130], [true, 2, 145], [true, 3, 160], [true, 4, 175],
])('飞升 %s · 仙阶 %i 在第 %i 层结算后结束，超限入场不消耗战备', (ascended, rank, cap) => {
  const maxWave = towerWorldLimit(ascended, rank);
  expect(maxWave).toBe(cap);
  const { engine, hud, frames, onRunEnd, onWaveClear, consumeBattlePills } = combat(
    { swordDamage: 1_000_000_000, swordCount: 12, playerHealthMultiplier: 100 }, 0, 0, [],
    { ascended, maxWave },
  );
  engine.startRun(cap + 1);
  expect(consumeBattlePills).not.toHaveBeenCalled();
  expect(engine.isFighting()).toBe(false);
  expect(onRunEnd).not.toHaveBeenCalled();

  engine.setControlMode('auto_pilot');
  engine.startRun(cap);
  chooseOpeningBoons(engine, hud);
  for (let tick = 0; tick < 90 && hud().running; tick++) frames(30);
  expect(hud()).toMatchObject({ wave: cap, maxWaveReachedInRun: cap, reachedWorldLimit: true,
    running: false, pausedForBoon: false, pendingBoonChoices: [] });
  expect(onWaveClear).toHaveBeenCalledExactlyOnceWith(cap, expect.objectContaining({
    spiritStones: expect.any(Number), daoEssence: expect.any(Number),
  }), false);
  expect(onRunEnd).toHaveBeenCalledExactlyOnceWith(cap, { spiritStones: 0, herbs: {}, newCodexIds: [] });
  expect(engine.isFighting()).toBe(false);
});
