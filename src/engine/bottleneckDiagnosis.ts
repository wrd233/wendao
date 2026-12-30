import { getEffectiveCapsWithDao } from './realmCapEngine';
import { grandCultivationGoal } from './tribulationEngine';
import { grandIdleEssencePerMin, grandIdleStonesPerMin } from '../data/grandTower';
import { readHorizonMilestones } from './horizonMilestones';
import { DAO_IDS } from '../data/daoLadder';
import { ALL_MERIDIANS } from '../data/meridians';
import { CRAFTABLE_PILLS, PILL_MAP } from '../data/pills';
import { cultivationGoal } from './attentionEngine';
import { alchemyPrivileges, hasIngredients, isKnownRecipe } from './alchemyEngine';
import { equipBattlePill, prepareBattleMedicine } from './battleMedicine';
import { planCaveTemplate } from './caveAdvisor';
import { daoTierStatus } from './daoLadderEngine';
import { canUnlockMeridian } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { activePracticeTrial } from './trialEngine';
import { canDissolveRelic } from './natalCraft/growth/legacyRules';
import { applyGrowth } from './natalCraft/growth';
import { readLifetime } from './natalCraft/lifetime/core';
import { originalStarMultiplier, weaponDamageRatio, wornOriginals23 } from './natalCraft/growth/battle';
import { enhanceCapFor, enhanceCumulativeCost, nextEnhanceMilestone, trainingPrice24 } from './natalCraft/growth/training';
import type { GameState, SystemId } from '../types/game';
import type { ItemResourceId } from './itemCatalog';

export type BottleneckKind =
  | 'breakthrough_wait'
  | 'weapon_star_cap'      // 主兵刃达到当前星级上限，缺器魄升星破限
  | 'weapon_enhance_spike' // 灵石足够或接近下一淬锋阶跃（Lv.5/10/20）
  | 'meridian_node'        // 关键经脉穴位可冲（灵海/剑骨/小周天/正经）
  | 'cave_qi_engine'       // 灵气增速偏慢，洞府可补五行相生/扩建/大周天
  | 'alchemy_power_pill'   // 金丹已开但未装战备丹或有草可压上品丹
  | 'tower_farm_stones'    // 缺灵石，建议挂机/扫荡或推安全层赚石
  | 'breakthrough_ready'   // 破境条件已齐，直接跃迁拿质变
  | 'dao_specialization';  // 中后期可通过深耕单一大道破壁

export interface BottleneckDiagnosis {
  kind: BottleneckKind;
  /** 瓶颈核心牵引资源（资源即主线） */
  focusResource: ItemResourceId | 'herb';
  /** 缺口数量（0 表示已攒够可立刻操作） */
  shortfall: number;
  /** 预期战力或效率提升百分比提示（如 35 表示 +35%，null 表示规则质变） */
  expectedGainPct: number | null;
  /** 目标跳转系统与锚点 */
  system: SystemId | 'hub';
  anchor: string;
  /** 简短结构化摘要（≤ 18 字，供前端渲染或二次润色） */
  headline: string;
  /** 一句话因果提示（缺什么 → 去哪高效搞 → 带来什么质变） */
  causeAction: string;
  tone: 'gold' | 'jade';
}

export interface BottleneckContext {
  /** 可选：玩家刚战败或后台卡住的塔层 */
  blockedFloor?: number;
  /** 可选：战力达标比（0..1） */
  powerRatio?: number;
}

