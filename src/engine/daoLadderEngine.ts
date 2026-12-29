import { effectiveDaoTier } from './daoMasteryEngine';
import type { DaoAction } from './singularityEngine';
import { MORTAL_MASTERS } from '../data/arena';
import { getRealmByIndex } from '../data/realms';
import { CORE_SECT_VEINS, FAITH_CAP, FIRST_SECT_VEIN, MAX_DISCIPLES, VEIN_MAP } from '../data/sect';
import { personallyHeldVeins } from './sectLegacyEngine';
import { REGULAR_MERIDIANS } from '../data/meridians';
import { chosenStarPalaces, grantStarCore, palaceInvestment, starCoreForClue } from './constellationEngine';
import {
  DAO_CLUES, DAO_LADDER, DAO_POWER_BENEFITS, DAO_CLUE_TIERS, DAO_MIN_REALMS,
  DAO_RELEASE, DAO_REQUIREMENT_EXTRA, DAO_MATCH_SURCHARGE, DAO_EXAM_HP_PER_GAP,
  DAO_EXAM_ATTACK_PER_GAP, DAO_EXAM_COST_PER_GAP, DAO_EXAM_WINDOW_PER_GAP, DAO_MIN_GUARD_WINDOW,
  type DaoGap, type DaoTargetTier,
} from '../data/daoLadder';
import { activeTechniqueCombos, TECHNIQUE_MASTERY_RANKS } from '../data/gearDepth';
import { SINGULARITIES } from '../data/singularities';
import type { DaoClue, DaoClueSource, GameState, SingularityId, SystemId } from '../types/game';
import { curioResonanceScore } from './curioEngine';
import { readStarGuardians } from './starGuardians/engine';
import { natalForgeTier, techniqueMasteryRank } from './gearDepthEngine';
import { awakenSingularity, singularityStatus, swordPathProofs } from './singularityEngine';

export type DaoState = Pick<GameState, 'daoTiers' | 'awakenedSingularities' | 'daoMastery'> & Partial<Pick<GameState, 'realmIndex'>>;
export const daoTier = (state: DaoState, id: SingularityId) => effectiveDaoTier(state, id);

export const daoGap = (state: Pick<GameState, 'realmIndex'>, id: SingularityId, tier: DaoTargetTier) =>
  Math.max(0, DAO_LADDER[id].tiers[tier - 1][1] - state.realmIndex);

export function daoExamTerms(state: Pick<GameState, 'lifeDoctrine'>, id: SingularityId, gap: DaoGap, baseWindow = .96) {
  const matched = SINGULARITIES[id].doctrine === state.lifeDoctrine;
  const surcharge = matched ? DAO_MATCH_SURCHARGE : 1;
  const pressure = gap * surcharge;
  return {
    gap, pressure,
    mReq: 1 + DAO_REQUIREMENT_EXTRA[gap] * surcharge,
    release: DAO_RELEASE[matched ? 'doctrine' : 'standard'][gap],
    examHp: 1 + DAO_EXAM_HP_PER_GAP * pressure,
    examAttack: 1 + DAO_EXAM_ATTACK_PER_GAP * pressure,
    examCost: 1 + DAO_EXAM_COST_PER_GAP * pressure,
    examWindow: Math.max(DAO_MIN_GUARD_WINDOW, baseWindow / (1 + DAO_EXAM_WINDOW_PER_GAP * pressure)),
  };
}

export function daoTierRelease(state: Pick<GameState, 'realmIndex' | 'lifeDoctrine'>, id: SingularityId, tier: DaoTargetTier) {
  const gap = Math.min(2, daoGap(state, id, tier)) as DaoGap;
  return DAO_RELEASE[SINGULARITIES[id].doctrine === state.lifeDoctrine ? 'doctrine' : 'standard'][gap];
}
export function activeSealRelease(state: Pick<GameState, 'activeSingularities' | 'realmIndex' | 'lifeDoctrine'> &
  Partial<Pick<GameState, 'legacyV20Privileges'>>, id: SingularityId) {
  if (!state.activeSingularities.includes(id)) return 0;
  return state.legacyV20Privileges?.fullSeals.includes(id) ? 1 : daoTierRelease(state, id, 4);
}

