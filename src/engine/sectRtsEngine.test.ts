import { expect, it } from 'vitest';
import { RTS_AI_INTERVALS, RTS_AI_OPENING, RTS_AI_ROOTS, RTS_FAITH_CAP, RTS_HOLY_BUILDINGS, RTS_MARCH, RTS_ROOT_DOCTRINE, rtsMap,
  type RtsAi, type RtsMapId, type RtsSide, type RtsSideBuild } from '../data/sectRts';
import { RTS_DRILLS } from '../data/sectRtsDrills';
import { defaultRtsBuild } from './sectRtsBuild';
import {
  activeTowerRange, ascendHolyBuilding, castSectSeal, daoAuthorities, forgeCount, sectRtsOutcome, sectSealReady,
  skillCooldown, tideBridgeState, useSovereignCommand, armyPosition, canDispatch, castCommanderSkill, createSectRts, dispatchTroops, marchRoute, nodeCapacity, reforgeNode, RTS_STEP,
  rallyRoute, setRally, stepSectRts, troopsPastPasses, upgradeCost, upgradeNode, type RtsBattle,
} from './sectRtsEngine';
const quiet = (battle: RtsBattle) => ({ ...battle, nextDecision: Infinity, rivalDecision: Infinity });
function sandbox(...setup: Parameters<typeof createSectRts>) {
  const [id, root, ai, bonus, trait] = setup;
  return quiet(createSectRts(id, root, ai, bonus, trait, undefined, { player: 4, enemy: 2 }));
}
function advance(battle: RtsBattle, seconds: number) {
  for (let i = 0; i < Math.round(seconds / RTS_STEP); i++) stepSectRts(battle, RTS_STEP);
}
function arrival(battle: RtsBattle, from: string, to: string, side: RtsSide = 'player') {
  expect(dispatchTroops(battle, from, to, 1, side)).toBe(true);
  battle.armies.at(-1)!.progress = 1;
}
it('多路援军完整汇入满兵节点，低于产兵上限后恢复自然产兵', () => {
  const battle = sandbox('jade_spring', 'fire');
  const { home, west, shrine } = battle.nodes;
  const capacity = nodeCapacity(battle, home);
  home.troops = capacity - 0.01;
  advance(battle, RTS_STEP);
  expect(home.troops).toBe(capacity);

  for (const source of [west, shrine]) {
    Object.assign(source, { owner: 'player', troops: 6 });
    arrival(battle, source.id, home.id);
  }
  advance(battle, 1);
  expect(home.troops).toBe(capacity + 12);

  expect(dispatchTroops(battle, home.id, west.id, 0.5)).toBe(true);
  advance(battle, 2);
  const afterDispatch = home.troops;
  expect(afterDispatch).toBeLessThan(capacity);
  advance(battle, 1);
  expect(home.troops).toBeGreaterThan(afterDispatch);
  advance(battle, 10);
  expect(home.troops).toBe(capacity);
});

it('重铸只扣工程兵，完工时保留超过新产兵上限的驻军', () => {
  const battle = sandbox('jade_spring', 'earth');
  const { home } = battle.nodes;
  Object.assign(home, { level: 3, troops: 100 });
  expect(reforgeNode(battle, home.id, 'forge')).toBe(true);
  const remaining = home.troops;
  advance(battle, 1);
  expect(home.kind).toBe('forge');
  expect(remaining).toBeGreaterThan(nodeCapacity(battle, home));
  expect(home.troops).toBe(remaining);
});

