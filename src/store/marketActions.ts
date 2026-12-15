import { reconcileCurios } from '../engine/curioEngine';
import { resolveGathering, type GatheringAction } from '../engine/gatheringEngine';
import { resolveGhost, type GhostAction } from '../engine/ghostMarketEngine';
import { serializeSave } from '../engine/saveEngine';
import type { GameState } from '../types/game';
import { saveSession } from './saveSession';
// 与 useGameStore 共用同一实例；仙坊无须装入论道对战模块。
import { useWorldStore as useGameStore } from './worldStore';

/** 只认点击所指的场次与席位；成交时刻、价钱、物品和余量都从当前世界取。
 * 与 saveNow 共用图鉴补录、原键和旧页保护，但先写入候选，再一次发布：
 * 存储写满或别页已更新时，连一帧暂扣或暂得也不应出现。 */
function commitMarket<A>(
  resolve: (state: GameState, action: A, now: number) => Partial<GameState> | null,
  action: A,
): boolean {
  const now = Date.now();
  const state = useGameStore.getState();
  if (typeof window === 'undefined' || !Number.isSafeInteger(now) || now < 0 ||
      !state.unlockedSystems.includes('market') || state.saveStatus === 'stale' || state.saveStatus === 'invalid') return false;
  const patch = resolve(state, action, now);
  if (!patch) return false;
  const candidate = { ...state, ...patch };
  const collection = reconcileCurios(candidate);
  const saveStatus = saveSession.write(serializeSave({ ...candidate, ...collection }, now));
  if (saveStatus !== 'ready') {
    if (saveStatus !== state.saveStatus) useGameStore.setState({ saveStatus });
    return false;
  }
  useGameStore.setState({ ...patch, ...collection, lastSavedAt: now, saveStatus });
  return true;
}

export const actGhost = (action: GhostAction) => commitMarket(resolveGhost, action);
export const actGathering = (action: GatheringAction) => commitMarket(resolveGathering, action);
