import { SINGULARITIES } from '../data/singularities';
import { daoTierStatus } from './daoLadderEngine';
import type { SingularityId } from '../types/game';
import { SCHOOL_LIST } from '../data/schools';
import { schoolAdmission, schoolDuelStatus, schoolTrialProgress } from './schoolEngine';
import { evaluateGameCave, type CaveEvalSummary } from './caveGrid';
import { IMMORTAL_REALM_INDEX, REALMS } from '../data/realms';
import { TECHNIQUES } from '../data/relicsAndTechniques';
import type { GameState, SystemId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { canSuppress } from './alchemyEngine';
import { canStartAscension } from './ascensionEngine';
import { immortalRankName, rankGateWave, realmStageDisplay } from '../data/heartDemon';
import { canForgeFragmentRelic, cloneCapacity } from './cloneEngine';
import { nextWeavableLaw } from './lawEngine';
import { ALL_MERIDIANS } from '../data/meridians';
import { canUnlockMeridian } from './meridianEngine';
import { inspectPocketSeal } from './pocketCosmosEngine';
import { canLearnTechnique } from './progressionEngine';
import { firstNascentStarReady, nascentCloneProgress, pathGates } from './questProgressFacts';
export { daoPaths, pathRealm } from './questProgressFacts';
import { canManifestAtVein } from './sectEngine';
import { activePracticeTrial, practiceTrialProgress } from './trialEngine';
import { grandCultivationGoal, type BreakthroughGate } from './tribulationEngine';
import { grandMinorStage } from '../data/grandTower';
import { nextGrandRealm } from '../data/realms';

export interface AttentionItem {
  action?: 'ascend' | 'destiny' | 'manifest' | 'suppress' | 'letters';
  system: SystemId;
  label: string;
  count: number;
  level: 'focus' | 'todo';
}

export function meetsPathRequirements(state: GameState) {
  return pathGates(state, canStartAscension).ready;
}

export function cultivationGoal(state: GameState, caveQiPerSec?: number, evaluated?: CaveEvalSummary) {
  if (state.grandTowerScale === 600) {
    const grand = grandCultivationGoal(state);
    const nextSpec = nextGrandRealm(state);
    const nextRealm = REALMS[nextSpec.realmIndex];
    const minorNames = ['初期', '中期', '后期', '圆满'] as const;
    const nextMinor = minorNames[Math.min(3, grandMinorStage(state) + 1)];
    const sameRealmNext = nextSpec.realmIndex === state.realmIndex && nextSpec.domainSegment !== (state.domainSegment ?? 0);
    const title = grand.minor
      ? `境内冲关 · ${nextMinor}`
      : sameRealmNext
        ? `域境跃升 · ${REALMS[state.realmIndex].name}后段`
        : nextRealm && nextSpec.realmIndex !== state.realmIndex
          ? `下一境 · ${nextRealm.name}`
          : `本世境界 · ${REALMS[state.realmIndex].name}`;
    return {
      title,
      detail: grand.requiresAscension ? '登仙另有九霄仙劫，大乘圆满可启仙门。' : '',
      paths: undefined,
      gates: grand.gates,
      trialGate: undefined,
      ready: grand.ready,
      requiresLightning: !grand.minor && !sameRealmNext && (!!nextRealm?.tribulation || grand.requiresAscension),
      minor: grand.minor,
      requiresAscension: grand.requiresAscension,
    };
  }
  const next = REALMS[state.realmIndex + 1];
  const { paths, gates, minor, requiresAscension, ready } = pathGates(state, canStartAscension, caveQiPerSec, evaluated);
  const trial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state, trial);
  const rewardEarned = !!trial && state.trials.completed.includes(trial.id);
  let trialGate: BreakthroughGate | undefined;
  let title = next ? `下一境 · ${next.name}` : `本世境界 · ${REALMS[state.realmIndex].name}`;
  if (minor) {
    const stage = realmStageDisplay(REALMS[state.realmIndex].name, state.realmSubStage === 0 ? 1 : 2);
    title = `境内冲关 · ${stage.badge ?? stage.name}`;
  }
  let detail = next ? '' : `${immortalRankName(state.immortalRank)} · ${state.immortalRank < 5 ? `深渊 ${rankGateWave(state.immortalRank + 1)} 层可叩关` : '五阶圆满'}`;

  if (requiresAscension) detail = '登仙另有九霄仙劫，三印只证凡间大境。';
  if (trial && progress && !rewardEarned && progress.progress < progress.target) {
    title = `当前试炼 · ${trial.name}`;
    detail = 'realm' in trial.target && next
      ? `${trial.goalText} · 下一境 ${next.name}`
      : trial.goalText;
    if ('tower' in trial.target) {
      trialGate = {
        id: 'trial_tower', label: '锁妖塔', system: 'combat', current: progress.progress, required: progress.target, unit: '层',
      };
    }
  } else if (trial) {
    detail = rewardEarned ? '试炼道果已入碑，本世规则仍生效。' : '试炼目标已达成，等待道果结算。';
  }

  return {
    title,
    detail,
    paths,
    gates,
    trialGate,
    ready,
    requiresLightning: !minor && (!!next?.tribulation || requiresAscension),
    minor,
    requiresAscension,
  };
}