it('临危不乱在未开启重铸时仍少扣一兵，且可叠加土灵根', () => {
  const battle = sandbox('jade_spring', 'earth', 'rusher', 0, 'steady_hand');
  battle.features = { ...battle.features, allowReforge: false };
  const home = battle.nodes.home;
  expect(upgradeCost(battle, home)).toBe(9);
  home.troops = 9;
  expect(upgradeNode(battle, home.id)).toBe(true);
  expect(home.troops).toBe(0);
});
it('蛇形连点逐排扣兵，同源首排和队列都受 0.10 秒节拍限制', () => {
  const battle = sandbox('jade_spring', 'metal', 'flanker', 0.1, 'blade_bone');
  const home = battle.nodes.home;
  home.troops = 35;
  expect(dispatchTroops(battle, 'home', 'west', 0.25)).toBe(true);
  expect(dispatchTroops(battle, 'home', 'shrine', 0.25)).toBe(false);
  advance(battle, 0.08);
  expect(dispatchTroops(battle, 'home', 'shrine', 0.25)).toBe(false);
  advance(battle, 0.02);
  expect(dispatchTroops(battle, 'home', 'shrine', 0.25)).toBe(true);
  advance(battle, 0.16);
  expect(battle.armies.map((wave) => wave.troops)).toEqual([6, 6, 2]);
  advance(battle, 0.10);
  expect(battle.armies.map((wave) => wave.troops)).toEqual([6, 6, 2, 1]);
});
it('手动可越关且每排被截一兵，失守切断补给，剑塔沿途射击且传送免疫', () => {
  const battle = sandbox('dragon_crown', 'fire');
  const { home, bank, pass, east, tower } = battle.nodes;
  const corridor = ['home', 'bank', 'pass', 'bridge_1', 'tower', 'east'];
  for (const [index, id] of corridor.entries()) {
    battle.routeGraph.neighbors[id] = battle.routeGraph.neighbors[id].filter(({ to }) =>
      to === corridor[index - 1] || to === corridor[index + 1]);
  }
  bank.owner = 'player';
  east.owner = 'player';
  Object.assign(pass, { owner: 'enemy', troops: 24 });
  tower.owner = 'enemy';
  expect(canDispatch(battle, home, east)).toBe(true);
  const path = marchRoute(battle, 'home', 'east')!;
  expect(path.path).toContainEqual(rtsMap('dragon_crown').waypoints.bridge_1);
  expect(rallyRoute(battle, 'home', 'east')).toBeNull();
  expect(troopsPastPasses(battle, path, 'player', 8)).toBe(6);
  expect(dispatchTroops(battle, 'home', 'east', 0.25)).toBe(true);
  const wave = battle.armies[0];
  let stoppedAtPass = false;
  let intercepted = false;
  for (let i = 0; i < 600 && !intercepted; i++) {
    advance(battle, RTS_STEP);
    if (!stoppedAtPass && battle.effects.some((effect) => effect.type === 'inscription' && effect.text === '关隘截击')) {
      stoppedAtPass = true;
      expect(wave.troops).toBe(5);
      expect(pass.owner).toBe('enemy');
    }
    intercepted = battle.effects.some((effect) => effect.type === 'shot' && effect.from === 'tower');
  }
  expect(stoppedAtPass).toBe(true);
  expect(intercepted).toBe(true);
  pass.owner = tower.owner = 'player';
  home.troops = nodeCapacity(battle, home);
  expect(setRally(battle, 'home', 'east')).toBe(true);
  advance(battle, 3);
  expect(battle.orders.some((order) => order.rally)).toBe(true);
  pass.troops = 0.5;
  tower.owner = 'enemy';
  arrival(battle, 'tower', 'pass', 'enemy');
  advance(battle, RTS_STEP);
  expect([pass.owner, home.rallyTo, battle.orders.some((order) => order.rally)]).toEqual(['enemy', null, false]);
  expect(east.owner).toBe('player');
  const portal = sandbox('nine_horizons', 'fire');
  Object.assign(portal.nodes.portal, { owner: 'player', troops: 6 });
  Object.assign(portal.nodes.tower, { owner: 'enemy', x: 60, y: 74 });
  expect(dispatchTroops(portal, 'portal', 'enemy', 1)).toBe(true);
  advance(portal, 1.5);
  expect(portal.armies[0]).toMatchObject({ portal: true, troops: 6 });
});
it('守城等最后一波结束 1.6 秒才奖战意，战意整百和合围按抵达时结算', () => {
  const battle = sandbox('jade_spring', 'metal', 'flanker', 0.1, 'blade_bone');
  const { home, west, shrine, east } = battle.nodes;
  for (const source of [home, west]) Object.assign(source, { owner: 'player', troops: 6 });
  Object.assign(shrine, { owner: 'enemy', troops: 24.37 });
  Object.assign(east, { owner: 'player', kind: 'forge' });
  battle.sides.player.morale = 225;
  battle.sides.enemy.morale = 170;
  battle.sides.player.faith = 45;
  arrival(battle, 'home', 'shrine');
  expect(dispatchTroops(battle, 'west', 'shrine', 1)).toBe(true);
  expect(castCommanderSkill(battle, 'minor', 'shrine')).toBe(true);
  const partner = battle.armies.find((wave) => wave.from === 'west')!;
  partner.slowUntil = 2;
  partner.slowedBy = 0;
  advance(battle, 1.64);
  const power = 6 * 1.12 * 1.10 * 1.05 * 1.1 / (1.12 * 1.04);
  expect(shrine.troops).toBeCloseTo(24.37 - power);
  battle.armies[0].progress = 1;
  advance(battle, 0.02);
  expect(shrine.troops).toBeCloseTo(24.37 - power * 2.45);
  advance(battle, 1.58);
  expect(battle.sides.enemy.morale).toBe(170);
  advance(battle, 0.02);
  expect(battle.sides.enemy.morale).toBe(210);
});
it('攻陷降阶并取消订单，一息反夺保阶，失守后不领防守战意', () => {
  const battle = sandbox('jade_spring', 'fire');
  const { west, shrine } = battle.nodes;
  Object.assign(shrine, { owner: 'enemy', troops: 20, kind: 'camp', level: 3, defenseLoad: 6, lastHitAt: 0 });
  west.owner = 'enemy';
  expect(dispatchTroops(battle, 'shrine', 'west', 1, 'enemy')).toBe(true);
  shrine.troops = 1.1;
  arrival(battle, 'home', 'shrine');
  advance(battle, RTS_STEP);
  expect([shrine.owner, shrine.level, shrine.defenseLoad, battle.orders.some((order) => order.from === 'shrine')])
    .toEqual(['player', 2, 0, false]);
  shrine.troops = 0.5;
  arrival(battle, 'west', 'shrine', 'enemy');
  advance(battle, RTS_STEP);
  expect([shrine.owner, shrine.level]).toEqual(['enemy', 3]);
  advance(battle, 1.02);
  shrine.troops = 0.5;
  battle.armies.find((wave) => wave.side === 'player')!.progress = 1;
  advance(battle, RTS_STEP);
  expect([shrine.owner, shrine.level]).toEqual(['player', 2]);
});
it('攻防各只计三炉，土系三向重铸按兵耗和 0.8 秒结算', () => {
  const battle = sandbox('nine_horizons', 'earth', 'turtle');
  const { home, west, pass, shrine, portal, tower, east, north, enemy } = battle.nodes;
  for (const node of [west, home, shrine, portal]) Object.assign(node, { owner: 'player', kind: 'forge' });
  for (const node of [east, tower, north, enemy]) Object.assign(node, { owner: 'enemy', kind: 'forge' });
  Object.assign(pass, { owner: 'enemy', troops: 12, kind: 'shrine' });
  west.troops = 6;
  arrival(battle, 'west', 'pass');
  advance(battle, RTS_STEP);
  expect(pass.troops).toBeCloseTo(12 - 6 * 1.38 / (1.10 * 1.18));
  Object.assign(home, { kind: 'camp', troops: 30, level: 2 });
  for (const kind of ['tower', 'forge', 'camp'] as const) {
    home.troops = 30;
      expect(reforgeNode(battle, 'home', kind)).toBe(true);
    const end = home.reforge!.end;
    expect(dispatchTroops(battle, 'home', 'west', 1)).toBe(false);
    expect(home.troops).toBe(kind === 'camp' ? 12 : 14);
    advance(battle, Math.ceil((end - battle.time) / RTS_STEP) * RTS_STEP);
    expect([home.kind, home.level]).toEqual([kind, 1]);
  }
});
it('玄冰冻结功能并取消重铸，沸腾回能与连招保留，主动击杀无悲愿', () => {
  const battle = sandbox('jade_spring', 'water');
  battle.time = battle.rushAt - 1;
  battle.sides.player.faith = 45;
  expect(reforgeNode(battle, 'enemy', 'forge', 'enemy')).toBe(true);
  expect(castCommanderSkill(battle, 'minor', 'enemy')).toBe(true);
  expect(battle.nodes.enemy.reforge).toBeNull();
  expect(dispatchTroops(battle, 'enemy', '17', 1, 'enemy')).toBe(false);
  advance(battle, 1);
  expect([battle.sides.player.readyAt.minor, battle.sides.player.faith]).toEqual([battle.rushAt + 5.5, expect.closeTo(2.5)]);
  advance(battle, 1);
  expect(battle.sides.player.faith).toBeCloseTo(7.5);
  advance(battle, 30);
  expect(battle.sides.player.faith).toBe(RTS_FAITH_CAP);
  expect(dispatchTroops(battle, 'enemy', '17', 0.5, 'enemy')).toBe(true);
  battle.sides.enemy.faith = 40;
  expect(castCommanderSkill(battle, 'major') && castCommanderSkill(battle, 'minor', 'enemy')).toBe(true);
  expect([battle.armies[0].troops, battle.sides.enemy.faith, battle.sides.player.faith]).toEqual([expect.closeTo(3.9), 40, 10]);
});
it('五种 AI 均能独立推进九州祖脉，兵力有效，香火保持容量约束', () => {
  for (const ai of Object.keys(RTS_AI_ROOTS) as RtsAi[]) {
    const battle = createSectRts('nine_horizons', 'water', ai);
    Object.assign(battle.nodes.home, { level: 3, troops: 85 });
    advance(battle, 90);
    expect([battle.time === 90 || battle.result !== null, battle.sides.enemy.root]).toEqual([true, RTS_AI_ROOTS[ai]]);
    expect(battle.nextArmy).toBeGreaterThan(5);
    expect(Object.values(battle.nodes).every((node) => Number.isFinite(node.troops) && node.troops >= 0)).toBe(true);
    expect(battle.sides.enemy.faith).toBeLessThanOrEqual(155);
  }
});
it('断潮古渡三方独立交战 90 秒，按三方比分和玩家失守结算', () => {
  const battle = createSectRts('broken_tide', 'earth');
  const clashes = new Set<string>();
  Object.assign(battle.nodes.home, { level: 3, troops: 85 });
  for (const id of ['forge', 'pass', 'westShrine', '13']) battle.nodes[id].owner = 'player';
  Object.assign(battle.nodes.west, { owner: 'player', level: 2, troops: 40 });
  battle.nodes.eastForge.owner = 'enemy';
  expect(dispatchTroops(battle, 'forge', 'eastForge', 0.25)).toBe(true);
  for (let i = 0; i < 90 / RTS_STEP; i++) {
    if (i === 40) expect(dispatchTroops(battle, 'pass', 'rival', 0.25)).toBe(true);
    stepSectRts(battle, RTS_STEP);
    for (const wave of battle.armies) {
      const target = battle.nodes[wave.to].owner;
      if (target !== 'neutral' && target !== wave.side) clashes.add(`${wave.side}:${target}`);
    }
  }
  expect([battle.time, battle.result, ...battle.activeSides]).toEqual([90, null, 'player', 'enemy', 'rival']);
  expect([...clashes]).toEqual(expect.arrayContaining(['player:enemy', 'player:rival', 'enemy:rival', 'rival:enemy']));
  expect(battle.activeSides.map((side) => battle.sides[side].faith).every((faith) => faith >= 0 && faith <= 155)).toBe(true);
  expect(Object.values(battle.nodes).every((node) => Number.isFinite(node.troops) && node.troops >= 0)).toBe(true);
  const timeout = sandbox('broken_tide', 'fire');
  timeout.nodes.shrine.owner = 'rival';
  timeout.time = timeout.duration - RTS_STEP;
  advance(timeout, RTS_STEP);
  expect(timeout.result).toBe('rival');
  for (const node of Object.values(battle.nodes)) if (node.owner === 'player') node.owner = 'rival';
  advance(battle, RTS_STEP);
  expect(['enemy', 'rival']).toContain(battle.result);
});
it('援兵从 70% 储备接力多跳，拒绝回环，终点易主时断线并取消队列', () => {
  const battle = sandbox('jade_spring', 'fire');
  const { home, west, shrine, tower } = battle.nodes;
  for (const node of [west, shrine, tower]) node.owner = 'player';
  home.troops = nodeCapacity(battle, home);
  west.troops = nodeCapacity(battle, west);
  shrine.troops = nodeCapacity(battle, shrine);
  expect(setRally(battle, 'home', 'west') && setRally(battle, 'west', 'shrine') && setRally(battle, 'shrine', 'tower')).toBe(true);
  expect(setRally(battle, 'tower', 'home')).toBe(false);
  advance(battle, 2.98);
  expect(battle.armies).toHaveLength(0);
  advance(battle, .02);
  expect(battle.armies.map(({ from, to, troops }) => [from, to, troops]).sort()).toEqual([
    ['home', 'west', 6], ['shrine', 'tower', 6], ['west', 'shrine', 6],
  ]);
  advance(battle, 4);
  expect(battle.counts.player.rallyTroops).toBeGreaterThan(18);
  Object.assign(tower, { owner: 'enemy', troops: .5 });
  advance(battle, RTS_STEP);
  expect(shrine.rallyTo).toBeNull();
  expect(battle.orders.some((order) => order.rally && order.from === 'shrine')).toBe(false);
});

