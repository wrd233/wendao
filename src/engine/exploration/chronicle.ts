import { inscription } from '../../data/exploration/inscriptions';
import type { GameState } from '../../types/game';
import { recorded } from './ledger';

/** The book and authoring draft share verified IDs and authored lines. Never
 * export a submitted label, raw world snapshot, or the unanswered branch. */
export function explorationEntries(s: GameState) {
  return recorded(s).map(({ id, act, choice, year, witness: { life } }) => ({
    id, act, choice, life, year, ...inscription(id, act, choice),
  }));
}
