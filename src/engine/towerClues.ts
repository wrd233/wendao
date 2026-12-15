import { HERB_MAP } from '../data/herbs';
import type { GameState } from '../types/game';

/** 读的是哪一层意思，不只是点了哪里；晚到的同一次察看不能替人再取下一层。 */
export const TOWER_DISCOVERIES = ['stele', 'pool', 'plum', 'echo', 'root', 'frost', 'return'] as const;
export type TowerClue = typeof TOWER_DISCOVERIES[number];
export type PoolSpot = 'stele' | 'pool' | 'plum';

interface Reading {
  spot: PoolSpot;
  title: string;
  hint: string;
  action: string;
  result: string;
  herb?: 'green_spirit_grass' | 'snowbell' | 'frost_pollen';
}

export const POOL_READINGS: Record<TowerClue, Reading> = {
  stele: {
    spot: 'stele', title: '碑上三痕',
    hint: '北崖积雪没过了碑脚。唯独三道剑痕里，草尖还是青的。',
    action: '拂雪取草', result: '草根下藏着一道细流。最浅的剑痕里，水竟是温的。', herb: 'green_spirit_grass',
  },
  pool: {
    spot: 'pool', title: '逆水纹',
    hint: '花瓣逐水向东，潭心的光却一圈圈往回收。',
    action: '探手试水', result: '指尖一暖，岸上的梅影也跟着动了。风还没来。',
  },
  plum: {
    spot: 'plum', title: '水中梅',
    hint: '雪压低枝，有一朵红梅落在了水面，久久不沉。',
    action: '拨开梅枝', result: '枝上一朵也不少。水里多出来的那一朵，开在潭底。',
  },
  echo: {
    spot: 'pool', title: '花下有铃',
    hint: '顺着碑下暖流望去，梅影底下浮出一朵霜铃。根仍攀在石缝里。',
    action: '留根采花', result: '你只取了一朵。暖流又绕过老根，一枚新苞慢慢抬起了头。', herb: 'snowbell',
  },
  root: {
    spot: 'stele', title: '以水作脉',
    hint: '再看碑脚那条细流，起伏竟与筑基时的吐纳相合。',
    action: '循脉回望', result: '三道剑痕首尾相接，暖水从碑下出，绕过花根，又流回山腹。',
  },
  frost: {
    spot: 'pool', title: '月下辨药',
    hint: '用上辨火的本事，才看出那枚新苞上一层细霜，并非寒气。',
    action: '接一捧月霜', result: '指腹沾上淡淡药香。剑痕引水，寒暖交替，竟是以一潭作丹炉。', herb: 'frost_pollen',
  },
  return: {
    spot: 'plum', title: '故剑归枝',
    hint: '回看没入潭底的梅影，认出了一道剑锋收势的弧线。',
    action: '以枝代剑', result: '枝头轻点，潭水分向两岸。刻碑人曾在此收剑，留了一线生路给花。',
  },
};

export function poolWitness(state: GameState) {
  return {
    cleared: state.bestTowerWave >= 5,
    peak: Math.max(state.towerPeakWave, state.abyssBestWave, state.bestTowerWave),
    foundation: state.realmIndex >= 2,
    alchemy: (state.daoTiers.alchemy_sage ?? 0) > 0,
    sword: (state.daoTiers.gear_soul ?? 0) > 0,
    discoveries: state.towerInk.discoveries,
  };
}
type Witness = ReturnType<typeof poolWitness>;

function memories(view: Witness, spot: PoolSpot) {
  return TOWER_DISCOVERIES.filter((key) => POOL_READINGS[key].spot === spot && view.discoveries.includes(key));
}

/** 只翻这处已见过的几幕。读过更深一层，仍能想起最早发现了什么。 */
export function earlierReading(view: Witness, clue: TowerClue): TowerClue | undefined {
  const past = memories(view, POOL_READINGS[clue].spot);
  if (past.length < 2 || !past.includes(clue)) return;
  return past.at(past.indexOf(clue) - 1);
}

/** 先看见实物，再问缘由。高境初访也不能替玩家选过行动。 */
export function poolReading(view: Witness, spot: PoolSpot): TowerClue {
  const known = view.discoveries;
  if (!known.includes(spot)) return spot;
  if (!view.cleared) return memories(view, spot).at(-1) ?? spot;
  if (spot === 'stele' && (view.foundation || known.includes('root'))) return 'root';
  if (spot === 'plum' && (view.peak >= 10 || view.sword || known.includes('return'))) return 'return';
  if (spot === 'pool' && known.includes('plum') && known.includes('stele')) {
    if (known.includes('echo') && (view.alchemy || known.includes('frost'))) return 'frost';
    return 'echo';
  }
  return spot;
}

// 读旧迹只验因果顺序，不拿今生境界否定前世见闻。
export function validPoolHistory(discoveries: string[]): boolean {
  if (!Array.isArray(discoveries) || discoveries.length > TOWER_DISCOVERIES.length) return false;
  const prior = new Set<string>();
  for (const key of discoveries) {
    if (prior.has(key) || !TOWER_DISCOVERIES.some((id) => id === key)) return false;
    if (key === 'root' && !prior.has('stele')) return false;
    if (key === 'return' && !prior.has('plum')) return false;
    if (key === 'echo' && !['stele', 'plum', 'pool'].every((id) => prior.has(id))) return false;
    if (key === 'frost' && !prior.has('echo')) return false;
    prior.add(key);
  }
  return true;
}

export function applyTowerClue(state: GameState, clue: TowerClue): Partial<GameState> | null {
  const view = poolWitness(state);
  if (!view.cleared || !TOWER_DISCOVERIES.includes(clue) || view.discoveries.includes(clue)) return null;
  const reading = POOL_READINGS[clue];
  if (clue !== poolReading(view, reading.spot)) return null;
  const herb = reading.herb && HERB_MAP[reading.herb];
  return {
    towerInk: { ...state.towerInk, discoveries: [...view.discoveries, clue] },
    ...(herb ? {
      herbs: { ...state.herbs, [herb.id]: (state.herbs[herb.id] ?? 0) + 1 },
      discoveredCodex: [...new Set([...state.discoveredCodex, herb.codexId])],
    } : {}),
  };
}
