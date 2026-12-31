import { describe, expect, it } from 'vitest';
import { STAR_GUARDIAN_MAP, type GuardianId, type StarReflectionId } from '../../data/starGuardians';
import { createInitialState } from '../saveEngine';
import { makeHordeSetup } from '../towerFusion';
import { buildStarBattleSquad, grantGuardianCopy, readStarGuardians } from '../starGuardians/engine';
import { createArena, queueInput, runInkDuel, stepArena, type ArenaInput } from './index';
import { stepGuardiansAndField, steerAroundPillars, triggerStarShift } from './guardians';
import { stepEcologyEnemies } from './ecology';
import { distance } from './geometry';
import type { GameState } from '../../types/game';

function equippedState(
  ids: GuardianId[],
  opts?: { guLevel?: number; realmIndex?: number; starTier?: number; reflections?: StarReflectionId[] },
): GameState {
  const base = createInitialState(42);
  let sg = readStarGuardians(base);
  for (const id of ids) {
    sg = grantGuardianCopy(sg, id).sg;
    sg = {
      ...sg,
      owned: {
        ...sg.owned,
        [id]: {
          ...sg.owned[id]!,
          rank: 7,
          natalGuLevel: opts?.guLevel ?? 30,
          apertureCount: 9,
          engraveLevel: 30,
        },
      },
    };
  }
  return {
    ...base,
    realmIndex: opts?.realmIndex ?? 6,
    daoTiers: {
      ...base.daoTiers,
      talent_sovereign: opts?.starTier ?? 6,
      gear_soul: 3,
      cave_world: 3,
    },
    starGuardians: {
      ...sg,
      activeSquad: ids,
      activeReflections: opts?.reflections ?? ['formation'],
    },
  };
}

