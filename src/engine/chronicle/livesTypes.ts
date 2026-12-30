import type { GameState, RecipeSignature } from '../../types/game';

export type Persona = 'qingxuan' | 'asheng' | 'zhiyao';
export type Counsel = 'free' | 'stay' | 'wait';

export interface SignatureGift extends RecipeSignature {
  id: string;
  year?: number;
  authored?: boolean;
}
export interface Keepsake {
  /** A gift is not its catalogue id. A new drop of the same model is a different object. */
  uid: string;
  originalId?: string;
  origin?: string;
  id: string;
  name: string;
  year: number;
  stars: number;
  refinement: number;
  spirit: number;
  forge: number;
  inscription?: GameState['relicInscriptions'][string];
  affixes?: GameState['relicAffixes'][string];
  swordSpirit?: GameState['boundSwordSpirits'][string];
  onDeparture?: true;
}
export interface Pupil {
  id: string;
  life: number;
  persona: Persona;
  name: string;
  admitted: number;
  technique?: string;
  taught?: number;
  recipe?: SignatureGift;
  gift?: Keepsake;
  choice?: Counsel;
  decided?: number;
  read?: number;
}
export interface Student extends Pupil {
  age: number;
  temper: string;
  aspiration: string;
  opening: string;
  ready: boolean;
  reply?: string;
  form?: string;
}
export interface Farewell {
  gift?: { id: string; item: string };
  recipe?: string;
  cave?: boolean;
  sect?: boolean;
}
export interface Garden {
  herbs: { id: string; keptSec: number }[];
  decor: NonNullable<GameState['caveCare']>['decor'];
}
export interface Estate {
  recipe?: SignatureGift;
  cave?: Garden;
  sect?: string;
}
interface Leaf {
  life: number;
  start: number;
  doctrine: GameState['lifeDoctrine'];
  realm: number;
  /** Actual manual conquest in this life, not the historical or automatic high-water mark. */
  tower: number;
  kingFloor?: number;
  sect?: string;
  recipes: SignatureGift[];
  estate?: Estate;
  end?: number;
  ending?: 'rebirth' | 'return' | 'ascension';
}
export interface SavedLeaf extends Leaf {
  end: number;
  ending: 'rebirth' | 'return';
  students: Pupil[];
}
export interface LifeLeaf extends Leaf {
  students: Student[];
}
export interface Visit {
  met?: number;
  metLife?: number;
  learned?: number;
  learnedLife?: number;
}
export interface Echo extends Visit {
  id: string;
  life: number;
  student: Student;
  age: number;
  place: string;
  occurred: number;
  dead: boolean;
  opening: string;
  voice: string;
  form: string;
  insight: string;
}
// A memory, never a doctrine or a progression gate. 'blank' means the
// reader chose to pass; an absent mark says nothing about an old save.
export type OpeningMark = 'sword' | 'alchemy' | 'travel' | 'blank';
export interface LivesState {
  prologue?: OpeningMark;
  start: number;
  elapsed: number;
  kingFloor?: number;
  inscribed?: SignatureGift[];
  finds?: Record<string, { floor: number; year: number }>;
  students: Pupil[];
  history: SavedLeaf[];
  visits: Record<string, Visit>;
  plan: Farewell;
}
export type LivesAction =
  | {type: 'admit' | 'visit' | 'learn' | 'reply'; id: string}
  | {type: 'teach' | 'gift' | 'recipe'; id: string; item: string; originalId?:string}
  | {type: 'choose'; id: string; choice: Counsel}
  | {type: 'plan'; plan: Farewell};
