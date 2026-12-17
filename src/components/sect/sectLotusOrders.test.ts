import { describe, expect, it } from 'vitest';
import { RTS_MAP_IDS } from '../../data/sectRts';
import {
  ascendHolyBuilding, conversionCost, createSectRts, dispatchTroops, holyCost, reforgeNode,
  setRally, upgradeCost, upgradeNode,
} from '../../engine/sectRtsEngine';
import { choosePetal, lotusPetals, radialPositions, releaseSweep, sweepSources } from './sectLotusOrders';
import { boardPoint, dioramaBoard } from './sectRtsDiorama';
import { clearOrderPoint } from './sectRtsOrders';

const launch = (tier = 7) => createSectRts('vermilion_steppe', 'earth', 'rusher', 0, null, undefined, { player: tier, enemy: 1 });
const crew = () => {
  const battle = launch();
  // A third captured hill: the road from 12 to the central shrine is live.
  battle.nodes['12'].owner = 'player';
  battle.nodes['12'].troops = 36;
  return battle;
};

describe.each([[390, 844], [1280, 800]])('夺脉手势 %d×%d', (width, height) => {
  it('沿途二峰、三峰出令，不因折返、抬指补点或节点枚举顺序重发', () => {
    for (const way of [['home', '21'], ['home', '21', '12']]) {
      const actual = crew();
      const expected = crew();
      const board = dioramaBoard(width, height, actual.mapId);
      const nodes = Object.values(actual.nodes).reverse();
      const at = (id: string) => boardPoint(board, actual.nodes[id]);
      const sources = new Set([way[0]]);
      const trail = [...way, way[1], 'spring'];
      for (let i = 1; i < trail.length; i++) {
        for (const hit of sweepSources(board, nodes, at(trail[i - 1]), at(trail[i]), sources)) sources.add(hit);
      }
      expect([...sources]).toEqual(way);
      expect(releaseSweep(actual, sources, 'spring', .75)).toEqual(way);
      for (const id of way) expect(dispatchTroops(expected, id, 'spring', .75)).toBe(true);
      expect(releaseSweep(actual, sources, 'spring', .75)).toEqual([]);
      expect(JSON.stringify(actual)).toBe(JSON.stringify(expected));
    }
  });

  it('疾划两峰间只有一次采样，接触仍按手指方向排列', () => {
    const actual = crew();
    const board = dioramaBoard(width, height, actual.mapId);
    const first = boardPoint(board, actual.nodes['12']);
    const last = boardPoint(board, actual.nodes['21']);
    const nodes = Object.values(actual.nodes);
    expect(sweepSources(board, nodes, first, last, new Set())).toEqual(['12', '21']);
    expect(sweepSources(board, nodes, last, first, new Set())).toEqual(['21', '12']);
  });

  it('全图四瓣在可点区内，不盖峰心、印与印互不争抢', () => {
    let leastClearance = Infinity;
    let leastGap = Infinity;
    for (const map of RTS_MAP_IDS) {
      const board = dioramaBoard(width, height, map);
      const nodes = Object.values(createSectRts(map, 'wood').nodes);
      for (const node of nodes) {
        const center = boardPoint(board, node);
        expect(clearOrderPoint(board, center), map).toBe(true);
        const petals = radialPositions(board, node, nodes, 4);
        expect(petals).toHaveLength(4);
        for (const { x, y } of petals) {
          leastClearance = Math.min(leastClearance, x, width - x, y, height - y, Math.hypot(x - center.x, y - center.y));
        }
        for (const a of petals) for (const b of petals) {
          if (a !== b) leastGap = Math.min(leastGap, Math.hypot(a.x - b.x, a.y - b.y));
        }
      }
    }
    expect(leastClearance).toBeGreaterThanOrEqual(25);
    expect(leastGap).toBeGreaterThanOrEqual(50);
  });
});

describe('就地莲令', () => {
  it('齐援前峰，已经易主的来源和目标本身不发兵', () => {
    const battle = crew();
    battle.nodes['12'].owner = 'enemy';
    expect(releaseSweep(battle, new Set(['home', '12', '21']), '21', .5)).toEqual(['home']);
    expect(battle.nodes['12'].troops).toBe(36);
  });

  it('撤回、点错、兵力不足、峰主变更均不写账，升阶精确复用本局真成本', () => {
    const battle = launch();
    const expected = launch();
    const { home } = battle.nodes;
    expect(choosePetal(battle, home, 'reforge')).toBe('forge');
    expect(choosePetal(battle, home, 'back', true)).toBe('main');
    expect(choosePetal(battle, home, 'tower')).toBe('refused');
    expect(choosePetal(battle, battle.nodes.enemy, 'upgrade')).toBe('refused');
    expect(JSON.stringify(battle)).toBe(JSON.stringify(expected));
    const cost = upgradeCost(battle, home)!;
    home.troops = cost - 1;
    expect(lotusPetals(battle, home)).toContainEqual(expect.objectContaining({ id: 'upgrade', cost, disabled: true }));
    expect(choosePetal(battle, home, 'upgrade')).toBe('refused');
    home.troops = expected.nodes.home.troops = cost;
    expect(choosePetal(battle, home, 'upgrade')).toBe('issued');
    expect(upgradeNode(expected, 'home')).toBe(true);
    expect(JSON.stringify(battle)).toBe(JSON.stringify(expected));
  });

  it.each(['tower', 'forge'] as const)('改建 %s 与原引擎同态，施工中不重复扣兵', kind => {
    const battle = launch();
    const expected = launch();
    const { home } = battle.nodes;
    home.troops = expected.nodes.home.troops = 80;
    const offers = lotusPetals(battle, home, true);
    expect(offers.map(p => p.id)).toEqual(['tower', 'forge', 'back']);
    expect(offers.find(p => p.id === kind)?.cost).toBe(conversionCost(battle, home, kind));
    expect(choosePetal(battle, home, kind, true)).toBe('issued');
    expect(choosePetal(battle, home, kind, true)).toBe('refused');
    expect(reforgeNode(expected, home.id, kind)).toBe(true);
    expect(JSON.stringify(battle)).toBe(JSON.stringify(expected));
  });

  it('升圣与停援须遵从宗道权柄、现有建筑阶数、存量和集结防环', () => {
    const novice = launch(1);
    expect(lotusPetals(novice, novice.nodes.home).map(p => p.id)).toEqual(['upgrade']);
    const battle = launch();
    const expected = launch();
    const { home } = battle.nodes;
    expect(choosePetal(battle, home, 'rally')).toBe('target');
    for (const b of [battle, expected]) {
      expect(setRally(b, 'home', '21')).toBe(true);
      expect(setRally(b, '21', 'home')).toBe(false);
    }
    expect(choosePetal(battle, home, 'rally')).toBe('issued');
    expect(setRally(expected, 'home', null)).toBe(true);
    home.level = expected.nodes.home.level = 3;
    const cost = holyCost(battle);
    home.troops = cost - 1;
    expect(choosePetal(battle, home, 'holy')).toBe('refused');
    home.troops = expected.nodes.home.troops = cost;
    expect(lotusPetals(battle, home)).toContainEqual(expect.objectContaining({ id: 'holy', cost, disabled: false }));
    expect(choosePetal(battle, home, 'holy')).toBe('issued');
    expect(ascendHolyBuilding(expected, 'home')).toBe(true);
    expect(JSON.stringify(battle)).toBe(JSON.stringify(expected));
  });
});
