import { CURIO_MAP, type CurioId } from '../data/curios';
import { PILL_MAP } from '../data/pills';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { SECT_DRILL_SECONDS, SECT_FIELD_SUPPLY, SECT_STELE_LIMIT } from '../data/sect';
import type { GameState } from '../types/game';
import type { Disciple, SectRoot, SectStele, SectSupply, SectTeaching } from '../types/longLife';
import { daoTier } from './daoLadderEngine';
import { techniqueMasteryRank } from './gearDepthEngine';
import { phantomStage } from './phantomEngine';
import { isSectRelicGifted, sectElderSpeed } from './sectLegacyEngine';
import { activePracticeTrial } from './trialEngine';

export const sectTeachingUnlocked = (state: GameState) => state.realmIndex >= 6 && !!state.sect.name && daoTier(state, 'sect_court') >= 2;

export function teachableSectArts(state: GameState) {
  return state.unlockedTechniques.map((techniqueId) => {
    const rank = techniqueMasteryRank(state.techniqueMasteryExp[techniqueId]);
    return { techniqueId, score: rank >= 5 ? 3 as const : rank >= 3 ? 2 as const : 1 as const };
  });
}

export function sectGiftCandidates(state: GameState) {
  return state.ownedRelics.filter((id) => phantomStage(state, id) === 4 && !state.starterReplicaIds.includes(id) &&
    state.refiningTrial?.relicId !== id && state.pendingRelicRoll?.relicId !== id && !isSectRelicGifted(state, id));
}

export function sectSupplyChoices(state: GameState): SectSupply[] {
  const pills = activePracticeTrial(state)?.rules.forbidPills ? [] :
    Object.keys(state.pills).filter((id) => PILL_MAP[id]?.battleOnly && state.pills[id] >= 1);
  return [...pills.map((id) => ({ kind: 'pill' as const, id })),
    ...SECT_FIELD_SUPPLY.filter((id) => state.ownedCurios.includes(id)).map((id) => ({ kind: 'curio' as const, id }))];
}

export function sectSupplyName({ kind, id }: SectSupply) {
  return kind === 'pill' ? PILL_MAP[id].name : CURIO_MAP[id as keyof typeof CURIO_MAP].name;
}

export const sectSupplyUses = (state: GameState, supply: SectSupply) => supply.kind === 'pill'
  ? activePracticeTrial(state)?.rules.forbidPills ? 0 : state.pills[supply.id] ?? 0
  : Number(state.ownedCurios.some((id) => id === supply.id));

export function spendSectSupplies(state: GameState, supplies: SectSupply[]): Partial<GameState> {
  if (!supplies.length) return {};
  const pills = { ...state.pills };
  const curios = new Set(state.ownedCurios);
  for (const { kind, id } of supplies) {
    if (kind === 'pill') pills[id] = Math.max(0, (pills[id] ?? 0) - 1);
    else curios.delete(id as CurioId);
  }
  return { pills, ownedCurios: [...curios], equippedCurios: state.equippedCurios.filter((id) => curios.has(id)),
    inheritedCurios: state.inheritedCurios.filter((id) => curios.has(id)) };
}

const normalize = (score: number, cap: number, logTop: number) =>
  cap * Math.min(1, Math.log2(1 + Math.max(0, score)) / logTop);

export function sectTacticalBudget(state: GameState, id: number, supply: SectSupply | undefined, oldExternal = 0) {
  const { art, relicId } = state.sectTeaching[id] ?? {};
  const rarityBase = { rare: .4, epic: 1, mythic: 2 };
  const gearScore = relicId ? Math.min(7, rarityBase[RELIC_MAP[relicId].rarity] *
    (1 + .25 * (Math.min(5, Math.max(1, state.relicStars[relicId] ?? 1)) - 1)) *
    (1 + .225 * Math.min(3, state.weaponForgeTier[relicId] ?? 0)) +
    .15 * Math.min(2, state.relicAffixes[relicId]?.filter(({ grade }) => grade === 2).length ?? 0)) : 0;
  const supplyScore = !supply ? 0 : supply.kind === 'curio' ? 3 : /_(fine|celestial|nether)$/.test(supply.id) ? 2 : 1;
  const gift = normalize(gearScore, .06, 3);
  const support = normalize(supplyScore, .03, 2);
  const taught = normalize(art?.score ?? 0, .025, 2);
  return {
    gift, support, taught,
    solo: Math.min(.10, gift + support + taught),
    external: Math.min(.12, .60 * oldExternal + .50 * gift + .45 * support + .40 * taught),
  };
}

export const sectTeamBonus = (solo: number[]) => Math.min(.065, .65 * (solo.reduce((sum, bonus) => sum + bonus, 0) / 3));

export function canInscribeSectStele(state: GameState, disciple: Disciple) {
  return daoTier(state, 'sect_court') >= 4 && disciple.rank >= 6 && !!state.sectTeaching[disciple.id]?.art &&
    state.sectSteles.length < SECT_STELE_LIMIT && !state.sectSteles.some(({ id }) => id === `${state.reincarnationCount + 1}:${disciple.id}`);
}

export function inscribeSectStele(state: GameState, disciple: Disciple): SectStele {
  const lifeNumber = state.reincarnationCount + 1;
  const { techniqueId, score, steleId } = state.sectTeaching[disciple.id].art!;
  const ancestor = state.sectSteles.find(({ id }) => id === steleId);
  const trainingTrait = ancestor?.traits[1] ?? 'steady_hand';
  return { id: `${lifeNumber}:${disciple.id}`, lifeNumber, discipleId: disciple.id, name: disciple.name, root: disciple.root as SectRoot,
    art: { techniqueId, score }, traits: [disciple.trait, trainingTrait === disciple.trait ?
      (disciple.trait === 'steady_hand' ? 'tireless' : 'steady_hand') : trainingTrait] };
}

export function advanceSectDrills(state: GameState, seconds: number): Partial<GameState> {
  const students = state.sect.disciples.filter(({ id }) => id !== state.sect.expedition?.discipleId && state.sectTeaching[id]?.art);
  if (!students.length) return {};
  const sectTeaching = { ...state.sectTeaching };
  const discipleTraining = { ...state.discipleTraining };
  for (const { id } of students) {
    const lesson: SectTeaching = sectTeaching[id];
    const ancestor = state.sectSteles.find(({ id: steleId }) => steleId === lesson.art?.steleId);
    const elapsed = (lesson.practiceSec ?? 0) + seconds * sectElderSpeed(state);
    const cycles = Math.floor(elapsed / SECT_DRILL_SECONDS);
    const current = discipleTraining[id] ?? 0;
    if (cycles && current < 800) discipleTraining[id] = Math.min(800, current + cycles * (ancestor?.traits[1] === 'tireless' ? 22 : 20));
    sectTeaching[id] = { ...lesson, practiceSec: elapsed % SECT_DRILL_SECONDS };
  }
  return { sectTeaching, discipleTraining };
}
