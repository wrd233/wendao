import { doctrineCost } from '../data/singularities';
import { REFORGE_AFFIXES, affixValue, type RelicAffix, type RelicAffixes } from '../data/gearDepth';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { phantomStage } from './phantomEngine';
import { calamityModifiers } from './karmaEngine';
import { natalRelicBonus } from './gearSetEngine';

export function reforgeCost(relicId: string, state: Pick<GameState, 'lifeDoctrine'>) {
  const tier = RELIC_MAP[relicId].rarity;
  const scale = tier === 'mythic' ? 3 : tier === 'epic' ? 2 : 1;
  const deep = scale >= 2 ? 1.25 * doctrineCost(state, 'gear_soul') : 1;
  return { stones: Math.ceil(620 * scale * deep), spirit: Math.ceil(115 * scale * deep) };
}

export function rollRelicAffixes(random: () => number, boosted: boolean, qualityWeight = 1): RelicAffixes {
  const keys = Object.keys(REFORGE_AFFIXES) as RelicAffix['id'][];
  const odds = (chance: number) => chance * qualityWeight / (1 + chance * (qualityWeight - 1));
  const high = odds(boosted ? .55 : .12);
  const enhanced = boosted ? 1 : odds(.48);
  const roll = (): RelicAffix => {
    const [id] = keys.splice(Math.floor(random() * keys.length), 1);
    const rank = random();
    return { id, grade: rank < high ? 2 : rank < enhanced ? 1 : 0 };
  };
  return [roll(), roll()];
}

export function startRelicReforge(state: GameState, relicId: string, boosted: boolean, random = Math.random) {
  if (state.pendingRelicRoll || !state.ownedRelics.includes(relicId) || boosted && !state.reforgeStones) return null;
  const cost = reforgeCost(relicId, state);
  if (state.spirit < cost.spirit || state.spiritStones < cost.stones) return null;
  return { spirit: state.spirit - cost.spirit, spiritStones: state.spiritStones - cost.stones,
    reforgeStones: state.reforgeStones - Number(boosted),
    pendingRelicRoll: { relicId, affixes: rollRelicAffixes(random, boosted, calamityModifiers(state.calamityLevel).treasure) } };
}

export function chooseRelicReforge(state: GameState, accept: boolean) {
  const pending = state.pendingRelicRoll;
  if (!pending) return null;
  return { pendingRelicRoll: null,
    relicAffixes: accept ? { ...state.relicAffixes, [pending.relicId]: pending.affixes } : state.relicAffixes };
}

export function equippedAffixes(state: GameState) {
  return state.equippedRelics.flatMap((id) => (state.relicAffixes[id] ?? []).slice(0, phantomStage(state, id) - 1).map((affix) => ({
    rule: REFORGE_AFFIXES[affix.id], value: affixValue(affix) * (natalRelicBonus(state, id) ? 1.20 : 1),
  })));
}