function match(player: RtsSideBuild, enemy = defaultRtsBuild('fire', null, player.daoTier, true), mapId: RtsMapId = 'vermilion_steppe') {
  return quiet(createSectRts(mapId, player.root, undefined, 0, player.trait, {
    mode: 'conquest', builds: { player, enemy }, cooldownScale: 1, startingFaithBonus: 0, startingHqBonus: 0,
    faithIncomeBonus: 0, features: { ...daoAuthorities(player.daoTier), allowFfa: false },
  }));
}

it('守山前塔开局补足驻军，敌方过开局才按道阶恢复决策速度', () => {
  const battle = createSectRts('ember_valley', 'wood', 'rusher', 0, null, {
    mode: 'defense', builds: { player: defaultRtsBuild('wood', null, 2), enemy: defaultRtsBuild('fire', null, 2) },
    cooldownScale: 1, startingFaithBonus: 0, startingHqBonus: 0, faithIncomeBonus: 0,
    features: { allowReforge: true, allowRally: false, allowFfa: false },
  });
  const front = battle.nodes[rtsMap('ember_valley').defenseTower];
  expect(front).toMatchObject({ owner: 'player', kind: 'tower', troops: 24 });
  expect(battle.nextDecision).toBe(RTS_AI_OPENING.interval);
  advance(battle, 30.6);
  expect(battle.nextDecision).toBeCloseTo(30.6 + RTS_AI_INTERVALS[1]);
});

