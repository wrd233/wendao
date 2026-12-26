import { describe, expect, it } from 'vitest';
import {
  ENEMY_ARCHETYPES, TOWER_BOSS_SPECS, TOWER_THEMES,
  bossSpriteAsset, enemySpriteAsset, guardianPortraitAsset, guardianSpriteAsset, guardianUltAsset,
  heroSpriteAsset, propSpriteAsset,
} from '../../data/towerEcology';
import { createInitialState } from '../saveEngine';
import { makeHordeSetup } from '../towerFusion';
import { createArena, queueInput, runInkDuel, stepArena, type ArenaInput } from './index';
import { impact } from './exchange';
import { distance } from './geometry';

function ecoSetup(floor: number, auto = false) {
  const base = createInitialState(77);
  const state = { ...base, realmIndex: 4 };
  return makeHordeSetup(state, { form: 'sword', stance: 'A', auto, ecology: true }, floor);
}

describe('锁妖塔 2.0：10 大妖兽生态、空间外圈刷怪与 15 妖王差异化机制', () => {
  it('数据契约与 Dot 透明底立绘路径规范完整无缺', () => {
    expect(Object.keys(ENEMY_ARCHETYPES)).toHaveLength(10);
    expect(TOWER_BOSS_SPECS).toHaveLength(15);
    expect(TOWER_THEMES.length).toBeGreaterThanOrEqual(6);

    // 体型跨度验证（蛊虫 <= 0.65x vs 重锤巨兽 >= 1.5x）
    expect(ENEMY_ARCHETYPES.swarm_mite.visualScale).toBeLessThanOrEqual(0.65);
    expect(ENEMY_ARCHETYPES.juggernaut_ram.visualScale).toBeGreaterThanOrEqual(1.5);

    // 资源路径与 DOT_ART_ASSET_MANIFEST.md 严格一致
    const root = ['', 'art'].join('/');
    expect(guardianPortraitAsset('long_gong', false)).toBe(`${root}/guardians/long_gong.webp`);
    expect(guardianPortraitAsset('long_gong', true)).toBe(`${root}/guardians/long_gong-awakened.webp`);
    expect(guardianUltAsset('long_gong')).toBe(`${root}/guardians/long_gong-ult.webp`);
    expect(guardianSpriteAsset('long_gong', false)).toBe(`${root}/guardians/sprites/long_gong.webp`);
    expect(guardianSpriteAsset('long_gong', true)).toBe(`${root}/guardians/sprites/long_gong-awakened.webp`);
    expect(enemySpriteAsset('juggernaut_ram')).toBe(`${root}/enemies/sprites/juggernaut_ram.webp`);
    expect(bossSpriteAsset('python_king', false)).toBe(`${root}/enemies/bosses/python_king.webp`);
    expect(bossSpriteAsset('python_king', true)).toBe(`${root}/enemies/bosses/python_king-enraged.webp`);
    expect(propSpriteAsset('ink_pillar_cracked')).toBe(`${root}/props/ink_pillar_cracked.webp`);
    expect(heroSpriteAsset('sword')).toBe(`${root}/hero/sword.webp`);
  });

  it('外圈分波刷新不糊脸，血量严格守恒，且 100% 确定性重演', () => {
    const setup = ecoSetup(12, false);
    expect(setup.ecologyV2).toBe(true);
    const s = createArena(setup);
    expect(s.themeTitle).toBeTruthy();
    expect(s.flow.waves).toBeGreaterThanOrEqual(3);
    expect(s.obstacles?.some((o) => o.kind === 'pillar')).toBe(true);

    // 所有小怪开局均在外圈刷出（距主角 >= 5 单位）且有 0.7 秒墨涡预警，绝不糊在脸上
    for (const e of s.enemies) {
      expect(distance(e, s.player)).toBeGreaterThanOrEqual(5);
      expect(e.spawnTick).toBeGreaterThanOrEqual(84);
      expect(e.archetype).toBeTruthy();
    }

    // 整关总血量守恒
    const sumHp = s.enemies.reduce((acc, e) => acc + e.hp, 0);
    expect(sumHp).toBeCloseTo(setup.enemy.hp, 2);

    // 确定性回放校验
    const stableSetup = {
      ...setup,
      player: { ...setup.player, hp: setup.enemy.attack * 50, attack: setup.enemy.hp / 30 },
    };
    const tape: { tick: number; input: ArenaInput }[] = [
      { tick: 20, input: { type: 'move', x: 1, y: 0.2 } },
      { tick: 60, input: { type: 'dash' } },
      { tick: 120, input: { type: 'q' } },
    ];
    const r1 = runInkDuel(stableSetup, tape);
    const r2 = runInkDuel(stableSetup, tape);
    expect(JSON.stringify(r2)).toBe(JSON.stringify(r1));
  });

  it('玄铁重锤巨兽冲锋撞上水墨石柱直接碎柱、眩晕 2.5 秒并承受 +60% 易伤', () => {
    const setup = ecoSetup(2, false);
    const s = createArena({
      ...setup,
      player: { ...setup.player, crit: 0 },
    });
    const pillar = s.obstacles!.find((o) => o.kind === 'pillar')!;
    const ram = s.enemies.find((e) => e.archetype === 'juggernaut_ram') ?? s.enemies[0];
    ram.archetype = 'juggernaut_ram';
    ram.radius = 0.54;
    ram.spawnTick = 0;
    ram.hp = ram.maxHp = 50000;
    ram.poise = ram.maxPoise = 8;
    ram.x = pillar.x - 1.3;
    ram.y = pillar.y;
    ram.chargeDir = { x: 1, y: 0 };
    ram.chargeUntil = s.tick + 40;
    // 确保其他怪先休眠不干扰
    for (const other of s.enemies) if (other !== ram) other.spawnTick = 99999;

    const hitBefore = impact(s, ram, '试剑', 100, 0);
    stepArena(s, 14);
    expect(pillar.hp).toBe(0);
    expect(ram.stunUntil).toBeGreaterThan(s.tick + 200);
    expect(ram.poise).toBe(0);
    expect(ram.openUntil).toBeGreaterThan(s.tick + 200);

    // 眩晕易伤期间受击伤害远高于平时（open 1.25 × stun 1.60 = 2.0x）
    const hitStunned = impact(s, ram, '试剑', 100, 0);
    expect(hitStunned!.damage).toBeGreaterThan(hitBefore!.damage * 1.8);
  });

  it('赤炎爆蛊蛛引爆可炸伤附近妖兽（友军误伤）；莲灯巫祝拉绿链回血且斩杀回怒', () => {
    const setup = ecoSetup(3, false);
    const s = createArena(setup);
    const bomber = s.enemies[0];
    const bystander = s.enemies[1];
    bomber.archetype = 'bomber_spider';
    bomber.spawnTick = 0;
    bomber.hp = bomber.maxHp = 10;
    bomber.x = 5;
    bomber.y = 0;

    bystander.archetype = 'shield_guard';
    bystander.spawnTick = 0;
    bystander.hp = bystander.maxHp = 10000;
    bystander.x = 6.2;
    bystander.y = 0;
    for (const other of s.enemies.slice(2)) other.spawnTick = 99999;

    // 击杀爆蛛触发临死自爆，炸伤旁边的重盾妖！
    impact(s, bomber, '去', 1000, 1);
    expect(bomber.hp).toBe(0);
    expect(bystander.hp).toBeLessThan(10000);
    expect(bystander.flashUntil).toBeGreaterThan(s.tick);

    // 验证莲灯巫祝拉绿链治疗并可被斩杀断奶回怒
    const s2 = createArena(setup);
    const shaman = s2.enemies[0];
    const injured = s2.enemies[1];
    shaman.archetype = 'shaman_lantern';
    shaman.spawnTick = 0;
    shaman.hp = shaman.maxHp = 100;
    shaman.x = 6;
    shaman.y = 2;
    shaman.abilityCd = 1;

    injured.archetype = 'wolf_stalker';
    injured.spawnTick = 0;
    injured.maxHp = 1000;
    injured.hp = 400;
    injured.x = 4;
    injured.y = 2;
    for (const other of s2.enemies.slice(2)) other.spawnTick = 99999;

    stepArena(s2, 4);
    expect(injured.hp).toBeGreaterThan(400);
    expect(s2.enemyLinks?.some((l) => l.kind === 'heal')).toBe(true);

    s2.player.charge = 0;
    s2.player.charge12 = 0;
    impact(s2, shaman, '去', 10000, 1);
    expect(shaman.hp).toBe(0);
    expect(s2.player.charge).toBeGreaterThanOrEqual(14);
  });

  it('千羽弩妖射出真实三连弹幕、鬼影刺客留残影瞬移背刺、母巢孵化小蛊、阵碑扫射激光', () => {
    const setup = ecoSetup(14, false);
    const s = createArena({
      ...setup,
      player: { ...setup.player, hp: 999999, attack: 1 },
    });
    const [archer, assassin, brood, obelisk] = s.enemies;
    archer.archetype = 'archer_spirit';
    archer.spawnTick = 0; archer.abilityCd = 2; archer.hp = archer.maxHp = 99999; archer.x = 7; archer.y = 0;

    assassin.archetype = 'blink_assassin';
    assassin.spawnTick = 0; assassin.abilityCd = 2; assassin.hp = assassin.maxHp = 99999; assassin.x = -8; assassin.y = 3;

    brood.archetype = 'brood_mother';
    brood.spawnTick = 0; brood.abilityCd = 2; brood.hp = brood.maxHp = 99999; brood.x = 8; brood.y = 4;

    obelisk.archetype = 'laser_obelisk';
    obelisk.spawnTick = 0; obelisk.abilityCd = 2; obelisk.hp = obelisk.maxHp = 99999; obelisk.x = -7; obelisk.y = -4;

    for (const rest of s.enemies.slice(4)) rest.spawnTick = 99999;

    const initialCount = s.enemies.length;
    stepArena(s, 6);

    // 1. 弩妖发出真实弹幕
    expect(s.shots.length).toBeGreaterThanOrEqual(3);
    // 2. 刺客瞬移留下残影并挂出白光背刺预警
    expect(s.spriteEchoes?.length).toBeGreaterThanOrEqual(1);
    expect(s.hazards.some((h) => h.name === '鬼影背刺' && h.white)).toBe(true);
    // 3. 母巢孵化出小蛊（且 ID 严格连续，与 seals 机制数组下标兼容，绝不崩）
    expect(s.enemies.length).toBeGreaterThan(initialCount);
    const summoned = s.enemies.filter((e) => e.summoned);
    expect(summoned.length).toBeGreaterThanOrEqual(2);
    for (const m of summoned) {
      expect(s.enemies[m.id - 1]).toBe(m);
    }
    // 4. 阵碑扫出激光线
    expect(s.enemyLinks?.some((l) => l.kind === 'laser')).toBe(true);

    // 5. 开启流派法印机制后击杀召唤小蛊，stepSeals 不抛任何异常
    const s2 = createArena({
      ...ecoSetup(11, false),
      mechanisms: { split: 1, storm: 1, venom: 1, orbit: 1, bell: 1, reflux: 1 },
      player: { ...ecoSetup(11, false).player, hp: 999999, attack: 99999 },
    });
    const bm = s2.enemies[0];
    bm.archetype = 'brood_mother';
    bm.spawnTick = 0; bm.abilityCd = 2; bm.hp = bm.maxHp = 999999; bm.x = 2; bm.y = 0;
    for (const rest of s2.enemies.slice(1)) rest.spawnTick = 99999;
    expect(() => stepArena(s2, 120)).not.toThrow();
  });

  it('15 位妖王均有独立 bossId、差异化招牌机制且暴走可平稳推演', () => {
    for (let i = 0; i < 15; i++) {
      const floor = (i + 1) * 5;
      const setup = ecoSetup(floor, false);
      const s = createArena({
        ...setup,
        player: { ...setup.player, hp: 999999, attack: 1 },
      });
      const boss = s.enemies[0];
      expect(boss.role).toBe('王');
      expect(boss.bossId).toBe(TOWER_BOSS_SPECS[i].id);
      boss.spawnTick = 0;
      boss.abilityCd = 5;
      boss.hp = boss.maxHp * 0.45; // 半血暴走态
      queueInput(s, { type: 'move', x: 0.4, y: -0.3 });
      stepArena(s, 30);
      expect(['running', 'win', 'lose']).toContain(s.status);
    }
  });
});
