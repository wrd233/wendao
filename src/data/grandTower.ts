import type { GameState } from '../types/game';
import {
  GRAND_ABYSS_BAND_SIZE,
  MORTAL_GRAND_CAP,
  STAGES_PER_DOMAIN,
  toGrandStageRef,
  type HorizonMilestone,
} from './grandTowerContract';

type Node = readonly [slot: number, kind: HorizonMilestone['kind'], title: string, badge: string];
function domain(
  name: string,
  theme: string,
  color: string,
  realmIndex: number,
  domainSegment: 0 | 1,
  startLevel: number,
  endLevel: number,
  stars: number,
  bossId: string,
  bossName: string,
  unlocks: Node[],
  exit: string,
) {
  return {
    name,
    theme,
    color,
    realmIndex,
    domainSegment,
    startLevel,
    endLevel,
    stars,
    bossId,
    bossName,
    unlocks: [...unlocks, [50, 'boss', bossName, exit] as const],
  };
}

export const GRAND_DOMAINS = [
  domain(
    '青林外域',
    '初霁墨青',
    '#599780',
    1,
    0,
    0,
    20,
    1,
    'xuanlin',
    '玄鳞妖蟒',
    [
      [5, 'idle_jump', '挂机灵石翻倍', '36 灵石/分'],
      [10, 'system', '炼气圆满', '开启藏剑阁'],
      [15, 'weapon', '机制神兵二选一', '剑冢遗兵'],
      [25, 'demon', '心魔初启', '引煞燃魔'],
      [28, 'system', '小周天试锋', '三脉贯通'],
    ],
    '渡劫筑基 · 五方洞府',
  ),
  domain(
    '灵雾古林',
    '幽翠岚雾',
    '#699c72',
    2,
    0,
    20,
    40,
    2,
    'chisha',
    '赤煞虎王',
    [
      [10, 'system', '问剑牌局', '2-13 二阶兵形试锋'],
      [15, 'weapon', '铸剑炉炼魄升星', '2★ · Lv.40'],
      [28, 'system', '洞府相生共鸣碑', '五行共鸣'],
    ],
    '筑基圆满 · 万宝仙坊与仙录',
  ),
  domain(
    '赤岩鬼市',
    '赭红灯影',
    '#ba6554',
    3,
    0,
    40,
    60,
    3,
    'fudeng',
    '伏灯山魈',
    [
      [13, 'system', '黑市锁货与秘匣', '万宝仙坊'],
      [15, 'system', '掌眼乘局', '商道'],
      [28, 'system', '护山大阵', '阵道'],
    ],
    '渡劫结丹 · 丹房与论道台',
  ),
  domain(
    '火狱熔窟',
    '炽焰焦墨',
    '#d47546',
    4,
    0,
    60,
    80,
    4,
    'chilu',
    '赤炉骨君',
    [
      [13, 'system', '异火与双战备丹位', '战备丹'],
      [30, 'system', '战前克制法术槽', '永久解锁'],
    ],
    '金丹后期',
  ),
  domain(
    '玄铁重甲',
    '古铜玄铁',
    '#a38363',
    4,
    1,
    80,
    100,
    5,
    'zhenyu',
    '镇狱玄甲将',
    [
      [15, 'weapon', '破甲、毒爆与雷链', '流派试炼'],
      [28, 'weapon', '三阶兵形试锋', '武器法域'],
    ],
    '元婴 · 化身崖与分身托管',
  ),
  domain(
    '寒潭冰狱',
    '冷靛玄冰',
    '#6299bd',
    5,
    0,
    100,
    116,
    5,
    'tuntie',
    '吞铁古犀',
    [
      [15, 'system', '星宿护道小队', '星宿同行'],
      [35, 'idle_jump', '元婴双线挂机', '分身并行'],
    ],
    '元婴后期',
  ),
  domain(
    '九幽毒沼',
    '幽紫瘴墨',
    '#9169ae',
    5,
    1,
    116,
    132,
    5,
    'taigu_jie',
    '太古劫主',
    [
      [20, 'boss', '双妖王并临', '双王奇关'],
      [35, 'demon', '轮回道果与心魔深潜', '轮回台'],
    ],
    '化神 · 宗门、铭纹与第三分身',
  ),
  domain(
    '净世琉璃',
    '鎏金琉璃',
    '#d2b974',
    6,
    0,
    132,
    148,
    5,
    'liuli',
    '琉璃鸦后',
    [
      [15, 'system', '引雷台天劫淬纹', '天劫铭文'],
      [30, 'system', '灵脉争霸', '宗门香火合击'],
    ],
    '化神圆满',
  ),
  domain(
    '太古剑冢',
    '寒铁残碑',
    '#889aa8',
    7,
    0,
    148,
    164,
    5,
    'jinghai',
    '镜海蜃仙',
    [
      [20, 'weapon', '剑阵反拔试炼', '破定反击'],
      [35, 'system', '七道主印高阶共鸣', '主印'],
    ],
    '炼虚 · 掌中洞天',
  ),
  domain(
    '九霄雷谷',
    '紫电沉云',
    '#9078d5',
    8,
    0,
    164,
    180,
    5,
    'jiuyou',
    '九幽骨龙',
    [[20, 'system', '一代与二代洞天核', '实战投影']],
    '合体 · 天道星盘法则',
  ),
  domain(
    '不动明王',
    '暗金梵印',
    '#b6975b',
    9,
    0,
    180,
    190,
    5,
    'mingwang',
    '不动明王',
    [
      [20, 'system', '双真法组合', '法则联动'],
      [35, 'system', '四象天轮破壁', '四象天轮'],
    ],
    '大乘圆满',
  ),
  domain(
    '天门登仙',
    '玄金云海',
    '#e1c487',
    10,
    0,
    190,
    200,
    5,
    'candi',
    '太古残帝',
    [[25, 'system', '成尊印或双法则验身', '飞升在望']],
    '九霄仙劫 · 太初真仙',
  ),
] as const;

