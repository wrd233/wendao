import type { NextDecision, NextReason } from '../engine/nextAction';
import type { RewardPreview } from '../engine/chapterRewards';
import { MAIN_STORY_SCRIPTS } from '../data/storyScript';
import { MAIN_QUEST, STORY_CHAPTER_MAP, STORY_GOAL_DETAILS } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import { enhanceStepDelta, trainingPrice24 } from '../engine/natalCraft/growth/training';

const actions: Partial<Record<NextReason,string>> = {
  'first-breath': '点人物打坐吐纳',
  'gather-for-node': '继续吐纳攒灵气',
  'open-node': '冲开穴位',
  'try-tower': '闯锁妖塔，夺首件神兵',
  'compare-gear': '换上刚得的新兵刃',
  'decide-gear': '选一把兵刃出战',
  'enhance-gear': '花灵石淬锋主兵刃',
  'retry-tower': '携剑杀回锁妖塔',
  'minor-pass': '点破境印突破小境', 'major-pass': '查看破境条件', ascension:'准备飞升',
  'immortal-complete': '仙阶已圆满', 'immortal-rank':'晋升仙阶', destiny:'选定命格',
  'pending-ritual':'先完成眼前的仪式',
  'chapter-boss':'补战剧情精英',
  'chapter-won':'精英已败','chapter-realm':'先提升境界',
  'fixed-reward':'领取任务奖','reward-capacity':'为凝露留出位置','reward-system':'奖励所需的修行尚未开启',
  'mastered-no-record':'本世还未亲手吐纳',
  'needs-tower-record':'先登塔，再拓印','needs-imprint':'留下塔层拓印',
  'needs-sect-proof':'先修宗道，再为宗门取名',
  'resource-gap':'先蓄灵气','system-locked':'尚未开启',
  'side-stage':'领取支线奖励','side-progress':'继续支线',
  'dao-tier':'提升道阶','dao-exam':'参加道考','dao-proof':'完成升阶条件','dao-realm':'先提升境界',
  trial:'继续试炼','trial-inactive':'当前没有试炼','trial-finished':'试炼目标已达成',
  'return-dispatch':'查看分身传讯','return-relic':'查看新得的法宝','return-furnace':'查看停炉原因',
  'cave-qi':'到洞府看看灵气从何而来',
};

export function rewardProblem(p: RewardPreview) {
  if (p.ok) return '';
  const missing = p.entries.find(e => e.shortfall)?.shortfall;
  return ({
    capacity: missing ? `凝露还需腾出 ${missing} 滴，整份奖励为你保留` : '余量不足，奖励保留',
    'already-claimed':'已经领取', archived:'已结清', 'manual-recorded':'已记录吐纳，请领原任务奖',
    incomplete:'条件尚未满足','system-locked':'对应修行尚未开启','out-of-order':'先结清上一项任务',
    'unknown-target':'未找到这份奖励','invalid-choice':'选项已变，请重新选择',
    'session-changed':'存档已更换，请重开仙途录','save-failed':'保存失败，未领取，请重试',
  })[p.reason];
}

import { SYSTEM_LABELS } from '../data/systems';
import { MERIDIAN_NODES } from '../data/meridians';
import { formatNumber } from '../utils/format';
import { patchOpening } from './opening';

export function titleFor(d: NextDecision) {
  if (d.reason === 'chapter-choice' && d.target.kind === 'chapter')
    return MAIN_STORY_SCRIPTS[d.target.id].acts.climax.title + ' · 赴约抉择';
  if (d.chain) return d.chain.title;
  const id = d.step ?? (d.target.kind==='goal' ? d.target.id : null);
  if (d.reason === 'open-node') return '冲开「' + (MERIDIAN_NODES.find(n=>n.id===d.entityId)?.name ?? '穴位') + '」';
  if (d.reason === 'major-pass' && d.entityId === REALMS[1].id) return '点破境印，升至炼气圆满';
  if (d.reason === 'cultivation-gap') return '准备破境';
  return actions[d.reason] ?? (id && (MAIN_QUEST.find(s=>s.id===id)?.title ??
    STORY_GOAL_DETAILS[id as keyof typeof STORY_GOAL_DETAILS]?.title)) ?? (d.system && SYSTEM_LABELS[d.system]) ?? '继续修行';
}

