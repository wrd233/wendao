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

export interface Disciple {
  id: number;
  name: string;
  root: string;
  trait: string;
  rank: number;
  job: DiscipleJob;
  progressSec: number;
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
  strike: number;
  strikeTimeLeft: number;
  hp: number;
  relicCharges: number;
  guard: 'spirit' | 'relic' | 'law' | null;
  insight: number;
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
  guardedByPlayer?: true;
  relicId: string;
  tierId: string;
  affixId: string;
  maxHp: number;
  strain: number;
}

export interface RefiningResult {
  relicId: string;
  inscription: RelicInscription | null;
}
