import type { GameState } from '../../types/game';
import { PRACTICE_TRIAL_MAP } from '../../data/trials';
import { livesOf, worldYear } from './livesClock';

import type { TiandaoArcPack, TiandaoChoice, TiandaoScene, TiandaoWhen } from './tiandaoSchema';
export type * from './tiandaoSchema';

/** The host alone writes prior: -1 for an unwon target, otherwise the old pact
 * record or 0/1 for a previous tower victory / the most recent king. */
export interface Decision { id: string; life: number; year: number; prior?: number }
export interface Volume { pack: TiandaoArcPack; path: Decision[]; builtin?: true; seal?: number }
export interface TiandaoState { volumes: Volume[] }
export const VOLUME_LIMIT = 8;
export const ARCHIVE_LIMIT = 32;
export const PACK_BYTES = 24 * 1024;

function need(pass: unknown): asserts pass {
  if (!pass) throw new Error();
}
/** Saved JSON records: use exact arity together with individually checked
 * required fields. Only one optional field is admitted on each such record. */
function width(value: object, n: number, extra?: unknown) {
  need(Object.getPrototypeOf(value) === Object.prototype && Object.keys(value).length === n + Number(extra !== undefined));
}
const uint = (n: number) => Number.isSafeInteger(n) && n > 0;
const distinct = (a: readonly unknown[]) => a.length === new Set(a).size;
const encoded = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
const list = (value: unknown[], max: number, min = 1) =>
  Array.isArray(value) && value.length >= min && value.length <= max;

// Not a signature. Detect storage damage to a previously validated v2 volume.
// Never authorize content based on this checksum: before presenting any text
// or modifying a world, the lazy runtime re-runs the complete shared parser.
export function foldedPaper({ pack, path, builtin }: Volume) {
  const bytes = encoded([pack, path, builtin]);
  need(bytes.length <= PACK_BYTES + 1536);
  return bytes.reduce((h, b) => Math.imul(h ^ b, 16777619), 2166136261);
}

function timeFits(node: TiandaoScene | TiandaoChoice, now: Pick<Decision, 'year' | 'life'>, prev?: Decision) {
  const w = node.when ?? {};
  return now.life >= (w.life ?? 1) && now.year >= (w.year ?? 1) && (!prev ||
    (now.life - prev.life >= (w.afterLives ?? 0) && now.year - prev.year >= (w.afterYears ?? 0)));
}
export const challengeOf = (c: TiandaoChoice) => c.effects.find(e => e.kind === 'challenge');

/** Follow only the actual branch. Identical choice ids on different scenes are legal. */
export function unfold({ pack, path }: Volume, visit?: (scene: TiandaoScene, c: TiandaoChoice, at: Decision) => void) {
  let scene: TiandaoScene | undefined = pack.scenes[0];
  let prev: Decision | undefined;
  for (const at of path) {
    const choice: TiandaoChoice | undefined = scene?.choices.find(c => c.id === at.id);
    need(scene && choice && timeFits(scene, at, prev) && timeFits(choice, at, prev));
    const duel = challengeOf(choice);
    if (duel) need(Number.isInteger(at.prior) && at.prior! >= -1 && at.prior! <= (duel.target === 'tower' ? 1 : 4));
    else need(at.prior === undefined);
    visit?.(scene, choice, at);
    scene = pack.scenes.find(s => s.id === choice.next);
    prev = at;
  }
  return scene;
}

export function baseGate(s: GameState, node: TiandaoScene | TiandaoChoice, prev?: Decision) {
  const w: TiandaoWhen | undefined = node.when;
  if (!w) return;
  if (!timeFits(node, { life: s.reincarnationCount + 1, year: worldYear(s) }, prev)) return 'time';
  if (s.realmIndex < (w.realm ?? 0)) return 'realm';
  if (s.towerPeakWave < (w.tower ?? 0)) return 'tower';
  if (w.student && !livesOf(s).students.some(p => p.persona === w.student)) return 'student';
  if (w.victory && !s.lifeDefeatedMasters.includes(w.victory)) return 'victory';
}
/** An undeliverable enclosure must not hide older letters. Recheck on reply. */
export function deliveryBlock(s: GameState, choice: TiandaoChoice) {
  for (const e of choice.effects) {
    if (!('count' in e)) continue;
    if (e.kind === 'pill' && (s.realmIndex < 4 ||
      (s.trials.activeId && PRACTICE_TRIAL_MAP[s.trials.activeId]?.rules.forbidPills))) return 'pill';
    const count = e.kind === 'herb' ? s.herbs[e.id] ?? 0 : e.kind === 'pill' ? s.pills[e.id] ?? 0 :
      e.kind === 'stones' ? s.spiritStones : s.spirit;
    if (!Number.isFinite(count) || count < 0 || count + e.count > Number.MAX_SAFE_INTEGER ||
      ('id' in e && !Number.isSafeInteger(count))) return 'size';
  }
}

