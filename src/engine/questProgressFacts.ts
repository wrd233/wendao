import { cloneCapacity } from './cloneEngine';
import { PILL_MAP } from '../data/pills';
import { GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../data/realms';
import { isGreaterPass } from '../data/heartDemon';
import type { GameState, SystemId } from '../types/game';
import { evaluateGameCave, type CaveEvalSummary } from './caveGrid';
import { breakthroughGates, greaterBreakthroughGates, meetsBreakthroughRequirements, type BreakthroughGate } from './tribulationEngine';

// Receipt and mastery are independent: returning to mortals requires realm >= 5.
export function meditationMastered(state: GameState) {
  return !!state.mainQuest.meditate || !!state.mainQuest.foundation || state.realmIndex >= 2 ||
    state.reincarnationCount > 0 || state.ascensionCount > 0;
}

export function nascentCloneProgress(state: GameState) {
  const jobs = state.clones.slots.slice(0, cloneCapacity(state)).map(({ job }) => job);
  return Number(jobs.includes('travel')) + Number(jobs.includes('tower') || jobs.includes('furnace'));
}

export function firstNascentStarReady(state: GameState) {
  return !state.unlockedTalents.length && (!!state.talentPoints || state.clones.trips > 0 || state.clones.notices.length > 0);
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
  const missing = legacy.filter(g => g.current < g.required);
  const polymath = !missing.length;
  const proof = closest.progress === 1 ? closest.name : polymath ? '通才兼修' : null;
  // 只投影一个实证缺口，供仙途录等旧引路入口使用。只差一项时保留旧路的精确坐标。
  const evidence: BreakthroughGate = !proof && missing.length === 1 ? missing[0] : {
    id: 'dao-proof', label: proof ? `${proof}已证` : `任选一道 · ${closest.name}最近`, system: closest.system,
    current: Number(!!proof), required: 1, binary: true,
  };
  return { common, legacy, seals, closest, proof, polymath, gates: [...common, evidence] };
}

export function pathGates(state: GameState, canAscend: (state: GameState) => boolean, caveQiPerSec?: number, evaluated?: CaveEvalSummary) {
  const minor = isGreaterPass(state.realmIndex) && state.realmSubStage < 2;
  const paths = minor ? null : daoPaths(state, evaluated);
  const gates = paths?.gates ?? breakthroughGates(state, caveQiPerSec);
  const requiresAscension = !minor && REALMS[state.realmIndex + 1]?.index === IMMORTAL_REALM_INDEX;
  const ready = !state.realmCelebration && (requiresAscension ? canAscend(state) : meetsBreakthroughRequirements(state, gates));
  return { paths, gates, minor, requiresAscension, ready };
}