export function detailFor(d: NextDecision, grandScale = false) {
  if (d.chain) return d.chain.tip;
  const need = d.requirement;
  if (need?.id === 'realm') return '修至' + REALMS[need.progress.required].name;
  if (need?.id === 'tower') return '还差 ' + need.progress.gap + ' 层';
  if (need?.id === 'qi') return '还差 ' + formatNumber(Math.ceil(need.progress.gap)) + ' 灵气';
  if (need?.id === 'dao-proof') return '剑、丹、阵任选一道';
  if (d.reason === 'first-breath') return '先聚第一口灵气，准备冲穴';
  if (d.reason === 'gather-for-node') return '攒够灵气就能冲开灵海穴';
  if (d.reason === 'open-node') {
    if (d.entityId === 'qi_1') {
      const qiBonus = MERIDIAN_NODES.find(n => n.id === 'qi_1')?.modifiers.find(m => m.stat === 'qiPerSec')?.value ?? 9;
      return `吐纳基础灵气 +${qiBonus}/秒，产速立刻翻倍`;
    }
    if (d.entityId === 'sword_1') return '凝聚第 2 柄飞剑，输出质变';
    return MERIDIAN_NODES.find(n => n.id === d.entityId)?.description ?? '打通下一段经脉';
  }
  if (d.reason === 'try-tower') return grandScale ? '闯锁妖塔赚灵石，迈向下一里程碑' : '斩妖赚灵石，首通第 3 层选兵刃';
  if (d.reason === 'compare-gear') return '对比伤害后立即可装备';
  if (d.reason === 'decide-gear') return '看清伤害，换新剑或保留原装';
  if (d.reason === 'enhance-gear')
    return `花 ${trainingPrice24('enhance', 1).stones} 灵石，主兵刃攻势 +${Math.round(enhanceStepDelta(1) * 100)}%`;
  if (d.reason === 'retry-tower') return grandScale ? '携新剑威进塔连闯，直推前方守关强敌' : '试试剑威，直冲第 5 层妖王';
  if (d.reason === 'major-pass' && d.entityId === REALMS[1].id) return '解锁藏剑阁，花灵石强化兵刃';
  if (d.reason === 'minor-pass') return '消耗灵气，向大境突破再进一步';
  if (d.reason === 'chapter-choice' && d.target.kind === 'chapter')
    return d.target.id === 'awakening' ? '沈律在塔前拦路，要你交出无字册。' : STORY_CHAPTER_MAP[d.target.id].opponent.openingLine;
  const p = need?.progress ?? d.stepProgress ?? d.progress;
  return p && p.required>1 && p.gap ? formatNumber(p.current)+' / '+formatNumber(p.required) : '';
}

export function destination(d: NextDecision) {
  if (d.sheet?.startsWith('shell:dao:')) return '看阶碑';
  if (d.reason === 'enhance-gear') return '去藏剑阁淬锋';
  if (d.reason === 'retry-tower') return '回塔试剑';
  if (d.reason === 'try-tower') return '进塔斩妖';
  if (d.reason === 'first-breath' || d.reason === 'gather-for-node') return '打坐吐纳';
  if (d.anchor==='breakthrough') return '看破境印';
  if (d.anchor==='dantian') return d.reason==='mastered-no-record' ? '去吐纳一次' : '找到丹田';
  if (d.anchor==='tower-enter') return '去塔门';
  return d.system && d.status !== 'wait' ? '去'+SYSTEM_LABELS[d.system] : '查看仙途录';
}

export function guideFor(d: NextDecision) {
  if (d.sheet === 'combat:prepare' && d.entityId)
    return {system:'combat' as const,anchor:'kit-compare-'+d.entityId,hint:titleFor(d),stepHint:detailFor(d)};
  if (d.system === 'gear') patchOpening({inspectId:d.entityId && (d.target.kind==='opening' || d.target.kind==='return') ? d.entityId : undefined});
  return {system:d.system!,anchor:d.anchor!,hint:titleFor(d),stepHint:detailFor(d)||undefined};
}