const passLabel = '可破境', ascensionLabel = '可飞升', passLandmark = '破境就绪';
const nodeLabel = '可冲穴', destinyLabel = '待选先天命格', daoLandmark = '道阶可破壁';

export function availableAcupoints(state: GameState) {
  return ALL_MERIDIANS.filter(node => canUnlockMeridian(state, node));
}

export function gameAttention(state: GameState, stats: DerivedStats, breakthroughReady: boolean, evaluated?: ReturnType<typeof evaluateGameCave>) {
  const unlocked = new Set(state.unlockedSystems);
  const systems: Partial<Record<SystemId, AttentionItem[]>> = {};
  let shortcut: AttentionItem | undefined;
  const add = (level: AttentionItem['level'], system: SystemId, label: string, value: number | boolean, primary?: boolean) => {
    const count = Number(value);
    if (!unlocked.has(system) || count <= 0) return;
    const item = { system, label, count, level };
    (systems[system] ??= []).push(item);
    if (primary && !shortcut) shortcut = item;
  };

  const todo = (system: SystemId, label: string, value: number | boolean, primary?: boolean) =>
    add('todo', system, label, value, primary);
  const ascensionReady = state.realmSubStage === 2 && REALMS[state.realmIndex + 1]?.index === IMMORTAL_REALM_INDEX;
  const passSystem = ascensionReady ? 'prestige' : 'meridian';
  add('focus', passSystem, ascensionReady ? ascensionLabel : passLabel, breakthroughReady, ascensionReady);
  // A dispatch in progress is still player-owned. An available game is not a daily obligation.
  if (state.grandTowerScale !== 600 || state.sect.expedition)
    add('focus', 'sect', '可法相降临', canManifestAtVein(state, stats), true);
  if (state.grandTowerScale !== 600) add('focus', 'alchemy', '可神识压炉', canSuppress(state.alchemy.batch, state.spirit, stats.suppressionHeatRelief), true);
  add('focus', 'prestige', destinyLabel, state.pendingDestinyChoices.length > 0, true);

  todo('meridian', nodeLabel, availableAcupoints(state).length);
  todo('gear', '可参悟功法', TECHNIQUES.filter((technique) => canLearnTechnique(state, technique)).length);
  todo('clones', '空闲分身', state.clones.slots.slice(0, cloneCapacity(state)).filter((slot) => slot.job === 'idle').length);
  todo('clones', '待办游历与拍卖信札', state.clones.notices.length + Number(!!state.clones.urgentNotice), true);
  todo('clones', '可合成古宝', canForgeFragmentRelic(state));
  todo('combat', '有新纪录可拓印', state.bestTowerWave > state.imprintedSweepWave);
  if (state.grandTowerScale !== 600) todo('cave', '可封装洞天', unlocked.has('cave') && !inspectPocketSeal(state).reason);
  todo('talents', '可分配悟道点', state.talentPoints);
  todo('talents', '待定向择宝', !!state.pendingCuratedPick);
  if (unlocked.has('school')) {
    const cave = evaluated ?? evaluateGameCave(state);
    if (state.activeSchoolId) todo('school', '师门秘试可领赏', schoolTrialProgress(state, cave).filter((trial) => trial.claimable).length);
    else todo('school', '可拜入门派', SCHOOL_LIST.filter(([id]) => schoolAdmission(state, id, cave, stats.attributes).eligible).length);
  }
  todo('laws', '可织入法则', !!nextWeavableLaw(state));

  const landmarks: Partial<Record<SystemId, AttentionItem>> = {};
  const mark = (system: SystemId, label: string) => {
    if (unlocked.has(system)) landmarks[system] = { system, label, count: 1, level: 'focus' };
  };
  let daoReady = false;
  for (const id of Object.keys(SINGULARITIES) as SingularityId[]) {
    if (state.awakenedSingularities.includes(id)) continue;
    const { ready, system } = daoTierStatus(state, id);
    if (ready) {
      daoReady = true;
      mark(system, daoLandmark);
    }
  }
  const exam = schoolDuelStatus(state);
  if (exam.unlocked && exam.gate?.isGrandmaster) mark('school', '掌门可考校');
  if (breakthroughReady) mark(passSystem, ascensionReady ? ascensionLabel : passLandmark);
  if (state.rescueEvent?.source === 'clones') mark('clones', '分身求援');
  if (state.realmIndex === 5) {
    if (nascentCloneProgress(state) < 2) mark('clones', '派遣分身');
    else if (firstNascentStarReady(state)) mark('talents', '点亮星印');
    else if (state.bestTowerWave >= 45 || state.activeSchoolId || (systems.school?.length ?? 0) > 0) {
      mark('school', '问道拜门');
      mark('prestige', '推演轮回');
    }
  }
  return { systems, shortcut, landmarks, daoReady };
}