export const daoPity = (state: GameState, id: SingularityId) => state.daoPity[id] ?? 0;
export const daoDots = (tier: number, maxTier: number) => '◆'.repeat(Math.min(tier, maxTier)) + '◇'.repeat(Math.max(0, maxTier - tier));

export function mainTechniqueCombos(state: GameState) {
  return activeTechniqueCombos(state.equippedTechniques).filter(({ pair }) =>
    pair.some((technique) => technique === state.mainTechniqueId));
}

export function daoClueText({ dao, source }: DaoClue) {
  const clues: typeof DAO_CLUES & Partial<Record<SingularityId, Partial<Record<DaoClueSource, readonly [string, string, string]>>>> = DAO_CLUES;
  return clues[dao]?.[source];
}

export function daoDeals(state: GameState) {
  return state.daoClues.filter(({ dao, purchased }) => dao === 'market_tycoon' && purchased).length;
}

const proof = (action: DaoAction, label: string, current: number | boolean, required = 1, jumpSystem?: SystemId) => ({
  action, label, current: Number(current), required, met: Number(current) >= required, jumpSystem,
});

type DaoProof = ReturnType<typeof proof> & { progressLabel?: string };

function either(label: string, first: DaoProof, second: DaoProof) {
  const closest = Math.min(1, first.current / first.required) >= Math.min(1, second.current / second.required) ? first : second;
  return { ...closest, label, progressLabel: closest.label };
}

