export type CloneJob = 'idle' | 'furnace' | 'tower' | 'travel';

export interface CloneSlot {
  job: CloneJob;
  progressSec: number;
  cycles: number;
}

export interface JourneyNotice {
  serial: number;
  eventId: string;
}

export interface CloneState {
  overflowTrips: number;
  memoirs: number;
  memoirExchanges: number;
  urgentNotice: JourneyNotice | null;
  slots: CloneSlot[];
  trips: number;
  notices: JourneyNotice[];
  fragments: number;
}

export interface CloneReport {
  towerRuns: number;
  trips: number;
  stones: number;
  herbs: Record<string, number>;
  fragments: number;
  notices: string[];
  suppressions: number;
}

export type RescueEvent = { source: 'clones'; serial: number } |
  { source: 'sect'; veinId: string; discipleId: number };

export type JourneyDecision = { choice: string } | { bid: number } | { pressure: true } | { pass: true };

export interface PracticeTrialState {
  activeId: string | null;
  completed: string[];
}

export type DiscipleJob = 'mine' | 'garden' | 'expedition' | 'guard';
export type DiscipleTier = 'inner' | 'outer';

export interface Disciple {
  id: number;
  name: string;
  root: string;
  trait: string;
  rank: number;
  job: DiscipleJob;
  progressSec: number;
  tier?: DiscipleTier;
  traitRerolls?: number;
}

export interface SectRecruitCandidate {
  uid: string;
  name: string;
  root: SectRoot;
  trait: string;
}

export type SectRoot = 'metal' | 'wood' | 'water' | 'fire' | 'earth';
export type SectTactic = 'press' | 'guard' | 'feint';
export type SectSupply = { kind: 'pill' | 'curio'; id: string };

export interface SectArt {
  techniqueId: string;
  score: 1 | 2 | 3;
  steleId?: string;
}

export interface SectTeaching {
  art?: SectArt;
  relicId?: string;
  supply?: SectSupply;
  practiceSec?: number;
  studiedStele?: true;
}

export interface SectStele {
  id: string;
  lifeNumber: number;
  discipleId: number;
  name: string;
  root: SectRoot;
  art: SectArt;
  traits: [string, string];
}

export interface SectLegacySupplies {
  stones: number;
  grass: number;
  fragments: number;
  pages: number;
}

export interface SectLegacyPending {
  sourceLife: number;
  claimLife: number;
  faith: number;
  personalVeins: number;
  claimed: boolean;
}

export interface SectExchangeBreakdown {
  turn: number;
  playerTactic: SectTactic;
  enemyTactic: SectTactic;
  won: boolean;
  margin: number;
  powerDelta: number;
  bonusDelta: number;
  tacticDelta: number;
  elementDelta: number;
  auraDelta: number;
  signatureDelta: number;
  artSaved?: boolean;
}

export interface SectBout {
  names: string[];
  roots: SectRoot[];
  power: number;
  bonus: number;
  artTactic: SectTactic | null;
  aura: string | null;
  exchanges: boolean[];
  signatureBonus?: number;
  signatureNames?: string[];
  hasSpiritEye?: boolean;
  lastExchange?: SectExchangeBreakdown;
}

export interface SectTournament {
  kind: 'regular' | 'champion' | 'challenge';
  veinId: string | null;
  round: number;
  results: boolean[];
  bout: SectBout | null;
  lastBout: { won: boolean; margin: number; lastExchange?: SectExchangeBreakdown } | null;
  status: 'active' | 'won' | 'lost';
}

export interface SectExpedition {
  veinId: string;
  discipleId: number;
  remainingSec: number;
  contested: boolean;
}

export interface SectState {
  name: string | null;
  disciples: Disciple[];
  serial: number;
  faith: number;
  controlledVeins: string[];
  expedition: SectExpedition | null;
  recruitPool?: SectRecruitCandidate[];
  freeRecruitRefreshes?: number;
  recruitBiasRoot?: SectRoot | null;
  recruitRefreshProgressSec?: number;
}

export interface SectReport {
  stones: number;
  faith: number;
  veinFaith: number;
  herbs: Record<string, number>;
  fragments: number;
  securedVeinId: string | null;
  contestedVeinId: string | null;
}

export interface RelicInscription {
  id: string;
  tierId: string;
}

export interface LightningState {
  companion23?: import('../engine/natalCraft/lifetime/types').Witness23;
  strike: number;
  strikeTimeLeft: number;
  hp: number;
  relicCharges: number;
  guard: 'spirit' | 'relic' | 'law' | null;
  insight: number;
  lateGuards?: number;
  lastHit: { damage: number; absorbed: number } | null;
}

export type EpochInheritance = { kind: 'relic'; id: string } | { kind: 'core'; id: number };

export interface AscensionTrial extends LightningState {
  lawCharges: number;
  maxHp: number;
  strain: number;
  inheritance: EpochInheritance | null;
}

export interface AscensionResult {
  success: boolean;
  era: number;
  source: number;
  inheritance: string | null;
}

export interface RefiningTrial extends LightningState {
  original23?:string;
  guardedByPlayer?: true;
  manualGuards?: number;
  daoExam?: { guardCost: number; guardWindow: number; attack: number };
  relicId: string;
  tierId: string;
  affixId: string;
  maxHp: number;
  strain: number;
}

export interface RefiningResult {
  daoProof?: boolean;
  relicId: string;
  inscription: RelicInscription | null;
}
