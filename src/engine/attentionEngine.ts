import { SCHOOL_LIST } from '../data/schools';
import { schoolAdmission, schoolTrialProgress } from './schoolEngine';
import { evaluateGameCave } from './caveGrid';
import { SYSTEM_DOMAINS, type DomainId } from '../data/navigation';
import { IMMORTAL_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import { TECHNIQUES } from '../data/relicsAndTechniques';
import type { GameState, SystemId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { canSuppress } from './alchemyEngine';
import { canStartAscension } from './ascensionEngine';
import { immortalRankName, isGreaterPass, rankGateWave, realmStageDisplay } from '../data/heartDemon';
import { canForgeFragmentRelic, cloneCapacity } from './cloneEngine';
import { nextWeavableLaw } from './lawEngine';
import { affordableMeridians } from './meridianEngine';
import { inspectPocketSeal } from './pocketCosmosEngine';
import { canLearnTechnique } from './progressionEngine';
import { canManifestAtVein } from './sectEngine';
import { activePracticeTrial, practiceTrialProgress } from './trialEngine';
import { breakthroughGates, meetsBreakthroughRequirements, type BreakthroughGate } from './tribulationEngine';

export interface AttentionItem {
  system: SystemId;
  label: string;
  count: number;
  level: 'focus' | 'todo';
}

type AttentionMap<Id extends string> = Partial<Record<Id, AttentionItem[]>>;

export function cultivationGoal(state: GameState, caveQiPerSec?: number) {
  const next = REALMS[state.realmIndex + 1];
  const gates = breakthroughGates(state, caveQiPerSec);
  const minor = isGreaterPass(state.realmIndex) && state.realmSubStage < 2;
  const requiresAscension = !minor && next?.index === IMMORTAL_REALM_INDEX;
  const ready = requiresAscension ? canStartAscension(state) : meetsBreakthroughRequirements(state, gates);
  const ritualInProgress = !!(state.tribulation || state.refiningTrial || state.ascensionTrial);
  const trial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state, trial);
  const rewardEarned = !!trial && state.trials.completed.includes(trial.id);
  let missing = gates.filter((gate) => gate.current < gate.required);
  let title = next ? `下一境 · ${next.name}` : `本世境界 · ${REALMS[state.realmIndex].name}`;
  if (minor) {
    const stage = realmStageDisplay(REALMS[state.realmIndex].name, state.realmSubStage === 0 ? 1 : 2);
    title = `境内冲关 · ${stage.badge ?? stage.name}`;
  }
  let detail = next ? '' : `${immortalRankName(state.immortalRank)} · ${state.immortalRank < 5 ? `深渊 ${rankGateWave(state.immortalRank + 1)} 层可叩关` : '五阶圆满'}`;

  if (trial && progress && !rewardEarned && progress.progress < progress.target) {
    title = `当前试炼 · ${trial.name}`;
    detail = 'realm' in trial.target && next
      ? `${trial.goalText} · 下一境 ${next.name}`
      : trial.goalText;
    if ('tower' in trial.target) {
      const towerGate: BreakthroughGate = {
        id: 'trial_tower', label: '锁妖塔', system: 'combat', current: progress.progress, required: progress.target, unit: '层',
      };
      missing = [towerGate];
    }
  } else if (trial) {
    detail = rewardEarned ? '试炼道果已入碑，本世规则仍生效。' : '试炼目标已达成，等待道果结算。';
  }

  return {
    title,
    detail,
    realmName: next?.name ?? REALMS[state.realmIndex].name,
    gates,
    trialGate: missing.find((gate) => gate.id === 'trial_tower'),
    missing: missing.slice(0, 3),
    hiddenCount: Math.max(0, missing.length - 3),
    ready,
    requiresLightning: !minor && (!!next?.tribulation || requiresAscension),
    minor,
    requiresAscension,
    ritualInProgress,
  };
}

export function gameAttention(state: GameState, stats: DerivedStats, breakthroughReady: boolean) {
  const unlocked = new Set(state.unlockedSystems);
  const systems: AttentionMap<SystemId> = {};
  const domains: AttentionMap<DomainId> = {};
  const focus: AttentionItem[] = [];
  const todo: AttentionItem[] = [];
  const add = (level: AttentionItem['level'], system: SystemId, label: string, count: number) => {
    if (unlocked.has(system) && count > 0) (level === 'focus' ? focus : todo).push({ system, label, count, level });
  };

  const ascensionReady = REALMS[state.realmIndex + 1]?.index === IMMORTAL_REALM_INDEX;
  add('focus', ascensionReady ? 'prestige' : 'meridian', ascensionReady ? '可飞升' : '可破境', Number(breakthroughReady));
  add('focus', 'sect', '可法相降临', Number(canManifestAtVein(state, stats)));
  add('focus', 'alchemy', '可神识压炉', Number(canSuppress(state.alchemy.batch, state.spirit, stats.suppressionHeatRelief)));
  add('focus', 'prestige', '待选先天命格', Number(state.pendingDestinyChoices.length > 0));

  add('todo', 'meridian', '可冲穴', affordableMeridians(state).length);
  add('todo', 'gear', '可参悟功法', TECHNIQUES.filter((technique) => canLearnTechnique(state, technique)).length);
  add('todo', 'clones', '空闲分身', state.clones.slots.slice(0, cloneCapacity(state)).filter((slot) => slot.job === 'idle').length);
  add('todo', 'clones', '待办游历与拍卖信札', state.clones.notices.length);
  add('todo', 'clones', '可合成古宝', Number(canForgeFragmentRelic(state)));
  add('todo', 'combat', '有新纪录可拓印', Number(state.bestTowerWave > state.imprintedSweepWave));
  add('todo', 'cave', '可封装洞天', Number(state.realmIndex >= VOID_REALM_INDEX && !inspectPocketSeal(state).reason));
  add('todo', 'talents', '可分配悟道点', state.talentPoints);
  add('todo', 'talents', '待定向择宝', Number(!!state.pendingCuratedPick));
  if (unlocked.has('school')) {
    const cave = evaluateGameCave(state);
    if (state.activeSchoolId) add('todo', 'school', '师门秘试可领赏', schoolTrialProgress(state, cave).filter((trial) => trial.claimable).length);
    else add('todo', 'school', '可拜入门派', SCHOOL_LIST.filter(([id]) => schoolAdmission(state, id, cave, stats.attributes).eligible).length);
  }
  add('todo', 'laws', '可织入法则', Number(!!nextWeavableLaw(state)));

  for (const item of [...focus, ...todo]) (systems[item.system] ??= []).push(item);
  for (const domain of SYSTEM_DOMAINS) {
    const items = [...domain.systems].flatMap((system) => systems[system] ?? []);
    if (items.length > 0) domains[domain.id] = items;
  }

  const shortcut = focus.find((item) => item.system !== 'meridian') ??
    todo.find((item) => item.system === 'clones' && item.label === '待办游历与拍卖信札');
  return { systems, domains, focus, todo, shortcut };
}
