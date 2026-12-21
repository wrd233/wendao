import { FAITH_CAP, MAX_DISCIPLE_RANK, MAX_FREE_RECRUIT_REFRESHES, SECT_CHALLENGE_VEINS, VEIN_MAP } from '../data/sect';
import type { CurioId } from '../data/curios';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { RTS_ARCHETYPE_DOCTRINE, RTS_DOCTRINE_AI, RTS_ROOT_DOCTRINE, RTS_TRAITS, daoAuthorities, rtsDaoPressure, rtsMap,
  type RtsAi, type RtsMapId, type RtsRoot, type RtsSideBuild, type RtsTrait } from '../data/sectRts';
import { buildRelicEffectForState } from '../data/sectRtsRelics';
import type { REGULAR_RTS_MAPS } from '../data/regularBattlefields';
import { RTS_DRILLS } from '../data/sectRtsDrills';
import { RIVALS, RIVAL_BY_ID, RIVAL_STAGE_BY_ID, VEIN_RTS_OPPONENTS, type RtsRivalSect, type RtsRivalStageId } from '../data/sectRivals';
import type { GameState } from '../types/game';
import type { SectSupply } from '../types/longLife';
import { grantCurio } from './curioEngine';
import { daoTier } from './daoLadderEngine';
import { computeDerivedStats } from './modifierEngine';
import { availableVein, manifestationPower, recordSectDefense, sectInvasionOpponent } from './sectEngine';
import type { RtsBattleRules, SectRtsOutcome } from './sectRtsEngine';
import { defaultRtsBuild } from './sectRtsBuild';
import { talentPointGrant } from './talentEngine';
import { sectSupplyUses } from './sectTeachingEngine';

export interface SectRtsLaunchConfig extends RtsBattleRules {
  veinId: string;
  mapId: RtsMapId;
  discipleId: number;
  deputyId?: string;
  root: RtsRoot;
  trait: RtsTrait | null;
  ai: RtsAi;
  attackBonus: number;
  external: number;
  daoGap: number;
  supply?: SectSupply;
  invasionSerial: number | null;
}

export interface SectRtsRewards {
  faith?: number;
  stones?: number;
  points?: number;
  curio?: CurioId;
  upset?: boolean;
  rivalSeal?: string;
}

export const SECT_RTS_FIRST_CLEAR: Record<keyof typeof REGULAR_RTS_MAPS, SectRtsRewards & { faith: number }> = {
  jade_spring: { faith: 120, stones: 1200 },
  ember_valley: { faith: 180, stones: 1950 },
  bamboo_glen: { faith: 220, stones: 1950 },
  misty_ford: { faith: 200, stones: 1800 },
  dragon_crown: { faith: 400, stones: 3000, points: 1 },
  eastern_tide: { faith: 400, stones: 3600 },
  western_gold: { faith: 400, stones: 4200 },
  vermilion_steppe: { faith: 375, stones: 3750 },
  cloud_seat: { faith: 800, stones: 3000, points: 1 },
  thunder_ridge: { faith: 900, stones: 7800 },
  nine_horizons: { faith: 1500, stones: 3000, points: 2 },
  emerald_abyss: { faith: 1000, stones: 8250 },
  broken_tide: { faith: 2500, stones: 3000, points: 2, curio: 'ancestral_focus' },
  sword_grave_rift: { faith: 2550, stones: 11400 },
  nether_crossroads: { faith: 2700, stones: 11700 },
  taixuan_apex: { faith: 2850, stones: 12600 },
};

export const RTS_FAITH_THRESHOLD = [500, 3000, 12000, 28000] as const;
const FAITH_THRESHOLD = RTS_FAITH_THRESHOLD;

export const hasVeinChallenge = (id: string) => SECT_CHALLENGE_VEINS.includes(id);
export const canPersonallyContestVein = (state: GameState, id: string) => availableVein(state, id) ||
  (state.sect.controlledVeins.includes(id) && !state.sectRts.firstClearedVeins.includes(id));

export function sectDefenseProfile(tier: number, serial: number) {
  const bands = [
    ['chixiao', 'yaowang', 'guichao'], ['houtu', 'qinglan', 'guichao'], ['youming', 'houtu', 'qinglan'], ['taixuan', 'youming', 'chixiao'],
  ] as const;
  const pool = bands[tier - 1];
  const profile = RIVAL_BY_ID[pool[(serial - 1) % pool.length]];
  return { profile, daoTier: [2, 3, 5, 6][tier - 1] };
}
export const sectDefenseAi = (tier: number, serial = 1): RtsAi => RTS_DOCTRINE_AI[sectDefenseProfile(tier, serial).profile.doctrine];

