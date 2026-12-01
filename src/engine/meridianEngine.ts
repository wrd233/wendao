import { immortalTalentRank } from '../data/ascension';
import { MERIDIAN_NODES } from '../data/meridians';
import { GOLDEN_CORE_REALM_INDEX } from '../data/realms';
import type { GameState, MeridianNodeConfig } from '../types/game';
import { settleCultivation } from './progressionEngine';

function availableMeridian(unlocked: string[], node: MeridianNodeConfig): boolean {
  return !unlocked.includes(node.id) && node.parents.every((parent) => unlocked.includes(parent));
}

export function canUnlockMeridian(
  state: Pick<GameState, 'qi' | 'unlockedMeridians'>,
  node: MeridianNodeConfig,
): boolean {
  return state.qi >= node.qiCost && availableMeridian(state.unlockedMeridians, node);
}

export function affordableMeridians(state: Pick<GameState, 'qi' | 'unlockedMeridians'>) {
  return MERIDIAN_NODES.filter((node) => canUnlockMeridian(state, node));
}

export function meridianOverclockCost(level: number) {
  return { qi: 2400 * (level + 1) ** 2, spirit: 45 + 18 * level };
}

export function overclockMeridian(state: GameState) {
  if (state.realmIndex < GOLDEN_CORE_REALM_INDEX || !state.unlockedMeridians.includes('small_cycle')) return null;
  const cost = meridianOverclockCost(state.meridianOverclockLevel);
  if (state.qi < cost.qi || state.spirit < cost.spirit) return null;
  return { qi: state.qi - cost.qi, spirit: state.spirit - cost.spirit, meridianOverclockLevel: state.meridianOverclockLevel + 1 };
}

export function meridianOverclockAttributes({ meridianFlowFocus: focus, meridianOverclockLevel: level }: GameState) {
  const growth = 36 * level ** .75;
  return {
    qiPower: growth * (focus === 'qi' ? 1 : .25),
    swordDao: growth * (focus === 'sword' ? 1 : .25),
    spiritSense: growth * (focus === 'spirit' ? 1 : .25),
  };
}

export function settleMeridianCultivation(
  state: GameState,
  qiRate: number,
  seconds: number,
  recalculateRate: (state: GameState) => number,
) {
  const opened: MeridianNodeConfig[] = [];
  let current = state;
  let remaining = seconds;
  let rate = qiRate;

  if ((state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state, 'primordial_memory') > 0) &&
    state.unlockedMeridians.length < MERIDIAN_NODES.length) {
    for (;;) {
      const candidates = MERIDIAN_NODES.filter((node) => availableMeridian(current.unlockedMeridians, node));
      const next = candidates.find((node) => node.qiCost <= current.qi) ??
        candidates.reduce<MeridianNodeConfig | undefined>((cheapest, node) =>
          !cheapest || node.qiCost < cheapest.qiCost ? node : cheapest, undefined);
      if (!next) break;
      const wait = current.qi >= next.qiCost ? 0 : (next.qiCost - current.qi) / rate;
      if (wait > remaining) break;
      remaining -= wait;
      const accrued = settleCultivation(current, rate, wait);
      current = {
        ...current,
        ...accrued,
        qi: wait > 0 ? 0 : accrued.qi - next.qiCost,
        unlockedMeridians: [...current.unlockedMeridians, next.id],
      };
      opened.push(next);
      rate = recalculateRate(current);
    }
  }
  return { ...settleCultivation(current, rate, remaining), unlockedMeridians: current.unlockedMeridians, opened };
}