function priorProofs(state: GameState, id: SingularityId, tier: 1 | 2 | 3, multiplier: number): DaoProof[] {
  const e = state.daoEvidence;
  const verified = state.daoClues.some((clue) => clue.dao === id && clue.verified);
  const system = SINGULARITIES[id].system;
  const need = (action: DaoAction, label: string, current: number | boolean, required = 1, jump: SystemId = system) => proof(action, label, current, required, jump);
  switch (id) {
    case 'alchemy_sage':
      return tier === 1 ? [need('practice', '黄金窗口亲手压成上品丹', e.manualBrews ?? 0)]
        : tier === 2 ? [need('recipeClue', '印证残方暗语', verified), need('experiment', '亲手试出古方', e.experimentalRecipes?.length ?? 0, 2)]
        : [either('异火手压高品丹，或触发尸毒殉爆', need('fire', '异火手压', e.fireBrews ?? 0, 3),
          need('practice', '尸毒殉爆', e.poisonBursts ?? 0, 20, 'combat'))];
    case 'market_tycoon':
      return tier === 1 ? [
        need('practice', '锁定并买入黑市货品或法宝', !!e.lockedPurchase),
        need('practice', '掌眼乘局赢下首局（白注 8 坊）', e.marketPokerWins ?? 0, 1),
      ]
        : tier === 2 ? [
          need('practice', '掌眼乘局打通 2 档注码（墨注）', e.marketPokerMaxStake ?? 0, 2),
          need('practice', '用不同灵牌匣赢下局数', e.marketPokerUniqueDecks ?? 0, 2),
        ]
          : [
            either('掌眼乘局过 4 档青玉注，或通过 5 关奇局特试',
              need('practice', '掌眼乘局通关注码档位', e.marketPokerMaxStake ?? 0, 4),
              need('practice', '奇局特试通关数', e.marketPokerChallenges ?? 0, 5)),
            need('display', '当前博古共鸣', curioResonanceScore(state), 2, 'codex'),
          ];
    case 'gear_soul': {
      const main = state.mainTechniqueId;
      if (tier === 1) return [
        need('practice', '实战体验兵形', e.weaponForms?.length ?? 0, 2, 'combat'),
        need('practice', '本命道兵祭炼至灵宝', state.natalWeaponId ? natalForgeTier(state, state.natalWeaponId) : 0),
      ];
      if (tier === 2) {
        if (e.lockedMythic) return [need('practice', '锁魂洗出天品', true)];
        return [
          need('mastery', '主修功法重数（也可锁魂洗出天品）', main ? techniqueMasteryRank(state.techniqueMasteryExp[main]) : 0, 3),
          need('mastery', '选定主修秘诀', !!main && !!state.techniqueBranch[main]),
          need('mastery', '主修实战悟道', main ? e.combatMastery?.[main] ?? 0 : 0, Math.ceil(TECHNIQUE_MASTERY_RANKS[2].exp * multiplier), 'combat'),
        ];
      }
      return [
        need('mastery', '以主修在实战触发兵形连携', mainTechniqueCombos(state).some(({ id: combo }) => e.combatCombos?.includes(combo + ':' + main)), 1, 'combat'),
        ...(state.realmIndex >= 4 ? [need('practice', '亲胜论道宿敌', MORTAL_MASTERS.some(({ id }) => state.lifeDefeatedMasters.includes(id)), 1, 'arena')] : []),
      ];
    }
    case 'cave_world':
      return tier === 1 ? [
        either('洞府摆出 2 种相生阵，或护山大阵通过第 1 关',
          need('formation', '洞府激活不同五行相生阵', e.formations?.length ?? 0, 2),
          need('practice', '护山大阵累计星数', e.caveTdStars ?? 0, 1)),
      ]
        : tier === 2 ? [
          either('护山大阵拿满 15 星（破第 1 章），或奇观交汇位成阵',
            need('practice', '护山大阵累计星数', e.caveTdStars ?? 0, 15),
            need('wonder', '多格奇观在交汇位成阵', !!e.placedWonder)),
        ]
          : [
            need('practice', '护山大阵通关第 2 章（前 10 关）', e.caveTdChapters ?? 0, 2),
            need('practice', '护山大阵累计星数', e.caveTdStars ?? 0, 30),
            need('formation', '洞府激活五行大周天', !!e.formations?.includes('five_elements') || state.pocketCores.length > 0),
          ];
    case 'meridian_innate':
      return tier === 1 ? [need('practice', '贯通三脉与百会小周天',
        ['qi_2', 'sword_2', 'spirit_2', 'small_cycle'].filter((node) => state.unlockedMeridians.includes(node)).length, 4)]
        : tier === 2 ? [need('regular', '贯通十二正经', REGULAR_MERIDIANS.filter(({ id: node }) => state.unlockedMeridians.includes(node)).length, 3),
          need('temper', '完成首轮溢灵淬体', state.bodyTemperExp > 0)]
        : [need('extra', '贯通任督大周天', state.unlockedMeridians.includes('great_cycle')),
          need('routes', '亲手换行并生效的行气路线', e.usedMeridianRoutes?.length ?? 0, 3)];
    case 'talent_sovereign': {
      const sg = readStarGuardians(state);
      const owned = Object.values(sg.owned).filter(Boolean);
      const rankSixPlus = owned.filter((g) => g!.rank >= 2).length;
      return tier === 1
        ? [either('择定星宫点亮星印，或完成首次请星助战',
          need('practice', '星宫投入星印', Math.max(0, ...chosenStarPalaces(state).map((p) => palaceInvestment(state, p))), Math.ceil(4 * multiplier)),
          need('practice', '请星助战首胜', !!sg.firstBattleCleared, 1, 'combat'))]
        : tier === 2
          ? [need('core', '印证流星残光', verified), need('core', '嵌入星核', state.starCoreSockets.filter(Boolean).length),
            either('带护道小队赢下实战，或触发星宿',
              need('constellation', '星宿实战生效', !!e.constellationTriggered, 1, 'combat'),
              need('practice', '护道助战首胜', !!sg.firstBattleCleared, 1, 'combat'))]
          : [either('拥有 2 位六转护道人并触发融合，或合体后亲证真法',
            need('fusion', '融合星印生效或 2 位六转护道人', Number(!!e.fusionTriggered) + Math.min(2, rankSixPlus), 2, 'combat'),
            need('practice', '合体后亲证真法', state.realmIndex >= 9 && (e.verifiedLaws?.length ?? 0) > 0, 1, 'laws'))];
    }
    case 'sect_court':
      return tier === 1 ? [need('letter', '裁定分身游历信札', !!e.journeyChoice, 1, 'clones'), need('defense', '完成扫塔或守炉', !!e.cloneService, 1, 'clones')]
        : tier === 2 ? [need('disciple', '弟子覆盖岗位', new Set(state.sect.disciples.map(({ job }) => job)).size, 3),
          need('teach', '任命亲传首席', state.sect.disciples.some(({ id: disciple }) => disciple === state.chiefDiscipleId)),
          need('practice', '攻占灵脉', personallyHeldVeins(state).includes(FIRST_SECT_VEIN))]
        : [need('defense', '亲胜求援或护宗战', !!e.sectRescueWon), need('letter', '印证宗门秘闻', verified, 1, 'clones'),
          need('teach', '授业并赐宝', state.sect.disciples.filter(({ id }) =>
            !!state.sectTeaching[id]?.art && !!state.sectTeaching[id]?.relicId).length, 2)];
  }
}

