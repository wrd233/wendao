import { hyperbolic } from './mathCurves';
import { ALL_MERIDIANS } from '../data/meridians';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { HIDDEN_PILLS } from '../data/pills';
import { FAITH_CAP, MAX_DISCIPLE_RANK, MAX_DISCIPLES } from '../data/sect';
import {
  MORTAL_TEMPER_GOAL, PALACE_CONSTELLATIONS, SINGULARITIES, SINGULARITY_WEIGHTS,
  singularityActive,
} from '../data/singularities';
import { STAR_PALACES } from '../data/talents';
import type { GameState, SingularityId, SystemId } from '../types/game';
import { palaceInvestment } from './constellationEngine';
import { TECHNIQUE_MASTERY_RANKS } from '../data/gearDepth';
import { daoGap, daoTier, daoTierRelease, mainTechniqueCombos } from './daoLadderEngine';
import { DAO_IDS, DAO_LADDER, TWO_DAO_SCALE, type DaoTargetTier } from '../data/daoLadder';
import { natalForgeTier, techniqueMasteryRank } from './gearDepthEngine';
import { activeGearSets } from './gearSetEngine';
import { phantomStage } from './phantomEngine';
import { relicSpiritLevel } from './progressionEngine';
import { hasLaterSectCauldron } from './sectLegacyEngine';

export type DaoAction = 'recipeClue' | 'experiment' | 'fire' | 'synergy' | 'synthesis' | 'display' | 'collection' | 'appraisal' | 'tomb' | 'scrolls' | 'paths' | 'sets' | 'mastery' | 'wonder' | 'pocket' | 'formation' | 'temper' | 'overclock' | 'routes' | 'trace' | 'regular' | 'extra' | 'core' | 'constellation' | 'fusion' | 'letter' | 'tournament' | 'stele' | 'defense' | 'teach' | 'disciple' | 'practice';
export interface DaoObjective {
  action: DaoAction;
  label: string;
  jumpSystem?: SystemId;
}
interface Requirement extends DaoObjective {
  current: number;
  required: number;
}

export function singularitySeats(state: GameState) {
  const ordinary = Math.min(5, 2 + state.reincarnationCount + Math.floor(state.clearedKarmaRealms.length / 2) +
    Number(state.lifeDoctrine === 'polymath'));
  return ordinary + Number(ordinary === 5 && hasLaterSectCauldron(state));
}

export function singularityContributions(state: GameState) {
  const ids = [...new Set(state.activeSingularities)]
    .filter((id) => Object.hasOwn(SINGULARITIES, id) && state.awakenedSingularities.includes(id) && daoTier(state, id) >= 4)
    .slice(0, singularitySeats(state));
  return ids.map((id, index) => {
    const definition = SINGULARITIES[id];
    return { id, points: (definition.multiplier - 1) * SINGULARITY_WEIGHTS[index] * effectiveTierScale(state, id) *
      (definition.doctrine === state.lifeDoctrine ? 1.15 : 1) };
  });
}

export function effectiveTierScale(state: GameState, id: SingularityId) {
  const tier = daoTier(state, id);
  const cap = DAO_LADDER[id].maxTier;
  let scale = state.legacyV20Privileges?.fullSeals.includes(id) ? 1 : 0;
  for (let level = 4; level <= Math.min(tier, cap); level++) {
    const release = daoTierRelease(state, id, level as DaoTargetTier);
    scale = Math.max(scale, (cap === 7 ? TWO_DAO_SCALE[level] : 1) * release);
  }
  return scale;
}

export function sectSealProduction(state: GameState) {
  if (!singularityActive(state, 'sect_court')) return { court: 1, faith: 1 };
  if (state.legacyV20Privileges?.fullSeals.includes('sect_court')) return { court: 2.5, faith: 2.5 };
  const tier = daoTier(state, 'sect_court');
  if (tier < 4) return { court: 1, faith: 1 };
  const stage = [.72, .13, .09, .06].slice(0, tier - 3).reduce((sum, delta, index) =>
    sum + delta * daoTierRelease(state, 'sect_court', (index + 4) as DaoTargetTier), 0);
  const court = 1 + 1.5 * stage;
  return { court, faith: state.realmIndex === 6 ? Math.min(1.15, court) : court };
}

export function shallowDaoBonus(state: GameState): number {
  let steps = 0;
  for (const id of DAO_IDS) {
    const tier = daoTier(state, id);
    if (tier >= 1) steps++;
    if (tier >= 2) steps++;
  }
  return Math.min(.10, steps * .015);
}

