import { grandCultivationGoal } from './tribulationEngine';
import { readHorizonMilestones } from './horizonMilestones';
import { grandIdleStonesPerMin } from '../data/grandTower';
import type { GearSetId } from '../data/gearSets';
import { MERIDIAN_NODES } from '../data/meridians';
import { cultivationGoal } from './attentionEngine';
import { isWeaponPick } from './curatedPickEngine';
import { idleMinorRelics } from './gearDepthEngine';
import { canUnlockMeridian } from './meridianEngine';
import { sacrificeBarriers } from './natalCraft/growth';
import { trainingPrice24 } from './natalCraft/growth/training';
import { body23, readLifetime } from './natalCraft/lifetime/core';
import { forgeAvailable, mainQuestStepRoute, storyGoalProgress } from './questEngine';
import { meditationMastered } from './questProgressFacts';

import type { GameState, SystemId } from '../types/game';
import type { OnboardingEvents } from './onboardingProgress';

export const EARLY_CHAIN_STEP_IDS = [
  'meditate_first',          // 1. 首口吐纳
  'open_qi_1',               // 2. 冲开灵海穴（产灵 ×3.25）
  'clear_tower_1',           // 3. 破第 1 层（初获灵石）
  'breakthrough_qi_2',       // 4. 破境炼气圆满（开藏剑阁）
  'enhance_first_spike',     // 5. 藏剑阁首次淬锋（目标 Lv.3+，冲向 Lv.5 质变）
  'clear_tower_2',           // 6. 破第 2 层（触发沈律盘查）
  'open_sword_1',            // 7. 冲开剑骨穴（凝聚第 2 柄飞剑）
  'clear_tower_3_pick',      // 8. 破第 3 层并选定首件机制神兵
  'enhance_second_spike',    // 9. 淬锋主兵达 Lv.5 质变（伤害 ×2.0）
  'open_small_cycle',        // 10. 贯通三脉冲开百会·小周天（灵气×1.6 伤×1.35）
  'defeat_boss_5',           // 11. 斩破第 5 层首关妖王
  'breakthrough_foundation', // 12. 渡九雷突破筑基（开五方洞府）
  'cave_first_generation',   // 13. 洞府摆出首组五行相生（水生木）
  'cave_plant_first_herb',   // 14. 灵田种下首株青灵草
  'forge_first_star',        // 15. 武器近满级或获闲置兵时：进铸剑炉炼魄并升 2★
  'clear_tower_10_imprint',  // 16. 斩第 10 层妖王并拓印扫荡
] as const;

export type EarlyChainStepId = (typeof EARLY_CHAIN_STEP_IDS)[number];

export interface ChainedStepDecision {
  id: EarlyChainStepId;
  /** 1-based 当前环节序号与总环节数 */
  order: number;
  total: number;
  system: SystemId | 'hub';
  anchor: string;
  sheet?: 'combat:prepare' | 'shell:curated' | 'shell:gates';
  /** 当前步骤的核心即时收益标签（如 "灵气 ×3.25" / "飞剑 +1" / "伤害 ×2.0"） */
  payoffBadge: string;
  /** 默认直白行动标题（前端可二次润色） */
  title: string;
  /** 一句话操作提示 */
  tip: string;
  tone: 'gold' | 'jade';
  /** 是否属于可立即执行的破境或爆发质变节点 */
  isPowerSpike: boolean;
}

function step(id: EarlyChainStepId, system: ChainedStepDecision['system'], anchor: string,
  title: string, tip: string, payoffBadge: string, spike = false, sheet?: ChainedStepDecision['sheet']): ChainedStepDecision {
  return { id, order: EARLY_CHAIN_STEP_IDS.indexOf(id) + 1, total: EARLY_CHAIN_STEP_IDS.length,
    system, anchor, title, tip, payoffBadge, tone: spike ? 'gold' : 'jade', isPowerSpike: spike,
    ...(sheet && { sheet }) };
}

function farm(id: EarlyChainStepId, gap: number, purpose: string) {
  return step(id, 'combat', 'tower-enter', '入塔攒灵石', `${purpose}还差 ${Math.ceil(gap)} 灵石，重打已通关层`, '赚灵石');
}

