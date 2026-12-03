import { getRealmByIndex } from '../data/realms';
import { REGULAR_MERIDIANS } from '../data/meridians';
import { chosenStarPalaces, grantStarCore, palaceInvestment, starCoreForClue } from './constellationEngine';
import { getActiveSynergies } from '../data/codex';
import { DAO_CLUES, DAO_LADDER, DAO_POWER_BENEFITS, DAO_CLUE_TIERS, type DaoTargetTier } from '../data/daoLadder';
import { activeTechniqueCombos, TECHNIQUE_MASTERY_RANKS } from '../data/gearDepth';
import { SINGULARITIES } from '../data/singularities';
import type { DaoClue, DaoClueSource, GameState, SingularityId, SystemId } from '../types/game';
import { curioResonanceScore } from './curioEngine';
import { natalForgeTier, techniqueMasteryRank } from './gearDepthEngine';
import { awakenSingularity, singularityStatus } from './singularityEngine';

export type DaoState = Pick<GameState, 'daoTiers' | 'awakenedSingularities'>;
export const daoTier = (state: DaoState, id: SingularityId) =>
  state.awakenedSingularities.includes(id) ? 4 : state.daoTiers[id] ?? 0;
export const daoPity = (state: GameState, id: SingularityId) => state.daoPity[id] ?? 0;
export const daoDots = (tier: number) => '◆'.repeat(tier) + '◇'.repeat(4 - tier);

export function mainTechniqueCombos(state: GameState) {
  return activeTechniqueCombos(state.equippedTechniques).filter(({ pair }) =>
    pair.some((technique) => technique === state.mainTechniqueId));
}

export function daoClueText({ dao, source }: DaoClue) {
  const clues: typeof DAO_CLUES & Partial<Record<SingularityId, Partial<Record<DaoClueSource, readonly [string, string]>>>> = DAO_CLUES;
  return clues[dao]?.[source];
}

export function daoDeals(state: GameState) {
  return state.daoClues.filter(({ dao, purchased }) => dao === 'market_tycoon' && purchased).length;
}

const proof = (label: string, current: number | boolean, required = 1, jumpSystem?: SystemId) => ({
  label, current: Number(current), required, met: Number(current) >= required, jumpSystem,
});

type DaoProof = ReturnType<typeof proof> & { progressLabel?: string };

function either(label: string, first: DaoProof, second: DaoProof) {
  const closest = Math.min(1, first.current / first.required) >= Math.min(1, second.current / second.required) ? first : second;
  return { ...closest, label, progressLabel: closest.label };
}

