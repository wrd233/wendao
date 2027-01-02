import { grandCultivationBarView, grandMinorStage } from '../../data/grandTower';
import { immortalRankName, isGreaterPass, realmStageDisplay } from '../../data/heartDemon';
import { getRealmByIndex, IMMORTAL_REALM_INDEX } from '../../data/realms';
import type { GameState } from '../../types/game';
import type { cultivationGoal } from '../../engine/attentionEngine';

// V22 retains a three-step compatibility field. Both middle steps can map to 1.
export function stageName(state: GameState) {
  const name = getRealmByIndex(state.realmIndex).name;
  if (state.realmIndex === IMMORTAL_REALM_INDEX) return immortalRankName(state.immortalRank);
  if (state.grandTowerScale === 600 && state.realmIndex > 0) {
    const step = grandMinorStage(state);
    const phase = ['初期', '中期', '后期', '圆满'][step];
    if (name.endsWith('初期')) return name.slice(0, -2) + phase;
    return name + (state.domainSegment ? '后段' : '') + '·' + ['一重','二重','三重','四重'][step];
  }
  if (!isGreaterPass(state.realmIndex)) return name;
  const stage = realmStageDisplay(name, state.realmSubStage);
  return stage.badge ? stage.name + '·' + stage.badge : stage.name;
}

export function qiReading(state: GameState, goal: ReturnType<typeof cultivationGoal>) {
  const capacity = state.grandTowerScale === 600
    ? grandCultivationBarView(state).cap
    : getRealmByIndex(state.realmIndex).qiCap;
  const gate = goal.gates.find(g => g.id === 'qi');
  const target = gate?.required || capacity;
  const fill = Math.min(1, (gate?.current ?? state.qi) / target);
  const percent = fill > 0 && fill < .01 ? '<1%' : Math.floor(fill * 100) + '%';
  return { capacity, target, fill, percent, label: gate ? '破境' : '气海' };
}
