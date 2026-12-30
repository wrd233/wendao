import { daoTier } from './daoLadderEngine';
import { SOFT_CAPS } from '../data/balance';
import { LAWS, LAW_MAP, type LawConfig, type LawRules } from '../data/laws';
import { CONCORD_REALM_INDEX, MAHAYANA_REALM_INDEX, VOID_REALM_INDEX } from '../data/realms';
import type { GameState } from '../types/game';
import { effectiveSweepWave, softcap } from './mathCurves';

type LawCapacity = Pick<GameState, 'realmIndex'> & Partial<Pick<GameState, 'immortalTalents' | 'immortalRank'>>;
type LawLoadout = LawCapacity & Pick<GameState, 'learnedLaws' | 'equippedLaws'>;
type LawState = LawLoadout & Pick<GameState, 'daoEssence'>;

export function lawSlots(state: LawCapacity): number {
  if (state.realmIndex < CONCORD_REALM_INDEX) return 0;
  const extra = Number(state.realmIndex >= MAHAYANA_REALM_INDEX && (state.immortalTalents?.fourth_heaven ?? 0) > 0);
  return Math.min(4, 2 + state.realmIndex - CONCORD_REALM_INDEX + extra);
}

export function activeLaws(state: LawLoadout): LawConfig[] {
  return [...new Set(state.equippedLaws)]
    .filter((id) => Object.hasOwn(LAW_MAP, id) && state.learnedLaws.includes(id))
    .slice(0, lawSlots(state))
    .map((id) => LAW_MAP[id]);
}

export function lawRules(state: LawLoadout & Pick<GameState, 'daoTiers' | 'awakenedSingularities' | 'daoEvidence'>): LawRules {
  const rules: LawRules = Object.assign({}, ...activeLaws(state).map((law) => law.rules));
  const scale = 1 + .08 * (state.immortalRank ?? 0);
  if (rules.laserEcho) rules.laserEcho *= scale;
  if (rules.redCrit) rules.redCrit = { ...rules.redCrit, damage: rules.redCrit.damage * scale };
  if (rules.dewYield) rules.dewYield *= scale;
  if (rules.counterResonance) rules.counterResonance *= scale;
  const resonant = (id: string) => daoTier(state, 'talent_sovereign') >= 3 && !!state.daoEvidence.verifiedLaws?.includes(id);
  if (rules.counterResonance && resonant('inverted_elements')) rules.counterResonance += .10;
  if (rules.redCrit && resonant('double_pupil')) rules.redCrit.damage *= 1.15;
  if (rules.laserEcho && resonant('astral_echo')) rules.laserEcho *= 1.15;
  if (rules.dewYield && resonant('sumeru_wheel')) rules.dewYield *= 1.15;
  if (rules.novaCharge && resonant('reverse_venom')) rules.novaCharge = { ...rules.novaCharge, amount: rules.novaCharge.amount + 2 };
  if (rules.incenseCrit && resonant('incense_mandate')) rules.incenseCrit = { ...rules.incenseCrit, damage: rules.incenseCrit.damage + .2 };
  if (rules.towerWardBreak && resonant('wall_word')) rules.towerWardBreak += .08;
  if (rules.mutationChance && resonant('emerald_rebirth')) rules.mutationChance += .05;
  if (rules.travelGiftEvery && resonant('return_journey')) rules.travelGiftEvery = 2;
  if (rules.ultimateRefund && resonant('thunder_reprise')) rules.ultimateRefund = { perTarget: 6, max: 30 };
  if (rules.sweepEchoEvery && resonant('mirror_imprint')) rules.sweepEchoEvery = 4;
  if (rules.lifeGuardCharge && resonant('life_guard')) rules.lifeGuardCharge = 42;
  return rules;
}

export function verifiedActiveLaws(state: GameState) {
  return activeLaws(state).filter(({ id }) => state.daoEvidence.verifiedLaws?.includes(id));
}

export function recordLawProof(state: GameState, ids: readonly string[]): Partial<Pick<GameState, 'daoEvidence'>> {
  const prior = state.daoEvidence.verifiedLaws ?? [];
  const found = activeLaws(state).filter(({ id }) => ids.includes(id) && !prior.includes(id)).map(({ id }) => id);
  return found.length ? { daoEvidence: { ...state.daoEvidence, verifiedLaws: [...prior, ...found] } } : {};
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

export function toggleLaw(state: LawState, id: string, replace?: string): Pick<LawState, 'equippedLaws'> | null {
  if (lawSlots(state) === 0 || !state.learnedLaws.includes(id) || !Object.hasOwn(LAW_MAP, id)) return null;
  const equipped = activeLaws(state).map((law) => law.id);
  if (replace) {
    if (equipped.includes(id) || !equipped.includes(replace)) return null;
    return { equippedLaws: equipped.map(current => current === replace ? id : current) };
  }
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
  const { threshold, exponent } = SOFT_CAPS.pocketGeneration;
  return Math.floor(32 + softcap(generation, threshold, exponent) * 10);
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
