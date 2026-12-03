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
import { evaluateGameCave } from './caveGrid';
import { palaceInvestment } from './constellationEngine';
import { curioResonanceScore } from './curioEngine';
import { TECHNIQUE_MASTERY_RANKS } from '../data/gearDepth';
import { daoDeals, mainTechniqueCombos } from './daoLadderEngine';
import { DAO_LADDER } from '../data/daoLadder';
import { natalForgeTier, techniqueMasteryRank } from './gearDepthEngine';
import { activeGearSets } from './gearSetEngine';
import { phantomStage } from './phantomEngine';
import { relicSpiritLevel } from './progressionEngine';

interface Requirement {
  label: string;
  current: number;
  required: number;
  jumpSystem?: SystemId;
}

export function singularitySeats(state: GameState) {
  return Math.min(5, 2 + state.reincarnationCount + Math.floor(state.clearedKarmaRealms.length / 2) +
    Number(state.lifeDoctrine === 'polymath'));
}

export function singularityMultiplier(state: GameState) {
  const resonance = state.lifeDoctrine === 'polymath' && state.activeSingularities.length >= 2 ? 1.28 : 1;
  return state.activeSingularities.reduce((product, id, index) => {
    const definition = SINGULARITIES[id];
    const full = definition.multiplier * (definition.doctrine === state.lifeDoctrine ? 1.35 : 1);
    return product * (1 + (full - 1) * SINGULARITY_WEIGHTS[index]);
  }, resonance);
}

const progressOf = (requirements: Requirement[]) =>
  requirements.reduce((sum, { current, required }) => sum + Math.min(1, current / required), 0) / requirements.length;

function palaceRequirements(state: GameState, requiredRanks: number) {
  return STAR_PALACES.map((palace) => ({
    palace,
    requirements: [
      { label: '星宫投入重数', current: palaceInvestment(state, palace), required: requiredRanks },
      { label: '点亮终极基石', current: Number(state.unlockedTalents.includes(palace + '_apex')), required: 1 },
      { label: '镶嵌本宫星核', current: Number(state.starCoreSockets.some((id) => id === palace + '_core')), required: 1 },
      { label: '激活本宫主星宿', current: Number(state.activeConstellations.includes(PALACE_CONSTELLATIONS[palace])), required: 1 },
    ],
  })).sort((a, b) => progressOf(b.requirements) - progressOf(a.requirements) ||
    b.requirements[0].current - a.requirements[0].current);
}

export function sovereignPalace(state: GameState) {
  if (!singularityActive(state, 'talent_sovereign')) return null;
  return palaceRequirements(state, state.lifeDoctrine === 'star' ? 14 : 18)[0].palace;
}

