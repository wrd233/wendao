import { LEGENDARY_EFFECTS } from '../data/gearSets';
import type { GameState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { activeGearSets, legendaryEffects } from './gearSetEngine';

// Compare active sources, including phantom thresholds and virtual set pieces.
export function gearEffects(state: GameState, stats: Pick<DerivedStats, 'activeTriggers'>) {
  const effects = new Map<string, string>();
  for (const active of activeGearSets(state)) {
    const { bonuses } = active;
    if (active.two) effects.set(active.id + ':2', active.name + '两件　' + bonuses[0]);
    if (active.four) effects.set(active.id + ':4', active.name + '四件　' + bonuses[1]);
  }
  for (const effect of legendaryEffects(state)) effects.set('legend:' + effect, LEGENDARY_EFFECTS[effect]);
  for (const trigger of stats.activeTriggers) effects.set('trigger:' + trigger.id, trigger.name + '　' + trigger.description);
  return effects;
}

export function changedEffects(before: Map<string, string>, after: Map<string, string>) {
  const unique = (a: Map<string,string>, b: Map<string,string>) => [...a].filter(([key]) => !b.has(key));
  return { lost: unique(before, after), gained: unique(after, before) };
}

// Compare raw values first. A tiny decrease must never read as zero.
export function relativeChange(a: number, b: number) {
  if (a === b) return '';
  const magnitude = Math.abs(b - a) * (a ? 100 / Math.abs(a) : 1);
  return (b > a ? '↑' : '↓') + (magnitude < .1 ? '<0.1' : magnitude.toFixed(1)) + (a ? '%' : '');
}