it('沿己方通路驰援守山前塔能赶在双路合围夺点前抵达', () => {
  const battle = quiet(createSectRts('ember_valley', 'wood', 'rusher', 0, null, {
    mode: 'defense', builds: { player: defaultRtsBuild('wood', null, 2), enemy: defaultRtsBuild('fire', null, 2) },
    cooldownScale: 1, startingFaithBonus: 0, startingHqBonus: 0, faithIncomeBonus: 0,
    features: { allowReforge: true, allowRally: false, allowFfa: false },
  }));
  Object.assign(battle.nodes['21'], { owner: 'player', troops: 20 });
  Object.assign(battle.nodes['23'], { owner: 'enemy', troops: 18 });
  Object.assign(battle.nodes['14'], { owner: 'enemy', troops: 12 });
  Object.assign(battle.nodes['26'], { owner: 'enemy', kind: 'forge' });
  const front = battle.nodes[rtsMap('ember_valley').defenseTower];
  expect(dispatchTroops(battle, '23', front.id, 1, 'enemy')).toBe(true);
  advance(battle, .6);
  expect(dispatchTroops(battle, '14', front.id, 1, 'enemy')).toBe(true);
  advance(battle, .6);
  expect(dispatchTroops(battle, '21', front.id, .75)).toBe(true);
  advance(battle, 12);
  expect(front.owner).toBe('player');
  expect(front.lastCaptureTime).toBe(-Infinity);
});

