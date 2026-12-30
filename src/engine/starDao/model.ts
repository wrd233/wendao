/** Public, read-only views. No text or player-supplied narrative is trusted from disk. */
export type StarAct = 'well' | 'ferry' | 'river';
export type StarChoice = 0 | 1;
export type StarSign = 'garden' | 'kiln' | 'tower';
export type OmenId = 'well' | 'garden' | 'kiln' | 'tower' | 'ferry' | 'bell' | 'star';
export type GuessId = 'moon' | 'channel' | 'calendar';
export interface Omen {
  id: OmenId;
  title: string;
  note: string;
}
export interface StarGuess {
  id: GuessId;
  prediction: string;
  explanation: string;
}
export interface StarPrediction {
  round: number;
  year: number;
  omens: [Omen, Omen];
  guess: StarGuess;
  sign: StarSign | null;
}
export interface StarEntry extends StarPrediction {
  yearEnd: number;
  verdict: 'answered' | 'refuted';
  evidence: string;
  signReceived?: boolean;
  observation: string;
  insight: string;
  title: string;
  echo: string;
  lawIds: string[];
  hidden: string | null;
}
export interface StarBook {
  revision: number;
  total: number;
  folded?: number;
  olderLaws?: string[];
  earlierRefutations?: string[];
  broken: boolean;
  damaged: boolean;
  pending: StarPrediction | null;
  entries: StarEntry[];
  choices: Partial<Record<StarAct, StarChoice>>;
}
export type StarCommand = { revision: number } & (
  | { type: 'predict'; pair: readonly OmenId[]; guess: GuessId; sign: StarSign | null }
  | { type: 'reveal' }
  | { type: 'choose'; act: StarAct; choice: StarChoice }
);
