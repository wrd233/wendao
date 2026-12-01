import type { SystemId } from '../types/game';

export const SYSTEM_DOMAINS = [
  { id: 'cultivation', label: '修行', systems: ['meridian', 'cave', 'gear', 'talents'] },
  { id: 'adventure', label: '历练', systems: ['combat', 'arena', 'refining'] },
  { id: 'retreat', label: '洞天', systems: ['market', 'alchemy', 'clones', 'sect'] },
  { id: 'legacy', label: '大道', systems: ['codex', 'prestige', 'laws', 'school'] },
] as const satisfies readonly { id: string; label: string; systems: readonly SystemId[] }[];

export type DomainId = (typeof SYSTEM_DOMAINS)[number]['id'];