it.each([1, 2, 3, 4, 5, 6, 7])('宗道 %s 阶敌我使用同一权柄与施令门槛', (tier) => {
  const build = defaultRtsBuild('fire', null, tier, true);
  const battle = match(build, build);
  expect(battle.decisionInterval).toBe(RTS_AI_INTERVALS[tier - 1]);
  for (const [side, hq, front] of [['player', 'home', '21'], ['enemy', 'enemy', '25']] as const) {
    const node = battle.nodes[hq];
    const caster = battle.sides[side];
    expect(caster.modifiers.authorities).toEqual({
      allowReforge: tier >= 2, allowIntel: tier >= 2, allowRally: tier >= 3, allowDoctrine: tier >= 3,
      allowSectSeal: tier >= 4, allowDeputy: tier >= 5, allowHolyBuild: tier >= 6, allowSovereign: tier >= 7,
    });
    expect(node.shieldUntil).toBe(tier === 7 ? 10 : 0);
    caster.sectQi = 100;
    expect(sectSealReady(battle, side)).toBe(tier >= 4);
    expect(useSovereignCommand(battle, side)).toBe(tier === 7);
    expect(useSovereignCommand(battle, side)).toBe(false);
    expect(setRally(battle, hq, front, side)).toBe(tier >= 3);
    node.level = 3;
    node.troops = 50;
    expect(ascendHolyBuilding(battle, hq, side)).toBe(tier >= 6);
    battle.nodes[front].troops = 15;
    expect(reforgeNode(battle, front, 'forge', side)).toBe(false); // the gate never bypasses the troop price
    battle.nodes[front].troops = 35;
    expect(reforgeNode(battle, front, 'forge', side)).toBe(tier >= 2);
  }
});

it('圣筑吟唱占用名额、双座上限及圣筑参数实战生效', () => {
  const battle = match(defaultRtsBuild('metal', null, 6));
  const camp = battle.nodes.home;
  const tower = battle.nodes['42'];
  const forge = battle.nodes['14'];
  Object.assign(camp, { level: 3, troops: 70 });
  Object.assign(tower, { owner: 'player', level: 2, troops: 50 });
  Object.assign(forge, { owner: 'player', troops: 40 });
  expect(ascendHolyBuilding(battle, camp.id)).toBe(true);
  expect(ascendHolyBuilding(battle, tower.id)).toBe(true);
  expect(ascendHolyBuilding(battle, forge.id)).toBe(false);
  advance(battle, 1.48);
  expect([camp.holy, tower.holy]).toEqual([null, null]);
  advance(battle, .02);
  expect(nodeCapacity(battle, camp)).toBe(RTS_HOLY_BUILDINGS.imperial_camp.capacity);
  expect(activeTowerRange(battle, tower)).toBe(30);
  expect(battle.counts.player.holyBuiltCount).toBe(2);
  tower.owner = 'enemy';
  expect(ascendHolyBuilding(battle, forge.id)).toBe(true);
  advance(battle, 1.5);
  expect(forgeCount(battle, 'player')).toBe(1.5);
});

it('七阶传送立刻落地且低阶传送避塔但保留耗时', () => {
  for (const tier of [6, 7]) {
    const battle = match(defaultRtsBuild('fire', null, tier), defaultRtsBuild('earth', null, 6), 'nine_horizons');
    Object.assign(battle.nodes.portal, { owner: 'player', troops: 6 });
    Object.assign(battle.nodes.enemy, { troops: .1 });
    expect(dispatchTroops(battle, 'portal', 'enemy', 1)).toBe(true);
    expect(battle.nodes.enemy.owner).toBe(tier === 7 ? 'player' : 'enemy');
    if (tier === 6) {
      advance(battle, 1.5);
      expect(battle.armies[0]).toMatchObject({ portal: true, troops: 6 });
      advance(battle, .16);
      expect(battle.nodes.enemy.owner).toBe('player');
    }
  }
});