function daoSystem(id: SingularityId, target: number): SystemId {
  return id === 'sect_court' && target === 1 ? 'clones' : SINGULARITIES[id].system;
}

function sectProofs(state: GameState, target: DaoTargetTier) {
  const need = (action: DaoAction, label: string, value: number | boolean, required = 1) => proof(action, label, value, required, 'sect');
  const e = state.daoEvidence;
  const veins = state.sect.controlledVeins;
  const personal = personallyHeldVeins(state);
  const highRank = state.realmIndex >= 9 && state.lifeDoctrine === 'sect' ? 5 : 6;
  const elders = state.sect.disciples.filter(({ rank }) => rank >= highRank);
  switch (target) {
    case 4: return [need('practice', '占领四条灵脉', veins.length, 4), need('tournament', '亲率弟子赢得九州宗门大比', !!e.sectTournamentWon)];
    case 5: return [need('practice', '占领七条灵脉', veins.length, 7),
      need('practice', '亲夺一条三阶及以上灵脉', personal.some((id) => VEIN_MAP[id].tier >= 3)),
      need('stele', '弟子留碑', state.sectSteles.length)];
    case 6: return [need('disciple', '满编高阶弟子', elders.length, MAX_DISCIPLES),
      need('disciple', '高阶弟子覆盖四职', new Set(elders.map(({ job }) => job)).size, 4), need('practice', '香火盈满', state.sect.faith, FAITH_CAP),
      need('stele', '祖庭道碑', state.sectSteles.length, 3), need('defense', '亲守高阶三方护宗战', !!e.sectHighDefenseWon)];
    case 7: return [need('practice', '亲夺并统御核心祖脉', CORE_SECT_VEINS.some((id) => personal.includes(id))),
      need('tournament', '卫冕高阶宗门大比', !!e.sectChampionshipWon), need('stele', '祖庭英灵道碑', state.sectSteles.length, 3)];
    default: return [];
  }
}

function swordProofs(state: GameState, target: DaoTargetTier, multiplier: number): Array<Omit<DaoProof, 'met' | 'jumpSystem'> & { jumpSystem?: SystemId }> {
  const trials = state.swordTrials;
  const natal = state.natalWeaponId;
  switch (target) {
    case 4:
      return [proof('practice', '亲手承雷成铭或取得限定考场凭证', !!state.daoEvidence.thunderInscribed || trials.thunderProof, 1, 'refining'),
        ...singularityStatus(state, 'gear_soul', multiplier).requirements];
    case 5:
      return [proof('tomb', '亲通古剑冢六关', trials.tombCleared, 6, 'gear'), proof('scrolls', '收藏剑意残卷', state.swordGrimoire.length, 2, 'gear')];
    case 6:
      return [
        proof('practice', '本命完整九雷均亲手护持成铭', !!natal && trials.nineThunderRelics.includes(natal), 1, 'refining'),
        proof('paths', '单兵、套装、绝学三路中证成两路', swordPathProofs(state).filter(({ requirements }) =>
          requirements.every(({ current, required }) => current >= required)).length, 2, 'gear'),
      ];
    case 7:
      return singularityStatus(state, 'gear_soul', multiplier, true).requirements.map((item) => ({ ...item, jumpSystem: 'gear' }));
    default:
      return [];
  }
}

