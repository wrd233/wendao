import { SOFT_CAPS } from '../../../data/balance';
import type { LawConfig, LawRules } from '../../../data/laws';
import { LAW_SEALS, lawName } from '../../../data/starDao/laws';
import { daoTier } from '../../../engine/daoLadderEngine';
import { activeLaws, canLearnLaw, creditDaoEssence, lawRules, lawSlots, sweepEssence } from '../../../engine/lawEngine';
import { offlineEfficiencyCap } from '../../../engine/offlineEngine';
import { legacyUnsealScale, scaleBonus } from '../../../engine/phantomEngine';
import { towerBenefits } from '../../../engine/towerProgress';
import type { GameState } from '../../../types/game';

type Sky = Parameters<typeof lawRules>[0] & Parameters<typeof offlineEfficiencyCap>[0]
  & Pick<GameState, 'daoEssence' | 'earnedSchoolSeals' | 'imprintedSweepWave' | 'sweepSerial' | 'activeSchoolId'>;
export type LawMoment = { dewFull: boolean; trips: number; starChain: boolean };
type Mode = 'sealed' | 'short' | 'learn' | 'replace' | 'weave' | 'woven';

const row = (title: string, off: string, on: string, cost?: string) => ({ title, off, on, cost });
const value = (n: number) => String(Number(n.toFixed(4)));
const percent = (n: number) => value(n * 100) + '%';
const factor = (n: number) => '×' + value(n);

function compare(s: Sky, r: LawRules, now?: LawMoment): { rows: ReturnType<typeof row>[]; detail: string } {
  if (r.novaCharge && r.toxinThreshold) {
    const seal = s.earnedSchoolSeals.includes('jiuyou') ? scaleBonus(1.30, legacyUnsealScale(s.realmIndex)) : 1;
    return {
      rows: [
        row('丹毒开始减效', value(SOFT_CAPS.toxicity.threshold * seal), value(r.toxinThreshold * seal)),
        row('毒爆回神通', '无', r.novaCharge.amount + ' 点'),
      ],
      detail: '超出部分效果变弱。登塔时，神通未满，每次毒爆积 ' + percent(r.novaCharge.chance) +
        '，积满回神通。幻境里改为按此几率触发。' + (seal > 1 ? '已计九幽道印。' : ''),
    };
  }
  if (r.counterResonance) return {
    rows: [row('五行相克时产出', '−35%', '+' + percent(r.counterResonance))],
    detail: '洞府中相克的两处改为互相增益，受克的丹台仍能淬炼废丹。',
  };
  if (r.redCrit) return {
    rows: [
      row('暴击蓄满再追一剑', '无', factor(r.redCrit.damage)),
      row('剑影引雷伤害', '无', factor(r.redCrit.shadowThunder)),
    ],
    detail: '登塔时飞剑暴击后敌人还活着，就积 ' + percent(r.redCrit.chance) +
      '，蓄满再追一剑。虚空剑影还能引雷。',
  };
  if (r.offlineBounty && r.dewYield && r.offlineHours) {
    const bare = offlineEfficiencyCap({ ...s, equippedLaws: [] }) / 3600;
    const bounty = r.offlineBounty;
    return {
      rows: [
        row('满效闭关', bare + ' 小时', bare + r.offlineHours + ' 小时'),
        row('溢灵凝露', '×1', factor(r.dewYield)),
        row('满效每 ' + bounty.intervalHour + ' 小时', '无', '灵材 +1'),
      ],
      detail: '高阶灵材有 ' + percent(bounty.chance) + ' 机会改收 ' + bounty.criticalYield + ' 份。' +
        (now?.dewFull ? '凝露已满，先用再蓄。' : '灵气溢出才凝露。'),
    };
  }
  if (r.incenseCrit) return {
    rows: [row('合击蓄满时伤害', '×1', factor(r.incenseCrit.damage))],
    detail: '登塔时每次护宗合击积 ' + percent(r.incenseCrit.chance) +
      ' 香火，积满再引天雷与星轨。',
  };
  if (r.towerWardBreak) return {
    rows: [row('削去敌人剩余防护', '0%', percent(r.towerWardBreak))],
    detail: '护甲、净毒和不动明王都算。敌人没有防护时，伤害不变。',
  };
  if (r.cropCopies && r.mutationChance) return {
    rows: [
      row('每次收获灵草', '1 株', r.cropCopies + ' 株'),
      row('额外异变机会', '0%', '+' + percent(r.mutationChance)),
    ],
    detail: '只多收原药，不多试一次异变。普通药草的异变机会不超过 45%，留养珍株除外。',
  };
  if (r.travelGiftEvery) return {
    rows: [row('多带回一株星莲', '无', '每 ' + r.travelGiftEvery + ' 趟')],
    detail: '分身再走 ' + (r.travelGiftEvery - (now?.trips ?? 0) % r.travelGiftEvery) +
      ' 趟，就能多带一株太古星辰莲，不必先拆信。',
  };
  if (r.laserEcho) return {
    rows: [row('星轨再打一人', now?.starChain ? '55%' : '无', percent(r.laserEcho))],
    detail: '余光的伤害按原来那道星轨算。' +
      (now?.starChain ? '你已有星轨折射，织入后只算此法。' : '') +
      '论道若只剩一人，余光也可落回他身上。',
  };
  if (r.ultimateRefund) return {
    rows: [
      row('神通每中一敌回气', '不回气', r.ultimateRefund.perTarget + ' 点'),
      row('一式至多回', '无', r.ultimateRefund.max + ' 点'),
    ],
    detail: '余波打中的敌人也算。',
  };
  if (r.sweepEchoEvery) {
    const n = r.sweepEchoEvery;
    const wave = Math.min(s.imprintedSweepWave, s.bestTowerWave);
    const rows = [row('自己闭关扫塔', n + ' 趟', n + 1 + ' 趟')];
    // The seal adds one run for a whole interval regardless of carry. Project only
    // those runs, excluding new tower victories, incense and unrelated income.
    const rate = towerBenefits(s).offlineRate * (s.activeSchoolId === 'xingqiong' ? 1.75 : 1);
    const earned = (runs: number) => {
      const base = sweepEssence(wave, s.sweepSerial + runs) - sweepEssence(wave, s.sweepSerial);
      return Number((creditDaoEssence(s.daoEssence, base * rate) - s.daoEssence).toFixed(2)) + ' 缕';
    };
    if (wave >= 50) rows.push(row('扫塔道韵约得', earned(n), earned(n + 1)));
    const route = wave === 0 ? '尚未拓印，须先到锁妖塔留下塔影。' :
      wave < 50 ? '现有第 ' + wave + ' 层塔影，拓印至 50 层才有道韵。' :
        '照第 ' + wave + ' 层塔影，若再扫 ' + n + ' 趟，' +
          (earned(n) === earned(n + 1) ? '这次多走一趟，道韵仍与先前相同。' : '多走的一趟也能寻得道韵。');
    return { rows, detail: route + '只添本体闭关所获，分身不在此列。' };
  }
  if (r.lifeGuardCharge) return {
    rows: [row('每层免死一次', '无', r.lifeGuardCharge + ' 点', '耗神通')],
    detail: '受致命伤时，神通够用才能挡住，留下 1 点气血。',
  };
  return { rows: [], detail: '合体后可领悟并织入法则。' };
}