it('五枚宗印各自改变战局，宗气与香火独立', () => {
  for (const root of ['fire', 'earth', 'metal', 'water', 'wood'] as const) {
    const battle = match(defaultRtsBuild(root, null, 4, true));
    const { home, enemy } = battle.nodes;
    const caster = battle.sides.player;
    caster.sectQi = 99;
    expect(castSectSeal(battle, enemy.id)).toBe(false);
    advance(battle, 1);
    expect(sectSealReady(battle)).toBe(true);
    const faith = caster.faith;
    const opponent = battle.sides.enemy.faith;
    switch (RTS_ROOT_DOCTRINE[root]) {
      case 'blitz':
        expect(reforgeNode(battle, enemy.id, 'forge', 'enemy')).toBe(true);
        expect(castSectSeal(battle, enemy.id)).toBe(true);
        expect(enemy.reforge).toBeNull();
        expect(caster.warBanner?.until).toBe(battle.time + 6);
        break;
      case 'fortress': {
        const adjacent = battle.nodes['21'];
        const before = adjacent.troops;
        expect(castSectSeal(battle, home.id)).toBe(true);
        expect(adjacent.shieldUntil).toBe(battle.time + 4.5);
        expect(adjacent.troops).toBeCloseTo(before + 6);
        break;
      }
      case 'flank':
        battle.nodes['10'].owner = 'player';
        expect(castSectSeal(battle, enemy.id)).toBe(true);
        expect(battle.armies).toHaveLength(3);
        expect(battle.armies.every((wave) => wave.troops === 6 && wave.travel === battle.armies[0].travel)).toBe(true);
        advance(battle, battle.armies[0].travel + 1);
        expect(battle.counts.player.flankCount).toBeGreaterThan(0);
        break;
      case 'arcane':
        expect(castSectSeal(battle, enemy.id)).toBe(true);
        expect(caster.faith).toBeCloseTo(faith + 30);
        expect(battle.sides.enemy.faith).toBeCloseTo(opponent - 30);
        expect(enemy.frozenUntil).toBe(battle.time + 3.5);
        break;
      case 'bloom':
        home.troops = 10;
        battle.losses.push({ at: battle.time - 7.5, troops: 20, side: 'player' }, { at: battle.time, troops: 40, side: 'enemy' });
        expect(castSectSeal(battle)).toBe(true);
        expect(home.sealGrowthUntil).toBe(battle.time + 5);
        expect(home.troops).toBeCloseTo(15);
        break;
    }
    if (root !== 'metal') expect(caster.sectQi).toBe(0);
    if (root !== 'water' && root !== 'metal') expect(caster.faith).toBe(faith);
    expect(battle.counts.player.sectSealCast).toBe(1);
  }
});

it('三阶授业既有半效回退，赐宝和军需分别进入对应机制', () => {
  const full = defaultRtsBuild('water', null, 4, true);
  const fullBattle = match({ ...full, relicEffect: { archetype: 'poison', rarity: 'epic' }, supplyEffect: { kind: 'curio', id: 'incense_tablet' } });
  const halfBattle = match({ ...full, doctrineFull: false });
  expect(fullBattle.sides.player.sectQi).toBe(40);
  expect(skillCooldown(fullBattle, 'minor')).toBeCloseTo(10.8);
  for (const battle of [fullBattle, halfBattle]) {
    battle.sides.player.faith = 45;
    expect(castCommanderSkill(battle, 'minor', 'enemy')).toBe(true);
  }
  expect(fullBattle.nodes.enemy.blightedUntil).toBeCloseTo(4.5);
  expect(halfBattle.nodes.enemy.blightedUntil).toBeCloseTo(2.25);
  const guard = match({ ...full, supplyEffect: { kind: 'pill', id: 'battle_life' } });
  guard.nodes['21'].owner = 'enemy';
  arrival(guard, '21', 'home', 'enemy');
  advance(guard, .02);
  expect(guard.nodes.home.shieldUntil).toBeCloseTo(3.02);
  const logistics = match({ ...full, relicEffect: { archetype: 'thunder', rarity: 'mythic' },
    supplyEffect: { kind: 'curio', id: 'sect_compass' } }, undefined, 'nine_horizons');
  logistics.nodes.portal.owner = 'player';
  expect(dispatchTroops(logistics, 'portal', 'enemy', .5)).toBe(true);
  expect(logistics.armies[0].travel).toBeCloseTo(1.65 / 1.25);
});

