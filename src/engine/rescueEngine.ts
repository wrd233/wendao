import { realmForce, scalingChallenger } from '../data/heartDemon';
import { HERB_MAP } from '../data/herbs';
import { VEIN_MAP } from '../data/sect';
import type { GameState } from '../types/game';
import type { RescueEvent } from '../types/longLife';

export function rescueSite(event: RescueEvent) {
  return event.source === 'clones' ? '断潮古渡' : VEIN_MAP[event.veinId].name;
}

export function rescueKey(event: RescueEvent) {
  return event.source === 'clones' ? `clones:${event.serial}` : `sect:${event.veinId}:${event.discipleId}`;
}

export function rescueChallenger(state: GameState) {
  const event = state.rescueEvent;
  if (!event) return null;
  const patterns = event.source === 'clones'
    ? ['blink_slash', 'spiral_barrage', 'hazard_zones'] as const
    : ['cross_grid', 'golden_reflect', 'blink_slash'] as const;
  return scalingChallenger(rescueKey(event), '夺灵劫修', rescueSite(event), realmForce(event.source === 'clones' ? 5 : 6) * .60, patterns);
}

export function rescueRewards(event: RescueEvent) {
  return event.source === 'clones'
    ? { herb: 'nether_lotus', baselineHerbs: 2, blueprint: 'taiji_pool', baselineStones: 1250 }
    : { herb: 'ancient_star_lotus', baselineHerbs: 4, blueprint: 'thunder_hall', baselineStones: 2400 };
}

export function settleRescue(state: GameState, key: string): Partial<GameState> | null {
  const event = state.rescueEvent;
  if (!event || rescueKey(event) !== key) return null;
  if (event.source === 'sect' && (state.sect.expedition?.veinId !== event.veinId ||
    state.sect.expedition.discipleId !== event.discipleId || !state.sect.expedition.contested ||
    state.sect.controlledVeins.includes(event.veinId))) return null;
  const reward = rescueRewards(event);
  const { bazaar, herbs } = state;
  const herb = HERB_MAP[reward.herb];
  return {
    rescueEvent: null,
    daoEvidence: { ...state.daoEvidence, sectRescueWon: true },
    spiritStones: state.spiritStones + 2 * reward.baselineStones,
    herbs: { ...herbs, [herb.id]: (herbs[herb.id] ?? 0) + 2 * reward.baselineHerbs },
    discoveredCodex: [...new Set([...state.discoveredCodex, herb.codexId])],
    bazaar: { ...bazaar, blueprints: { ...bazaar.blueprints, [reward.blueprint]: (bazaar.blueprints[reward.blueprint] ?? 0) + 2 } },
    ...(event.source === 'sect'
      ? { sect: { ...state.sect, expedition: null, controlledVeins: [...state.sect.controlledVeins, event.veinId] } }
      : { clones: { ...state.clones, notices: state.clones.notices.filter(({ serial }) => serial !== event.serial) } }),
  };
}
