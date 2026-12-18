import { SPIRIT_FIRES } from '../../../data/alchemyDepth';
import { CURIO_MAP } from '../../../data/curios';
import { HERB_MAP } from '../../../data/herbs';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { STAR_CORE_MAP } from '../../../data/starCores';
import { towerMilestoneAt } from '../../../engine/towerProgress';
import { inkForms, type InkResult, type InkSetup, type TowerPlan } from '../../../engine/towerFusion';
import { BATTLE_MOVES } from '../../../engine/towerInk/moves';
import type { GameState } from '../../../types/game';
import { formatNumber } from '../../../utils/format';

type Form = TowerPlan['form'];
export const FORMS = ['sword', 'blade', 'thunder', 'gu', 'star'] as const satisfies readonly Form[];
export const ARTS = {
  sword: { name: '御剑', A: '飞出时更痛，收剑较弱', B: '收剑更重，先让敌人靠近', skill: '借剑' },
  blade: { name: '斩岳', A: '横扫开路，重劈收势', B: '蓄力重劈，一击破定', skill: '收山' },
  thunder: { name: '引雷', A: '疾雷连落，追身即中', B: '雷云不散，余震两回', skill: '点雷' },
  gu: { name: '千蛊', A: '雾随身走，三叠成阵', B: '两叠相合，蛊毒骤发', skill: '移雾' },
  star: { name: '星轨', A: '三星环身，近护周全', B: '聚星一线，远破重围', skill: '交曜' },
} as const satisfies Record<Form, { name: string; A: string; B: string; skill: string }>;

export const STANCES = { A: '甲', B: '乙' } as const;

export function artName(plan: TowerPlan) {
  return BATTLE_MOVES[ARTS[plan.form].name][STANCES[plan.stance]].name;
}

/** A chosen attack pattern stays chosen. An improvement is not permission to change it. */
export function favoredForm(setup: InkSetup) {
  return FORMS.find(form => inkForms[form] === setup.formTraits?.id);
}

const percent = (n: number) => Number((n * 100).toFixed(1)) + '%';
const traits = [
  ['attack', '一击', formatNumber], ['hp', '气血', formatNumber], ['defense', '减伤', percent],
  ['crit', '会心', percent], ['critDamage', '会心伤势', percent], ['speed', '每息出手', (n: number) => n.toFixed(2)],
  ['shield', '护体', formatNumber], ['lifesteal', '汲血', percent],
] as const;

export function gearDelta(current: InkSetup, replacing: InkSetup) {
  return traits.flatMap(([key, label, format]) => {
    const from = current.player[key];
    const to = replacing.player[key];
    const before = format(from);
    const after = format(to);
    return before === after ? [] : [{ label, before, after, down: to < from }];
  });
}

export function opposite(plan: TowerPlan): TowerPlan {
  return { ...plan, stance: plan.stance === 'A' ? 'B' : 'A' };
}

/** A return trip keeps its enemy. A missing/obsolete preference always means the next legal step. */
export function nextFloor(best: number, limit: number, preferred?: number | null) {
  const edge = Math.min(best + 1, limit);
  return preferred && Number.isSafeInteger(preferred) && preferred > 0 && preferred <= edge ? preferred : edge;
}

/** The final handover may differ from both the starting preference and
 * "manual": a player can take the reins without landing a move yet. */