function starProofs(state: GameState, target: DaoTargetTier, multiplier: number): Array<Omit<DaoProof, 'met' | 'jumpSystem'> & { jumpSystem?: SystemId }> {
  const sg = readStarGuardians(state);
  const owned = Object.values(sg.owned).filter(Boolean);
  switch (target) {
    case 4: {
      const hasRank7Gu10 = owned.some((g) => g!.rank >= 4 && g!.natalGuLevel >= 10);
      if (hasRank7Gu10) {
        return [proof('practice', '拥有 1 位七转且本命仙蛊 ≥10 级的护道人', 1, 1, 'talents')];
      }
      return [
        either('1 位护道人达七转且本命仙蛊 10 级，或单星宫达标',
          proof('practice', '七转+10级本命仙蛊护道人', owned.filter((g) => g!.rank >= 4 && g!.natalGuLevel >= 10).length, 1, 'talents'),
          proof('practice', '单星宫星重投入', Math.max(0, ...chosenStarPalaces(state).map((p) => palaceInvestment(state, p))), Math.ceil(16 * multiplier), 'talents')),
      ];
    }
    case 5:
      return [
        proof('practice', '激活 1 条诸道映星', sg.activeReflections.length, 1, 'talents'),
        proof('practice', '通关星穹棋局试炼 6 关', sg.chessCleared, 6, 'talents'),
        proof('practice', '激活 1 位护道人 ≥3 格仙窍联动', owned.filter((g) => g!.apertureCount >= 3).length, 1, 'talents'),
      ];
    case 6:
      return [
        proof('practice', '拥有八转护道人（20级本命仙蛊+3格仙窍）',
          owned.filter((g) => g!.rank >= 6 && g!.natalGuLevel >= 20 && g!.apertureCount >= 3).length, 1, 'talents'),
        proof('practice', '合体后亲证至少 1 道真法', state.daoEvidence.verifiedLaws?.length ?? 0, 1, 'laws'),
      ];
    case 7:
      return [
        proof('practice', '拥有九转护道人（或孤星破军大成）',
          owned.filter((g) => g!.rank >= 7).length + Number(sg.activeReflections.includes('sword_lone') && owned.length >= 3), 1, 'talents'),
        proof('practice', '激活双道同映或星穹棋局全通', Number(sg.activeReflections.length >= 2 || sg.chessCleared >= 6), 1, 'talents'),
      ];
    default:
      return [];
  }
}

