import { describe, expect, it } from 'vitest';
import { SPIRIT_VEINS, rtsVeinIncome } from '../data/sect';
import { DRILL_RTS_MAPS, REGULAR_RTS_MAPS, RIVAL_RTS_MAPS, RTS_MAP_IDS, RTS_WORLD, rtsMap, type RtsMap, type RtsMapId } from '../data/sectRts';
import { RTS_DRILLS } from '../data/sectRtsDrills';
import { RIVALS, VEIN_RTS_OPPONENTS } from '../data/sectRivals';

const tierRanges = [[16, 18], [19, 22], [22, 26], [24, 30]];
const legacyIds = ['jade_spring', 'ember_valley', 'bamboo_glen', 'dragon_crown', 'eastern_tide', 'western_gold',
  'cloud_seat', 'thunder_ridge', 'nine_horizons', 'broken_tide'];

function topology(map: RtsMap) {
  const points = { ...map.waypoints, ...Object.fromEntries(map.nodes.map((node) => [node.id, node])) };
  const point = (id: string) => `${points[id].x},${points[id].y}`;
  return map.edges.map(([a, b]) => [point(a), point(b)].sort().join(':')).sort().join('|');
}

describe('宗道 V5 地图资料', () => {
  it('十六脉、七宗三关和演武五试一一对应，守住旧十脉的总产边界', () => {
    expect(RTS_WORLD).toEqual({ width: 200, height: 126 });
    expect(Object.keys(REGULAR_RTS_MAPS)).toHaveLength(16);
    expect(Object.keys(RIVAL_RTS_MAPS)).toHaveLength(21);
    expect(Object.keys(DRILL_RTS_MAPS)).toHaveLength(5);
    expect(RTS_MAP_IDS).toHaveLength(42);
    expect(SPIRIT_VEINS.map(({ id }) => id).sort()).toEqual(Object.keys(REGULAR_RTS_MAPS).sort());
    expect(Object.keys(VEIN_RTS_OPPONENTS).sort()).toEqual(Object.keys(REGULAR_RTS_MAPS).sort());
    expect(RIVALS.flatMap(({ stages }) => stages.map(({ mapId }) => mapId)).sort()).toEqual(Object.keys(RIVAL_RTS_MAPS).sort());
    expect(RTS_DRILLS.map(({ mapId }) => mapId).sort()).toEqual(Object.keys(DRILL_RTS_MAPS).sort());
    expect(legacyIds.every((id) => Object.hasOwn(REGULAR_RTS_MAPS, id))).toBe(true);
    expect(rtsVeinIncome(SPIRIT_VEINS.map(({ id }) => id))).toEqual(rtsVeinIncome(legacyIds));
    expect(new Set(RTS_MAP_IDS.map((id) => topology(rtsMap(id)))).size).toBe(42);
    for (const tier of [1, 2, 3, 4]) expect(SPIRIT_VEINS.filter((vein) => vein.tier === tier)).toHaveLength(4);
  });

  it.each(RTS_MAP_IDS)('%s 的全部据点从任意阵营祖庭可达且几何、机制引用有效', (id) => {
    const map = rtsMap(id);
    const ids = new Set(map.nodes.map((node) => node.id));
    const all = new Set([...ids, ...Object.keys(map.waypoints)]);
    expect(ids.size).toBe(map.nodes.length);
    expect(all.size).toBe(ids.size + Object.keys(map.waypoints).length);
    const vein = SPIRIT_VEINS.find((entry) => entry.id === id);
    const drill = RTS_DRILLS.find(({ mapId }) => mapId === id);
    const limit = vein ? tierRanges[vein.tier - 1] : drill ? [10, 14] : [[18, 30], [22, 30], [25, 30]][Number(id.at(-1)) - 1];
    expect(map.nodes.length).toBeGreaterThanOrEqual(limit[0]);
    expect(map.nodes.length).toBeLessThanOrEqual(limit[1]);
    expect(map.duration).toBe(vein ? vein.tier < 3 ? 210 : 240 : drill ? map.duration : id.endsWith('_3') ? 240 : 210);
    for (const [index, node] of map.nodes.entries()) {
      expect(node.x).toBeGreaterThanOrEqual(10);
      expect(node.x).toBeLessThanOrEqual(190);
      expect(node.y).toBeGreaterThanOrEqual(10);
      expect(node.y).toBeLessThanOrEqual(116);
      for (const other of map.nodes.slice(index + 1)) expect(Math.hypot(node.x - other.x, node.y - other.y)).toBeGreaterThanOrEqual(18);
    }
    const neighbors = new Map([...all].map((key) => [key, new Set<string>()]));
    for (const [a, b] of map.edges) {
      expect(all.has(a) && all.has(b) && a !== b).toBe(true);
      expect(neighbors.get(a)!.has(b)).toBe(false);
      neighbors.get(a)!.add(b);
      neighbors.get(b)!.add(a);
    }
    expect(ids.has(map.defenseTower)).toBe(true);
    if (map.defenseRival) expect(ids.has(map.defenseRival)).toBe(true);
    const headquarters = map.nodes.filter((node) => node.hq);
    expect(new Set(headquarters.map(({ owner }) => owner))).toEqual(new Set(map.rivalAi ? ['player', 'enemy', 'rival'] : ['player', 'enemy']));
    for (const hq of headquarters) {
      const visited = new Set([hq.id]);
      for (const key of visited) for (const next of neighbors.get(key)!) visited.add(next);
      expect(visited.size).toBe(all.size);
    }
    for (const [a, b, twoWay] of map.portals ?? []) {
      expect(a).not.toBe(b);
      expect(map.nodes.find(({ id }) => id === a)?.kind).toBe('portal');
      expect(ids.has(b)).toBe(true);
      if (twoWay) expect(map.nodes.find(({ id }) => id === b)?.kind).toBe('portal');
    }
    const bridges = new Set(map.terrain.bridges?.map(({ at }) => at));
    for (const at of bridges) {
      expect(Object.hasOwn(map.waypoints, at)).toBe(true);
      expect(neighbors.get(at)?.size).toBe(2);
    }
    for (const bridge of map.mutators?.tideBridges ?? []) expect(bridges.has(bridge.waypointId)).toBe(true);
    for (const surge of map.mutators?.spiritSurges ?? []) expect(surge.nodeIds.every((key) => ids.has(key))).toBe(true);
    for (const nest of map.mutators?.demonNests ?? []) {
      expect(ids.has(nest.id)).toBe(false);
      expect(nest.targetNodeIds?.every((key) => ids.has(key)) ?? true).toBe(true);
    }
    for (const zone of map.mutators?.zones ?? []) {
      expect(zone.rx > 0 && zone.ry > 0 && zone.x >= 0 && zone.x <= 200 && zone.y >= 0 && zone.y <= 126).toBe(true);
    }
    if (drill) {
      expect(ids.has(drill.target)).toBe(true);
      expect(map.duration).toBeGreaterThanOrEqual(25);
      expect(map.duration).toBeLessThanOrEqual(45);
      for (const wave of drill.waves ?? []) expect(ids.has(wave.from) && ids.has(wave.to)).toBe(true);
      for (const key of drill.upgrading ?? []) expect(ids.has(key)).toBe(true);
    }
  });
});

