import type { GameState } from '../../types/game';
import { PRACTICE_TRIAL_MAP } from '../../data/trials';
import { worldYear } from './livesClock';
import type { Persona } from './livesTypes';

/** Data only. There is no effect which writes an arbitrary game path. */
export type TiandaoEffect =
  | { kind: 'herb'; id: 'green_spirit_grass' | 'corrosive_vine'; count: number }
  | { kind: 'pill'; id: 'qi_gathering_pill'; count: 1 }
  | { kind: 'seed'; key: string; text: string }
  | { kind: 'bond'; relation: '茶友' | '同行' | '药友' }
  | { kind: 'record'; text: string };

interface TiandaoWhen {
  life?: number;
  year?: number;
  realm?: number;
  tower?: number;
  afterLives?: number;
  afterYears?: number;
  student?: Persona;
  seed?: string;
  victory?: 'lu_qingsong';
}

export interface TiandaoChoice {
  id: string;
  label: string;
  hint: string;
  effects: TiandaoEffect[];
  next?: string;
}
export interface TiandaoScene {
  id: string;
  title: string;
  from: string;
  body: string;
  when?: TiandaoWhen;
  choices: TiandaoChoice[];
}
export interface TiandaoArcPack {
  format: 'TiandaoArcPack';
  version: 1;
  id: string;
  title: string;
  scenes: TiandaoScene[];
}

export interface Decision { id: string; life: number; year: number }
export interface Volume { pack: TiandaoArcPack; path: Decision[] }
export interface TiandaoState { volumes: Volume[] }

export const VOLUME_LIMIT = 8;
export const PACK_BYTES = 24 * 1024;

function requireValid(pass: unknown): asserts pass {
  if (!pass) throw new Error('此卷有越分之处，未曾收入。');
}

function shape(value: unknown, required: string, optional = '') {
  const keys = required ? required.split(' ') : [];
  const all = optional ? keys.concat(optional.split(' ')) : keys;
  requireValid(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype &&
    keys.every(k => Object.hasOwn(value, k)) && Object.keys(value).every(k => all.includes(k)));
}
const uint = (n: number, max = Number.MAX_SAFE_INTEGER, min = 1) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const tag = (id: string) => typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id) &&
  id !== 'constructor' && id !== 'prototype';
const list = (value: unknown[], max: number, min = 1) =>
  Array.isArray(value) && value.length >= min && value.length <= max;
function prose(value: string, max: number, lines = 1) {
  return typeof value === 'string' && value.length <= max && !!value && value.trim() === value &&
    value.split('\n').length <= lines && !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>]|:\/\//u.test(value.replaceAll('\n', ''));
}

function checkWhen(when: TiandaoWhen, first: boolean, seeds: Set<string>) {
  const bounds = { life: 9999, year: 999999, realm: 11, tower: 1000, afterLives: 99, afterYears: 9999 };
  shape(when, '', 'life year realm tower afterLives afterYears student seed victory');
  requireValid(Object.keys(when).length);
  for (const key of Object.keys(when) as (keyof TiandaoWhen)[]) {
    const value = when[key];
    if (key === 'student') requireValid(value === 'qingxuan' || value === 'asheng' || value === 'zhiyao');
    else if (key === 'victory') requireValid(value === 'lu_qingsong');
    else if (key === 'seed') requireValid(typeof value === 'string' && seeds.has(value));
    else requireValid(typeof value === 'number' && Object.hasOwn(bounds, key) &&
      uint(value, bounds[key], key === 'realm' ? 0 : 1) && !(first && (key === 'afterLives' || key === 'afterYears')));
  }
}

function checkEffect(effect: TiandaoEffect, seeds: Set<string>) {
  switch (effect.kind) {
    case 'seed':
      shape(effect, 'kind key text');
      requireValid(tag(effect.key) && !seeds.has(effect.key) && prose(effect.text, 100));
      seeds.add(effect.key);
      break;
    case 'record':
      shape(effect, 'kind text');
      requireValid(prose(effect.text, 100));
      break;
    case 'bond':
      shape(effect, 'kind relation');
      requireValid(effect.relation === '茶友' || effect.relation === '同行' || effect.relation === '药友');
      break;
    case 'herb':
      shape(effect, 'kind id count');
      requireValid((effect.id === 'green_spirit_grass' || effect.id === 'corrosive_vine') && uint(effect.count, 3));
      return effect.count;
    case 'pill':
      shape(effect, 'kind id count');
      requireValid(effect.id === 'qi_gathering_pill' && effect.count === 1);
      return 3;
    default: requireValid(false);
  }
  return 0;
}

/** Check every branch, not merely the letter that happens to be visible.
 * Forward references form a bounded DAG. At joins only seeds common to EVERY
 * incoming path can open the next letter, so a legitimate choice can't strand it. */