function caveProofs(state: GameState, target: DaoTargetTier, multiplier: number): Array<Omit<DaoProof, 'met' | 'jumpSystem'> & { jumpSystem?: SystemId }> {
  const e = state.daoEvidence;
  const hardClears = (e.caveTdHeroicClears ?? 0) + (e.caveTdIronClears ?? 0);
  const scale = (n: number) => Math.ceil(n * (state.lifeDoctrine === 'formation' && daoGap(state, 'cave_world', target) === 0 ? 0.85 : multiplier));
  switch (target) {
    case 4:
      return [
        proof('practice', '护山大阵通关第 3 章（前 15 关）', e.caveTdChapters ?? 0, 3, 'cave'),
        proof('practice', '护山大阵累计星数', e.caveTdStars ?? 0, Math.min(75, scale(45)), 'cave'),
        proof('practice', '通关任意铁律或禁阵模式', hardClears, 3, 'cave'),
      ];
    case 5:
      return [
        proof('practice', '护山大阵通关第 4 章（前 20 关）', e.caveTdChapters ?? 0, 4, 'cave'),
        proof('practice', '护山无尽御潮破 20 波', e.caveTdBestEndless ?? 0, 20, 'cave'),
        proof('pocket', '封装并嵌回一代洞天核成环', !!e.secondaryCycle || state.pocketCores.length > 0, 1, 'cave'),
      ];
    case 6:
      return [
        proof('practice', '护山大阵全通第 5 章（25 关）', e.caveTdChapters ?? 0, 5, 'cave'),
        proof('practice', '护山大阵累计星数', e.caveTdStars ?? 0, Math.min(75, scale(65)), 'cave'),
        proof('practice', '累计通关铁律或禁阵模式', hardClears, 10, 'cave'),
      ];
    case 7:
      return [
        proof('practice', '护山无尽御潮破 35 波', e.caveTdBestEndless ?? 0, 35, 'cave'),
        proof('practice', '斩杀全部 5 章妖尊 Boss', e.caveTdBossesCleared ?? 0, 5, 'cave'),
        proof('pocket', '持有二代及以上洞天核', state.pocketCores.some(({ generation }) => generation >= 2), 1, 'cave'),
      ];
    default:
      return [];
  }
}

function marketProofs(state: GameState, target: DaoTargetTier, multiplier: number): Array<Omit<DaoProof, 'met' | 'jumpSystem'> & { jumpSystem?: SystemId }> {
  const e = state.daoEvidence;
  const scale = (n: number) => Math.ceil(n * (state.lifeDoctrine === 'merchant' && daoGap(state, 'market_tycoon', target) === 0 ? 0.8 : multiplier));
  switch (target) {
    case 4:
      return [
        proof('practice', '掌眼乘局打通 5 档注码（鎏金注）', e.marketPokerMaxStake ?? 0, 5, 'market'),
        proof('practice', '累计刻下牌局印章', e.marketPokerDeckStamps ?? 0, Math.min(64, scale(12)), 'market'),
        proof('collection', '万象仙录收录条目', state.discoveredCodex.length, scale(50), 'codex'),
      ];
    case 5:
      return [
        proof('practice', '掌眼乘局打通 6 档注码（血契注）', e.marketPokerMaxStake ?? 0, 6, 'market'),
        proof('practice', '奇局特试通关数', e.marketPokerChallenges ?? 0, 10, 'market'),
        proof('practice', '九幽无尽抵达第 10 坊', e.marketPokerBestEndless ?? 0, 10, 'market'),
      ];
    case 6:
      return [
        proof('practice', '掌眼乘局打通 7 档注码（幽冥注）', e.marketPokerMaxStake ?? 0, 7, 'market'),
        proof('practice', '累计刻下牌局印章', e.marketPokerDeckStamps ?? 0, Math.min(64, scale(24)), 'market'),
        proof('practice', '奇局特试通关数', e.marketPokerChallenges ?? 0, 15, 'market'),
      ];
    case 7:
      return [
        proof('practice', '掌眼乘局打通 8 档天道注', e.marketPokerMaxStake ?? 0, 8, 'market'),
        proof('practice', '九幽无尽抵达第 12 坊', e.marketPokerBestEndless ?? 0, 12, 'market'),
        proof('collection', '万象仙录收录条目', state.discoveredCodex.length, scale(80), 'codex'),
      ];
    default:
      return [];
  }
}

const CAVE_TIER_EFFECTS = {
  4: '觉醒阵道主印：洞府相生叠乘并反哺全系伤害；附身入塔落阵柱拉五行杀线，护山星数直接放大附身威能。',
  5: '塔内实体阵柱上限 +1（至多 3 根），解锁二代洞天核升炼与阵图一键复用。',
  6: '附身升至 3 阶「掌中天降」：放大招将洞府灵海投影半屏 6 秒，每半秒天降 4 道范围剑雨滞敌削定。',
  7: '阵道尊者权柄：掌中天降威能拉满，护山大阵满专精放大塔内阵道附身，可作大乘单道尊印凭据。',
};