export function canChallengeRival(state: GameState, id: string) {
  const entry = RIVAL_STAGE_BY_ID[id as RtsRivalStageId];
  if (!entry || !state.sect.name || state.realmIndex < 6) return false;
  const { profile, stage } = entry;
  const index = profile.stages.indexOf(stage);
  return daoTier(state, 'sect_court') >= profile.stages[0].daoTier &&
    (index === 0 || state.sectRts.clearedRivalStages.includes(profile.stages[index - 1].mapId));
}

export function unlockedRtsRivals(state: GameState) {
  return RIVALS.filter(({ id }) => state.sectRts.clearedRivalSects.includes(id));
}

function enemyBuild(profile: RtsRivalSect, level: number, deputyRoot = profile.root): RtsSideBuild {
  return { ...defaultRtsBuild(profile.root, profile.trait, level, true), doctrine: profile.doctrine,
    sectId: profile.id, sectName: profile.name, commanderName: profile.commander,
    deputy: daoAuthorities(level).allowDeputy ? { name: `${profile.name}英灵`, root: deputyRoot, trait: profile.trait,
      resonant: deputyRoot === profile.root } : null,
  };
}

export function buildSectRtsContext(
  state: GameState, discipleId: number, targetId: string, mode: SectRtsLaunchConfig['mode'],
  stats = computeDerivedStats(state), deputyId?: string,
): SectRtsLaunchConfig | null {
  const disciple = state.sect.disciples.find(({ id }) => id === discipleId);
  if (!disciple || state.sect.expedition?.discipleId === discipleId || !state.sect.name || state.realmIndex < 6 ||
    state.sectTournament?.status === 'active') return null;
  const vein = Object.hasOwn(VEIN_MAP, targetId) ? VEIN_MAP[targetId] : undefined;
  const drill = mode === 'drill' ? RTS_DRILLS.find(({ mapId }) => mapId === targetId) : undefined;
  const rivalStage = mode === 'rival' ? RIVAL_STAGE_BY_ID[targetId as RtsRivalStageId] : undefined;
  if (mode === 'conquest' && (!vein || !canPersonallyContestVein(state, targetId))) return null;
  if (mode === 'defense' && (!vein || state.sectInvasion?.veinId !== targetId || !sectInvasionOpponent(state))) return null;
  if (mode === 'rival' && (!rivalStage || !canChallengeRival(state, targetId))) return null;
  if (mode === 'drill' && !drill) return null;

  const mapId = targetId as RtsMapId;
  const level = drill?.daoTier ?? daoTier(state, 'sect_court');
  const authorities = daoAuthorities(level);
  const root = drill?.root ?? disciple.root as RtsRoot;
  const trait = drill ? null : disciple.trait as RtsTrait;
  const teaching = drill ? undefined : state.sectTeaching[discipleId];
  const art = teaching?.art && TECHNIQUE_MAP[teaching.art.techniqueId];
  const relic = teaching?.relicId && RELIC_MAP[teaching.relicId];
  const assigned = teaching?.supply;
  const supply = authorities.allowSectSeal && assigned && sectSupplyUses(state, assigned) > 0 ? assigned : undefined;
  const stele = authorities.allowDeputy ? state.sectSteles.find(({ id }) => id === deputyId) : undefined;
  if (deputyId && !stele) return null;
  const playerDoctrine = art && authorities.allowDoctrine ? RTS_ARCHETYPE_DOCTRINE[art.archetype] : RTS_ROOT_DOCTRINE[root];
  const relicEffect = relic && authorities.allowDoctrine
    ? buildRelicEffectForState(state, relic.id, playerDoctrine)
    : null;
  const player: RtsSideBuild = {
    ...defaultRtsBuild(root, trait, level, !!drill || !!art && authorities.allowDoctrine),
    doctrine: playerDoctrine,
    artScore: !drill && art && authorities.allowDoctrine ? teaching?.art?.score : undefined,
    discipleRank: drill ? undefined : Math.min(disciple.rank, MAX_DISCIPLE_RANK),
    training: drill ? undefined : Math.min(800, Math.max(0, state.discipleTraining[discipleId] ?? 0)),
    relicEffect,
    supplyEffect: supply ?? null,
    deputy: stele ? { name: stele.name, root: stele.root, trait: Object.hasOwn(RTS_TRAITS, stele.traits[0]) ? stele.traits[0] as RtsTrait : null,
      resonant: stele.root === root } : null,
    commanderName: disciple.name, sectName: state.sect.name,
  };
  const [veinRival, veinLevel, third] = VEIN_RTS_OPPONENTS[targetId as keyof typeof VEIN_RTS_OPPONENTS] ?? [];
  const defense = mode === 'defense' ? sectDefenseProfile(vein!.tier, state.sectInvasion!.serial) : undefined;
  const profile = rivalStage?.profile ?? defense?.profile ?? (veinRival ? RIVAL_BY_ID[veinRival] : RIVAL_BY_ID.houtu);
  const enemyLevel = rivalStage?.stage.daoTier ?? defense?.daoTier ?? veinLevel ?? 1;
  const enemy = enemyBuild(profile, enemyLevel, rivalStage?.stage.deputyRoot ?? profile.root);
  const ai = drill ? rtsMap(mapId).defaultAi : RTS_DOCTRINE_AI[profile.doctrine];
  const allowFfa = !!rtsMap(mapId).rivalAi || (mode === 'defense' && !!vein && vein.tier >= 3);
  const rival = allowFfa ? enemyBuild(RIVAL_BY_ID[third ?? (targetId === 'youming_3' ? 'chixiao' : 'houtu')], enemyLevel) : undefined;
  const rank = drill ? 0 : Math.min(disciple.rank, MAX_DISCIPLE_RANK) - 1;
  const external = drill ? 0 : Math.min(.12, .04 * Math.log2(1 + manifestationPower(state, stats) / (vein?.defense ?? 900 * enemyLevel)));
  const protectedByFaith = !drill && state.sect.faith >= FAITH_THRESHOLD[(vein?.tier ?? 2) - 1];
  const pressure = rtsDaoPressure(level, enemyLevel);
  return {
    mode, veinId: targetId, mapId, discipleId, deputyId, ai, external, supply, daoGap: pressure.daoGap,
    // Reclaiming a previously held treaty vein retains the V21 rapid rematch.
    duration: mode === 'conquest' && hasVeinChallenge(targetId) && state.sectRts.firstClearedVeins.includes(targetId) ? 60 : undefined,
    invasionSerial: mode === 'defense' ? state.sectInvasion!.serial : null,
    root, trait, builds: { player, enemy, rival },
    attackBonus: external, cooldownScale: 1 - .02 * rank, startingFaithBonus: 4 * rank,
    startingHqBonus: protectedByFaith ? 4 : 0, faithIncomeBonus: protectedByFaith ? 1 : 0,
    features: { allowReforge: authorities.allowReforge, allowRally: authorities.allowRally, allowFfa },
  };
}