/**
 * 每道法则拥有独立的规则项。只比较这一道有无，不替玩家挤掉满席中的任何一席。
 * 在位时取实际装配的结果；试读时用同一人的仙阶、真法与道阶单独问法，不伪造亲证。
 */
export function readLaw(s: Sky, law: LawConfig, now?: LawMoment) {
  const capacity = lawSlots(s);
  const seats = activeLaws(s);
  const free = seats.length < capacity;
  const learned = s.learnedLaws.includes(law.id);
  const woven = seats.includes(law);
  const verified = learned && !!s.daoEvidence.verifiedLaws?.includes(law.id);
  const boosted = verified && daoTier(s, 'talent_sovereign') >= 3;
  const mode: Mode = !capacity ? 'sealed' : woven ? 'woven' : learned ? free ? 'weave' : 'replace' :
    canLearnLaw(s, law) ? 'learn' : 'short';
  const rules = lawRules(woven ? s : { ...s, learnedLaws: [law.id], equippedLaws: [law.id] });
  // 实装时可能还有别道。只抽取本法的效果，不把另一道的权柄重说一次。
  const own: LawRules = {};
  for (const key of Object.keys(law.rules)) {
    if (Object.hasOwn(rules, key)) Object.assign(own, { [key]: rules[key as keyof LawRules] });
  }
  return {
    ...LAW_SEALS[law.id], ...compare(s, own, now), name: lawName(law.id),
    mode, free, learned, woven, verified, boosted,
  };
}

export type LawReading = ReturnType<typeof readLaw>;