const MARKET_TIER_EFFECTS = {
  4: '觉醒商道主印：黑市奇货常驻半价、寻仙令收益 ×3；附身入塔每 4 秒砸无视护甲的万钱金雨真伤。',
  5: '万钱金雨触发间隔缩至 3 秒，战内「聚财」叠层上限翻倍至 40 层，解锁 7/8 号灵牌匣。',
  6: '附身升至 3 阶「鎏金千钧」：放大招引爆聚财砸全屏真伤金雨、召客卿剑影追斩 8 秒并提升掉宝。',
  7: '商道尊者权柄：开局自带半满聚财层数，牌局印章与特试满额放大塔内金雨，可作大乘单道尊印凭据。',
};

const STAR_TIER_EFFECTS = {
  4: '觉醒星道主印，解锁【诸道映星（1 槽）】与护道人八转仙窍联动。',
  5: '解锁锁妖塔主动技【斗转星移（F 键）】与战前 AI 战术指令。',
  6: '附身升至 3 阶「独断万古」：放大招连轰 3 颗帝星并给全队回怒；同时开双诸道映星与第 4 护道位。',
  7: '星道尊者权柄：全队护道人威能升华，飞升凝结星道权柄，下世常驻 1 个映星槽。',
};

const SWORD_TIER_EFFECTS = {
  4: '觉醒剑道主印：闲置同系法宝叠剑伤；附身入塔激活残血斩杀，破定触发高额真伤并回怒。',
  5: '解锁 2 卷「剑意残卷」直接乘算剑伤，5 重主修功法的分支终招生效。',
  6: '附身升至 3 阶「万兵剑域」：放大招唤闲置神兵虚影齐射 6 秒；可同时装 2 枚剑格与 3 卷剑意。',
  7: '剑道尊者权柄：破定后额外施加 15% 易伤，放大招命中自动回剑意，飞升凝结剑道真仙权柄。',
};
export function daoTierDetail(state: GameState, id: SingularityId, targetTier: DaoTargetTier) {
  const [title, realm, , unlockBenefit] = DAO_LADDER[id].tiers[targetTier - 1];
  const minRealm = DAO_MIN_REALMS[id][targetTier - 1];
  const gap = daoGap(state, id, targetTier);
  const realmMet = state.realmIndex >= minRealm && gap <= 2;
  const terms = realmMet ? daoExamTerms(state, id, gap as DaoGap) : null;
  const system = daoSystem(id, targetTier);
  const multiplier = terms?.mReq ?? 1;
  const checklist: DaoProof[] = targetTier <= 3
    ? priorProofs(state, id, targetTier as 1 | 2 | 3, multiplier)
    : targetTier > 4 && id === 'alchemy_sage'
      ? [proof('practice', '本世成丹炉数', state.alchemyBrewCount, Math.ceil([30, 60, 100][targetTier - 5] * multiplier), system)]
    : targetTier > 4 && id === 'meridian_innate'
      ? [proof('temper', '溢灵淬体', state.bodyTemperExp, Math.ceil(21000 * 2 ** (targetTier - 5) * multiplier), system)]
    : (id === 'gear_soul'
      ? swordProofs(state, targetTier, multiplier)
      : id === 'sect_court' ? sectProofs(state, targetTier)
        : id === 'talent_sovereign' ? starProofs(state, targetTier, multiplier)
          : id === 'cave_world' ? caveProofs(state, targetTier, multiplier)
            : id === 'market_tycoon' ? marketProofs(state, targetTier, multiplier)
              : singularityStatus(state, id, multiplier).requirements).map(({ action, label, current, required, jumpSystem }) =>
        proof(action, label, current, required, jumpSystem ?? system));
  const swordPaths = id === 'gear_soul' && targetTier === 4 ? swordPathProofs(state) : [];
  const [solo, ...alternatives] = swordPaths.map(({ requirements }) => requirements.every(({ current, required }) => current >= required));
  const needsExam = !!terms && (gap > 0 || targetTier === 7 || (id === 'gear_soul' && solo === true && !alternatives.includes(true)));
  const examPassed = needsExam && (state.swordTrials.exams[id]?.[targetTier] ?? -1) >= gap;
  const history = state.crossRealmRecords.find((record) => record.lifeNumber === state.reincarnationCount + 1 && record.dao === id && record.tier === targetTier);
  return {
    title, realmName: getRealmByIndex(realm).name, minRealmName: getRealmByIndex(minRealm).name, realmMet, checklist, terms,
    system, needsExam, examPassed, history, unlockBenefit,
    powerBenefit: targetTier <= 3 ? DAO_POWER_BENEFITS[id][targetTier - 1]
      : id === 'gear_soul' ? SWORD_TIER_EFFECTS[targetTier as keyof typeof SWORD_TIER_EFFECTS]
        : id === 'talent_sovereign' ? STAR_TIER_EFFECTS[targetTier as keyof typeof STAR_TIER_EFFECTS]
          : id === 'cave_world' ? CAVE_TIER_EFFECTS[targetTier as keyof typeof CAVE_TIER_EFFECTS]
            : id === 'market_tycoon' ? MARKET_TIER_EFFECTS[targetTier as keyof typeof MARKET_TIER_EFFECTS]
              : targetTier > 4 ? unlockBenefit : SINGULARITIES[id].effect,
    usesClues: DAO_CLUE_TIERS[id].includes(targetTier),
  };
}

