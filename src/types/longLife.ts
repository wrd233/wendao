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

export type JourneyDecision = { choice: string } | { bid: number } | { pressure: true } | { pass: true };

export interface PracticeTrialState {
  activeId: string | null;
  completed: string[];
}