export function readPack(raw: unknown): TiandaoArcPack {
  const pack = raw as TiandaoArcPack;
  shape(pack, 'format version id title scenes');
  requireValid(pack.format === 'TiandaoArcPack' && pack.version === 1 && tag(pack.id) && !pack.id.startsWith('local-') &&
    prose(pack.title, 18) && list(pack.scenes, 12));
  const incoming = new Map<number, Set<string>>([[0, new Set()]]);
  let total = 0;
  for (const [i, scene] of pack.scenes.entries()) {
    shape(scene, 'id title from body choices', 'when');
    const seeds = incoming.get(i);
    requireValid(seeds && tag(scene.id) && pack.scenes.findIndex(s => s.id === scene.id) === i &&
      prose(scene.title, 18) && prose(scene.from, 10) && prose(scene.body, 300, 6) && list(scene.choices, 3));
    if (Object.hasOwn(scene, 'when')) checkWhen(scene.when!, !i, seeds);
    for (const [j, choice] of scene.choices.entries()) {
      shape(choice, 'id label hint effects', 'next');
      requireValid(tag(choice.id) && scene.choices.findIndex(c => c.id === choice.id || c.label === choice.label) === j &&
        prose(choice.label, 12) && prose(choice.hint, 44) && list(choice.effects, 4, 0));
      const result = new Set(seeds);
      const kinds = new Set<string>();
      for (const effect of choice.effects) {
        requireValid(!kinds.has(effect.kind));
        kinds.add(effect.kind);
        total += checkEffect(effect, result);
        requireValid(total <= 6);
      }
      if (Object.hasOwn(choice, 'next')) {
        const to = pack.scenes.findIndex(s => s.id === choice.next);
        requireValid(to > i);
        const others = incoming.get(to);
        if (others) for (const key of result) if (!others.has(key)) result.delete(key);
        incoming.set(to, result);
      }
    }
  }
  requireValid(new TextEncoder().encode(JSON.stringify(pack)).length <= PACK_BYTES);
  return pack;
}

export function timeFits(scene: TiandaoScene, now: Pick<Decision, 'year' | 'life'>, prev?: Decision) {
  const w = scene.when;
  return now.life >= (w?.life ?? 1) && now.year >= (w?.year ?? 1) && (!prev ||
    (now.life - prev.life >= (w?.afterLives ?? 0) && now.year - prev.year >= (w?.afterYears ?? 0)));
}

/** Derive next node and effects from the selected prefix. No stored flags to drift or replay. */
export function unfold({ pack, path }: Volume, visit?: (scene: TiandaoScene, c: TiandaoChoice, at: Decision) => void) {
  let scene: TiandaoScene | undefined = pack.scenes[0];
  let prev: Decision | undefined;
  for (const at of path) {
    const choice: TiandaoChoice | undefined = scene?.choices.find(c => c.id === at.id);
    requireValid(scene && choice && timeFits(scene, at, prev));
    visit?.(scene, choice, at);
    scene = pack.scenes.find(s => s.id === choice.next);
    prev = at;
  }
  return scene;
}

/** An undeliverable enclosure must not hide older letters. Recheck on reply. */
export function deliveryBlock(s: GameState, choice: TiandaoChoice) {
  for (const e of choice.effects) {
    if (e.kind !== 'herb' && e.kind !== 'pill') continue;
    if (e.kind === 'pill' && (s.realmIndex < 4 ||
      (s.trials.activeId && PRACTICE_TRIAL_MAP[s.trials.activeId]?.rules.forbidPills))) {
      return '此身尚不能收丹。信先搁着。';
    }
    const count = (e.kind === 'herb' ? s.herbs : s.pills)[e.id] ?? 0;
    if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(count + e.count)) {
      return '行囊装不下了，信还在。';
    }
  }
}

export function currentLetter(s: GameState, volume: Volume): TiandaoScene | undefined {
  if (s.pendingDestinyChoices.length) return;
  const scene = unfold(volume);
  if (!scene || !timeFits(scene, { life: s.reincarnationCount + 1, year: worldYear(s) }, volume.path.at(-1))) return;
  const w = scene.when;
  if (s.realmIndex < (w?.realm ?? 0) || s.towerPeakWave < (w?.tower ?? 0) ||
    (w?.student && !s.lives?.students.some(p => p.persona === w.student)) ||
    (w?.victory && !s.lifeDefeatedMasters.includes(w.victory))) return;
  return scene.choices.some(c => !deliveryBlock(s, c)) ? scene : undefined;
}

export function shouldLightTiandao(s: GameState) {
  return s.tiandao?.volumes.some(v => !!currentLetter(s, v)) ?? false;
}

/** Synchronous save boundary. Reject the entire malformed container, never silently
 * drop a past choice and let a previously paid award become collectible again. */
export function readTiandao(raw: unknown, s?: GameState): TiandaoState | undefined {
  if (raw === undefined) return;
  const state = raw as TiandaoState;
  shape(state, 'volumes');
  requireValid(list(state.volumes, VOLUME_LIMIT));
  const ids = new Set<string>();
  for (const volume of state.volumes) {
    shape(volume, 'pack path');
    const pack = readPack(volume.pack);
    requireValid(!ids.has(pack.id) && list(volume.path, pack.scenes.length, 0));
    ids.add(pack.id);
    for (const entry of volume.path) {
      shape(entry, 'life year id');
      requireValid(uint(entry.life) && uint(entry.year) && tag(entry.id));
      if (!s) continue;
      if (entry.life === s.reincarnationCount + 1) {
        requireValid(entry.year >= (s.lives?.start ?? 1) && entry.year <= worldYear(s));
      } else {
        const leaf = s.lives?.history.find(l => l.life === entry.life);
        requireValid(leaf && entry.year >= leaf.start && entry.year <= leaf.end);
      }
    }
    unfold(volume);
  }
  return state;
}