export function daoTierStatus(state: GameState, id: SingularityId) {
  const tier = daoTier(state, id);
  const definition = DAO_LADDER[id];
  const target = (tier + 1) as DaoTargetTier;
  const next = tier < definition.maxTier ? definition.tiers[tier] : undefined;
  const system = daoSystem(id, target);
  const detail = next ? daoTierDetail(state, id, target) : null;
  const familiar = detail?.terms?.gap === 0 && (id === 'sect_court' ? tier === 0 : tier < 2) && (state.everDaoTiers[id] ?? 0) > tier;
  const eligible = !!detail?.realmMet && state.unlockedSystems.includes(system) &&
    (familiar || detail.checklist.every(({ met }) => met));
  const canExam = eligible && detail.needsExam && !detail.examPassed;
  return { tier, system, next, familiar, ready: eligible && !canExam, canExam, detail };
}

export function crossRealmDaoFruits(state: Pick<GameState, 'reincarnationCount' | 'crossRealmRecords'>) {
  return Math.min(4, state.crossRealmRecords.reduce((sum, record) =>
    sum + (record.lifeNumber === state.reincarnationCount + 1 ? record.reward : 0), 0));
}

export function advanceDaoTier(state: GameState, id: SingularityId): Partial<GameState> | null {
  const { tier, ready, detail } = daoTierStatus(state, id);
  if (!ready) return null;
  const reached = (tier + 1) as DaoTargetTier;
  const gap = detail?.terms?.gap;
  const lifeNumber = state.reincarnationCount + 1;
  const currentRecords = state.crossRealmRecords.filter((record) => record.lifeNumber === lifeNumber && record.dao === id);
  const previousGap = Math.max(0, ...currentRecords.map((record) => record.gap));
  const record = gap && !currentRecords.some((item) => item.tier === reached) ? {
    lifeNumber, dao: id, tier: reached, realmIndex: state.realmIndex, gap,
    reward: Math.max(0, Math.min(gap - previousGap, 4 - crossRealmDaoFruits(state))),
  } : null;
  return {
    ...reached === 4 ? awakenSingularity(state, id) : null,
    daoTiers: { ...state.daoTiers, [id]: reached },
    everDaoTiers: { ...state.everDaoTiers, [id]: Math.max(reached, state.everDaoTiers[id] ?? 0) },
    ...(id === 'sect_court' && reached === 7 ? { sectCauldronLife: state.sectCauldronLife ?? lifeNumber } : {}),
    ...(record ? { crossRealmRecords: [...state.crossRealmRecords, record] } : {}),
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