export function encounterNote(result: InkResult, maxHp: number, plan: TowerPlan, auto = plan.auto && !result.manual) {
  if (result.won) {
    if (result.interrupts > 0) return '断敌蓄势 ' + result.interrupts + ' 次，趁隙破阵。';
    if (result.counters > 0) return '化去锋芒，回敬 ' + result.counters + ' 击。';
    if (result.dodges > 0) return '避过 ' + result.dodges + ' 击，与锋刃一线之隔。';
    return result.manual ? '此关亲历，风平浪静。' : '神识御战，此关已破。';
  }
  const sight = result.reason === 'timeout' ? '久战未决。' : result.enraged ? '半血后妖王暴走。' :
    result.enemyHp <= maxHp / 5 ? '敌血只余两成以内。' : '';
  if (auto) {
    const other = opposite(plan);
    return (sight || '气血先耗尽。') + '可试' + STANCES[other.stance] + '式「' + artName(other) + '」，' +
      ARTS[other.form][other.stance] + '。';
  }
  if (result.reason === 'timeout') return sight + '试换伤势更重的一式，或添一枚战备丹。';
  if (result.enraged) return sight + '红弧闭拢时极闪，见白尖再化解。';
  if (sight) return sight + '留住神通，等敌将发招时打断。';
  if (!result.counters) return '气血先耗尽。白尖临身时化解，借势还击。';
  return '硬接不易。试换一式，绕开敌锋再施战技。';
}

type Pack = Pick<GameState, 'spiritStones' | 'daoEssence' | 'timeDew' | 'immortalSource' |
  'herbs' | 'ownedRelics' | 'towerRewardWave' | 'bestTowerWave'> &
  Partial<Pick<GameState, 'immortalSeekTokens' | 'starCoreShards' | 'talentPoints' |
    'ownedStarCores' | 'ownedCurios' | 'spiritFires' | 'phantomRelicIds'>>;

export interface Haul {
  amounts: Record<string, number>;
  treasures: string[];
}

/** Count just this synchronous settlement. A leg-wide wallet difference would
 * accidentally include garden income, patrols, offline time and kit changes. */
export function haul(before: Pack, after: Pack, prior?: Haul): Haul {
  const amounts = { ...prior?.amounts };
  const treasures = [...(prior?.treasures ?? [])];
  function gain(name: string, amount: number) {
    if (amount > 0) amounts[name] = (amounts[name] ?? 0) + amount;
  }
  gain('灵石', after.spiritStones - before.spiritStones);
  gain('凝露', after.timeDew - before.timeDew);
  gain('道韵', after.daoEssence - before.daoEssence);
  gain('仙源', after.immortalSource - before.immortalSource);
  gain('寻仙令', (after.immortalSeekTokens ?? 0) - (before.immortalSeekTokens ?? 0));
  gain('星核碎片', (after.starCoreShards ?? 0) - (before.starCoreShards ?? 0));
  gain('悟道点', (after.talentPoints ?? 0) - (before.talentPoints ?? 0));
  for (const [id, amount] of Object.entries(after.herbs)) {
    const herb = HERB_MAP[id];
    if (herb) gain(herb.name, amount - (before.herbs[id] ?? 0));
  }
  for (const id of after.ownedRelics) {
    if ((!before.ownedRelics.includes(id) || before.phantomRelicIds?.includes(id)) &&
        !after.phantomRelicIds?.includes(id) && RELIC_MAP[id]) treasures.push(RELIC_MAP[id].name);
  }
  for (const id of after.ownedStarCores ?? []) if (!before.ownedStarCores?.includes(id)) treasures.push(STAR_CORE_MAP[id].name);
  for (const id of after.ownedCurios ?? []) if (!before.ownedCurios?.includes(id)) treasures.push(CURIO_MAP[id].name);
  for (const id of after.spiritFires ?? []) if (!before.spiritFires?.includes(id)) treasures.push(SPIRIT_FIRES[id].name);
  return { amounts, treasures };
}

export function describeHaul({ amounts, treasures }: Haul): string[] {
  return [...Object.entries(amounts).map(([name, amount]) => name + ' +' + formatNumber(amount)), ...treasures];
}

export function spoils(before: Pack, after: Pack) {
  return {
    gains: describeHaul(haul(before, after)),
    newlyCleared: after.bestTowerWave > before.bestTowerWave,
    milestone: after.towerRewardWave > before.towerRewardWave ? towerMilestoneAt(after.towerRewardWave) : undefined,
  };
}

export interface Passage {
  setup: InkSetup;
  spoils: ReturnType<typeof spoils>;
}