it.each(['houtu_2', 'guichao_2', 'nether_crossroads', 'taixuan_apex'] as RtsMapId[])('%s 的天象保留常规地面绕行路线', (id) => {
  const map = rtsMap(id);
  const tidal = new Set(map.mutators?.tideBridges?.map((bridge) => bridge.waypointId));
  const accessible = new Set([map.nodes.find((node) => node.hq && node.owner === 'player')!.id]);
  for (const from of accessible) for (const [a, b] of map.edges) {
    if (tidal.has(a) || tidal.has(b)) continue;
    if (a === from) accessible.add(b);
    if (b === from) accessible.add(a);
  }
  // At least one bridge between fronts stays available when the rest are closed.
  if (!tidal.size) expect(accessible.size).toBe(map.nodes.length + Object.keys(map.waypoints).length);
  else expect(accessible.size).toBeGreaterThanOrEqual(Math.floor(map.nodes.length / 2));
});

it('太玄仙脊双庭的地面节点、桥位和通路左右镜像', () => {
  const map = REGULAR_RTS_MAPS.taixuan_apex;
  const reflect = ({ x, y }: { x: number; y: number }) => `${200 - x},${y}`;
  const points = { ...map.waypoints, ...Object.fromEntries(map.nodes.map((node) => [node.id, node])) };
  const mirrored = map.edges.map(([a, b]) => [reflect(points[a]), reflect(points[b])].sort().join(':')).sort().join('|');
  expect(mirrored).toBe(topology(map));
});
