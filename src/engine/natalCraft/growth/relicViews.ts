import type {GameState,ReincarnationEntry} from '../../../types/game'
import {towerHistory} from '../../towerProgress'
const LIFE_EPITHETS = {
  free: '云游', polymath: '万象', sword: '青锋', alchemy: '丹霞', formation: '五行',
  body: '金身', star: '星垣', sect: '开宗', merchant: '聚宝',
} satisfies Record<ReincarnationEntry['doctrine'], string>;

export function lifeEpithet(entry: ReincarnationEntry) {
  const awakens = entry.awakenedSingularities.length;
  const grade = entry.natalForgeTier;
  const suffix = entry.ending === 'ascension' ? (awakens > 0 || grade >= 3 ? '仙尊' : '真仙')
    : awakens > 0 ? (grade >= 3 ? '圣君' : '道君')
      : grade >= 3 ? '真人' : grade > 0 ? '居士' : '散人';
  return LIFE_EPITHETS[entry.doctrine] + suffix;
}

export function chronicleTotals(state: GameState) {
  const entries = state.reincarnationChronicle;
  return {
    reincarnations: state.reincarnationCount,
    ascensions: state.ascensionCount,
    peakTower: Math.max(towerHistory(state), ...entries.map(({ peakTowerWave }) => peakTowerWave)),
    awakenings: new Set([...state.everAwakenedSingularities, ...state.awakenedSingularities, ...entries.flatMap(({ awakenedSingularities }) => awakenedSingularities)]).size,
  };
}
