import type { GameState } from '../../types/game';
import { worldYear } from '../chronicle/livesClock';
import { isChoice, isScroll, isSpot, POND, recalls, validExploration, validWitness } from './ledger';
import {
  SCROLLS, type ExplorationAction, type ScrollId, type Scrolls, type ScrollView, type Spot, type Witness,
} from './model';
import { seal } from './paper';
import { applyTowerClue, poolReading, poolWitness } from './pool';
import { witnessOf } from './witness';

export { SCROLLS, validExploration };
export type * from './model';

const FLOORS = { pool: 5, tomb: 15, kiln: 25, ferry: 35, star: 50 };
const MEET: Record<ScrollId, Spot> = { pool: 1, tomb: 1, kiln: 1, ferry: 2, star: 2 };
const SITES = [0, 1, 2] as const;

/** Build one verified snapshot for the five tabs, the painting and the
 * journal together. A later command always opens a fresh snapshot. */
export function explorationViews(s: GameState) {
  const valid = validExploration(s);
  const book = valid ? s.towerInk.scrolls : undefined;
  const memories = book?.memories ?? [];
  const witness = witnessOf(s, memories);
  const pond = poolWitness(s), history = pond.discoveries;
  return (id: ScrollId): ScrollView => {
    const seen: Spot[] = id === 'pool' ? [] : book?.seen[id] ?? [];
    // Old peaks open the painting to readers, not to actors. An exception for
    // the observatory lets a cultivator of 化神 visit without faking a tower win.
    const active = valid && (s.bestTowerWave >= FLOORS[id] || (id === 'star' && s.realmIndex >= 6));
    const unlocked = active || pond.peak >= FLOORS[id] || (id === 'pool' ? history.length > 0 : seen.length > 0);
    const core = memories.find(m => m.id === id && m.act === 'core');
    const deep = memories.find(m => m.id === id && m.act === 'deep');
    const complete = id === 'pool' ? POND.every(key => history.includes(key)) : seen.length === 3;
    const ready = active && complete ? !core ? 'core' : !deep && recalls(id, witness) ? 'deep' : undefined : undefined;
    const readySpot = ready && MEET[id];
    const spots = SITES.map(spot => {
      const clue = id === 'pool' ? poolReading(pond, POND[spot]) : undefined;
      const known = clue ? history.includes(POND[spot]) : seen.includes(spot);
      const fresh = active && (clue ? !history.includes(clue) : !known);
      return { seen: known, ready: fresh, again: (fresh && known) || (ready === 'deep' && readySpot === spot), clue };
    });
    return { unlocked, active, complete, spots, history, core, deep, witness, ready, readySpot };
  };
}

export function explorationView(s: GameState, id: ScrollId): ScrollView {
  return explorationViews(s)(id);
}

export function explorationKey(s: GameState) {
  return JSON.stringify([s.bestTowerWave, s.towerPeakWave, s.abyssBestWave,
    s.towerInk.scrolls?.seal, s.towerInk.discoveries, witnessOf(s, [], true)]);
}

function signal(s: GameState) {
  const look = explorationViews(s);
  let fresh = false;
  for (const id of SCROLLS) {
    const v = look(id);
    if (v.spots.some(spot => spot.again)) return 'again' as const;
    if (v.ready || v.spots.some(spot => spot.ready)) fresh = true;
  }
  return fresh ? 'new' as const : undefined;
}

// The small sign at the tower entrance should not hash the entire history on
// every tick. The action resolver and the journal never use this UI cache.
const signals = new WeakMap<object, { key: string; mark: ReturnType<typeof signal> }>();

export function explorationIndicator(s: GameState) {
  if (s.bestTowerWave < 5 && s.realmIndex < 6) return;
  const paper = s.towerInk.scrolls ?? s.towerInk.discoveries;
  const key = explorationKey(s);
  const cached = signals.get(paper);
  if (cached?.key === key) return cached.mark;
  const mark = signal(s);
  signals.set(paper, { key, mark });
  return mark;
}

function sameFacts(given: Witness, now: Witness, history: string[]) {
  return validWitness(given, now.earlier, history) &&
    (Object.keys(now) as (keyof Witness)[]).every(key => key === 'earlier' || given[key] === now[key]);
}

/** Always run inside chronicleAction against the latest committed state.
 * A returning player may choose again only if the scene never concluded. */
export function applyExploration(s: GameState, a: ExplorationAction): Partial<GameState> | null {
  if (!a || !isScroll(a.id) || s.tribulation || s.refiningTrial || s.ascensionTrial ||
      s.pendingDestinyChoices.length) return null;
  const { id } = a;
  const view = explorationView(s, id);
  if (!view.active) return null;
  let { seen, memories }: Omit<Scrolls, 'seal'> = s.towerInk.scrolls ?? { seen: {}, memories: [] };
  if (a.type === 'see') {
    if (!isSpot(a.spot) || !view.spots[a.spot].ready || a.clue !== view.spots[a.spot].clue) return null;
    if (id === 'pool') return a.clue ? applyTowerClue(s, a.clue) : null;
    seen = { ...seen, [id]: [...seen[id] ?? [], a.spot] };
  } else if (a.type === 'choose' && view.ready && a.act === view.ready && isChoice(a.choice) &&
      sameFacts(a.witness, view.witness, view.history)) {
    memories = [...memories, { id, act: a.act, choice: a.choice, year: worldYear(s), witness: view.witness }];
  } else return null;
  const scrolls: Scrolls = { seen, memories, seal: seal({ seen, memories }) };
  if (!validExploration(s, scrolls)) return null;
  return { towerInk: { ...s.towerInk, scrolls } };
}
