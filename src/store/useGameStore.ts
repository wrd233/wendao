import { ArenaGauntlet } from '../engine/arenaEngine';
import { DuelEngine } from '../engine/combat/DuelEngine';
import { withDuels } from './worldStore';

export { cultivationOpponent, type CultivationDuelKind, type GameActions } from './worldStore';

// The full synchronous API is for duel scenes and headless consumers.
// Importing it extends the same session; it never reads or restores a save.
export const useGameStore = withDuels({ ArenaGauntlet, DuelEngine });