function nodeStep(s: GameState, id: EarlyChainStepId, target: string, badge: string): ChainedStepDecision {
  const node = MERIDIAN_NODES.find(n => n.id === target)!;
  const parent = node.parents.find(key => !s.unlockedMeridians.includes(key));
  if (parent) return nodeStep(s, id, parent, '贯通三脉');
  if (!canUnlockMeridian(s, node)) return step(id, 'meridian', 'dantian', '打坐吐纳',
    `冲开${node.name}还差 ${Math.ceil(node.qiCost - s.qi)} 灵气`, '攒灵气');
  return step(id, 'meridian', 'meridian-' + target, '冲开' + node.name,
    `消耗 ${node.qiCost} 灵气，${badge}`, badge, target === 'small_cycle' || target === 'sword_1' || target === 'qi_1');
}

/** Visit observations never count as completion receipts. Recompute from the save on every return. */
export function resolveEarlyChainStep(state: GameState, events?: OnboardingEvents): ChainedStepDecision | null {
  const { realmIndex: realm, bestTowerWave: floor, unlockedMeridians: nodes, spiritStones: stones } = state;
  if (state.tracking === 'off' || realm >= 3 || state.reincarnationCount || state.ascensionCount) return null;
  const grand = state.grandTowerScale === 600;
  const goal = grand ? grandCultivationGoal(state) : cultivationGoal(state);
  const forward = (id: EarlyChainStepId) => {
    const [next] = readHorizonMilestones(state, 1);
    return step(id, 'combat', 'tower-enter', '挑战 ' + next.label, next.previewSummary, next.badge);
  };
  const saveUp = (id: EarlyChainStepId, gap: number, purpose: string) => grand
    ? step(id, 'combat', 'tower-enter', '挂机攒灵石', purpose + '还差 ' + Math.ceil(gap) + ' 灵石，继续推关提高产速',
      grandIdleStonesPerMin(floor).toFixed(1) + ' 灵石/分')
    : farm(id, gap, purpose);
  const pass = realm === 0 ? 'breakthrough_qi_2' : 'breakthrough_foundation';
  if (grand && realm === 2 && goal.ready) return step('clear_tower_10_imprint', 'hub', 'breakthrough',
    goal.minor ? '突破小境' : '突破筑基圆满', '点破境印，继续闯关', goal.minor ? '小境提升' : '万宝仙坊', true, 'shell:gates');
  if (realm < 2 && goal.ready) {
    const reward = goal.minor ? '小境提升' : realm ? '开启五方洞府' : '开启藏剑阁';
    return step(pass, 'hub', 'breakthrough', goal.minor ? '突破小境' : realm ? '渡九雷筑基' : '突破炼气圆满',
      '点破境印，' + reward, reward, true, 'shell:gates');
  }
  if (state.pendingCuratedPick && isWeaponPick(state.pendingCuratedPick.optionIds) ||
      state.queuedCuratedPicks.includes('tower-weapons'))
    return step('clear_tower_3_pick', 'hub', 'curated', '选定首件神兵', '依次开启待选宝匣，选一件神兵', '神兵二选一', true, 'shell:curated');

  if (!realm && !floor && !meditationMastered(state) && nodes.length === 1)
    return step('meditate_first', 'meridian', 'dantian', '点人物打坐吐纳', '聚第一口灵气，准备冲穴', '获得灵气');
  if (!nodes.includes('qi_1')) return nodeStep(state, 'open_qi_1', 'qi_1', '灵气 ×3.25');
  if (grand && !floor) return step('clear_tower_1', 'combat', 'tower-enter', '从 1-1 闯至 1-5', '入塔试剑，斩妖赚灵石', '首得灵石');
  if (grand && floor < 10) return forward('clear_tower_2');
  if (floor < 1) return step('clear_tower_1', 'combat', 'tower-enter', '打通第 1 层', '入塔试剑，斩妖赚灵石', '首得灵石');

  function preparePass() {
    const missing = goal.gates.find(g => g.current < g.required);
    if (missing?.id === 'stones') return saveUp(pass, missing.required - missing.current, realm === 2 ? '筑基圆满' : '筑基');
    return step(pass, 'meridian', 'dantian', '打坐备破境',
      missing ? `还差 ${Math.ceil(missing.required - missing.current)} ${missing.label}，吐纳蓄力` : '吐纳蓄力', '准备破境');
  }
  if (!realm) return preparePass();

  const bag = readLifetime(state);
  const weapon = bag.items.find(o => o.id === bag.slots.weapon && body23(o));
  const level = weapon?.enhance ?? 0;
  function enhance(id: EarlyChainStepId, target: number) {
    if (!weapon) return step(id, 'gear', 'gear-inspect', '先装备主兵', '选一柄真器出战，再淬锋', '装备主兵');
    const price = trainingPrice24('enhance', level + 1).stones;
    if (stones < price) return saveUp(id, price - stones, '下次淬锋');
    return step(id, 'gear', 'gear-enhance', `主兵淬锋至 Lv.${target}`, `花 ${price} 灵石升至 Lv.${level + 1}`,
      target === 5 ? '伤害 ×2.0' : target === 20 ? '准备升星' : '主兵增伤', true);
  }
  if (level < 3 && floor < (grand ? 15 : 2)) return enhance('enhance_first_spike', 3);
  if (!grand && floor < 2) return step('clear_tower_2', 'combat', 'tower-enter', '打通第 2 层', '携剑再战，过关后归山', '推进主线');
  if (!nodes.includes('sword_1')) return nodeStep(state, 'open_sword_1', 'sword_1', '飞剑 +1');
  if (grand && floor < 15) return forward('clear_tower_3_pick');
  if (floor < 3) return step('clear_tower_3_pick', 'combat', 'tower-enter', '打通第 3 层', '击退守军，选定神兵', '神兵二选一');
  if (level < 5) return enhance('enhance_second_spike', 5);
  if (grand && floor < 25) return forward('defeat_boss_5');
  if (!nodes.includes('small_cycle')) return nodeStep(state, 'open_small_cycle', 'small_cycle', '灵气 ×1.6 · 伤害 ×1.35');
  if (grand && floor < 50) return forward('defeat_boss_5');
  if (floor < 5) return step('defeat_boss_5', 'combat', 'tower-enter', '挑战第 5 层妖王', '推至第 5 层，击破妖王', '筑基战绩');
  if (realm < 2) return preparePass();

  const [current, required] = storyGoalProgress(state, 'first_generation');
  // Foundation grants a pre-planted plot. Only the sow action records plant_herb.
  const planted = state.mainQuest.plant_herb;
  if (current < required || !planted) {
    const generate = current < required;
    const route = mainQuestStepRoute(state, generate ? 'first_generation' : 'plant_herb');
    return step(generate ? 'cave_first_generation' : 'cave_plant_first_herb', route.system, route.anchor,
      route.system === 'combat' ? '入塔攒灵石' : generate ? '摆出五行相生' : '灵田初种', route.hint,
      generate ? '相生聚灵' : '收获灵草');
  }

  if (grand && floor < 65) return forward('forge_first_star');
  const imprint = grand || floor >= 10 && state.imprintedSweepWave >= 10;
  if (weapon && weapon.stars < 2 && (grand || forgeAvailable(state))) {
    const { trackedGearSetId = null } = state as GameState & { trackedGearSetId?: GearSetId | null };
    const spare = idleMinorRelics(state, trackedGearSetId).length > 0 || bag.items.some(o =>
      /^smith:plain:[1-9]\d*$/.test(o.source) && !sacrificeBarriers(state, bag, o).length &&
      bag.items.some(other => other.id !== o.id && other.species === o.species && body23(other)));
    const price = trainingPrice24('star', 2);
    const shortage = price.essence - state.relicEssence;
    if (spare && shortage > 0) return step('forge_first_star', 'forge', 'forge-dissolve', '铸剑炉炼魄',
      `升星还差 ${shortage} 器魄，炼化闲置兵刃`, '升星破限');
    if (level >= 15 || spare || imprint) {
      if (level < 20) return enhance('forge_first_star', 20);
      if (shortage <= 0) return stones < price.stones ? saveUp('forge_first_star', price.stones - stones, '升星')
        : step('forge_first_star', 'gear', 'gear-inspect', '主兵升至 2★', '在藏剑阁升星，突破 20 级上限', '解封 Lv.40', true);
      if (grand) return step('forge_first_star', 'combat', 'tower-enter', '挂机炼魄',
        '还差 ' + shortage + ' 器魄，挂机积攒后给主兵升星', '解封 Lv.40');
      if (imprint) return step('forge_first_star', 'combat', 'tower-enter', '入塔寻兵',
        `还差 ${shortage} 器魄，推塔收集闲置兵刃再炼魄`, '升星破限');
    }
  }
  if (grand) return floor < 100 ? forward('clear_tower_10_imprint') : preparePass();
  if (imprint) return null;
  return floor < 10
    ? step('clear_tower_10_imprint', 'combat', 'tower-enter', '斩第 10 层妖王',
      events?.towerAttempt === 'auto' ? '接手巡守，挑战第 10 层' : '向第 10 层推进，击破妖王', '镇妖碑')
    : step('clear_tower_10_imprint', 'combat', 'tower-imprint', '拓印第 10 层', '在镇妖碑拓印战绩', '扫荡收益', true);
}
