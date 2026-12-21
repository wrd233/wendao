import type { NextDecision, NextReason } from '../engine/nextAction';
import type { RewardPreview } from '../engine/chapterRewards';
import { MAIN_QUEST, STORY_GOAL_DETAILS } from '../data/mainQuest';
import { REALMS } from '../data/realms';

const actions: Partial<Record<NextReason,string>> = {
  'first-breath': '点一下「吐纳引气」',
  'gather-for-node': '再吐纳一口',
  'open-node': '冲开一处穴位',
  'try-tower': '登塔，试试身手',
  'compare-gear': '看看两件法宝的得失',
  'decide-gear': '换上或保留原装',
  'retry-tower': '再战一场，试试这套打法',
  'minor-pass': '冲开小境界', 'major-pass': '查看破境条件', ascension:'准备飞升',
  'immortal-complete': '仙阶已圆满', 'immortal-rank':'晋升仙阶', destiny:'选定命格',
  'pending-ritual':'先完成眼前的仪式',
  'chapter-boss':'挑战宿敌','chapter-choice':'选一份章赏',
  'chapter-won':'宿敌已败','chapter-realm':'先提升境界',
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
  const id = d.step ?? (d.target.kind==='goal' ? d.target.id : null);
  if (d.reason === 'open-node') return '冲开' + (MERIDIAN_NODES.find(n=>n.id===d.entityId)?.name ?? '穴位');
  if (d.reason === 'cultivation-gap') return '准备破境';
  return actions[d.reason] ?? (id && (MAIN_QUEST.find(s=>s.id===id)?.title ??
    STORY_GOAL_DETAILS[id as keyof typeof STORY_GOAL_DETAILS]?.title)) ?? (d.system && SYSTEM_LABELS[d.system]) ?? '继续修行';
}

export function detailFor(d: NextDecision, qi?:number) {
  if (d.reason==='mastered-no-record')return '补记本章，已学的功夫照常可用';
  if (d.reason==='gather-for-node' && qi!==undefined) {
    const first=MERIDIAN_NODES.find(n=>n.id==='qi_1');
    if(first && first.qiCost>qi)return first.name+'还差 '+Math.ceil(first.qiCost-qi)+' 灵气';
  }
  const need = d.requirement;
  if (need?.id === 'realm') return '修至' + REALMS[need.progress.required].name;
  if (need?.id === 'tower') return '还差 ' + need.progress.gap + ' 层';
  if (need?.id === 'qi') return '还差 ' + formatNumber(Math.ceil(need.progress.gap)) + ' 灵气';
  if (need?.id === 'dao-proof') return '剑、丹、阵任选一道';
  if (d.reason === 'first-breath') return '灵气可用来冲开穴位';
  if (d.reason === 'open-node') {
    const node=MERIDIAN_NODES.find(n=>n.id===d.entityId);
    return node ? '用 '+node.qiCost+' 灵气，'+(node.id==='qi_1'?'每息聚气更快':node.description) : '';
  }
  if (d.reason === 'try-tower') return '击退群妖，找件趁手的法宝';
  if (d.reason === 'compare-gear') return '先看变化，再决定换不换';
  if (d.reason === 'chapter-choice') return '只选一份，领取后迎战宿敌';
  const p = need?.progress ?? d.stepProgress ?? d.progress;
  return p && p.required>1 && p.gap ? formatNumber(p.current)+' / '+formatNumber(p.required) : '';
}

export function destination(d: NextDecision) {
  if (d.sheet?.startsWith('shell:dao:')) return '看阶碑';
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
