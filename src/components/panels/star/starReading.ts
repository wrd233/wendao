import { DEDUCTION_SPIRIT_COST } from '../../../data/attributes';
import type { StarCoreId } from '../../../data/starCores';
import { DEDUCTION_EXCHANGE_LIMIT, type TalentNode } from '../../../data/talents';
import { talentPointLimit } from '../../../engine/constellationEngine';
import { myriadDeduce } from '../../../engine/progressionEngine';
import { deductionTalentCost } from '../../../engine/talentEngine';
import type { GameState } from '../../../types/game';
import type { StatId } from '../../../types/modifiers';

const benefits: Partial<Record<StatId, string>> = {
  qiPerSec: '吐纳速度', caveLaserDps: '星轨威力', swordDamage: '飞剑伤害', swordAttackSpeed: '出剑速度',
  herbGrowthSpeed: '灵草生长', poisonDamageMultiplier: '毒伤', dropRateMultiplier: '掉落',
  spiritPerSec: '神识恢复', spiritMax: '神识上限', swordTrueFraction: '飞剑真伤',
  thunderDamageMultiplier: '落雷威力', ultimateDamageMultiplier: '神通威力',
};

// 只描述星印本身。星核、主宫等带来的实际总变化另由 BuildChanges 展示。
export function starBenefit(node: TalentNode) {
  if (node.description === '每重提升对应星脉的收益。' || node.description === '增加飞剑真伤。') {
    const mod = node.modifiers[0];
    const label = benefits[mod.stat];
    if (label) {
      const percent = Math.round((mod.bucket === 'more' ? mod.value - 1 : mod.value) * 100);
      return (node.maxRank > 1 ? '每重' : '') + label + ' +' + percent + '%';
    }
  }
  if (node.id === 'sword_streak') return '连斩每次剑伤 +4%，最多 12 层。5 秒内再斩可续。';
  if (node.id === 'sword_break') return '暴击时有 22% 机会再加强，削去塔中 30% 防护。';
  if (node.id === 'cave_mason') return '建筑升阶少花 25% 灵石和灵气。';
  if (node.id === 'body_rage') return '暴击更强，还能吸血。';
  if (node.id === 'fortune_reroll') return '仙坊刷新打 7 折。';
  if (node.id === 'spirit_infusion') return '弟子灌顶少花 40% 灵气。';
  if (node.id === 'spirit_deduce') return '燃念所得星光 ×1.6。';
  if (node.id === 'thunder_ward') return '渡劫、引雷护法少花约 35% 神识。';
  if (node.id === 'sword_many') return '飞剑 +3，出剑速度 +40%。';
  if (node.id === 'fortune_broker') return '仙坊打 8 折，多锁 2 件，奇货更常见。';
  if (node.id === 'fusion_sword') return '飞剑 +1，出剑速度 +30%。';
  if (node.id === 'fusion_iron') return '飞剑真伤 +15%。';
  if (node.id === 'body_apex') return '每场战斗首次濒死，气血回到 30%。';
  if (node.id === 'sword_apex') return '剑意叠满 5 层降剑雨。论道每 5 剑追一道剑影。';
  if (node.id === 'spirit_unified') return '神识每上 1 档，实战、分身和宗门收益 +12%，最多 4 档。';
  return node.description.replace(/(?:提高|增加|加快|齐增)([一两三四五六七八])成/g,
    (_, digit: string) => ' +' + ('〇一两三四五六七八'.indexOf(digit) * 10) + '%');
}

const coreNames: Partial<Record<StarCoreId, string>> = {
  boundary_core: '可跳过 1 颗前星，镇宫星印除外。',
  constellation_core: '星宿出手频率 +45%。',
  set_core: '每项套装效果添 15% 伤害，叠多后涨得慢。',
  dual_core: '神识上限添剑伤，灵气添气血。',
  dawn_core: '神识上限越高，灵田长得越快。',
};

export function coreBenefit(core: { id: StarCoreId; description: string }) {
  return coreNames[core.id] ?? core.description.replace('宫星重收益提高 25%', '宫每重点亮效果 +25%');
}

// 原动作 myriadDeduce(1) 用尽神识，100 是起用门槛而非本次花费。
// 预览与动作共用纯函数，够点时即使不够再燃一次也能兑换。
export function enlightenment(s: GameState) {
  const price = deductionTalentCost(s);
  const more = s.realmIndex >= 1 && s.deductionTalentExchanges < DEDUCTION_EXCHANGE_LIMIT &&
    s.talentPointsEarned < talentPointLimit(s);
  const burn = s.spirit >= DEDUCTION_SPIRIT_COST ? myriadDeduce(s, 1) : null;
  const stars = burn?.deductionPoints ?? s.deductionPoints;
  const point = more && stars >= price;
  const benefit = point ? '悟道点 +1' : more ? '星光 ' + Math.floor(stars * 10) / 10 + '/' + price :
    '星光 +' + (stars - s.deductionPoints).toFixed(1);
  return { burnsAll: !!burn, canUse: !!burn || point, benefit };
}
