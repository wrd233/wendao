import type { GameState } from '../../types/game';
import { herbRings } from '../farmEngine';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { FOES, ORIGINALS, readPack } from './tiandaoSchema';
import type { TiandaoChoice, TiandaoScene, TiandaoChallenge } from './tiandaoSchema';
import {
  baseGate, challengeOf, deliveryBlock, foldedPaper, unfold, lamp,
  type Decision, type Volume,
} from './tiandaoLegacy';
export function mark(s: GameState, e: TiandaoChallenge) {
  if (e.target === 'tower') return !s.towerManualFirstClears.includes(e.floor) ? -1 : Number(s.lives?.kingFloor === e.floor);
  return !s.lifeDefeatedMasters.includes(e.id) ? -1 : s.arenaPactClears[e.id] ?? 0;
}

export function keeps(s: GameState) {
  const plants = [...s.lives?.history.flatMap(l => l.estate?.cave?.herbs ?? []) ?? []];
  for (const row of s.caveGrid) for (const { farm } of row) {
    if (farm?.herbId && farm.keptSec !== undefined) plants.push({ id: farm.herbId, keptSec: farm.keptSec });
  }
  return plants.filter(h => Object.hasOwn(HERB_MAP, h.id) && Number.isFinite(h.keptSec) && h.keptSec >= 0);
}
export function hasRecipe(s: GameState) {
  return Object.entries(s.alchemy.signatures ?? {}).some(([id, value]) =>
    value && Object.hasOwn(PILL_MAP, id) && !PILL_MAP[id].battleOnly &&
    !!s.alchemy.mastered?.[id] && (value.note === 'warm' || value.note === 'clear')) ||
    !!s.lives?.history.some(l => l.recipes.some(r => r.authored !== false));
}
export function favor(s: GameState, id: string) {
  const g = s.bazaar.gathering;
  const n = g?.favor?.[id] ?? 0;
  return Number.isSafeInteger(n) && n > 0 && (n < 2 || Number.isSafeInteger(g?.invitations?.[id])) ? Math.min(2, n) : 0;
}

export function gate(s: GameState, node: TiandaoScene | TiandaoChoice, prev?: Decision) {
  const w = node.when;
  const basic = baseGate(s, node, prev);
  if (!w || basic) return basic;
  if (w.doctrine && w.doctrine !== s.lifeDoctrine) return 'doctrine';
  const ghost = s.bazaar.ghost;
  if (w.ghostGrudge && !(Array.isArray(ghost?.grudges) && ghost.grudges.some(g =>
      FOES.some(name => name === g?.foe && (w.ghostGrudge === true || name === w.ghostGrudge))))) return 'grudge';
  if (w.ghostInspected && !Object.values(ghost?.deals ?? {}).some(d => d?.inspected === true)) return 'inspect';
  const f = w.gatheringFavor;
  if (f && favor(s, f.merchant) < f.min) return 'favor';
  if (w.hasSignatureRecipe && !hasRecipe(s)) return 'recipe';
  if ((w.hasHeirloomHerb || w.heirloomYears) &&
    !keeps(s).some(h => herbRings(h.keptSec).years >= (w.heirloomYears ?? 0))) return 'herb';
}

export function letterState(s: GameState, volume: Volume) {
  let duel: TiandaoChallenge | undefined;
  const scene = unfold(volume, (_, c) => { duel = challengeOf(c); });
  const prev = volume.path.at(-1);
  let waiting;
  if (scene) {
    if (s.pendingDestinyChoices.length) waiting = 'destiny';
    else if (duel && prev) {
      const score = mark(s, duel);
      // The first-ever manual kill survives later victories. For repeat kings
      // only the latest personal kill is recorded. Never infer one from a peak.
      if (score < 0 || (duel.target === 'tower'
        ? prev.prior !== -1 && (!score || (prev.prior === 1 && s.reincarnationCount + 1 === prev.life))
        : s.reincarnationCount + 1 === prev.life && score <= prev.prior!)) waiting = 'duel';
    }
    waiting ??= gate(s, scene, prev);
    if (!waiting && scene.choices.every(c => gate(s, c, prev) || deliveryBlock(s, c))) waiting = 'full';
  }
  return { scene, waiting, duel, prev };
}
export function currentLetter(s: GameState, volume: Volume) {
  const { scene, waiting } = letterState(s, volume);
  return waiting ? undefined : scene;
}

// Static use from the theater and demand-loaded use after refresh share this predicate.
// A seal detects damage, not authority. Verify the whole active volume before
// even lighting the wick. A later mutation invalidates the exact-text memo.
const seen = new WeakMap<Volume, string>();
lamp.read = (s, v) => {
  const text = JSON.stringify(v);
  if (seen.get(v) !== text) {
    if (v.seal !== foldedPaper(v) || !!v.builtin !== ORIGINALS.some(id => id === v.pack.id)) return;
    readPack(v.pack);
    seen.set(v, text);
  }
  return currentLetter(s, v);
};