/** 单点瓶颈诊断：永远只返回当下最值钱的 1 个真实可执行建议，拒绝清单堆砌 */
export function diagnosePrimaryBottleneck(state: GameState, context?: BottleneckContext): BottleneckDiagnosis | null {
  if (state.pendingDestinyChoices.length || state.realmCelebration || state.tribulation || state.tribulationResult ||
    state.refiningTrial || state.refiningResult || state.ascensionTrial || state.ascensionResult) return null;
  const grand = state.grandTowerScale === 600;
  const goal = grand ? grandCultivationGoal(state) : cultivationGoal(state);
  if (goal.ready) return {
    kind: 'breakthrough_ready', focusResource: 'qi', shortfall: 0, expectedGainPct: null,
    system: goal.requiresAscension ? 'prestige' : 'meridian', anchor: goal.requiresAscension ? 'ascend-start' : 'breakthrough',
    headline: goal.requiresAscension ? '可以飞升' : '可以破境', causeAction: '所需积累已齐，立即冲关。', tone: 'gold',
  };
  const blocked = !!(context?.blockedFloor ?? state.towerAuto.blockedBossWave) ||
    (context?.powerRatio ?? state.towerAuto.blockedPowerRatio ?? 1) < 1;
  const open = (id: SystemId) => state.unlockedSystems.includes(id);
  const gap = (id: string) => {
    const gate = goal.gates.find(g => g.id === id);
    return gate ? Math.ceil(Math.max(0, gate.required - gate.current)) : 0;
  };
  const missing = goal.gates.filter(g => g.current < g.required);
  const farm = (shortfall: number, target: string, expectedGainPct: number | null): BottleneckDiagnosis => ({
    kind: 'tower_farm_stones', focusResource: 'spiritStones', shortfall, expectedGainPct,
    system: 'combat', anchor: 'tower-enter', headline: '攒灵石' + target,
    causeAction: `还差${shortfall}灵石，${state.bestTowerWave ? '在已通关层挂机' : '先过塔首层'}就能${target}。`, tone: 'jade',
  });
  if (missing.length === 1 && gap('stones') && open('combat')) return farm(gap('stones'), '破境', null);

  const advance = (): BottleneckDiagnosis => {
    const [next] = readHorizonMilestones(state, 1);
    return { kind: 'tower_farm_stones', focusResource: 'spiritStones', shortfall: 0, expectedGainPct: null,
      system: 'combat', anchor: 'tower-enter', headline: '挑战 ' + next.label, tone: 'jade',
      causeAction: next.previewSummary + '，挂机灵石升至每分 ' + grandIdleStonesPerMin(next.stage).toFixed(1) + '。' };
  };
  if (grand && gap('tower') && (!blocked || !state.realmIndex)) return advance();
  const stats = computeDerivedStats(state);
  if (grand && missing.length === 1 && gap('spirit')) {
    const shortfall = gap('spirit');
    const minutes = Math.ceil(shortfall / (60 * stats.spiritPerSec * stats.tower.offlineRate));
    const estimate = state.alchemy.batch || !Number.isFinite(minutes) ? '丹炉会影响恢复，先看破境条件' :
      '按当前恢复约需 ' + minutes + ' 分钟，攒够后再冲关';
    return { kind: 'breakthrough_wait', focusResource: 'spirit', shortfall, expectedGainPct: null,
      system: goal.requiresAscension ? 'prestige' : 'meridian', anchor: goal.requiresAscension ? 'ascend-start' : 'breakthrough',
      headline: '留神识冲关', causeAction: '只差 ' + shortfall + ' 神识。' + estimate + '。', tone: 'jade' };
  }
  const pct = (ratio: number) => Math.round((ratio - 1) * 1000) / 10;
  const candidates: { score: number; action: BottleneckDiagnosis }[] = [];
  // Prefer a gain the player can realize now. When stuck, compare combat changes first.
  function offer(action: Omit<BottleneckDiagnosis, 'tone'>, priority: number) {
    candidates.push({ score: priority, action: { ...action, tone: action.shortfall ? 'jade' : 'gold' } });
  }
  if (open('gear')) {
    const book = readLifetime(state);
    const weapon = wornOriginals23({ ...state, relicLifetime: book }).find(o => o.id === book.slots.weapon);
    if (weapon && state.pendingRelicRoll?.relicId !== weapon.species) {
      const level = weapon.enhance ?? 0;
      const cap = enhanceCapFor(weapon, state);
      const target = nextEnhanceMilestone(level, cap);
      if (level >= cap && weapon.stars < (grand ? getEffectiveCapsWithDao(state).weaponStarCap : 5)) {
        if (grand && !grandIdleEssencePerMin(state, state.bestTowerWave)) {
          if (gap('qi')) return { kind: 'meridian_node', focusResource: 'qi', shortfall: gap('qi'), expectedGainPct: null,
            system: 'meridian', anchor: 'dantian', headline: '吐纳蓄力', tone: 'jade',
            causeAction: '距下一次突破还差 ' + gap('qi') + ' 灵气，先打坐吐纳。' };
          return advance();
        }
        const credit = (book.legacyStars?.[weapon.species] ?? 0) > 0;
        const price = credit ? { essence: 0, stones: 0 } : trainingPrice24('star', weapon.stars + 1);
        const essence = Math.max(0, price.essence - state.relicEssence);
        const stones = Math.max(0, price.stones - state.spiritStones);
        const gain = pct(originalStarMultiplier(weapon.stars + 1) / originalStarMultiplier(weapon.stars));
        if (!essence && stones && open('combat')) return farm(stones, '升星', gain);
        // Never presume consent to sacrifice a named weapon for a discounted upgrade.
        const spare = essence && (state.ownedRelics.some(id => canDissolveRelic(state, id)) ||
          book.items.some(o => o.source.startsWith('smith:plain:') && applyGrowth(state, { kind: 'reclaim', objectId: o.id }).ok));
        const route = spare ? '可在铸剑炉炼魄' : grand ? '可挂机炼魄' : state.bestTowerWave ? '可在已通关层巡守' : '先过塔首层开启巡守';
        return { kind: 'weapon_star_cap', focusResource: 'relicEssence', shortfall: essence, expectedGainPct: gain,
          system: !essence ? 'gear' : spare ? 'forge' : 'combat', anchor: !essence ? 'gear-enhance' : spare ? 'forge-trial' : 'tower-enter',
          headline: '主兵升星破限', tone: essence ? 'jade' : 'gold',
          causeAction: `淬锋已满，${essence ? '还差' + essence + '器魄，' + route : credit ? '用已有星数升星' : '升星可继续强化'}，星威提升${gain}%。` };
      }
      if (target) {
        const cost = enhanceCumulativeCost(target) - enhanceCumulativeCost(level);
        const shortfall = Math.max(0, cost - state.spiritStones);
        const gain = pct(weaponDamageRatio(state, weapon.id, target));
        const title = '淬锋至' + target + '级';
        const near = state.spiritStones >= trainingPrice24('enhance', level + 1).stones && shortfall <= cost * .2;
        if (!shortfall || near) offer({ kind: 'weapon_enhance_spike', focusResource: 'spiritStones', shortfall,
          expectedGainPct: gain, system: 'gear', anchor: 'gear-enhance', headline: title,
          causeAction: shortfall ? `可先淬锋一级，再攒${shortfall}灵石到${target}级，主兵倍率提升${gain}%。`
            : `至多花${cost}灵石，主兵倍率提升${gain}%。` }, gain * (blocked ? 2 : 1));
        else if (open('combat')) candidates.push({ score: blocked ? 30 : 5, action: farm(shortfall, title, gain) });
      }
    }
  }

  if (open('meridian')) {
    const strikes = (s: typeof stats) => s.swordDamage * s.swordCount * s.swordAttackSpeed;
    for (const node of ALL_MERIDIANS) {
      if (!canUnlockMeridian({ ...state, qi: Infinity }, node)) continue;
      const shortfall = Math.max(0, Math.ceil(node.qiCost - state.qi));
      const after = computeDerivedStats({ ...state, qi: Math.max(0, state.qi - node.qiCost),
        unlockedMeridians: [...state.unlockedMeridians, node.id] });
      const qi = pct(after.qiPerSec / stats.qiPerSec);
      const hit = pct(strikes(after) / strikes(stats));
      const spirit = pct(after.spiritPerSec / stats.spiritPerSec);
      const gain = Math.max(qi, hit, spirit);
      const benefit = gain === hit ? '飞剑输出' : gain === qi ? '聚灵' : '神识恢复';
      const priority = node.id === 'small_cycle' && gap('cycle') ? 300 : Math.max(1, qi, blocked ? hit * 2 : hit, spirit);
      offer({ kind: 'meridian_node', focusResource: 'qi', shortfall, expectedGainPct: gain || null,
        system: 'meridian', anchor: 'meridian-' + node.id, headline: '冲开' + node.name,
        causeAction: (shortfall ? `吐纳再攒${shortfall}灵气，` : '') + `冲开${node.name}，` +
          (gain ? `${benefit}提升${gain}%。` : '打通后续经脉。') }, shortfall ? 1 + 3 / (1 + shortfall) : priority);
    }
  }

  if (open('cave') && (gap('qi') || gap('cave'))) {
    const plan = planCaveTemplate(state, 'qi');
    for (const supplement of [false, true]) {
      const cost = supplement ? plan.cost : 0;
      if (!cost && !plan.changed) continue;
      const caveGrid = supplement ? plan.withNew : plan.grid;
      const after = computeDerivedStats({ ...state, caveGrid });
      const gain = pct(after.qiPerSec / stats.qiPerSec);
      if (gain <= 0) continue;
      const shortfall = Math.max(0, cost - state.spiritStones);
      const action = supplement ? '补齐聚灵冲境阵' : '重排聚灵冲境阵';
      offer({ kind: 'cave_qi_engine', focusResource: supplement ? 'spiritStones' : 'qi', shortfall,
        expectedGainPct: gain, system: 'cave', anchor: 'cave-layout', headline: action,
        causeAction: (shortfall ? `推塔再攒${shortfall}灵石，` : '') + action + `，聚灵提升${gain}%。` },
      shortfall ? 2 : gain * (blocked ? .25 : 1));
    }
  }

  if (open('alchemy') && !activePracticeTrial(state)?.rules.forbidPills) {
    const slot = state.battlePillSlots.findIndex(id => !id || !state.pills[id]);
    if (slot >= 0) for (const id of Object.keys(state.pills)) {
      const slots = equipBattlePill(state, slot === 0 ? 0 : 1, id);
      if (!slots || state.battlePillSlots.includes(id)) continue;
      const effects = prepareBattleMedicine({ ...state, battlePillSlots: slots }, () => 1).effects;
      const gain = (PILL_MAP[id].basePillId ?? id) === 'battle_fury' ? pct(1 + effects.fury) : null;
      offer({ kind: 'alchemy_power_pill', focusResource: 'herb', shortfall: 0, expectedGainPct: gain,
        system: 'alchemy', anchor: 'alchemy-pills', headline: '装上战备丹',
        causeAction: `装入${PILL_MAP[id].name}，下次入塔即可生效。` }, (gain ?? 20) * (blocked ? 2 : 1));
    }
    const privileges = alchemyPrivileges(state);
    const fire = alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined;
    const recipe = !state.alchemy.batch && CRAFTABLE_PILLS.find(p => isKnownRecipe(p, state.learnedRecipes) &&
      hasIngredients(p, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials));
    if (recipe) offer({ kind: 'alchemy_power_pill', focusResource: 'herb', shortfall: 0, expectedGainPct: null,
      system: 'alchemy', anchor: 'furnace', headline: '开炉炼丹',
      causeAction: `灵草已齐，可炼${recipe.name}，抓住压炉时机提升品质。` }, blocked ? 35 : 15);
  }
  if (state.realmIndex >= 2) for (const id of DAO_IDS) {
    const dao = daoTierStatus(state, id);
    if (!dao.ready || !dao.detail) continue;
    offer({ kind: 'dao_specialization', focusResource: dao.system === 'alchemy' ? 'herb' : 'qi',
      shortfall: 0, expectedGainPct: null, system: dao.system, anchor: 'shell:dao:' + id,
      headline: '专精大道破壁', causeAction: `${dao.detail.title}条件已齐，立即升阶解锁新能力。` },
    (blocked ? 80 : 40) + dao.tier);
  }
  return candidates.sort((a, b) => b.score - a.score)[0]?.action ?? (grand && gap('tower') ? advance() : null);
}
