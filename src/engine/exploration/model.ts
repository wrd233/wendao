import type { GameState } from '../../types/game';
import type { TowerClue } from './pool';

export const SCROLLS = ['pool', 'tomb', 'kiln', 'ferry', 'star'] as const;
export type ScrollId = typeof SCROLLS[number];
export type Spot = 0 | 1 | 2;
export type Choice = 0 | 1;
export type Act = 'core' | 'deep';

/** A score may only depend on these remembered facts. No receipt text, buyer
 * names, titles supplied by players, portrait URLs or scripts enter the book. */
export interface Witness {
  life: number;
  realm: number;
  dao: GameState['lifeDoctrine'];
  form: GameState['towerInk']['form'];
  sword: number;
  alchemy: number;
  array: number;
  blade: boolean;
  duel: boolean;
  fire: boolean;
  recipe: boolean;
  plant: boolean;
  favor: boolean;
  market: boolean;
  snub: boolean;
  gift: boolean;
  taught: boolean;
  past: boolean;
  ascended: boolean;
  root: boolean;
  frost: boolean;
  return: boolean;
  earlier: Partial<Record<ScrollId, Choice>>;
}

export interface Memory {
  id: ScrollId;
  act: Act;
  choice: Choice;
  year: number;
  witness: Witness;
}

export interface Scrolls {
  /** The pond already has a canonical, ordered history; never shadow it here. */
  seen: Partial<Record<Exclude<ScrollId, 'pool'>, Spot[]>>;
  memories: Memory[];
  seal: number;
}

export type ExplorationAction =
  | { type: 'see'; id: ScrollId; spot: Spot; clue?: TowerClue }
  | { type: 'choose'; id: ScrollId; act: Act; choice: Choice; witness: Witness };

export interface Site {
  seen: boolean;
  ready: boolean;
  again: boolean;
  clue?: TowerClue;
}
export interface ScrollView {
  unlocked: boolean;
  active: boolean;
  complete: boolean;
  spots: Site[];
  history: string[];
  core?: Memory;
  deep?: Memory;
  witness: Witness;
  ready?: Act;
  readySpot?: Spot;
}