function priorProofs(state: GameState, id: SingularityId, tier: 1 | 2 | 3): DaoProof[] {
  const e = state.daoEvidence;
  const verified = state.daoClues.some((clue) => clue.dao === id && clue.verified);
  const system = SINGULARITIES[id].system;
  const need = (label: string, current: number | boolean, required = 1, jump: SystemId = system) => proof(label, current, required, jump);
  switch (id) {
    case 'alchemy_sage':
      return tier === 1 ? [need('黄金窗口亲手压成上品丹', e.manualBrews ?? 0)]
        : tier === 2 ? [need('印证残方暗语', verified), need('亲手试出古方', e.experimentalRecipes?.length ?? 0, 2)]
        : [either('异火手压高品丹，或触发尸毒殉爆', need('异火手压', e.fireBrews ?? 0, 3),
          need('尸毒殉爆', e.poisonBursts ?? 0, 20, 'combat'))];
    case 'market_tycoon':
      return tier === 1 ? [need('锁定并买入奇货或法宝', !!e.lockedPurchase),
        need('点亮仙录羁绊', getActiveSynergies(state.discoveredCodex, state.realmIndex).length, 1, 'codex')]
        : tier === 2 ? [need('鉴真后购入奇匣', daoDeals(state))]
        : [need('亲手合炼奇珍', e.craftedCurios ?? 0), need('亲手摆出博古共鸣', e.displayedCurioResonance ?? 0, 2),
          need('当前博古共鸣', curioResonanceScore(state), 2)];
    case 'gear_soul': {
      const main = state.mainTechniqueId;
      if (tier === 1) return [
        need('实战体验兵形', e.weaponForms?.length ?? 0, 2, 'combat'),
        need('本命道兵祭炼至灵宝', state.natalWeaponId ? natalForgeTier(state, state.natalWeaponId) : 0),
      ];
      if (tier === 2) {
        if (e.lockedMythic) return [need('锁魂洗出天品', true)];
        return [
          need('主修功法重数（也可锁魂洗出天品）', main ? techniqueMasteryRank(state.techniqueMasteryExp[main]) : 0, 3),
          need('选定主修秘诀', !!main && !!state.techniqueBranch[main]),
          need('主修实战悟道', main ? e.combatMastery?.[main] ?? 0 : 0, TECHNIQUE_MASTERY_RANKS[2].exp, 'combat'),
        ];
      }
      return [need('亲手承九雷成铭', !!e.thunderInscribed, 1, 'refining'),
        need('以主修在实战触发兵形连携', mainTechniqueCombos(state).some(({ id: combo }) => e.combatCombos?.includes(combo + ':' + main)), 1, 'combat')];
    }
    case 'cave_world':
      return tier === 1 ? [need('亲手激活不同五行阵法', e.formations?.length ?? 0, 2)]
        : tier === 2 ? [need('取得寻龙脉签', !!e.placedWonder || state.daoClues.some((clue) => clue.dao === id)),
          need('循签将多格奇观落在交汇位并成阵', !!e.placedWonder)]
        : [need('封装一代洞天核', e.sealedCore !== undefined || !!e.secondaryCycle),
          need('亲手嵌回洞天核并成环', !!e.secondaryCycle)];
    case 'meridian_innate':
      return tier === 1 ? [need('贯通三脉与百会小周天',
        ['qi_2', 'sword_2', 'spirit_2', 'small_cycle'].filter((node) => state.unlockedMeridians.includes(node)).length, 4)]
        : tier === 2 ? [need('贯通十二正经', REGULAR_MERIDIANS.filter(({ id: node }) => state.unlockedMeridians.includes(node)).length, 3),
          need('完成首轮溢灵淬体', state.bodyTemperExp > 0)]
        : [need('贯通任督大周天', state.unlockedMeridians.includes('great_cycle')),
          need('亲手换行并生效的行气路线', e.usedMeridianRoutes?.length ?? 0, 3)];
    case 'talent_sovereign':
      return tier === 1 ? [need('择定星宫并投入星印', Math.max(0, ...chosenStarPalaces(state).map((p) => palaceInvestment(state, p))), 6)]
        : tier === 2 ? [need('印证流星残光', verified), need('嵌入星核', state.starCoreSockets.filter(Boolean).length),
          need('星宿在实战生效', !!e.constellationTriggered, 1, 'combat')]
        : [either('融合星印实战生效，或合体后亲证真法', need('融合星印实战生效', !!e.fusionTriggered, 1, 'combat'),
          need('合体后亲证真法', state.realmIndex >= 9 && (e.verifiedLaws?.length ?? 0) > 0, 1, 'laws'))];
    case 'sect_court':
      return tier === 1 ? [need('裁定分身游历信札', !!e.journeyChoice, 1, 'clones'), need('完成扫塔或守炉', !!e.cloneService, 1, 'clones')]
        : tier === 2 ? [need('弟子覆盖岗位', new Set(state.sect.disciples.map(({ job }) => job)).size, 3),
          need('任命亲传首席', state.sect.disciples.some(({ id: disciple }) => disciple === state.chiefDiscipleId)),
          need('攻占灵脉', state.sect.controlledVeins.length)]
        : [need('亲胜求援或护宗战', !!e.sectRescueWon), need('印证宗门秘闻', verified, 1, 'clones')];
  }
}

export function daoTierDetail(state: GameState, id: SingularityId, targetTier: DaoTargetTier) {
  const [title, realm, , unlockBenefit] = DAO_LADDER[id].tiers[targetTier - 1];
  const system = SINGULARITIES[id].system;
  const checklist: DaoProof[] = targetTier === 4
    ? singularityStatus(state, id).requirements.map(({ label, current, required, jumpSystem }) =>
      proof(label, current, required, jumpSystem ?? system))
    : priorProofs(state, id, targetTier);
  return {
    title, realmName: getRealmByIndex(realm).name, realmMet: state.realmIndex >= realm, checklist,
    unlockBenefit, powerBenefit: targetTier === 4 ? SINGULARITIES[id].effect : DAO_POWER_BENEFITS[id][targetTier - 1],
    usesClues: DAO_CLUE_TIERS[id].includes(targetTier),
  };
}

