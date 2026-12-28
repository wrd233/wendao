import { GRAND_DOMAINS } from '../data/grandTower';
import {
  GRAND_ABYSS_BAND_SIZE,
  MORTAL_GRAND_CAP,
  STAGES_PER_DOMAIN,
  toGrandStageRef,
  type HorizonMilestone,
} from '../data/grandTowerContract';
import { IMMORTAL_RANKS } from '../data/heartDemon';
import type { GameState } from '../types/game';

const milestones = GRAND_DOMAINS.flatMap((domain, i) =>
  domain.unlocks.map(([slot, kind, title, badge]) => ({ stage: i * STAGES_PER_DOMAIN + slot, kind, title, badge })),
);

export function readHorizonMilestones(state: Pick<GameState, 'bestTowerWave'>, count = 2): HorizonMilestone[] {
  const best = state.bestTowerWave;
  const limit = Number.isSafeInteger(count) && count > 0 ? count : 0;
  const ahead = milestones.filter((m) => m.stage > best).slice(0, limit);
  let band = Math.floor(Math.max(0, best - MORTAL_GRAND_CAP) / GRAND_ABYSS_BAND_SIZE);
  while (ahead.length < limit) {
    const rank = IMMORTAL_RANKS[band++];
    const stage = MORTAL_GRAND_CAP + band * GRAND_ABYSS_BAND_SIZE;
    if (!Number.isSafeInteger(stage)) break;
    ahead.push({ stage, kind: 'boss', title: rank?.[2] ?? '混沌魔主', badge: rank?.[0] ?? '深渊仙印' });
  }
  return ahead.map((m) => ({
    ...m,
    label: toGrandStageRef(m.stage).label,
    stagesAway: m.stage - best,
    previewSummary: m.title + ' · ' + m.badge,
  }));
}