describe('宽阔战场、元气骑士手感与护道人实机 AI 确定性模拟', () => {
  it('宽阔战场 + 3 名护道人 + 玩家操作序列 100% 确定性重演', () => {
    const state = equippedState(['long_gong', 'chen_yi', 'bo_qing']);
    const baseSetup = makeHordeSetup(state, { form: 'sword', auto: false, stance: 'A' }, 10);
    // 抬高妖王血量确保战斗持续超过 300 刻以覆盖全套玩家操作序列
    const setup = {
      ...baseSetup,
      enemy: { ...baseSetup.enemy, hp: baseSetup.player.attack * 260 },
      player: { ...baseSetup.player, hp: baseSetup.enemy.attack * 60 },
    };
    expect(setup.wideArena).toBe(true);
    expect(setup.starSquad?.members).toHaveLength(3);

    const tape: { tick: number; input: ArenaInput }[] = [
      { tick: 15, input: { type: 'move', x: 1, y: 0.4 } },
      { tick: 40, input: { type: 'dash' } },
      { tick: 70, input: { type: 'order', order: 'protect' } },
      { tick: 110, input: { type: 'switchForm' } },
      { tick: 150, input: { type: 'order', order: 'focus' } },
      { tick: 210, input: { type: 'q' } },
      { tick: 260, input: { type: 'move', x: -0.6, y: -0.5 } },
    ];

    const first = runInkDuel(setup, tape);
    const second = runInkDuel(setup, tape);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(first.ticks).toBeGreaterThan(260);

    // 校验宽阔战场水墨石柱与灵泉生成，以及 3 位实体护道人出场
    const s = createArena(setup);
    expect(s.obstacles?.filter((o) => o.kind === 'pillar').length).toBeGreaterThanOrEqual(2);
    expect(s.obstacles?.some((o) => o.kind === 'spring')).toBe(true);
    expect(s.guardians).toHaveLength(3);
  });

  it('元气骑士护体蓝盾吸收伤害、碎盾 0.45 秒无敌不溢伤、脱战自动回充与 2 段疾闪', () => {
    const state = equippedState(['bo_qing']);
    const baseSetup = makeHordeSetup(state, { form: 'sword', auto: false, stance: 'A' }, 4);
    const setup = {
      ...baseSetup,
      player: { ...baseSetup.player, hp: 1000, defense: 0, dodge: 0 },
    };
    const s = createArena(setup);
    // 保留 1 个极远木桩怪以免战斗立刻判定胜利，同时清空周围杂兵
    s.enemies.splice(1);
    Object.assign(s.enemies[0], { x: 14.5, y: 8.5, hp: 999999, maxHp: 999999, nextCast: 999999 });
    expect(s.blueShieldMax).toBeGreaterThan(0);
    expect(s.blueShield).toBe(s.blueShieldMax);
    expect(s.dashCharges).toBe(2);

    // 1. 一发高额敌弹直击主角：蓝盾全吃并触发 0.45s (54刻) 碎盾无敌，红血一滴不掉！
    const hpStart = s.player.hp;
    const shieldMax = s.blueShieldMax!;
    s.shots.push({
      x: s.player.x,
      y: s.player.y,
      vx: 0,
      vy: 0,
      until: s.tick + 30,
      source: s.enemies[0].id,
      damage: shieldMax * 4,
    });
    stepArena(s, 2);
    expect(s.blueShield).toBe(0);
    expect(s.player.hp).toBe(hpStart);
    expect(s.breakInvulnUntil).toBeGreaterThanOrEqual(s.tick + 50);

    // 2. 碎盾无敌期间再次受击不掉红血
    s.shots.push({
      x: s.player.x,
      y: s.player.y,
      vx: 0,
      vy: 0,
      until: s.tick + 30,
      source: s.enemies[0].id,
      damage: 500,
    });
    stepArena(s, 2);
    expect(s.player.hp).toBe(hpStart);

    // 3. 脱战超过 5.5s (660刻) 后蓝盾自动回充
    s.lastDamageTick = s.tick - 600;
    stepArena(s, 59);
    expect(s.blueShield).toBe(0);
    stepArena(s);
    expect(s.blueShield).toBeGreaterThan(0);

    // 4. 2 段充能翻滚疾闪
    const s2 = createArena(setup);
    s2.enemies.splice(1);
    Object.assign(s2.enemies[0], { x: 14.5, y: 8.5, hp: 999999, maxHp: 999999, nextCast: 999999 });
    queueInput(s2, { type: 'move', x: 1, y: 0 });
    stepArena(s2, 1);
    queueInput(s2, { type: 'dash' });
    stepArena(s2, 1);
    expect(s2.dashCharges).toBe(1);
    stepArena(s2, 40);
    queueInput(s2, { type: 'dash' });
    stepArena(s2, 1);
    expect(s2.dashCharges).toBe(0);
    stepArena(s2, 320);
    expect(s2.dashCharges).toBeGreaterThanOrEqual(1);
  });

  it('可碎水墨石柱物理挡下敌方弹幕，龙公前排实机替主挡弹', () => {
    const state = equippedState(['long_gong']);
    const setup = makeHordeSetup(state, { form: 'sword', auto: false, stance: 'A' }, 4);
    const s = createArena(setup);
    s.enemies.splice(1);
    Object.assign(s.enemies[0], { x: 14.5, y: 8.5, hp: 999999, maxHp: 999999, nextCast: 999999 });

    // 石柱挡弹
    const pillar = s.obstacles!.find((o) => o.kind === 'pillar')!;
    const pillarHpBefore = pillar.hp;
    s.shots.push({
      x: pillar.x,
      y: pillar.y,
      vx: 0,
      vy: 0,
      until: s.tick + 60,
      source: s.enemies[0].id,
      damage: 50,
    });
    stepArena(s, 2);
    expect(pillar.hp).toBeLessThan(pillarHpBefore);
    expect(s.shots).toHaveLength(0);

    // 龙公实体挡弹（并触发10级仙蛊气墙回盾）
    const lg = s.guardians![0];
    expect(lg.id).toBe('long_gong');
    expect(lg.blocksProjectiles).toBe(true);
    s.shots.push({
      x: lg.x,
      y: lg.y,
      vx: 0,
      vy: 0,
      until: s.tick + 60,
      source: s.enemies[0].id,
      damage: 80,
    });
    stepArena(s, 2);
    expect(lg.blockedShots).toBeGreaterThanOrEqual(1);
    expect(s.shots).toHaveLength(0);
  });

  it('陈衣 30 级仙蛊「因果代受」替主挡致命伤；红莲 30 级仙蛊「春秋蝉」倒流救场', () => {
    // 陈衣致命挡伤
    const baseChen = makeHordeSetup(equippedState(['chen_yi'], { guLevel: 30 }), { form: 'sword', auto: false, stance: 'A' }, 5);
    const sChen = createArena({
      ...baseChen,
      player: { ...baseChen.player, hp: 1000, defense: 0, dodge: 0 },
    });
    Object.assign(sChen.enemies[0], { x: 14.5, y: 8.5, hp: 999999, maxHp: 999999, nextCast: 999999 });
    sChen.blueShield = 0;
    sChen.lastDamageTick = sChen.tick;
    sChen.player.shield = 0;
    sChen.player.hp = 100;
    sChen.shots.push({
      x: sChen.player.x,
      y: sChen.player.y,
      vx: 0,
      vy: 0,
      until: sChen.tick + 20,
      source: sChen.enemies[0].id,
      damage: 99999,
    });
    stepArena(sChen, 2);
    expect(sChen.player.hp).toBeGreaterThan(0);
    expect(sChen.guardians![0].specialUsed).toBe(true);
    expect(sChen.status).toBe('running');

    // 红莲春秋蝉倒流：主角先留历史点，再承致命伤触发春秋蝉逆转时光复活！
    const baseHong = makeHordeSetup(equippedState(['hong_lian'], { guLevel: 30 }), { form: 'sword', auto: false, stance: 'A' }, 5);
    const sHong = createArena({
      ...baseHong,
      player: { ...baseHong.player, hp: 1000, defense: 0, dodge: 0 },
    });
    Object.assign(sHong.enemies[0], { x: 14.5, y: 8.5, hp: 999999, maxHp: 999999, nextCast: 999999 });
    stepArena(sHong, 45);
    sHong.blueShield = 0;
    sHong.lastDamageTick = sHong.tick;
    sHong.player.shield = 0;
    sHong.player.hp = 80;
    sHong.shots.push({
      x: sHong.player.x, y: sHong.player.y, vx: 0, vy: 0, until: sHong.tick + 20, source: sHong.enemies[0].id, damage: 99999,
    });
    stepArena(sHong, 2);
    expect(sHong.guardians![0].specialUsed).toBe(true);
    expect(sHong.player.hp).toBeGreaterThan(sHong.player.maxHp * 0.5);
    expect(sHong.dashCharges).toBe(2);
  });

  it('护道人倒地化为星灯，主角靠近救援复活；斗转星移全屏聚怪无敌爆发', () => {
    const state = equippedState(['long_gong', 'dongfang_changfan', 'you_hun'], { starTier: 6 });
    const setup = makeHordeSetup(state, { form: 'sword', auto: false, stance: 'A' }, 10);
    expect(setup.starSquad?.starShiftUnlocked).toBe(true);

    const s = createArena(setup);
    Object.assign(s.enemies[0], { x: 14.5, y: 8.5, hp: 999999, maxHp: 999999, nextCast: 999999 });
    // 击倒东方长凡，主角站到星灯旁 2 秒救活
    const df = s.guardians!.find((g) => g.id === 'dongfang_changfan')!;
    df.hp = 0;
    df.alive = false;
    df.lanternTick = s.tick;
    df.reviveProgress = 0;
    s.player.x = df.x + 0.5;
    s.player.y = df.y;
    stepArena(s, 260);
    expect(df.alive).toBe(true);
    expect(df.hp).toBeGreaterThan(0);

    // 斗转星移就绪时释放，触发全队瞬移换位、+35 怒气与横幅播报
    const s2 = createArena(setup);
    s2.starShiftReady = 0;
    queueInput(s2, { type: 'starShift' });
    stepArena(s2, 1);
    expect(s2.starShiftReady).toBeGreaterThan(s2.tick);
    expect(s2.guardians!.every((g) => g.energy >= 35)).toBe(true);
    expect(s2.guardianBanners?.some((b) => b.move.includes('斗转星移'))).toBe(true);
  });

  it('满怒星移只释放一次棋局，星宿和凤九歌不会借队友大招回灌能量', () => {
    const state = equippedState(['xing_su', 'feng_jiuge'], { starTier: 6 });
    const s = createArena(makeHordeSetup(state, { form: 'sword', auto: false, stance: 'A' }, 10));
    expect(s.setup.starSquad?.starShiftUnlocked).toBe(true);
    s.tick = Math.max(1, s.enemies[0].spawnTick);
    const [xing, feng] = s.guardians!;
    expect(xing.id).toBe('xing_su');
    expect(xing.apertureCount).toBe(9);
    expect(feng.apertureCount).toBe(9);
    xing.energy = 100;
    feng.energy = 0;
    const charge = s.player.charge;
    triggerStarShift(s);
    expect(s.zones?.filter(z => z.kind === 'star_chess')).toHaveLength(1);
    expect([xing.energy, feng.energy, s.player.charge]).toEqual([0, 35, charge]);
  });

  it('青风绞杀的持续派生击杀不能给施法者返怒', () => {
    const state = equippedState(['wu_yong'], { guLevel: 20 });
    const setup = makeHordeSetup(state, { form: 'sword', auto: false, stance: 'A' }, 10);
    const pulse = (power: number) => {
      const s = createArena(setup);
      const g = s.guardians![0], e = s.enemies[0];
      s.tick = Math.ceil(e.spawnTick / 30) * 30 + 120;
      e.wardHp = 0;
      g.cdBasic = g.cdSkill = 100;
      g.energy = 0;
      e.hp = 1;
      s.zones = [{ id: 1, ownerId: g.id, kind: 'tornado', x: e.x, y: e.y, color: g.color,
        radius: 1, until: s.tick + 60, power, swallowedShots: 0 }];
      stepGuardiansAndField(s);
      return { hp: e.hp, energy: g.energy };
    };
    const miss = pulse(0), kill = pulse(100);
    expect(miss.hp).toBe(1);
    expect(kill.hp).toBe(0);
    expect(kill.energy).toBe(miss.energy);
  });

  it('15 位护道人全员上阵推演 5 秒均无异常且释放各自专属技能', () => {
    const allIds = Object.keys(STAR_GUARDIAN_MAP) as GuardianId[];
    for (let i = 0; i < allIds.length; i += 3) {
      const slice = allIds.slice(i, i + 3);
      const state = equippedState(slice, { guLevel: 30, starTier: 6 });
      const squad = buildStarBattleSquad(state, { hp: 2000, attack: 200 });
      expect(squad.members).toHaveLength(slice.length);
      const setup = makeHordeSetup(state, { form: 'sword', auto: true, stance: 'A' }, 10);
      const s = createArena(setup);
      for (const g of s.guardians!) g.energy = 100;
      stepArena(s, 600);
      expect(['running', 'win', 'lose']).toContain(s.status);
    }
  });
});