export function daoTierStatus(state: GameState, id: SingularityId) {
  const tier = daoTier(state, id);
  const system: SystemId = id === 'sect_court' && tier === 0 ? 'clones' : SINGULARITIES[id].system;
  const next = DAO_LADDER[id].tiers[tier];
  const realmMet = !!next && state.realmIndex >= next[1];
  const familiar = realmMet && tier < 2 && (state.everDaoTiers[id] ?? 0) > tier;
  const extreme = tier === 3 && realmMet ? singularityStatus(state, id) : null;
  const ready = realmMet && state.unlockedSystems.includes(system) &&
    (familiar || (extreme ? extreme.ready : priorProofs(state, id, (tier + 1) as 1 | 2 | 3).every(({ met }) => met)));
  return { tier, system, next, familiar, ready, extreme };
}

export function advanceDaoTier(state: GameState, id: SingularityId): Partial<GameState> | null {
  const { tier, ready } = daoTierStatus(state, id);
  if (!ready) return null;
  const reached = tier + 1;
  return {
    ...reached === 4 ? awakenSingularity(state, id) : null,
    daoTiers: { ...state.daoTiers, [id]: reached },
    everDaoTiers: { ...state.everDaoTiers, [id]: Math.max(reached, state.everDaoTiers[id] ?? 0) },
  };
}

export function recordDaoActivity(state: GameState, id: SingularityId, candidates: readonly Omit<DaoClue, 'dao' | 'verified'>[], random = Math.random) {
  if (daoTier(state, id) < (id === 'meridian_innate' ? 3 : 1) || daoTier(state, id) >= 4) return {};
  const missing = candidates.filter(({ source }) => !state.daoClues.some((clue) => clue.dao === id && clue.source === source));
  if (!missing.length) return {};
  const pity = daoPity(state, id);
  if (pity < 3 && random() >= .25) return { daoPity: { ...state.daoPity, [id]: pity + 1 } };
  return {
    daoPity: { ...state.daoPity, [id]: 0 },
    daoClues: [...state.daoClues, { ...missing[Math.floor(random() * missing.length)], dao: id, verified: false }],
  };
}

export function verifyDaoClue(state: GameState, id: SingularityId, source: DaoClueSource) {
  return state.daoClues.some((clue) => clue.dao === id && clue.source === source && !clue.verified)
    ? { daoClues: state.daoClues.map((clue) => clue.dao === id && clue.source === source ? { ...clue, verified: true } : clue) }
    : {};
}


export function verifyWeaponClue(state: GameState, source: DaoClueSource): Partial<Pick<GameState, 'daoClues' | 'relicEssence'>> {
  const proof = verifyDaoClue(state, 'gear_soul', source);
  return proof.daoClues ? { ...proof, relicEssence: state.relicEssence + 25 } : {};
}


export function witnessedDaoClue(state: GameState, id: SingularityId, source: DaoClueSource, random = Math.random) {
  const found = recordDaoActivity(state, id, [{ source }], random);
  return { ...found, ...verifyDaoClue({ ...state, ...found }, id, source) };
}

export function fallingStarClue(state: GameState, source: DaoClueSource, random = Math.random) {
  const starCoreId = starCoreForClue(state);
  const result = recordDaoActivity(state, 'talent_sovereign', [{ source, starCoreId }], random);
  return result.daoClues ? { ...result, ownedStarCores: grantStarCore(state, starCoreId) } : result;
}

export function journeyDaoClues(state: GameState, trips: number, random = Math.random) {
  let next = state;
  for (let i = 0; i < Math.min(trips, 4); i++) {
    next = { ...next, ...fallingStarClue(next, 'clones', random) };
    next = { ...next, ...recordDaoActivity(next, 'sect_court', [{ source: 'clones', afterTrip: state.clones.trips }], random) };
  }
  return { daoClues: next.daoClues, daoPity: next.daoPity, ownedStarCores: next.ownedStarCores };
}

export const FUSION_PROOFS = {
  sword: ['fusion_venom', 'fusion_sword', 'fusion_iron'],
  poison: ['fusion_venom', 'fusion_alchemy'],
  thunder: ['fusion_body', 'fusion_storm'],
  beam: ['fusion_storm'],
  ultimate: ['fusion_luck'],
  loot: ['fusion_cave', 'fusion_spirit', 'fusion_luck'],
} as const;

export type DaoCombatMoment = keyof typeof FUSION_PROOFS | 'break' | 'guard' | 'star' | 'kill';
