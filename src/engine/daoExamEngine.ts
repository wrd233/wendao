import { MORTAL_MASTERS, type GauntletBoonId } from '../data/arena';
import { DAO_LADDER, type DaoGap, type DaoTargetTier } from '../data/daoLadder';
import { SWORD_TOMB_BOONS, SWORD_TOMB_STAGES } from '../data/swordDao';
import { SINGULARITIES } from '../data/singularities';
import type { GameState, SingularityId } from '../types/game';
import { daoExamTerms, daoTierStatus } from './daoLadderEngine';
import { canEnterSwordTomb } from './swordDaoEngine';
import type { DuelOpponent } from './combat/duelPatterns';
import type { DuelResult } from './combat/DuelEngine';

export type ClosedDaoTrial = { kind: 'exam'; dao: SingularityId } | { kind: 'tomb' };

export const swordTombBoonChoices = (state: GameState): readonly GauntletBoonId[] => {
  const stage = state.swordTrials.tombCleared;
  if (stage === 0 || stage >= SWORD_TOMB_STAGES.length || state.swordTrials.tombBoons.length === stage) return [];
  return SWORD_TOMB_BOONS[stage - 1].filter((id) => !state.swordTrials.tombBoons.includes(id));
};

export function closedDaoTrial(state: GameState, trial: ClosedDaoTrial) {
  if (trial.kind === 'tomb') {
    if (!canEnterSwordTomb(state) || swordTombBoonChoices(state).length) return null;
    const stage = state.swordTrials.tombCleared;
    const { name, patterns } = SWORD_TOMB_STAGES[stage];
    const template = arenaExamTemplate(6);
    const opponent: DuelOpponent = {
      ...template, id: `sword-tomb-${stage}`, name, patterns, arenaTheme: 'sword',
      maxHp: template.maxHp * (.55 + .09 * stage), damage: template.damage * (.65 + .07 * stage),
      forceAwakening: true,
      openingLine: '剑影守关。先主动命中，再以战技、弹反或神通斩开后相。',
      awakeningLine: '剑影回锋。再以主动招式命中破关。',
    };
    return { opponent, stage, dao: 'gear_soul' as const, tier: 5 as const, terms: daoExamTerms(state, 'gear_soul', 0), ruler: false };
  }

  const { dao } = trial;
  const { canExam, detail, tier, next } = daoTierStatus(state, dao);
  if (!canExam || !detail?.terms || !next) return null;
  const reached = (tier + 1) as DaoTargetTier;
  const ruler = dao === 'gear_soul' && reached === 7;
  const ancestral = dao === 'sect_court' && reached === 7
    ? [...state.sectSteles].sort((a, b) => b.art.score - a.art.score)[0] : undefined;
  const template = arenaExamTemplate(dao === 'gear_soul' && reached === 3 ? 4 : next[1]);
  const { terms } = detail;
  const examName = ancestral
    ? '九州老祖联军'
    : reached === 7
      ? (dao === 'gear_soul' ? '古剑尊'
        : dao === 'cave_world' ? '天阵古尊'
          : dao === 'market_tycoon' ? '万宝财尊'
            : dao === 'talent_sovereign' ? '星道古尊'
              : `${DAO_LADDER[dao].name}尊者考官`)
      : `${DAO_LADDER[dao].name}考官`;
  const opponent: DuelOpponent = {
    ...template, id: `dao-${dao}-${reached}`,
    name: examName,
    maxHp: template.maxHp * terms.examHp,
    damage: template.damage * terms.examAttack,
    forceAwakening: true,
    openingLine: ancestral ? `「${ancestral.name}」道碑随阵。亲手出招压住联军阵眼。` : '手动出招命中即可把对手逼入第二阶段。',
    awakeningLine: terms.gap ? `提前越 ${terms.gap} 境挑战中。用主动招式破定或格挡反击收尾。` : '继续手动命中对手即可拿下本阶通关证明。',
  };
  return { opponent, dao, tier: reached, terms, ruler, stage: -1, ancestral };
}

function arenaExamTemplate(realm: number): DuelOpponent {
  const { maxHp, damage, speed, preferredRange, patterns, arenaTheme } =
    MORTAL_MASTERS.find((master) => master.realmIndex >= realm) ?? MORTAL_MASTERS[MORTAL_MASTERS.length - 1];
  return { id: '', name: '', maxHp, damage, speed, preferredRange, patterns, arenaTheme, openingLine: '', awakeningLine: '' };
}

export function settleClosedDaoTrial(state: GameState, trial: ClosedDaoTrial,
  ticket: { stage: number; tier: DaoTargetTier; terms: { gap: DaoGap } }, result: DuelResult): Partial<GameState> | null {
  if (result !== 'victory') return null;
  const current = closedDaoTrial(state, trial);
  if (!current || current.stage !== ticket.stage || current.tier !== ticket.tier || current.terms.gap > ticket.terms.gap) return null;
  if (trial.kind === 'exam') {
    return { swordTrials: { ...state.swordTrials, exams: {
      ...state.swordTrials.exams,
      [trial.dao]: { ...state.swordTrials.exams[trial.dao], [ticket.tier]: ticket.terms.gap },
    } } };
  }
  const stage: (typeof SWORD_TOMB_STAGES)[number] = SWORD_TOMB_STAGES[ticket.stage];
  return {
    swordTrials: { ...state.swordTrials, tombCleared: ticket.stage + 1 },
    ...('scroll' in stage ? { swordGrimoire: [...new Set([...state.swordGrimoire, stage.scroll])] } : {}),
  };
}

export const closedDaoTrialTitle = (trial: ClosedDaoTrial) =>
  trial.kind === 'tomb' ? '古剑冢 · 沉潭试炼' : SINGULARITIES[trial.dao].systemName;