// Frozen endpoints are displayed to a tenth. Interpolate in log space between
// the anchors, reserving the entire last jump for the domain boss.
const RATES = [
  [18, 194.9],
  [200.4, 713.2],
  [734.4, 2756.7],
  [2836.6, 10371.3],
  [10629, 33666.7],
  [33938.2, 52428.5],
  [52783.7, 77900.4],
  [78383.6, 113363.8],
  [113956.2, 159192.5],
  [159863.2, 215437.6],
  [215884.2, 269622.5],
  [270181.4, 337435.5],
];
const weight = (slot: number) => 2.4 * Math.min(slot, 15) + Math.max(0, slot - 15) + 2 * Math.floor(slot / 5);
export function grandIdleStonesPerMin(stage: number) {
  if (stage < 1) return 0;
  const ref = toGrandStageRef(stage);
  if (ref.abyss) {
    const x = ref.stage - MORTAL_GRAND_CAP;
    const n = Math.floor(x / GRAND_ABYSS_BAND_SIZE);
    return RATES.at(-1)![1] * (1 + 2 * (x / (250 + x))) * (1 + (0.25 * n) / (5 + n));
  }
  const [first, last] = RATES[ref.domain - 1];
  const j = ref.slot;
  if (j === 50) return last;
  const interpolate = (a: number, b: number, lo: number, hi: number) =>
    lo * (hi / lo) ** ((weight(j) - weight(a)) / (weight(b) - weight(a)));
  if (ref.domain === 1 && j <= 5) return interpolate(1, 5, first, 36);
  const jump = ref.domain === 1 ? 1.42 : ref.domain <= 5 ? 1.32 : 1.16;
  // 端点和破王收益不动。把普通关的一部分增量集中到首次请星、试剑和引煞。
  if (ref.domain === 1) {
    if (j < 10) return interpolate(5, 9, 36, 41);
    if (j < 15) return interpolate(10, 14, 50, 56);
    if (j < 25) return interpolate(15, 24, 68, 78);
    return interpolate(25, 49, 92, last / jump);
  }
  // 每一段预算的 30% 留给三堵墙，剩余部分仍保证逐关上涨。
  const progress = (weight(j) - weight(1)) / (weight(49) - weight(1));
  return first * (last / jump / first) ** (.7 * progress + .1 * Math.floor(j / 15));
}

export function grandIdleEssencePerMin(state: GameState, stage: number) {
  if (stage < 65 || !(state.unlockedSystems.includes('forge') || state.realmIndex >= 2)) return 0;
  return stage < 100 ? 6 / 32 : stage < 150 ? 9 / 100 : stage < 200 ? 12 / 170 : 15 / 280;
}

export type GrandProgress = Pick<
  GameState,
  'realmIndex' | 'domainSegment' | 'minorSubStage' | 'realmSubStage' | 'grandTowerScale'