export function singularityStatus(state: GameState, id: SingularityId) {
  const threshold = (value: number) => Math.ceil(value * (state.lifeDoctrine === SINGULARITIES[id].doctrine ? .75 : 1));
  const need = (label: string, current: number, required: number): Requirement => ({ label, current, required });
  const gate = (label: string, satisfied: boolean) => need(label, Number(satisfied), 1);
  let requirements: Requirement[];
  switch (id) {
    case 'cave_world': {
      const cave = evaluateGameCave(state);
      requirements = [
        need('建筑总有效阶数', cave.cells.flat().reduce((sum, cell) => sum + cell.effectiveLevel, 0), threshold(90)),
        need('同时运转的阵法', cave.formations.length, 4),
        gate('运转五行大周天', cave.hasFiveElementCycle),
        gate('持有二代洞天核或亲证相克转共鸣', state.pocketCores.some(({ generation }) => generation >= 2) || !!state.daoEvidence.reversedResonance),
      ];
      break;
    }
    case 'alchemy_sage': {
      requirements = [
        need('参透隐藏古丹方', HIDDEN_PILLS.filter(({ id: pill }) => state.learnedRecipes.includes(pill)).length, state.lifeDoctrine === 'alchemy' ? 4 : 5),
        need('亲手镇住异变丹劫', state.daoEvidence.potionTrials ?? 0, 1),
      ];
      break;
    }
    case 'gear_soul': {
      // 三通道任意一条达标均可觉醒藏剑阁极境：单兵道 / 套装道 / 绝学道
      const candidates: Requirement[][] = [];
      const natalId = state.natalWeaponId;
      const forgeTier = natalId ? natalForgeTier(state, natalId) : 0;
      const natalStars = natalId ? state.relicStars[natalId] ?? 1 : 0;
      const natalSpirit = natalId ? relicSpiritLevel(state.relicSpiritExp[natalId] ?? 0) : 0;
      const natalMythic = natalId ? (state.relicAffixes[natalId] ?? []).filter((a) => a.grade === 2).length : 0;
      const soloSecondary = natalMythic >= 2
        ? need('单兵·本命双天品词条', natalMythic, 2)
        : natalStars / 5 >= natalSpirit / 10
          ? need('单兵·本命星阶(或十阶器灵/双天品)', natalStars, 5)
          : need('单兵·本命器灵阶数(或五星/双天品)', natalSpirit, 10);
      candidates.push([
        need('单兵·本命祭炼通天至宝', forgeTier, 3),
        soloSecondary,
      ]);

      for (const set of activeGearSets(state)) {
        const relics = state.equippedRelics.filter((relicId) =>
          RELIC_MAP[relicId].gearSet === set.id && phantomStage(state, relicId) >= 3);
        const spirit = relics.reduce((sum, relicId) => sum + relicSpiritLevel(state.relicSpiritExp[relicId] ?? 0), 0);
        candidates.push([
          need(`套装·激活${set.name}核心套装`, set.count, set.four ? set.count : 4),
          gate('套装·实战斩杀换域妖王', !!state.daoEvidence.bossSets?.includes(set.id)),
          need('套装·平均器灵阶数', Math.floor(spirit * 10 / Math.max(1, relics.length)) / 10, 6),
        ]);
      }

      const main = state.mainTechniqueId;
      candidates.push([
        need('绝学·主修功法登峰造极', main ? techniqueMasteryRank(state.techniqueMasteryExp[main]) : 0, 5),
        gate('绝学·主修参与对应合击', mainTechniqueCombos(state).length > 0),
        need('绝学·主修实战悟道', main ? state.daoEvidence.combatMastery?.[main] ?? 0 : 0, TECHNIQUE_MASTERY_RANKS[4].exp),
      ]);

      requirements = candidates.sort((a, b) => progressOf(b) - progressOf(a))[0];
      break;
    }
    case 'meridian_innate':
      requirements = [
        need('贯通三层经脉', ALL_MERIDIANS.filter(({ id }) => state.unlockedMeridians.includes(id)).length, ALL_MERIDIANS.length),
        need('经脉灵纹阶数', state.meridianOverclockLevel, threshold(12)),
        need('灵力淬体', state.bodyTemperExp, threshold(MORTAL_TEMPER_GOAL)),
        need('三处周天真纹', state.daoClues.filter(({ dao, verified }) => dao === id && verified).length, 3),
      ];
      break;
    case 'talent_sovereign':
      requirements = palaceRequirements(state, threshold(18))[0].requirements;
      requirements.push({ ...need('亲证真法', state.daoEvidence.verifiedLaws?.length ?? 0, 2), jumpSystem: 'laws' });
      break;
    case 'sect_court':
      requirements = [
        need('占领七条灵脉', state.sect.controlledVeins.length, 7),
        need(`弟子达 ${threshold(MAX_DISCIPLE_RANK - 1)} 阶`, state.sect.disciples.filter(({ rank }) =>
          rank >= threshold(MAX_DISCIPLE_RANK - 1)).length, MAX_DISCIPLES),
        need('宗门香火', state.sect.faith, FAITH_CAP),
        need('弟子岗位各有所司', new Set(state.sect.disciples.map(({ job }) => job)).size, 4),
      ];
      break;
    case 'market_tycoon':
      requirements = [
        need('激活古董共鸣', curioResonanceScore(state), 3),
        { ...need('万象仙录收录', state.discoveredCodex.length, state.lifeDoctrine === 'merchant' ? 60 : 80), jumpSystem: 'codex' },
        need('不同来路的鉴真成单', daoDeals(state), 3),
      ];
      break;
  }
  const unlocked = state.unlockedSystems.includes(SINGULARITIES[id].system);
  const ready = unlocked && state.realmIndex >= DAO_LADDER[id].tiers[3][1] && requirements.every(({ current, required }) => current >= required);
  const awakened = state.awakenedSingularities.includes(id);
  return { requirements, ready, awakened, progress: awakened ? 1 : progressOf(requirements) };
}

export function awakenSingularity(state: GameState, id: SingularityId) {
  const { ready, awakened } = singularityStatus(state, id);
  if (!ready || awakened || state.daoTiers[id] !== 3) return null;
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