export function sealChannels(state: GameState) {
  const base = 1 + shallowDaoBonus(state);
  const [primary, ...others] = singularityContributions(state);
  if (!primary) return { base, mastery: 0, secondary: 0 };

  // 首席按各道满阶归一，保留越境释能、旧权下界与同道加成。
  const cap = DAO_LADDER[primary.id].maxTier === 7 ? TWO_DAO_SCALE[7] : 1;
  const progress = effectiveTierScale(state, primary.id) / cap;
  const matched = SINGULARITIES[primary.id].doctrine === state.lifeDoctrine;
  const mastery = .52 * progress ** 2 * (matched ? 1.15 : 1);

  // 仅副席共享软上限，通才共鸣仍须实际装配两印。
  const resonance = state.lifeDoctrine === 'polymath' && others.length ? .15 : 0;
  const support = others.reduce((sum, entry) => sum + entry.points, resonance);
  return { base, mastery, secondary: .08 * hyperbolic(support, 2.5) };
}

export function singularityMultiplier(state: GameState) {
  const { base, mastery, secondary } = sealChannels(state);
  return base + mastery + secondary;
}

const progressOf = (requirements: Requirement[]) =>
  requirements.reduce((sum, { current, required }) => sum + Math.min(1, current / required), 0) / requirements.length;

function palaceRequirements(state: GameState, requiredRanks: number) {
  return STAR_PALACES.map((palace) => ({
    palace,
    requirements: [
      { action: 'practice' as const, label: '星宫投入重数', current: palaceInvestment(state, palace), required: requiredRanks },
      { action: 'practice' as const, label: '点亮终极基石', current: Number(state.unlockedTalents.includes(palace + '_apex')), required: 1 },
      { action: 'core' as const, label: '镶嵌本宫星核', current: Number(state.starCoreSockets.some((id) => id === palace + '_core')), required: 1 },
      { action: 'constellation' as const, label: '激活本宫主星宿', current: Number(state.activeConstellations.includes(PALACE_CONSTELLATIONS[palace])), required: 1 },
    ],
  })).sort((a, b) => progressOf(b.requirements) - progressOf(a.requirements) ||
    b.requirements[0].current - a.requirements[0].current);
}

export function sovereignPalace(state: GameState) {
  if (!singularityActive(state, 'talent_sovereign')) return null;
  return palaceRequirements(state, state.lifeDoctrine === 'star' ? 14 : 18)[0].palace;
}

const need = (action: DaoAction, label: string, current: number, required: number): Requirement => ({ action, label, current, required });
const gate = (action: DaoAction, label: string, satisfied: boolean) => need(action, label, Number(satisfied), 1);

export function swordPathProofs(state: GameState, final = false) {
  const natal = state.natalWeaponId;
  const worn = !!natal && state.equippedRelics.includes(natal) && phantomStage(state, natal) >= 3;
  const stars = worn ? state.relicStars[natal] ?? 1 : 0;
  const mythic = worn ? (state.relicAffixes[natal] ?? []).filter(({ grade }) => grade === 2).length : 0;
  const solo = [
    need('practice', final ? '单兵·通天至宝本命' : '单兵·古宝本命', worn ? natalForgeTier(state, natal) : 0, final ? 3 : 2),
    mythic >= 2 ? need('practice', '单兵·本命双天品', mythic, 2) : need('practice', '单兵·本命五星（或双天品）', stars, 5),
  ];
  const setProofs = activeGearSets(state).map((set) => {
    const relics = [...new Set(state.equippedRelics)].filter((id) =>
      RELIC_MAP[id].gearSet === set.id && phantomStage(state, id) === 4);
    const spirit = relics.reduce((sum, id) => sum + relicSpiritLevel(state.relicSpiritExp[id] ?? 0), 0);
    return [
      need('sets', `套装·${set.name}真身四件`, relics.length, 4),
      gate('sets', '套装·实战斩杀换域妖王', !!state.daoEvidence.bossSets?.includes(set.id)),
      need('sets', '套装·平均器灵阶数', spirit / Math.max(1, relics.length), 6),
    ];
  });
  const set = setProofs.sort((a, b) => progressOf(b) - progressOf(a))[0] ?? [need('sets', '套装·真身四件', 0, 4)];
  const main = state.mainTechniqueId;
  const technique = [
    need('mastery', '绝学·主修功法登峰造极', main ? techniqueMasteryRank(state.techniqueMasteryExp[main]) : 0, 5),
    gate('mastery', '绝学·主修参与对应合击', mainTechniqueCombos(state).length > 0),
    need('mastery', '绝学·主修实战悟道', main ? state.daoEvidence.combatMastery?.[main] ?? 0 : 0, TECHNIQUE_MASTERY_RANKS[4].exp),
    ...(final ? [gate('mastery', '绝学·选定主修秘诀', !!main && !!state.techniqueBranch[main])] : []),
  ];
  return [{ requirements: solo }, { requirements: set }, { requirements: technique }];
}