/** Passive badges share the already-selected goal. Keep gameAttention's full
 * inventory for explicit inspection: lack of an accent never locks an action. */
export function journeyAttentionFocus(
  primary: {status:string; system:SystemId|null} | null, requestedHelp:SystemId|null,
) {
  if (requestedHelp) return {owner:'help' as const, system:requestedHelp};
  return primary && primary.status !== 'complete' && primary.status !== 'wait'
    ? {owner:'task' as const, system:primary.system} : null;
}

/** Project the existing availability inventory onto one deliberate focus. A
 * second menu may still show raw.systems after an explicit request. */
export function projectJourneyBadges(raw:ReturnType<typeof gameAttention>, primary:{target:{kind:string};system:SystemId|null;reason:string;status:string}|null,
  attention:ReturnType<typeof journeyAttentionFocus>) {
  const system=attention?.system, reason=primary?.reason;
  // Never attach "may open a meridian" to a first-breath recommendation just
  // because both live in the same scene. Unknown label mappings stay quiet.
  const label=reason==='open-node' ? nodeLabel : reason==='minor-pass'||reason==='major-pass' ? passLabel :
    reason==='ascension' ? ascensionLabel : reason==='destiny' ? destinyLabel : null;
  const item=system && label ? raw.systems[system]?.find(i=>i.label===label) : null;
  const mark=system ? raw.landmarks[system] : null;
  const daoReady=primary?.target.kind==='dao' && reason==='dao-tier' && primary.status==='ready' && raw.daoReady;
  const onLandmark=daoReady ? daoLandmark : label===passLabel ? passLandmark : label===ascensionLabel ? label : null;
  return {system:system??null,items:item?[item]:[],landmark:mark?.label===onLandmark?mark:null,
    shortcut:item&&item===raw.shortcut?item:null,daoReady};
}
