import { HERB_MAP } from '../../data/herbs';
import { counterpart, STAR_SIGNS } from '../../data/starDao/omens';
import type { GameState } from '../../types/game';
import type { Omen, OmenId, StarSign } from './model';

/** Tenths of a second on the actual lives clock. Neither wall time nor lastSavedAt
 * can settle an observation. Round only when sampling, never per frame. */
const count = (n = 0) => Number.isFinite(n) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(n))) : 0;
export const tick = (s: GameState) => count((s.lives?.elapsed ?? 0) * 10 + 1e-6);
export const WATCH = 120;

export function observe(s: GameState) {
  let beds = 0, ripe = 0, leaves = 0, kept = 0;
  for (const row of s.caveGrid) for (const { buildingId, farm } of row) {
    if (buildingId !== 'herb_plot' || !farm?.herbId || !Object.hasOwn(HERB_MAP, farm.herbId)) continue;
    beds++;
    leaves += count(farm.progressSec);
    if (farm.keptSec !== undefined) kept++;
    else if (farm.progressSec >= HERB_MAP[farm.herbId].growthSec) ripe++;
  }
  const night = s.bazaar?.ghost;
  const inspected = Object.values(night?.deals ?? {}).filter(d => d?.inspected).length;
  const batch = s.alchemy.batch;
  return {
    tick: tick(s), dew: count(s.timeDew), beds, ripe, kept, leaves: count(leaves),
    rolls: count(s.idleClock?.farms), brew: count(s.alchemyBrewCount),
    flame: !batch ? 0 : batch.fireMode === 'gentle' ? 1 : batch.fireMode === 'fierce' ? 2 : 3,
    heat: count(batch?.elapsedSec), floor: count(s.bestTowerWave), bouts: count(s.towerInk?.bouts),
    sweeps: count(s.sweepSerial), inspected, grudges: count(night?.grudges?.length),
    night: night ? 1 : 0, points: count(s.unlockedMeridians.length),
    stars: count(s.litConstellations?.length), cores: count(s.starCoreSockets?.filter(Boolean).length),
    marks: count(s.unlockedTalents?.length),
  };
}
export type Sky = ReturnType<typeof observe>;
const fields: (keyof Sky)[] = [
  'tick', 'dew', 'beds', 'ripe', 'kept', 'leaves', 'rolls', 'brew', 'flame', 'heat', 'floor', 'bouts',
  'sweeps', 'inspected', 'grudges', 'night', 'points', 'stars', 'cores', 'marks',
];
export const natural = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
export function validSky(v: Sky) {
  return !!v && Object.keys(v).length === fields.length && fields.every(key => natural(v[key])) &&
    v.ripe + v.kept <= v.beds && v.beds <= 36 && v.flame <= 3 && v.night <= 1 &&
    (v.night || !v.inspected && !v.grudges);
}

const fires = ['无火', '文火', '武火', '魔火'];
const num = (n: number) => n < 10_000 ? String(n) : Math.floor(n / 10_000) + '万';

export function landmark(id: OmenId, sky: Sky): Omen {
  switch (id) {
    case 'well': return { id, title: '古井微纹',
      note: sky.dew ? '瓶中凝露' + num(sky.dew) + '滴，井心浮着碎光。' : '瓶里无露，井心却有碎光。' };
    case 'garden': return { id, title: sky.ripe ? '灵田垂穗' : sky.kept ? '留芳不落' : '药畦含露',
      note: sky.ripe ? sky.ripe + '畦已熟，叶尖还裹着水。' : sky.kept ? '留养' + sky.kept + '畦，香气压过野花。' :
        sky.beds + '畦新绿，露水未干。' };
    case 'kiln': return { id, title: sky.flame ? '丹火映青' : '冷炉余香',
      note: sky.flame ? fires[sky.flame] + '正温，瓦上隐约有青光。' :
        '当世已成' + num(sky.brew) + '炉，眼下火歇了。' };
    case 'tower': return { id, title: '塔檐铜羽',
      note: sky.floor ? '塔路至' + num(sky.floor) + '层，铜鸟向北。' : '塔路尚未打通，檐下有轻响。' };
    case 'ferry': return { id, title: '夜渡灯影',
      note: sky.grudges ? '夜渡留过' + num(sky.grudges) + '桩旧怨，水上灯斜。' :
        sky.inspected ? '这一集验过' + num(sky.inspected) + '件货，灯影未散。' : '有夜渡行迹，灯下尚未验货。' };
    case 'bell': return { id, title: '檐铃余音',
      note: '通了' + num(sky.points) + '处经脉，吐息间铃声极轻。' };
    case 'star': return { id, title: '星芒入水',
      note: sky.cores ? '嵌核' + num(sky.cores) + '枚，水底有重影。' :
        sky.stars ? '已亮' + sky.stars + '宿，井底星光不齐。' : '星宿未明，水上先见疏星。' };
  }
}