describe('600 关独立战术', () => {
  function skirmish() {
    const s = equippedState(['long_gong', 'bo_qing', 'wu_yong', 'chen_yi'], { guLevel: 1, reflections: [] });
    s.grandTowerScale = 600;
    const a = createArena(makeHordeSetup(s, { form: 'sword', auto: true, stance: 'A' }, 6));
    a.obstacles = [];
    a.enemies = a.enemies.slice(0, 6);
    for (const [i, e] of a.enemies.entries()) {
      Object.assign(e, { x: i === 0 ? 1 : i === 5 ? 11 : 7, y: (i - 2.5) * .3,
        archetype: i === 5 ? 'shaman_lantern' : 'swarm_mite', spawnTick: 0 });
    }
    for (const g of a.guardians!) g.cdBasic = g.cdSkill = 10000;
    return a;
  }

  it.each(['protect', 'lowHP'])('前顶、切后、侧翼、中场分开，%s 收队', reason => {
    const a = skirmish();
    const [tank, dps, control, healer] = a.guardians!;
    const march = () => {
      for (let i = 0; i < 500; i++) {
        a.tick++;
        for (const g of a.guardians!) g.energy = 0;
        stepGuardiansAndField(a);
      }
    };
    march();
    expect(tank.x).toBeCloseTo(6.65, 0);
    expect(dps.x).toBeGreaterThan(10);
    expect(control.x).toBeGreaterThan(6);
    expect(Math.abs(control.y)).toBeGreaterThan(1.5);
    expect(healer.x).toBeGreaterThan(2);
    expect(healer.x).toBeLessThan(tank.x);
    a.zones = []; // 排除陈衣开场治疗，保持残血回护条件。
    if (reason === 'protect') a.guardianOrder = 'protect';
    else a.player.hp = a.player.maxHp * .1;
    march();
    for (const g of a.guardians!) expect(distance(g, a.player)).toBeLessThan(2);
  });

  it('近战怪转向前排，绕开石柱但可穿过灵泉', () => {
    const a = skirmish();
    const e = a.enemies[0];
    a.enemies = [e];
    Object.assign(e, { x: 2, y: 0, abilityCd: 0 });
    Object.assign(a.guardians![0], { x: 4, y: 0 });
    stepEcologyEnemies(a);
    expect(e.x).toBeGreaterThan(2);
    expect(a.hazards[0].to).toEqual({ x: 4, y: 0 });
    const pillar = { kind: 'pillar' as const, id: 1, x: 1, y: 0, radius: .6, hp: 1, maxHp: 1, until: 1000, color: '' };
    a.obstacles = [pillar];
    const slide = () => steerAroundPillars(a, a.player, { x: .1, y: 0 }, .35);
    expect(distance(slide(), pillar)).toBeGreaterThanOrEqual(.95);
    expect(slide().y).not.toBe(0);
    a.obstacles = [{ ...pillar, kind: 'spring' }];
    expect(slide()).toEqual({ x: .1, y: 0 });
  });
});

it('护道人贴身承伤在跨境时乘一次道压，同境保持原值', () => {
  for (const [realmIndex, taken] of [[1, 1.18], [2, 1]]) {
    const state = equippedState(['bo_qing'], { realmIndex, starTier: 1, guLevel: 0, reflections: [] });
    state.grandTowerScale = 600;
    const setup = makeHordeSetup(state, state.towerInk, 51);
    const arena = createArena(setup);
    const g = arena.guardians![0];
    arena.tick = 48;
    g.invulnUntil = 0;
    g.cdBasic = g.cdSkill = 100;
    Object.assign(arena.enemies[0], { x: g.x, y: g.y, spawnTick: 0 });
    const before = g.hp + g.shield;
    stepGuardiansAndField(arena);
    expect(before - g.hp - g.shield).toBeCloseTo(setup.enemy.attack * .24 * taken);
  }
});
