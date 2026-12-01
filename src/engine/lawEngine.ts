import { LAWS, LAW_MAP, type LawConfig, type LawRules } from '../data/laws';
import { CONCORD_REALM_INDEX, VOID_REALM_INDEX } from '../data/realms';
import type { GameState } from '../types/game';
import { effectiveSweepWave, softcap } from './mathCurves';

type LawState = Pick<GameState, 'realmIndex' | 'learnedLaws' | 'equippedLaws' | 'daoEssence'>;

export function lawSlots(state: Pick<GameState, 'realmIndex'>): number {
  return state.realmIndex < CONCORD_REALM_INDEX ? 0 : Math.min(4, 2 + state.realmIndex - CONCORD_REALM_INDEX);
}

export function activeLaws(state: Pick<LawState, 'realmIndex' | 'learnedLaws' | 'equippedLaws'>): LawConfig[] {
  return [...new Set(state.equippedLaws)]
    .filter((id) => Object.hasOwn(LAW_MAP, id) && state.learnedLaws.includes(id))
    .slice(0, lawSlots(state))
    .map((id) => LAW_MAP[id]);
}

export function lawRules(state: Pick<LawState, 'realmIndex' | 'learnedLaws' | 'equippedLaws'>): LawRules {
  return Object.assign({}, ...activeLaws(state).map((law) => law.rules));
}

export function canLearnLaw(state: LawState, law: LawConfig) {
  return lawSlots(state) > 0 && !state.learnedLaws.includes(law.id) && state.daoEssence >= law.cost;
}

export function learnLaw(state: LawState, id: string): Partial<LawState> | null {
  if (!Object.hasOwn(LAW_MAP, id) || !canLearnLaw(state, LAW_MAP[id])) return null;
  const equippedLaws = activeLaws(state).map((law) => law.id);
  if (equippedLaws.length < lawSlots(state)) equippedLaws.push(id);
  return { daoEssence: state.daoEssence - LAW_MAP[id].cost, learnedLaws: [...state.learnedLaws, id], equippedLaws };
}

export function toggleLaw(state: LawState, id: string): Pick<LawState, 'equippedLaws'> | null {
  if (lawSlots(state) === 0 || !state.learnedLaws.includes(id) || !Object.hasOwn(LAW_MAP, id)) return null;
  const equipped = activeLaws(state).map((law) => law.id);
  if (equipped.includes(id)) return { equippedLaws: equipped.filter((entry) => entry !== id) };
  return equipped.length < lawSlots(state) ? { equippedLaws: [...equipped, id] } : null;
}

export function nextWeavableLaw(state: LawState): LawConfig | undefined {
  const equipped = activeLaws(state);
  if (equipped.length >= lawSlots(state)) return;
  return LAWS.find((law) => state.learnedLaws.includes(law.id) && !equipped.includes(law)) ??
    LAWS.find((law) => canLearnLaw(state, law));
}

export function pocketEssence(generation: number) {
  return Math.floor(32 + softcap(generation, 8, .55) * 10);
}

export function towerEssence(wave: number) {
  return wave < 50 ? 0 : 3 + Math.floor(Math.sqrt(effectiveSweepWave(wave) - effectiveSweepWave(50)));
}

export function sweepEssence(wave: number, runs: number) {
  return wave < 50 ? 0 : Math.floor(runs * towerEssence(wave) / 5);
}

export function highFaithEssence(state: Pick<GameState, 'realmIndex' | 'sect'>, producedFaith: number) {
  if (state.realmIndex < VOID_REALM_INDEX) return 0;
  return Math.max(0, producedFaith - Math.max(0, 6000 - state.sect.faith)) / 550;
}

export function creditDaoEssence(current: number, earned: number) {
  return Math.min(Number.MAX_SAFE_INTEGER, current + (Number.isFinite(earned) ? Math.max(0, earned) : 0));
}