/** Never drop an entire volume or a paid choice during normalization. */
export function readTiandao(raw: unknown, s?: GameState): TiandaoState | undefined {
  if (raw === undefined) return;
  const state = raw as TiandaoState;
  width(state, 1);
  need(list(state.volumes, ARCHIVE_LIMIT + 3));
  need(distinct(state.volumes.map(v => v.pack.id)));
  let active = 0;
  let guest = 0;
  for (const volume of state.volumes) {
    const { pack, path, builtin, seal } = volume;
    need(pack.format === 'TiandaoArcPack' && tag(pack.id) &&
      list(pack.scenes, 12) && list(path, pack.scenes.length, 0));
    if (pack.version === 1) {
      width(volume, 2);
      readLegacy(pack);
    } else {
      width(volume, 3, builtin);
      need(pack.version === 2 && seal === foldedPaper(volume) && (builtin === undefined || builtin === true));
    }
    for (const entry of path) {
      width(entry, 3, entry.prior);
      const { life, year } = entry;
      need(uint(life) && uint(year) && tag(entry.id));
      if (!s) continue;
      const leaf = life === s.reincarnationCount + 1 ? { start: livesOf(s).start, end: worldYear(s) } :
        livesOf(s).history.find(l => l.life === life);
      need(leaf && year >= leaf.start && year <= leaf.end);
    }
    const next = unfold(volume);
    if (!builtin) need(++guest <= ARCHIVE_LIMIT && (!next || ++active <= VOLUME_LIMIT));
  }
  return state;
}

const tag = (id: string) => typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id) &&
  id !== 'constructor' && id !== 'prototype';

function prose(t: string, max: number, lines = 1) {
  need(typeof t === 'string' && t.length && t.length <= max && t === t.trim() && t.split('\n').length <= lines &&
    !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>]|:\/\//u.test(t.replaceAll('\n', '')));
}

function readLegacy(pack: TiandaoArcPack) {
  const { title, scenes } = pack;
  width(pack, 5);
  need(!pack.id.startsWith('local-') && encoded(pack).length <= PACK_BYTES);
  prose(title, 18);
  let points = 0;
  const graph: Set<string>[] = [new Set()];
  const ids = scenes.map(s => s.id);
  need(distinct(ids));
  for (const [i, scene] of scenes.entries()) {
    const { when, choices } = scene;
    const seeds = graph[i];
    width(scene, 5, when);
    need(seeds && tag(scene.id) && list(choices, 3));
    prose(scene.title, 18);
    prose(scene.from, 10);
    prose(scene.body, 300, 6);
    if (when !== undefined) {
      const bounds: Record<string, number> = {
        life: 9999, year: 999999, realm: 11, tower: 1000, afterLives: i && 99, afterYears: i && 9999,
      };
      const entries = Object.entries(when);
      width(when, entries.length);
      need(entries.length);
      for (const [k, v] of entries) {
        need(k === 'student' ? ['qingxuan', 'asheng', 'zhiyao'].includes(v) :
          k === 'victory' ? v === 'lu_qingsong' : k === 'seed' ? seeds.has(v) :
          Object.hasOwn(bounds, k) && (uint(v) || k === 'realm' && v === 0) && v <= bounds[k]);
      }
    }
    need(distinct(choices.map(c => c.id)) && distinct(choices.map(c => c.label)));
    for (const c of choices) {
      width(c, 4, c.next);
      need(tag(c.id) && list(c.effects, 4, 0));
      prose(c.label, 12);
      prose(c.hint, 44);
      const carried = new Set(seeds);
      need(distinct(c.effects.map(e => e.kind)));
      for (const e of c.effects) {
        const k = e.kind;
        if (k === 'herb' || k === 'pill') {
          width(e, 3);
          const pill = k === 'pill';
          need(pill ? e.id === 'qi_gathering_pill' && e.count === 1 :
            ['green_spirit_grass', 'corrosive_vine'].includes(e.id) && uint(e.count) && e.count <= 3);
          points += pill ? 3 : e.count;
          need(points <= 6);
        } else if (k === 'bond') {
          width(e, 2);
          need(['茶友', '同行', '药友'].includes(e.relation));
        } else {
          need(k === 'seed' || k === 'record');
          width(e, k === 'seed' ? 3 : 2);
          prose(e.text, 100);
          if (k === 'seed') {
            need(tag(e.key) && !seeds.has(e.key));
            carried.add(e.key);
          }
        }
      }
      if (c.next !== undefined) {
        const to = ids.indexOf(c.next);
        need(to > i);
        const prior = graph[to];
        if (prior) for (const k of carried) if (!prior.has(k)) carried.delete(k);
        graph[to] = carried;
      }
    }
  }
}

export const lamp: { read?: typeof import('./tiandaoLens').currentLetter } = {};
