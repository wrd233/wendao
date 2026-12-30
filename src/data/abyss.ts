import { GRAND_ABYSS_START, GRAND_ABYSS_BAND_SIZE } from './grandTowerContract';
import type { GameState } from '../types/game';

type TowerScale = Pick<GameState, 'grandTowerScale'>;
export function abyssLayout(state?: TowerScale) {
  return state?.grandTowerScale === 600 ? { start: GRAND_ABYSS_START, size: GRAND_ABYSS_BAND_SIZE }
    : { start: ABYSS_START, size: ABYSS_BAND_SIZE };
}
export function grandAbyssMultiplier(stage: number) {
  const b = abyssBand(stage, { grandTowerScale: 600 });
  return 3.4 ** (Math.min(5, b) + 3 * Math.log1p(Math.max(0, b - 5) / 3));
}

export const ABYSS_START = 101;
export const ABYSS_BAND_SIZE = 15;
const ABYSS_SEED = 0x732bd;

export const ABYSS_CODEX_MILESTONES = [
  { wave: ABYSS_START, id: 'codex_event_abyss_61', name: '踏入混沌', description: '飞升后收复混沌深渊首层。' },
  { wave: ABYSS_START + ABYSS_BAND_SIZE - 1, id: 'codex_event_abyss_75', name: '初定天渊', description: '飞升后贯通混沌深渊第一域。' },
] as const;

const WARDS = [
  { name: '玄骨', armorReduction: .61, poisonResist: .2, glanceThreshold: .045 },
  { name: '净厄', armorReduction: .21, poisonResist: .73, glanceThreshold: .05 },
  { name: '镇岳', armorReduction: .38, poisonResist: .37, glanceThreshold: .085 },
  { name: '落星', armorReduction: .31, poisonResist: .48, glanceThreshold: .06 },
] as const;

const THREATS = [
  { name: '流风', vitality: 1.03, speed: 1.24, danger: 1.08 },
  { name: '晦雷', vitality: 1.08, speed: 1.06, danger: 1.32 },
  { name: '玄潮', vitality: 1.28, speed: 1.08, danger: 1.12 },
] as const;

export function abyssBand(wave: number, state?: TowerScale) {
  const { start, size } = abyssLayout(state);
  return Math.floor(Math.max(0, wave - start) / size);
}

export function abyssAffixes(wave: number, state?: TowerScale) {
  const { start, size } = abyssLayout(state);
  const band = abyssBand(wave, state);
  const ward = WARDS[(band + ABYSS_SEED) % WARDS.length];
  const hash = Math.imul((band ^ ABYSS_SEED) >>> 0, 0x45d9f3b) >>> 0;
  const threat = THREATS[((hash ^ (hash >>> 16)) >>> 0) % THREATS.length];
  return { band, ward, threat, minWave: start + band * size };
}

export function abyssCodexMilestones(state: TowerScale) {
  const { start, size } = abyssLayout(state);
  return ABYSS_CODEX_MILESTONES.map((m, i) => ({ ...m, wave: i ? start + size - 1 : start }));
}
