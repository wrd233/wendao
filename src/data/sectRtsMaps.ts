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

const regular = (spec: Omit<MapBlueprint, 'duration'>, duration = 210) => defineRtsMap({ ...spec, duration });
const zone = rtsZone;
export const REGULAR_RTS_MAPS = {
  jade_spring: regular({ ai: 'rusher', water: true,
    rows: ['. . c . . s . .', 'c . s:shrine . . t:tower . c', 'c+!:home c:west . . . c . c-!:enemy', '. c . . . s:ford c .', 'c . t . . c:east . .'],
    crosses: ['02-shrine-west-31-40-42', 'tower-25-ford-east', '05-17-enemy-36-ford', 'home-shrine', 'tower-05', 'west-shrine'],
    bridges: ['shrine-tower', 'west-25', '31-ford'] }),
  ember_valley: regular({ ai: 'rusher',
    rows: ['. c . . f . c .', 'c . t . f . . .', 'c+!:home c . f . . c c-!:enemy', '. c . p . c . .', 'c . . c . . s .'],
    crosses: ['01-12-21-31-40', '04-14-23-33-43', '06-enemy-35-46', '10-home', '14-26', '12-23'],
    zones: [zone('fire_vein', 100, 55, 61, 43)] }),
  bamboo_glen: regular({ ai: 'attrition', water: true,
    rows: ['. c . s . c . .', 'c . t . . f . c', 'c+!:home . c . f/23 . c c-!:enemy', '. c . c . t . .', 'c . c . . . s .'],
    crosses: ['01-12-22-31-40', '03-12', '05-15-24-33-42', '10-home', '17-enemy-35-46', '22-24', '15-26'],
    bridges: ['12-22', '24-33', '15-26', '31-40', '35-46'], zones: [zone('fertile_soil', 110, 72, 55, 41)] }),
  misty_ford: regular({ ai: 'flanker', water: true,
    rows: ['c . s . . c . .', '. s . p . . s c', 'c+!:home c . . c . . c-!:enemy', '. . c . . p c .', '. c . s . c . .'],
    crosses: ['00-11-home-32-41', '02-13', '05-16-24-35-45', '17-enemy-36', '32-43'],
    bridges: ['11-13', '21-24', '32-35'], zones: [zone('frost_mist', 125, 63, 69, 49)] }),
  dragon_crown: regular({ ai: 'turtle',
    rows: ['c . t . . c . c', '. c:bank . p:pass . t:tower f:east .', 'c+!:home . c . . p . c-!:enemy', '. s . t . c . c', 'c . t . . s . c'],
    crosses: ['00-bank-home-31-40', '02-bank', '22-31-42', 'pass-33', 'tower-05-07-enemy-37-47', 'east-25-35-45', '25-enemy'],
    bridges: ['pass-tower', '22-25', '33-35'] }),
  eastern_tide: regular({ ai: 'flanker', water: true, tides: true,
    rows: ['. s . c . f . c', 'c . t . c . s .', 'c+!:home . f . c:center . c c-!:enemy', '. c . p . t . c', 'c . s . c . c .'],
    crosses: ['01-12-22-31-40', '03-14-center-33-44', '05-16-26-35-46', '07-enemy-37', '10-home', '31-42'],
    bridges: ['12-14', '22-center', '33-35'] }),
  western_gold: regular({ ai: 'breaker',
    rows: ['c . . f . s . c', '. t c . f . c .', 'c+!:home . f . f . p c-!:enemy', '. c . c . c . c', 'c . . s . . t .'],
    crosses: ['00-11-home-31-40', '03-12-22-33-43', '05-14-24-35-46', '07-16-enemy-37', '14-26', '03-24', '24-33'],
    zones: [zone('metal_vein', 98, 62, 57, 52)] }),
  vermilion_steppe: regular({ ai: 'rusher', surges: ['spring'],
    rows: ['. c . s . c . .', 'c . c . f . c- .', 'c+!:home c+ . s:spring . c- . c-!:enemy', '. c . f . c . .', 'c . t . . c . c'],
    crosses: ['01-12-21-31-40', '03-14-spring-33-42', '05-16-25-35-45', '10-home', 'spring-25', '16-enemy-47', '12-spring'] }),
  cloud_seat: regular({ ai: 'flanker',
    rows: ['c . s . c s . c', '. c . s . c . c', 'c+!:home . c . p . s c-!:enemy', '. s . c . s . c', 'c . t . c s f .'],
    crosses: ['00-11-home-31-40', '02-13-22-33-42', '04-15-24-35-44', '05-17-enemy-37-46', '07-17', '26-35', '13-24'],
    bridges: ['13-15', '22-24', '33-35'], zones: [zone('frost_mist', 112, 61, 72, 54)] }, 240),
  thunder_ridge: regular({ ai: 'turtle',
    rows: ['c+!:home c c . f . c .', '. c . t- . c . s', 'c . p . p-2!:enemy t- t- c', '. c . t- . f . c', 'c+!:south . s . c c c .'],
    crosses: ['home-11-20-31-south', '02-13-22-33-42', '04-15-enemy-35-44', '06-17-27-37-46', '13-enemy-33', '25-37'],
    bridges: ['11-13', '22-enemy', '31-33'], zones: [zone('thunder_ridge', 107, 63, 68, 37)] }, 240),
  nine_horizons: regular({ ai: 'flanker',
    rows: ['c . t:westTower . c . o:farPortal c', 'c p:pass c . o:northPortal . c-!:north .', 'c+!:home c:west s:shrine . t:tower . f-:enemy .', '. o:portal . c . s p c:east', 'c . c . f . o:eastPortal c'],
    crosses: ['00-pass-west-portal-40', 'westTower-12-shrine-33-42', '04-northPortal-tower-35-44', 'farPortal-north-enemy-east-eastPortal', '07-north', 'portal-33', '35-eastPortal', 'pass-12'],
    bridges: ['12-northPortal', 'shrine-tower', '33-35'], portals: [['portal', 'enemy'], ['eastPortal', 'farPortal', true], ['farPortal', 'northPortal'], ['northPortal', 'eastPortal']] }, 240),
  emerald_abyss: regular({ ai: 'attrition', surges: ['spring', 'well'], nests: [{ id: 'abyss', x: 100, y: 74 }],
    rows: ['c . c . s:spring . c c', '. c . f s c . c', 'c+!:home . c . s:well . c- c-!:enemy', 'c . c . . c . c', '. c . t c c . c'],
    crosses: ['00-11-home-30-41', '02-13-22-32-43', 'spring-15-well-35-45', '06-17-enemy-37-47', '07-17', '13-well', '22-35'],
    zones: [zone('fertile_soil', 149, 67, 44, 52)] }, 240),
  broken_tide: regular({ ai: 'rusher', water: true, tides: true,
    rows: ['c+!:home c . s:westShrine . t . c-!:enemy', 'c:west . f:forge c f:eastForge . c:east .', 's . c . s:shrine . c s', '. c . p:pass . t . c', 'c c s . c*:shore c*!:rival t c'],
    crosses: ['home-west-20-31-40', 'westShrine-forge-22-pass-42', '05-eastForge-shrine-35-shore', 'enemy-east-26-37-47', '01-forge', '35-rival', 'pass-rival'],
    bridges: ['13-eastForge', '22-shrine', 'pass-35'] }, 240),
  sword_grave_rift: regular({ ai: 'breaker',
    rows: ['c c c . p . c c', '. t . f . f . c', 'c+!:home c . p . t-2:holyTower s- c-!:enemy', 'c . f . p . t c', '. c . t . f p c'],
    crosses: ['00-11-home-30-41', '02-13-21-32-43', '04-15-23-34-45', '06-17-enemy-37-47', '07-17', 'holyTower-36', '15-holyTower'],
    bridges: ['13-15', '23-holyTower', '32-34'], holy: { holyTower: 'slayer_tower' }, zones: [zone('metal_vein', 108, 64, 61, 49)] }, 240),
  nether_crossroads: regular({ ai: 'flanker', nests: [{ id: 'crossroads', x: 109, y: 76 }],
    rows: ['c+!:home c c o:a . c . c-!:enemy', 'c . f . o:b . c .', 'c c . p . s . c', 'c . o:d . c p f c', '. c . s c o:e c*!:rival c'],
    crosses: ['home-10-21-30-41', '01-12-23-d-43', 'a-b-25-34-e', '05-16-27-37-47', 'enemy-16', '36-rival', '23-34'],
    portals: [['a', 'b', true], ['d', 'e', true], ['b', 'd'], ['e', 'a']] }, 240),
  taixuan_apex: regular({ ai: 'breaker', water: true, tides: true, surges: ['spring', 'eastSpring'],
    rows: ['c o:a t . . t o:d c', 'c . c+ f f c- . c', 'c+3!:home c s:spring . . s:eastSpring c c-3!:enemy',
      'c p . o:b o:e . p c', 'c c . f f . c c'],
    crosses: ['00-10-home-30-40', '07-17-enemy-37-47', 'a-21-31-41', 'd-26-36-46',
      '02-12-spring-b-43', '05-15-eastSpring-e-44', '02-13-spring', '05-14-eastSpring', '12-21', '15-26'],
    bridges: ['13-14', 'spring-eastSpring', 'b-e'], portals: [['a', 'd', true], ['b', 'e', true]] }, 240),

} satisfies Record<string, RtsMap>;