>;
export function grandDomainIndex(state: Pick<GrandProgress, 'realmIndex' | 'domainSegment'>) {
  if (!state.realmIndex) return 0;
  const index = GRAND_DOMAINS.findIndex(
    (d) => d.realmIndex === state.realmIndex && d.domainSegment === (state.domainSegment ?? 0),
  );
  return index < 0 ? GRAND_DOMAINS.length : index;
}
export const grandMinorStage = (s: GrandProgress) => s.minorSubStage ?? (s.realmSubStage === 2 ? 3 : s.realmSubStage);
export const GRAND_MINOR_FORCE = [1, 1.38, 1.9, 2.62] as const;
export const grandRealmForce = (domainIndex: number) => 2.55 ** domainIndex;

// 10c §5 的 Q 和神识持有线，破境石费按 10e 新 I(49) 与 7~60 / 120~480 分钟重算。
const peakQi = [
  42930, 354603, 2372530, 12738233, 68291041, 331684496, 1509652433, 7014288324, 31286824718, 135676586331,
  576359537745, 2410142028877, 8569393880452,
];
const spirit = [604, 4492, 17394, 55014, 113424, 203280, 315600, 524457, 839727, 1491147, 2433627, 4075227, 0];
const minutes = [7, 21, 58, 120, 200, 170, 342, 280, 480, 390, 480, 480, 0];

export function grandRealmSpec(domainIndex: number) {
  const d = domainIndex;
  const domain = GRAND_DOMAINS[d];
  const Q = peakQi[d];
  const minTowerWave = domain ? (d + 1) * STAGES_PER_DOMAIN : MORTAL_GRAND_CAP + 5 * GRAND_ABYSS_BAND_SIZE;
  const spiritStones = Math.round(grandIdleStonesPerMin(minTowerWave - 1) * minutes[d]);
  const stages = [18, 24, 32, 100].map((pct, k) => {
    const target = Math.ceil((Q * pct) / 100);
    return { target, cap: Math.ceil(target * 1.25), force: GRAND_MINOR_FORCE[k] };
  });
  return {
    domainIndex: d,
    realmIndex: domain?.realmIndex ?? 11,
    domainSegment: domain?.domainSegment ?? 0,
    cultivationMultiplier: 1.6 * 3.2 ** d,
    realmForce: grandRealmForce(d),
    Q,
    stages,
    minTowerWave,
    spiritMin: spirit[d],
    spiritStones,
    stoneMinutes: minutes[d],
  };
}

export function grandCultivationBarView(state: GrandProgress & Pick<GameState, 'qi'>) {
  const spec = grandRealmSpec(grandDomainIndex(state));
  const minorSubStage = grandMinorStage(state);
  const { target, cap } = state.realmIndex === 0 ? { target: 360, cap: 450 } : spec.stages[minorSubStage];
  return {
    minorSubStage,
    target,
    cap,
    current: state.qi,
    progress: Math.min(1, state.qi / target),
    cultivationMultiplier: state.realmIndex === 0 ? 1 : spec.cultivationMultiplier,
  };
}

export function isEligibleForOldDomainBossAwe(state: GameState, stage: number) {
  return (
    state.grandTowerScale === 600 &&
    stage > 0 &&
    stage % STAGES_PER_DOMAIN === 0 &&
    stage <= state.bestTowerWave &&
    stage <= grandDomainIndex(state) * STAGES_PER_DOMAIN
  );
}

const oldFloors = [0, 1, 5, 10, 15, 25, 32, 40, 47, 55, 70, 80, 90, 95, 100];
const newStages = [0, 1, 50, 70, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600];
export function migrateLegacyFloorToGrandStage(wave: number) {
  if (wave <= 0) return 0;
  if (wave > 100) return MORTAL_GRAND_CAP + Math.round(((wave - 100) * GRAND_ABYSS_BAND_SIZE) / 15);
  const i = oldFloors.findIndex((w) => w >= wave);
  return (
    newStages[i - 1] +
    Math.round(((wave - oldFloors[i - 1]) * (newStages[i] - newStages[i - 1])) / (oldFloors[i] - oldFloors[i - 1]))
  );
}

// A combat-only projection. Never edit a real item, its sell price or its history.
export function grandMigrationWeaponFloor(state: GameState, level: number, stars: number) {
  const stage = Math.min(state.legacyMigrationFloorCap ?? 0, MORTAL_GRAND_CAP);
  const domain = GRAND_DOMAINS[Math.floor(stage / STAGES_PER_DOMAIN) - 1];
  return state.grandTowerScale === 600 && domain
    ? { level: Math.max(level, domain.endLevel), stars: Math.max(stars, domain.stars) }
    : { level, stars };
}
