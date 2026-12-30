import type { RtsAi, RtsMap, RtsNodeSetup, RtsTerrainZone, RtsZoneKind } from './sectRts';

type MapBlueprint = {
  ai: RtsAi;
  rows: readonly string[];
  crosses: readonly string[];
  bridges?: readonly string[];
  tides?: boolean;
  zones?: readonly RtsTerrainZone[];
  surges?: readonly string[];
  nests?: readonly { id: string; x: number; y: number }[];
  portals?: RtsMap['portals'];
  names?: Readonly<Record<string, string>>;
  holy?: Readonly<Record<string, RtsNodeSetup['holy']>>;
  water?: boolean;
  duration: number;
};

const kinds = { c: 'camp', t: 'tower', f: 'forge', s: 'shrine', p: 'pass', o: 'portal' } as const;
const labels = { camp: '营', tower: '剑塔', forge: '剑炉', shrine: '神坛', pass: '关隘', portal: '传送阵' };
const positions = ['北麓', '北岸', '中脉', '南岸', '南麓'];
const directions = ['西', '西内', '西前', '中西', '中东', '东前', '东内', '东'];

export const rtsZone = (kind: RtsZoneKind, x: number, y: number, rx = 42, ry = 35): RtsTerrainZone =>
  ({ id: kind, kind, x, y, rx, ry });

// A row lists west-to-east sites. Crossings describe the links between rows.
export function defineRtsMap(spec: MapBlueprint): RtsMap {
  const nodes: RtsNodeSetup[] = [];
  const edges: [string, string][] = [];
  const connect = (a: string, b: string) => {
    if (!edges.some(([u, v]) => (a === u && b === v) || (a === v && b === u))) edges.push([a, b]);
  };
  for (const [row, line] of spec.rows.entries()) {
    let previous: string | undefined;
    for (const [column, token] of line.split(' ').entries()) {
      if (token === '.') continue;
      const [code, id = `${row}${column}`] = token.split(':');
      const owner = code.includes('+') ? 'player' : code.includes('-') ? 'enemy' : code.includes('*') ? 'rival' : undefined;
      const kind = kinds[code[0] as keyof typeof kinds];
      const hq = code.includes('!');
      const level = Number(code.match(/[123]/)?.[0] ?? 1);
      const troops = Number(code.match(/\/(\d+)/)?.[1] ?? (hq ? 32 : owner ? 19 : kind === 'forge' ? 14 : kind === 'pass' ? 14 : 8));
      const name = spec.names?.[id] ?? (hq ? owner === 'player' ? '我方祖庭' : owner === 'enemy' ? '敌宗祖庭' : '第三方祖庭'
        : positions[row] + directions[column] + labels[kind]);
      nodes.push({ id, name, kind, x: 12.5 + column * 25, y: 13 + row * 25, troops, owner, hq, level, holy: spec.holy?.[id] });
      if (previous) connect(previous, id);
      previous = id;
    }
  }
  for (const crossing of spec.crosses) {
    const chain = crossing.split('-');
    for (let i = 1; i < chain.length; i++) connect(chain[i - 1], chain[i]);
  }
  const waypoints: Record<string, { x: number; y: number }> = {};
  const bridges = (spec.bridges ?? []).map((pair, index) => {
    const [from, to] = pair.split('-');
    const a = nodes.find(({ id }) => id === from)!;
    const b = nodes.find(({ id }) => id === to)!;
    const at = `bridge_${index + 1}`;
    waypoints[at] = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const edge = edges.findIndex(([u, v]) => (from === u && to === v) || (from === v && to === u));
    if (edge < 0) throw new Error(`Missing bridge edge ${pair}`);
    edges.splice(edge, 1, [from, at], [at, to]);
    return { at, angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
  });
  const strokes = bridges.map(({ at, angle }) => {
    const { x, y } = waypoints[at];
    const radians = angle * Math.PI / 180;
    const dx = Math.sin(radians) * 19;
    const dy = Math.cos(radians) * 19;
    return [[x - dx, y + dy], [x, y], [x + dx, y - dy]] as const;
  });
  return {
    defaultAi: spec.ai, rivalAi: nodes.some(({ owner }) => owner === 'rival') ? 'flanker' : undefined,
    defenseTower: nodes.find(({ kind, owner }) => (kind === 'tower' || kind === 'pass') && !owner)?.id ??
      nodes.find(({ kind, owner }) => kind === 'camp' && !owner)!.id,
    defenseRival: [...nodes].reverse().find(({ kind, owner }) => kind === 'camp' && !owner)?.id,
    nodes, edges, waypoints, portals: spec.portals, duration: spec.duration,
    terrain: { bridges, ...(spec.water ? { rivers: strokes } : { cliffs: strokes }) },
    mutators: {
      tideBridges: spec.tides ? bridges.map(({ at }, index) => ({
        waypointId: at, openSec: 22, closedSec: 10, phaseOffset: 7 * index,
      })) : undefined,
      spiritSurges: spec.surges?.map((id) => ({ nodeIds: [id], intervalSec: 36, warnSec: 6, troops: 18, faith: 25 })),
      demonNests: spec.nests?.map((nest) => ({ ...nest, intervalSec: 42, troops: 12 })),
      zones: spec.zones,
    },
  };
}