const drillSolution = {
  drill_flank: (battle: RtsBattle, useMechanism: boolean) => {
    expect(dispatchTroops(battle, 'left', 'goal', 1)).toBe(true);
    if (useMechanism) expect(dispatchTroops(battle, 'right', 'goal', 1)).toBe(true);
  },
  drill_forge: (battle: RtsBattle, useMechanism: boolean) => {
    if (useMechanism) {
      expect(reforgeNode(battle, 'smith', 'forge')).toBe(true);
      expect(reforgeNode(battle, 'kiln', 'forge')).toBe(true);
    }
    expect(upgradeNode(battle, 'home')).toBe(true);
    advance(battle, 20);
    expect(dispatchTroops(battle, 'home', 'goal', 1)).toBe(true);
  },
  drill_recapture: (battle: RtsBattle, useMechanism: boolean) => {
    if (!useMechanism) advance(battle, 3);
    expect(dispatchTroops(battle, 'home', 'goal', 1)).toBe(true);
  },
  drill_lament: (battle: RtsBattle, useMechanism: boolean) => {
    expect(dispatchTroops(battle, 'home', 'goal', .5)).toBe(true);
    advance(battle, 2.4);
    expect(castCommanderSkill(battle, 'minor', 'goal')).toBe(true);
    advance(battle, 1);
    if (useMechanism) expect(castCommanderSkill(battle, 'major')).toBe(true);
    advance(battle, 4);
    if (!battle.result) expect(dispatchTroops(battle, 'home', 'goal', 1)).toBe(true);
  },
  drill_rush_punish: (battle: RtsBattle, useMechanism: boolean) => {
    expect(dispatchTroops(battle, 'home', 'goal', 1)).toBe(true);
    expect(dispatchTroops(battle, 'wing', 'goal', 1)).toBe(true);
    if (useMechanism) expect(castCommanderSkill(battle, 'minor', 'goal')).toBe(true);
  },
};

it.each(RTS_DRILLS.map((drill) => [drill.name, drill] as const))('%s 用正式指令限时可解，省略教学机制不能过关', (_name, drill) => {
  for (const mechanism of [true, false]) {
    const battle = createSectRts(drill.mapId, drill.root);
    drillSolution[drill.mapId](battle, mechanism);
    advance(battle, battle.duration);
    const outcome = sectRtsOutcome(battle)!;
    expect(outcome.won).toBe(mechanism);
    if (mechanism) {
      expect(outcome.clearSec).toBeLessThan(battle.duration);
      expect(outcome.telemetry.clearSec).toBe(outcome.clearSec);
    }
  }
});

it('快攻在多个道阶与开局变体压住仅升木营的策略', () => {
  const results = [];
  for (const mapId of ['chixiao_1', 'vermilion_steppe'] as const) {
    for (const tier of [2, 3, 4]) {
      const battle = createSectRts(mapId, 'wood', 'rusher', 0, null, undefined, { player: 3, enemy: tier });
      upgradeNode(battle, 'home');
      for (let second = 0; second < battle.duration && !battle.result; second++) {
        upgradeNode(battle, 'home');
        advance(battle, 1);
      }
      results.push(battle.result);
      if (mapId === 'chixiao_1') expect(battle.counts.player.earlyCampUpgradesPunished).toBeGreaterThan(0);
    }
  }
  expect(results.filter((result) => result === 'player')).toHaveLength(0);
});

it('五宗主场真实走出快攻、转塔、合围、蚀脉与援兵，同时高阶 AI 会自建圣筑', () => {
  const campaigns = ['chixiao_1', 'houtu_2', 'qinglan_2', 'guichao_2', 'yaowang_2'] as const;
  const battles = campaigns.map((id) => {
    const battle = createSectRts(id, 'wood', undefined, 0, null, undefined, { player: 3, enemy: 4 });
    for (let second = 0; second < 90 && !battle.result; second++) {
      upgradeNode(battle, 'home');
      advance(battle, 1);
    }
    return battle;
  });
  const [blitz, fortress, flank, arcane, bloom] = battles.map((battle) => battle.counts.enemy);
  expect(blitz.greedCaptures).toBeGreaterThan(0);
  expect(fortress.reforges).toBeGreaterThan(0);
  expect(fortress.sectSealCast).toBeGreaterThan(0);
  expect(flank.flankCount).toBeGreaterThan(0);
  expect(arcane.blights).toBeGreaterThan(0);
  expect(arcane.sectSealCast).toBeGreaterThan(0);
  expect(bloom.rallyTroops).toBeGreaterThan(0);
  expect(bloom.sectSealCast).toBeGreaterThan(0);

  const holy = createSectRts('houtu_2', 'earth', undefined, 0, null, undefined, { player: 6, enemy: 6 });
  const tower = Object.values(holy.nodes).find((node) => node.owner === 'enemy' && node.kind === 'tower')!;
  Object.assign(tower, { level: 2, troops: 48 });
  advance(holy, 4);
  expect(tower.holy).toBe('slayer_tower');
  expect(holy.counts.enemy.holyBuiltCount).toBeGreaterThan(0);
});