function awardRts(state: GameState, rewards: SectRtsRewards, upset: boolean): Partial<GameState> {
  return {
    ...(rewards.faith ? { sect: { ...state.sect, faith: Math.min(FAITH_CAP, state.sect.faith + Math.floor(rewards.faith * (upset ? 1.25 : 1))) } } : {}),
    ...(rewards.stones ? { spiritStones: state.spiritStones + Math.floor(rewards.stones * (upset ? 1.20 : 1)) } : {}),
    ...(rewards.points ? talentPointGrant(state, rewards.points) : {}),
    ...(rewards.curio ? grantCurio(state, rewards.curio) : {}),
  };
}

export function settleSectRts(
  state: GameState, launch: SectRtsLaunchConfig, outcome: Pick<SectRtsOutcome, 'won' | 'clearSec' | 'flankTriggered' | 'recaptureTriggered'>,
): Partial<GameState> | null {
  const { veinId, mode } = launch;
  if (!state.sect.name || !state.sect.disciples.some(({ id }) => id === launch.discipleId)) return null;
  const progress = state.sectRts;
  const first = !progress.firstClearedVeins.includes(veinId);
  const rival = mode === 'rival' ? RIVAL_STAGE_BY_ID[launch.mapId as RtsRivalStageId] : undefined;
  const drill = mode === 'drill' ? RTS_DRILLS.find((entry) => entry.mapId === launch.mapId) : undefined;
  if (mode === 'defense' && (state.sectInvasion?.serial !== launch.invasionSerial || state.sectInvasion?.veinId !== veinId)) return null;
  if (mode === 'conquest' && !canPersonallyContestVein(state, veinId)) return null;
  if (mode === 'rival' && (!rival || !canChallengeRival(state, launch.mapId))) return null;
  if (mode === 'drill' && !drill) return null;

  const evidence = { ...state.daoEvidence };
  // Scripted drills grant their own prizes. Live-fight evidence comes from a live opponent.
  if (!drill && outcome.flankTriggered) evidence.sectRtsFlankTriggered = true;
  if (!drill && outcome.recaptureTriggered) evidence.sectRtsRecaptureTriggered = true;
  if (!outcome.won) {
    return evidence.sectRtsFlankTriggered !== state.daoEvidence.sectRtsFlankTriggered ||
      evidence.sectRtsRecaptureTriggered !== state.daoEvidence.sectRtsRecaptureTriggered ? { daoEvidence: evidence } : null;
  }

  const upset = !drill && launch.daoGap > 0;
  const key = launch.mapId;
  const sectRts = {
    ...progress,
    everVictories: progress.everVictories + Number(!drill),
    everClearedRoots: drill ? progress.everClearedRoots : [...new Set([...progress.everClearedRoots, launch.root])],
    bestClearSec: { ...progress.bestClearSec, [key]: Math.min(progress.bestClearSec[key] ?? Infinity, outcome.clearSec) },
    maxUpsetGap: Math.max(progress.maxUpsetGap, upset ? launch.daoGap : 0),
  };
  if (!drill) evidence.sectRtsWins = (evidence.sectRtsWins ?? 0) + 1;
  if (mode === 'conquest' && launch.features.allowFfa) evidence.sectRtsFfaWon = true;
  const bonusRefresh = (patch: Partial<GameState> | null): Partial<GameState> | null => {
    if (!patch || drill || state.sect.freeRecruitRefreshes === undefined) return patch;
    const baseSect = patch.sect ?? state.sect;
    const nextFree = Math.min(MAX_FREE_RECRUIT_REFRESHES, (baseSect.freeRecruitRefreshes ?? 0) + 1);
    return { ...patch, sect: { ...baseSect, freeRecruitRefreshes: nextFree } };
  };
  if (mode === 'defense') {
    const reward = recordSectDefense(state, launch.invasionSerial!);
    if (VEIN_MAP[veinId].tier >= 3 && launch.features.allowFfa) evidence.sectHighDefenseWon = true;
    const stones = (reward?.spiritStones ?? state.spiritStones) - state.spiritStones;
    return bonusRefresh(reward && { ...reward, ...awardRts(state, { stones: stones * 2 }, upset),
      sectRts, daoEvidence: { ...evidence, sectRescueWon: true } });
  }
  if (drill) {
    if (progress.clearedDrills.includes(key)) return { sectRts };
    return { ...awardRts(state, drill.rewards, false), sectRts: { ...sectRts, clearedDrills: [...progress.clearedDrills, key] } };
  }
  if (rival) {
    if (progress.clearedRivalStages.includes(key)) return bonusRefresh({ sectRts, daoEvidence: evidence });
    sectRts.clearedRivalStages = [...progress.clearedRivalStages, key];
    const completed = rival.profile.stages.every(({ mapId }) => sectRts.clearedRivalStages.includes(mapId));
    const completion = completed && !progress.clearedRivalSects.includes(rival.profile.id);
    if (completion) sectRts.clearedRivalSects = [...progress.clearedRivalSects, rival.profile.id];
    return bonusRefresh({ ...awardRts(state, { ...rival.stage.rewards, ...(completion ? rival.profile.rewards : {}) }, upset),
      sectRts, daoEvidence: evidence });
  }
  if (first) sectRts.firstClearedVeins = [...progress.firstClearedVeins, veinId];
  return bonusRefresh({ ...settleSectVeinConquest(state, veinId, upset), sectRts, daoEvidence: evidence });
}

export function settleSectVeinConquest(state: GameState, veinId: string, upset = false): Partial<GameState> {
  const held = state.sect.controlledVeins.includes(veinId);
  const progress = state.sectRts;
  const first = !progress.firstClearedVeins.includes(veinId);
  const reward = first ? awardRts(state, SECT_RTS_FIRST_CLEAR[veinId as keyof typeof SECT_RTS_FIRST_CLEAR], upset) : {};
  const cancelsExpedition = state.sect.expedition?.veinId === veinId;
  return {
    ...reward,
    sect: {
      ...(reward.sect ?? state.sect), controlledVeins: held ? state.sect.controlledVeins : [...state.sect.controlledVeins, veinId],
      expedition: cancelsExpedition ? null : state.sect.expedition,
    },
    ...(state.rescueEvent?.source === 'sect' && state.rescueEvent.veinId === veinId ? { rescueEvent: null } : {}),
    sectRts: first ? { ...progress, firstClearedVeins: [...progress.firstClearedVeins, veinId] } : progress,
  };
}