export function singularityStatus(state: GameState, id: SingularityId, multiplier?: number, final = false) {
  const matched = state.lifeDoctrine === SINGULARITIES[id].doctrine;
  const cross = daoGap(state, id, 4) > 0;
  const threshold = (value: number) => Math.ceil(value * (cross ? multiplier ?? 1 : matched ? .75 : 1));
  let requirements: Requirement[];
  switch (id) {
    case 'cave_world': {
      const e = state.daoEvidence;
      const hardClears = (e.caveTdHeroicClears ?? 0) + (e.caveTdIronClears ?? 0);
      requirements = [
        need('practice', '护山大阵通关第 3 章（前 15 关）', e.caveTdChapters ?? 0, 3),
        need('practice', '护山大阵累计星数', e.caveTdStars ?? 0, Math.min(75, threshold(45))),
        need('practice', '通关任意铁律或禁阵模式', hardClears, 3),
      ];
      break;
    }
    case 'alchemy_sage': {
      requirements = [
        need('experiment', '参透隐藏古丹方', HIDDEN_PILLS.filter(({ id: pill }) => state.learnedRecipes.includes(pill)).length, !cross && matched ? 4 : 5),
        need('practice', '亲手镇住异变丹劫', state.daoEvidence.potionTrials ?? 0, 1),
      ];
      break;
    }
    case 'gear_soul':
      requirements = swordPathProofs(state, final).map(({ requirements }) => requirements)
        .sort((a, b) => progressOf(b) - progressOf(a))[0];
      break;
    case 'meridian_innate':
      requirements = [
        need('extra', '贯通三层经脉', ALL_MERIDIANS.filter(({ id }) => state.unlockedMeridians.includes(id)).length, ALL_MERIDIANS.length),
        need('overclock', '经脉灵纹阶数', state.meridianOverclockLevel, !cross && matched ? 9 : 12),
        need('temper', '灵力淬体', state.bodyTemperExp, threshold(MORTAL_TEMPER_GOAL)),
        need('trace', '三处周天真纹', state.daoClues.filter(({ dao, verified }) => dao === id && verified).length, 3),
      ];
      break;
    case 'talent_sovereign':
      requirements = palaceRequirements(state, threshold(18))[0].requirements;
      requirements.push({ ...need('practice', '亲证真法', state.daoEvidence.verifiedLaws?.length ?? 0, 2), jumpSystem: 'laws' });
      break;
    case 'sect_court':
      requirements = [
        need('practice', '占领七条灵脉', state.sect.controlledVeins.length, 7),
        need('disciple', '高阶弟子满编', state.sect.disciples.filter(({ rank }) =>
          rank >= (!cross && matched ? Math.ceil((MAX_DISCIPLE_RANK - 1) * .75) : MAX_DISCIPLE_RANK - 1)).length, MAX_DISCIPLES),
        need('practice', '宗门香火', state.sect.faith, FAITH_CAP),
        need('disciple', '弟子岗位各有所司', new Set(state.sect.disciples.map(({ job }) => job)).size, 4),
      ];
      break;
    case 'market_tycoon': {
      const e = state.daoEvidence;
      requirements = [
        need('practice', '掌眼乘局打通 5 档注码（鎏金注）', e.marketPokerMaxStake ?? 0, 5),
        need('practice', '累计刻下牌局印章', e.marketPokerDeckStamps ?? 0, Math.min(64, threshold(12))),
        { ...need('collection', '万象仙录收录条目', state.discoveredCodex.length, threshold(50)), jumpSystem: 'codex' },
      ];
      break;
    }
  }
  return { requirements };
}

export function awakenSingularity(state: GameState, id: SingularityId) {
  return {
    awakenedSingularities: [...state.awakenedSingularities, id],
    everAwakenedSingularities: [...new Set([...state.everAwakenedSingularities, id])],
    activeSingularities: state.activeSingularities.length < singularitySeats(state)
      ? [...state.activeSingularities, id] : state.activeSingularities,
  };
}

export function toggleActiveSingularity(state: GameState, id: SingularityId) {
  const active = state.activeSingularities;
  if (active.includes(id)) return active.filter((item) => item !== id);
  return state.awakenedSingularities.includes(id) && active.length < singularitySeats(state) ? [...active, id] : null;
}

/** 爬塔前选择的大道若已觉醒极境(>=4重)，自动置顶担任主印席位，保留其余副印 */
export function syncAttachedDaoToPrimarySeat(state: GameState, dao: SingularityId | null): SingularityId[] {
  const seats = singularitySeats(state);
  const valid = [...new Set(state.activeSingularities)]
    .filter((id) => state.awakenedSingularities.includes(id) && daoTier(state, id) >= 4)
    .slice(0, seats);
  if (!dao || !state.awakenedSingularities.includes(dao) || daoTier(state, dao) < 4 || seats <= 0) {
    return valid;
  }
  if (valid[0] === dao) return valid;
  const rest = valid.filter((id) => id !== dao);
  if (valid.includes(dao)) return [dao, ...rest];
  // 席位已满时只替换原主印位，保留其余副印
  if (valid.length >= seats) return [dao, ...valid.slice(1)];
  return [dao, ...rest];
}