/** Four locations per watch. A player without a crop, a brew or a night
 * voyage never needs to manufacture one to enter the first play. */
export function skyIds(s: Sky, completed: number): OmenId[] {
  const places: OmenId[] = [];
  if (s.beds) places.push('garden');
  if (s.night) places.push('ferry');
  if (s.brew || s.flame) places.push('kiln');
  places.push('tower');
  const first = completed % places.length;
  const pair = places.length > 1 ? [places[first], places[(first + 1) % places.length]] : ['tower', 'bell'] as const;
  return ['well', ...pair, places.length === 1 || completed % 2 ? 'star' : 'bell'];
}

const measures: Record<OmenId, keyof Sky> = {
  well: 'dew', garden: 'beds', kiln: 'brew', tower: 'floor', ferry: 'inspected', bell: 'points', star: 'stars',
};
export function compare(id: OmenId, before: Sky, after: Sky) {
  const { subject, unit } = counterpart[id];
  const from = before[measures[id]], to = after[measures[id]];
  return {
    contradicted: to <= from,
    record: subject + '，初看' + from + unit + '，再看' + to + unit + '。',
  };
}

function signSignal(sign: StarSign | null, a: Sky, b: Sky): string | null {
  if (sign === 'garden') {
    if (b.beds > a.beds) return '新添了' + (b.beds - a.beds) + '畦药草。';
    if (b.ripe > a.ripe) return '待采的药草多了' + (b.ripe - a.ripe) + '畦。';
    if (b.rolls > a.rolls) return '灵田又过了采收时。';
    if (b.beds && b.leaves >= a.leaves + 3) return '畦间草木又长了一截。';
  }
  if (sign === 'kiln') {
    if (b.brew > a.brew) return '丹房又成了' + (b.brew - a.brew) + '炉。';
    if (!a.flame && b.flame) return '冷炉新起' + fires[b.flame] + '。';
    if (a.flame && b.flame && b.heat >= a.heat + 3) return '炉火比先前更深了。';
  }
  if (sign === 'tower') {
    if (b.floor > a.floor) return '塔路从' + a.floor + '层进到' + b.floor + '层。';
    if (b.bouts > a.bouts) return '又入了一回锁妖塔。';
    if (b.sweeps > a.sweeps) return '旧塔路上又走了一趟。';
  }
  return null;
}

/** One sign holds open exactly one witness: it can bring that observation
 * forward, not move a harvest, promise a victory or grant repeated loot. */
export function outcome(sign: StarSign | null, a: Sky, b: Sky) {
  if (b.tick < a.tick) return null;
  const signal = signSignal(sign, a, b);
  const passed = b.tick - a.tick;
  if (!signal && passed < WATCH) return null;
  const selected = STAR_SIGNS.find(mark => mark.id === sign);
  const evidence = signal ?? (b.marks > a.marks ? '星盘上，新亮了一处星印。'
    : b.stars > a.stars ? '天幕又亮了一宿。'
    : b.inspected > a.inspected ? '归来时，渡头验过的货多了。' : '自立断起，天地已过十二息。');
  const echo = !selected ? '未系星签，照常候满十二息。' :
    selected.title + ' · ' + (signal ? passed < WATCH ? '一信先至，不必等满十二息。' : '这封信与旧断同收。'
    : '未见所候之变，仍依十二息之约。');
  return { evidence, echo, signReceived: signal !== null };
}
