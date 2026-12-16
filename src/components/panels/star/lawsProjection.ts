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

const row = (title: string, off: string, on: string) => ({ title, off, on });
const value = (n: number) => String(Number(n.toFixed(4)));
const percent = (n: number) => value(n * 100) + '%';
const factor = (n: number) => '×' + value(n);

function compare(s: Sky, r: LawRules, now?: LawMoment): { rows: ReturnType<typeof row>[]; detail: string } {
  if (r.novaCharge && r.toxinThreshold) {
    const seal = s.earnedSchoolSeals.includes('jiuyou') ? scaleBonus(1.30, legacyUnsealScale(s.realmIndex)) : 1;
    return {
      rows: [
        row('化毒渐缓处', value(SOFT_CAPS.toxicity.threshold * seal), value(r.toxinThreshold * seal)),
        row('毒爆回气', '无', r.novaCharge.amount + ' 点'),
      ],
      detail: '丹毒过此数，化力渐缓。登塔时神通未满，每次毒爆积 ' + percent(r.novaCharge.chance) +
        '，积满回气。幻境则照这个成数试一次。' + (seal > 1 ? '已计九幽道印。' : ''),
    };
  }
  if (r.counterResonance) return {
    rows: [row('每处五行相克', '−35%', '+' + percent(r.counterResonance))],
    detail: '洞府里相克的两处改生混元共鸣。受克的丹台，仍可淬炼废丹。',
  };
  if (r.redCrit) return {
    rows: [
      row('重瞳追剑', '无', factor(r.redCrit.damage)),
      row('剑影引雷', '无', factor(r.redCrit.shadowThunder)),
    ],
    detail: '登塔时飞剑暴击而敌未倒，便积 ' + percent(r.redCrit.chance) +
      '，蓄满便照此击再追一剑。若有虚空剑影，影落时还可按剑伤引雷。',
  };
  if (r.offlineBounty && r.dewYield && r.offlineHours) {
    const bare = offlineEfficiencyCap({ ...s, equippedLaws: [] }) / 3600;
    const bounty = r.offlineBounty;
    return {
      rows: [
        row('满效闭关', bare + ' 小时', bare + r.offlineHours + ' 小时'),
        row('溢灵凝露', '×1', factor(r.dewYield)),
        row('每满 ' + bounty.intervalHour + ' 小时', '无添收', '添 1 份'),
      ],
      detail: '满效时每过 ' + bounty.intervalHour + ' 小时添收高阶灵材。每回有 ' +
        percent(bounty.chance) + ' 机会改收 ' + bounty.criticalYield + ' 份。' +
        (now?.dewFull ? '凝露已满，先用去些才能再蓄。' : '灵气溢出时才凝露。'),
    };
  }
  if (r.incenseCrit) return {
    rows: [row('合击扬威时', '×1', factor(r.incenseCrit.damage))],
    detail: '须先有护宗合击。登塔时每次合击积 ' + percent(r.incenseCrit.chance) +
      ' 香火，积满一击扬威，天雷与星轨余波一同落下。',
  };
  if (r.towerWardBreak) return {
    rows: [row('化去余防', '0%', percent(r.towerWardBreak))],
    detail: '先看敌人还剩多少护持，再削去其中一部分。护甲、净毒与不动明王都算；本就不设防时，伤势不变。',
  };
  if (r.cropCopies && r.mutationChance) return {
    rows: [
      row('每熟一回', '1 株', r.cropCopies + ' 株'),
      row('异变机会另加', '0%', '+' + percent(r.mutationChance)),
    ],
    detail: '只增原药，不多试一次异变。能异变的药草，平日的异变机会至多四成半。留养珍株不在此列。',
  };
  if (r.travelGiftEvery) return {
    rows: [row('另得一株星莲', '无', '每 ' + r.travelGiftEvery + ' 趟')],
    detail: '从眼下算，分身再走 ' + (r.travelGiftEvery - (now?.trips ?? 0) % r.travelGiftEvery) +
      ' 趟，便会多带一株太古星辰莲。不必先拆信。',
  };
  if (r.laserEcho) return {
    rows: [row('登塔星轨折射', now?.starChain ? '55%' : '无', percent(r.laserEcho))],
    detail: '登塔时，星轨照过一人，再把余光折向另一人。' +
      (now?.starChain ? '你已有引星之力，织入后只取此法，不多折一道。' : '') +
      '论道若只剩一人，余光也可落回他身上。',
  };
  if (r.ultimateRefund) return {
    rows: [
      row('神通每中一敌', '不回气', r.ultimateRefund.perTarget + ' 点'),
      row('一式至多回', '无', r.ultimateRefund.max + ' 点'),
    ],
    detail: '老祖神通落在人群中，余波打中的敌人也算。下一式神通便不必从头攒起。',
  };
  if (r.sweepEchoEvery) {
    const n = r.sweepEchoEvery;
    const wave = Math.min(s.imprintedSweepWave, s.bestTowerWave);
    const rows = [row('本体每扫 ' + n + ' 趟', n + ' 趟', n + 1 + ' 趟')];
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
    rows: [row('以神通护命', '无', r.lifeGuardCharge + ' 点')],
    detail: '每层可挡一次致命伤。神通够用才会消耗 ' + r.lifeGuardCharge + ' 点，留下最后 1 点气血。',
  };
  return { rows: [], detail: '合体时，方能将这一道织入星穹。' };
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