it('潮桥预警、断桥禁发，已出波次只在浪区减速并可续行', () => {
  const battle = sandbox('eastern_tide', 'earth');
  const from = battle.nodes['12'];
  const to = battle.nodes['14'];
  from.owner = 'player';
  from.troops = 6;
  battle.time = 16.05;
  expect(tideBridgeState(battle, 'bridge_1')).toBe('open');
  battle.time = 17;
  expect(tideBridgeState(battle, 'bridge_1')).toBe('warning');
  expect(marchRoute(battle, from.id, to.id, 'player', true)?.tideIds).not.toContain('bridge_1');
  battle.time = 20.95;
  expect(dispatchTroops(battle, from.id, to.id, 1)).toBe(true);
  advance(battle, 1.04);
  const wave = battle.armies[0];
  expect(armyPosition(wave).x).toBeCloseTo(12.5 + 2 * 25 + 1.04 * RTS_MARCH.speed, 0);
  advance(battle, .02);
  expect(tideBridgeState(battle, 'bridge_1')).toBe('closed');
  expect(marchRoute(battle, from.id, to.id)?.tideIds).not.toContain('bridge_1');
  const old = wave.progress;
  advance(battle, .02);
  expect(wave.progress - old).toBeCloseTo(.02 * .65 / wave.travel);
  advance(battle, 4);
  expect(battle.armies.some((entry) => entry.id === wave.id)).toBe(false);
  battle.time = 32;
  expect(tideBridgeState(battle, 'bridge_1')).toBe('open');
});

it('灵泉喷涌留下八秒抢占窗口，妖巢劫掠最高兵力方而不夺点，天雷打最高驻军', () => {
  const surge = sandbox('vermilion_steppe', 'earth');
  surge.time = 30;
  advance(surge, .02);
  expect(surge.alerts.some(({ id, kind }) => id === 'spring' && kind === 'surge')).toBe(true);
  surge.time = 35.98;
  advance(surge, .02);
  expect(surge.activeSurges.spring).toBe(44);
  Object.assign(surge.nodes.spring, { troops: .1 });
  surge.sides.player.faith = 0;
  arrival(surge, '21', 'spring');
  advance(surge, .02);
  expect(surge.nodes.spring.owner).toBe('player');
  expect(surge.nodes.spring.troops).toBeGreaterThan(18);
  expect(surge.sides.player.faith).toBeGreaterThanOrEqual(25);
  expect(surge.activeSurges.spring).toBeUndefined();

  const nest = sandbox('nether_crossroads', 'metal');
  Object.assign(nest.nodes.home, { troops: 65, level: 3 });
  nest.time = 41.98;
  advance(nest, .02);
  const marauders = nest.armies.filter((army) => army.demon);
  expect(marauders).toHaveLength(1);
  expect(marauders[0]).toMatchObject({ side: 'player', troops: 12, to: 'home' });
  const prior = nest.nodes.home.troops;
  marauders[0].progress = 1;
  advance(nest, .02);
  expect(nest.nodes.home.owner).toBe('player');
  expect(nest.nodes.home.troops).toBeLessThan(prior);

  const ridge = sandbox('thunder_ridge', 'earth');
  const target = ridge.nodes.enemy;
  target.troops = 55;
  ridge.time = 27.98;
  advance(ridge, .02);
  expect(target.troops).toBeCloseTo(55 * .82 + .55 * .02);
  expect(ridge.effects.some((effect) => effect.type === 'inscription' && effect.text === '劫雷劈落' && effect.node === target.id)).toBe(true);
});

it('赤霞矿谷宗二可用分线抢炉与护营击败宗三快攻', () => {
  const battle = createSectRts('ember_valley', 'earth', undefined, 0, null, undefined, { player: 2, enemy: 3 });
  const orders = [
    [0, 'home', '10', .5], [.8, 'home', '21'], [7.2, 'home', 'enemy'], [7.2, '10', 'enemy'],
    [9.6, '21', '26'], [9.6, 'home', '26'], [10.4, '10', '35', .5], [13.6, '10', '06', .5],
    [15.2, '10', '46'], [17.6, '10'], [20.8, '21', '35'], [20.8, 'home', '35'],
    [25.6, 'enemy', '06'], [29.6, '26', '04', .5], [30.4, 'enemy', '35'],
  ] as const;
  for (const [at, from, to, ratio = .75] of orders) {
    advance(battle, at - battle.time);
    if (to === undefined) expect(castCommanderSkill(battle, 'major', from)).toBe(true);
    else expect(dispatchTroops(battle, from, to, ratio), `第 ${at} 秒 ${from}→${to}`).toBe(true);
  }
  advance(battle, battle.duration - battle.time);
  expect(sectRtsOutcome(battle)).toMatchObject({ won: true, telemetry: { daoGap: 1, skillsCast: 1 } });
  expect(battle.counts.player.flankCount).toBeGreaterThan(0);
  expect(battle.counts.player.maxForges).toBeGreaterThan(0);
});
