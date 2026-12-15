import { SINGULARITIES } from '../data/singularities';
import { daoTierStatus } from './daoLadderEngine';
import type { SingularityId } from '../types/game';
import { SCHOOL_LIST } from '../data/schools';
import { schoolAdmission, schoolDuelStatus, schoolTrialProgress } from './schoolEngine';
import { evaluateGameCave, type CaveEvalSummary } from './caveGrid';
import { PILL_MAP } from '../data/pills';
import { GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../data/realms';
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
import { firstNascentStarReady, nascentCloneProgress } from './questEngine';
import { canManifestAtVein } from './sectEngine';
import { activePracticeTrial, practiceTrialProgress } from './trialEngine';
import { breakthroughGates, greaterBreakthroughGates, meetsBreakthroughRequirements, type BreakthroughGate } from './tribulationEngine';

export interface AttentionItem {
  action?: 'ascend' | 'destiny' | 'manifest' | 'suppress' | 'letters';
  system: SystemId;
  label: string;
  count: number;
  level: 'focus' | 'todo';
}

/** 只读此生战绩与既有手艺；点印仅是查看，不写主修与存档。 */
type SealId = 'sword' | 'alchemy' | 'formation';
interface DaoSeal {
  id: SealId;
  name: string;
  system: SystemId;
  progress: number;
  clue: string;
  detail: string;
}

const ratio = (current: number, target: number) => Math.min(1, Math.max(0, current / target));
export const pathRealm = (index: number) => index >= GOLDEN_CORE_REALM_INDEX - 1 && index < MAHAYANA_REALM_INDEX;
const rootGate = (gate: BreakthroughGate) => ['qi', 'spirit', 'stones', 'cycle'].includes(gate.id);
const cleared = (gate: BreakthroughGate) => gate.current >= gate.required;

function swordSeal(state: GameState): DaoSeal {
  const peak = Math.max(30, REALMS[state.realmIndex].breakthroughReq.minTowerWave ?? 0);
  // 首杀账本跨世保留，必须同时核对本世亲战；幻器不代替真器。
  const edge = state.ownedRelics.some(id => !state.phantomRelicIds.includes(id) && (state.relicSpiritExp[id] ?? 0) >= 100);
  const first = state.towerManualFirstClears.some(wave => wave >= peak - 5 && wave <= state.lifeManualTowerWave);
  const target = edge && first ? peak - 5 : peak;
  return {
    id: 'sword', name: '剑道', system: 'combat', progress: ratio(state.bestTowerWave, target),
    clue: `本世登塔 · ${state.bestTowerWave} / ${target} 层`,
    detail: target < peak ? '强敌已斩，器灵已醒，少登五层。' : state.bestTowerWave >= peak
      ? '一剑已开山门，无须再补丹道与阵宗。'
      : `亲斩第 ${peak - 5} 层强敌，真器灵性至 100，也可少登五层。`,
  };
}

function alchemySeal(state: GameState): DaoSeal {
  // 金丹前没有丹房，先认育药；留养提供不靠随机异变的确定路径。
  if (state.realmIndex < GOLDEN_CORE_REALM_INDEX) {
    const seconds = Math.floor(Math.max(0, ...state.caveGrid.flat().map(cell =>
      cell.buildingId === 'herb_plot' && cell.farm?.herbId ? cell.farm.keptSec ?? 0 : 0)));
    const mutated = state.farmMutationRecords.length > 0;
    return {
      id: 'alchemy', name: '丹道', system: 'cave', progress: mutated ? 1 : ratio(seconds, 120),
      clue: mutated ? '已亲养出异草' : `留养珍株 · ${Math.min(seconds, 120)} / 120 秒`,
      detail: mutated || seconds >= 120 ? '草木已识你手，丹房将在金丹境开启。' : '丹房尚未开，先在灵田留养一株，或育出异草。',
    };
  }
  const e = state.daoEvidence;
  const ancient = new Set(e.experimentalRecipes?.filter(id => PILL_MAP[id]?.hidden)).size;
  const hand = Number((e.manualBrews ?? 0) > 0);
  const fire = Math.min(3, Math.max(0, Math.floor(e.fireBrews ?? 0)));
  const named = Math.min(2, Object.keys(state.alchemy.signatures ?? {}).length);
  const recipes = Object.keys(state.alchemy.mastered ?? {});
  const learned = Number(recipes.length >= 3);
  const total = hand + ancient + fire + named + learned;
  const target = state.realmIndex - GOLDEN_CORE_REALM_INDEX + 1;
  const trace = [hand && '亲压上品', ancient && `古方 ${ancient}`, fire && `异火 ${fire}`, named && `留名 ${named}`, learned && '熟习三方']
    .filter(Boolean).join('、');
  const next = !hand ? '金窗亲压一炉上品，可添一得。'
    : named < 2 && recipes.some(id => !PILL_MAP[id]?.battleOnly && !state.alchemy.signatures?.[id])
      ? '取一张熟方留名，亲炼成丹可添一得。'
      : fire < 3 ? '再试一张古方，或以异火亲压高品。' : '亲试一张未曾炼成的古方，可添一得。';
  return {
    id: 'alchemy', name: '丹道', system: 'alchemy', progress: ratio(total, target),
    clue: `炉火心得 · ${total} / ${target}`,
    detail: total >= target ? `${trace}。炉火已证道，不必登塔夺脉。` : `${trace ? trace + '。' : ''}${next}`,
  };
}

function formationSeal(state: GameState, gates: BreakthroughGate[], cave: CaveEvalSummary): DaoSeal {
  const threshold = [45, 90, 150, 180, 250, 330, 500][state.realmIndex - (GOLDEN_CORE_REALM_INDEX - 1)];
  const needsCycle = state.realmIndex >= 6;
  const hasCycle = cave.hasFiveElementCycle;
  const rate = ratio(cave.totalQiPerSec, threshold);
  const seal: DaoSeal = {
    id: 'formation', name: '阵宗', system: 'cave',
    progress: needsCycle ? (Number(hasCycle) + rate) / 2 : rate,
    clue: `${needsCycle ? (hasCycle ? '周天已成' : '待成周天') : '洞府聚灵'} · ${Math.floor(cave.totalQiPerSec)} / ${threshold} 气/秒`,
    detail: '灵泉相生，移木连水，让洞府自行聚灵。',
  };
  const faith = gates.find(g => g.id === 'faith');
  const veins = gates.find(g => g.id === 'veins');
  if (faith && veins) {
    const progress = (ratio(faith.current, faith.required) + ratio(veins.current, veins.required)) / 2;
    const sect = `自夺灵脉 ${veins.current}/${veins.required} · 香火 ${Math.floor(faith.current)}/${faith.required}`;
    if (progress > seal.progress) return {
      ...seal, progress, system: 'sect', clue: sect,
      detail: progress === 1 ? '山门香火与亲夺灵脉已足，不必再布大周天。'
        : `或在洞府布五行大周天，聚灵达 ${threshold} 气/秒。`,
    };
    seal.detail = `或走宗门一途：${sect}。`;
  }
  const core = gates.find(g => g.id === 'pocket');
  if (core) {
    const gentle = core.required === 1 && state.caveCare?.gentleSealUsed && state.pocketCores.length > 0;
    const progress = gentle ? 1 : ratio(core.current, core.required);
    const alternative = `嵌入${core.required === 1 ? '一代核，或温和升华并留核' : '二代核'}`;
    if (progress === 1) return {
      ...seal, progress, clue: gentle ? '洞天已升华 · 原阵犹在' : `已嵌入第 ${core.current} 代洞天核`,
      detail: '洞天托住了这一境，无需再去夺脉、登塔。',
    };
    seal.progress = Math.max(progress, seal.progress);
    seal.detail = `或${alternative}。`;
  }
  if (seal.progress === 1) seal.detail = '自家洞府足以证道，不必再去夺脉、登塔。';
  return seal;
}

/** 同一份判定供山门、经脉、道体、心魔与破境动作使用；不替代独立仙劫。 */
export function daoPaths(state: GameState, evaluated?: CaveEvalSummary) {
  if (!pathRealm(state.realmIndex)) return null;
  const cave = evaluated ?? evaluateGameCave(state);
  const old = greaterBreakthroughGates(state, cave.totalQiPerSec);
  const common = old.filter(rootGate);
  const legacy = old.filter(gate => !rootGate(gate));
  const seals = [swordSeal(state), alchemySeal(state), formationSeal(state, old, cave)];
  const closest = seals.reduce((best, item) => item.progress > best.progress ? item : best);
  const polymath = legacy.every(cleared);
  const proof = closest.progress === 1 ? closest.name : polymath ? '通才兼修' : null;
  // 只投影一个实证缺口，供仙途录等旧引路入口使用。只差一项时保留旧路的精确坐标。
  const missing = legacy.filter(gate => !cleared(gate));
  const evidence: BreakthroughGate = !proof && missing.length === 1 ? missing[0] : {
    id: 'dao-proof', label: proof ? `${proof}已证` : `任选一道 · ${closest.name}最近`, system: closest.system,
    current: Number(!!proof), required: 1, binary: true,
  };
  return { common, legacy, seals, closest, proof, polymath, gates: [...common, evidence] };
}

function pathGates(state: GameState, caveQiPerSec?: number, evaluated?: CaveEvalSummary) {
  const minor = isGreaterPass(state.realmIndex) && state.realmSubStage < 2;
  const paths = minor ? null : daoPaths(state, evaluated);
  const gates = paths?.gates ?? breakthroughGates(state, caveQiPerSec);
  const requiresAscension = !minor && REALMS[state.realmIndex + 1]?.index === IMMORTAL_REALM_INDEX;
  const ready = requiresAscension ? canStartAscension(state) : meetsBreakthroughRequirements(state, gates);
  return { paths, gates, minor, requiresAscension, ready };
}

export function meetsPathRequirements(state: GameState) {
  return pathGates(state).ready;
}

export function cultivationGoal(state: GameState, caveQiPerSec?: number, evaluated?: CaveEvalSummary) {
  const next = REALMS[state.realmIndex + 1];
  const { paths, gates, minor, requiresAscension, ready } = pathGates(state, caveQiPerSec, evaluated);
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

export function gameAttention(state: GameState, stats: DerivedStats, breakthroughReady: boolean, evaluated?: ReturnType<typeof evaluateGameCave>) {
  const unlocked = new Set(state.unlockedSystems);
  const systems: Partial<Record<SystemId, AttentionItem[]>> = {};
  const focus: AttentionItem[] = [];
  const todo: AttentionItem[] = [];
  let shortcut: AttentionItem | undefined;
  const add = (level: AttentionItem['level'], system: SystemId, label: string, count: number, action?: AttentionItem['action']) => {
    if (!unlocked.has(system) || count <= 0) return;
    const item = { system, label, count, level };
    (level === 'focus' ? focus : todo).push(item);
    if (action && !shortcut) shortcut = { ...item, action };
  };

  const ascensionReady = REALMS[state.realmIndex + 1]?.index === IMMORTAL_REALM_INDEX;
  add('focus', ascensionReady ? 'prestige' : 'meridian', ascensionReady ? '可飞升' : '可破境', Number(breakthroughReady), ascensionReady ? 'ascend' : undefined);
  add('focus', 'sect', '可法相降临', Number(canManifestAtVein(state, stats)), 'manifest');
  add('focus', 'alchemy', '可神识压炉', Number(canSuppress(state.alchemy.batch, state.spirit, stats.suppressionHeatRelief)), 'suppress');
  add('focus', 'prestige', '待选先天命格', Number(state.pendingDestinyChoices.length > 0), 'destiny');

  add('todo', 'meridian', '可冲穴', affordableMeridians(state).length);
  add('todo', 'gear', '可参悟功法', TECHNIQUES.filter((technique) => canLearnTechnique(state, technique)).length);
  add('todo', 'clones', '空闲分身', state.clones.slots.slice(0, cloneCapacity(state)).filter((slot) => slot.job === 'idle').length);
  add('todo', 'clones', '待办游历与拍卖信札', state.clones.notices.length + Number(!!state.clones.urgentNotice), 'letters');
  add('todo', 'clones', '可合成古宝', Number(canForgeFragmentRelic(state)));
  add('todo', 'combat', '有新纪录可拓印', Number(state.bestTowerWave > state.imprintedSweepWave));
  add('todo', 'cave', '可封装洞天', Number(unlocked.has('cave') && !inspectPocketSeal(state).reason));
  add('todo', 'talents', '可分配悟道点', state.talentPoints);
  add('todo', 'talents', '待定向择宝', Number(!!state.pendingCuratedPick));
  if (unlocked.has('school')) {
    const cave = evaluated ?? evaluateGameCave(state);
    if (state.activeSchoolId) add('todo', 'school', '师门秘试可领赏', schoolTrialProgress(state, cave).filter((trial) => trial.claimable).length);
    else add('todo', 'school', '可拜入门派', SCHOOL_LIST.filter(([id]) => schoolAdmission(state, id, cave, stats.attributes).eligible).length);
  }
  add('todo', 'laws', '可织入法则', Number(!!nextWeavableLaw(state)));

  for (const item of [...focus, ...todo]) (systems[item.system] ??= []).push(item);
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
      mark(system, '道阶可破壁');
    }
  }
  const exam = schoolDuelStatus(state);
  if (exam.unlocked && exam.gate?.isGrandmaster) mark('school', '掌门可考校');
  if (breakthroughReady) mark(ascensionReady ? 'prestige' : 'meridian', ascensionReady ? '可飞升' : '破境就绪');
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
