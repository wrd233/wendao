import type { LogEntry } from '../types/game';

export function makeLog(kind: LogEntry['kind'], text: string): LogEntry {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    kind,
    text,
  };
}
