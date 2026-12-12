import { doctrineCost, singularityActive } from '../data/singularities';
import { immortalTalentRank } from '../data/ascension';
import { ALL_MERIDIANS, MERIDIAN_NODES, GREATER_MERIDIAN_ROUTES, type GreaterMeridianRoute } from '../data/meridians';
import { extraordinaryMeridiansUnlocked, regularMeridiansUnlocked } from './progressionUnlocks';
import { daoTier } from './daoLadderEngine';
import type { GameState, MeridianNodeConfig } from '../types/game';
import { RETREAT_INTENTS } from '../data/balance';
import { settleCultivation } from './progressionEngine';

const AUTOMATIC_MERIDIANS = MERIDIAN_NODES.filter(({ id }) => id !== 'mingmen');

function availableMeridian(unlocked: string[], node: MeridianNodeConfig): boolean {
  return !unlocked.includes(node.id) && node.parents.every((parent) => unlocked.includes(parent));
}

export function meridianLayerOpen(state: Pick<GameState, 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, node: MeridianNodeConfig) {
  return node.group === 'regular' ? regularMeridiansUnlocked(state) : node.group === 'extraordinary' ? extraordinaryMeridiansUnlocked(state) : true;
}

export function canUnlockMeridian(
  state: Pick<GameState, 'qi' | 'unlockedMeridians' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>,
  node: MeridianNodeConfig,
): boolean {
  return meridianLayerOpen(state, node) && state.realmIndex >= (node.realm ?? 0) && state.qi >= node.qiCost && availableMeridian(state.unlockedMeridians, node);
}

export function affordableMeridians(state: GameState) {
  return MERIDIAN_NODES.filter((node) => canUnlockMeridian(state, node));
}

export function meridianOverclockCost(level: number, state: Pick<GameState, 'lifeDoctrine'>) {
  const cost = level >= 5 ? doctrineCost(state, 'meridian_innate') * (1 + .065 * (level - 4)) : 1;
  return { qi: Math.ceil(2400 * (level + 1) ** 2 * cost), spirit: Math.ceil((45 + 18 * level) * cost) };
}

export function overclockMeridian(state: GameState) {
  if (!extraordinaryMeridiansUnlocked(state) || !state.unlockedMeridians.includes('small_cycle')) return null;
  const cost = meridianOverclockCost(state.meridianOverclockLevel, state);
  if (state.qi < cost.qi || state.spirit < cost.spirit) return null;
  return { qi: state.qi - cost.qi, spirit: state.spirit - cost.spirit, meridianOverclockLevel: state.meridianOverclockLevel + 1 };
}

export function meridianOverclockAttributes(state: GameState) {
  const { meridianFlowFocus: focus, meridianOverclockLevel: level } = state;
  const growth = extraordinaryMeridiansUnlocked(state) ? 36 * level ** .75 : 0;
  const side = daoTier(state, 'meridian_innate') >= 3 ? .30 : .25;
  return {
    qiPower: growth * (focus === 'qi' ? 1 : side),
    swordDao: growth * (focus === 'sword' ? 1 : side),
    spiritSense: growth * (focus === 'spirit' ? 1 : side),
  };
}

export function settleMeridianCultivation(
  state: GameState,
  qiRate: number,
  seconds: number,
  recalculateRate: (state: GameState) => number,
  retreat = false,
) {
  const opened: MeridianNodeConfig[] = [];
  let current = state;
  let remaining = seconds;
  const intent = retreat ? RETREAT_INTENTS.breakthrough.qi : 1;
  const conversion = retreat ? RETREAT_INTENTS.breakthrough.conversion : 1;
  let rate = qiRate * intent;

  if ((state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state, 'primordial_memory') > 0) &&
    AUTOMATIC_MERIDIANS.some((node) => availableMeridian(state.unlockedMeridians, node))) {
    for (;;) {
      const candidates = AUTOMATIC_MERIDIANS.filter((node) => availableMeridian(current.unlockedMeridians, node));
      const next = candidates.find((node) => node.qiCost <= current.qi) ??
        candidates.reduce<MeridianNodeConfig | undefined>((cheapest, node) =>
          !cheapest || node.qiCost < cheapest.qiCost ? node : cheapest, undefined);
      if (!next) break;
      const wait = current.qi >= next.qiCost ? 0 : (next.qiCost - current.qi) / rate;
      if (wait > remaining) break;
      remaining -= wait;
      const accrued = settleCultivation(current, rate, wait, conversion);
      current = {
        ...current,
        ...accrued,
        qi: wait > 0 ? 0 : accrued.qi - next.qiCost,
        unlockedMeridians: [...current.unlockedMeridians, next.id],
      };
      opened.push(next);
      rate = recalculateRate(current) * intent;
    }
  }
  return { ...settleCultivation(current, rate, remaining, conversion), unlockedMeridians: current.unlockedMeridians, opened };
}

export function setGreaterMeridianRoute(state: GameState, route: GreaterMeridianRoute | null) {
  if (singularityActive(state, 'meridian_innate')) return null;
  const inherited = state.carriedProofId === 'meridian_innate';
  const recall = inherited ? { previousMeridianRoute: state.daoEvidence.selectedMeridianRoute } : {};
  if (route === null) return { greaterMeridianRoute: null, daoEvidence: { ...state.daoEvidence, ...recall, selectedMeridianRoute: null } };
  if (!Object.hasOwn(GREATER_MERIDIAN_ROUTES, route) || state.realmIndex < 5 || !extraordinaryMeridiansUnlocked(state) ||
      (!state.unlockedMeridians.includes('great_cycle') && !inherited)) return null;
  return { greaterMeridianRoute: state.unlockedMeridians.includes('great_cycle') ? route : null,
    daoEvidence: { ...state.daoEvidence, ...recall, selectedMeridianRoute: route } };
}

export function greaterMeridianModifiers(state: GameState) {
  return Object.entries(GREATER_MERIDIAN_ROUTES).flatMap(([id, route]) =>
    hasGreaterMeridianRoute(state, id) ? route.bonuses.map(([stat, bucket, value]) =>
      ({ id, stat, bucket, value, source: route.name })) : []);
}

export function hasGreaterMeridianRoute(state: GameState, id: string) {
  return singularityActive(state, 'meridian_innate') ||
    state.realmIndex >= 5 && extraordinaryMeridiansUnlocked(state) && state.unlockedMeridians.includes('great_cycle') && state.greaterMeridianRoute === id;
}

export function meridianUnlockStatus(state: GameState, id: string) {
  const node = ALL_MERIDIANS.find((node) => node.id === id);
  return node && canUnlockMeridian(state, node) ? node : null;
}


export function recordMeridianUse(state: GameState, route: GreaterMeridianRoute) {
  const e = state.daoEvidence;
  if (e.selectedMeridianRoute !== route || !hasGreaterMeridianRoute(state, route) || e.usedMeridianRoutes?.includes(route)) return {};
  return { daoEvidence: { ...e, usedMeridianRoutes: [...e.usedMeridianRoutes ?? [], route] } };
}
