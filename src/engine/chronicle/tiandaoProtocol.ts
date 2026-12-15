import type { GameState } from '../../types/game';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { actLives } from './lives';
import { studentReady, worldYear } from './livesClock';
import type { Counsel, Persona, Pupil } from './livesTypes';
import {
  currentLetter, deliveryBlock, PACK_BYTES, readPack, readTiandao, unfold, VOLUME_LIMIT,
  type Decision, type TiandaoChoice, type TiandaoScene, type Volume,
} from './tiandaoRead';

export type { TiandaoArcPack, TiandaoState, TiandaoScene, TiandaoChoice, TiandaoEffect } from './tiandaoRead';
export { exportTiandao } from './tiandaoExport';

export interface TiandaoLetter {
  token: string;
  title: string;
  from: string;
  body: string;
  studentId?: string;
  choices: { id: string; label: string; hint: string }[];
}

interface Result { ok: boolean; message: string; patch: Partial<GameState> | null }
const reject = (message: string): Result => ({ ok: false, message, patch: null });
const accept = (message: string, patch: Partial<GameState>): Result => ({ ok: true, message, patch });

/** JSON.parse alone collapses duplicate keys and rounds fractional amounts.
 * Inspect spelling BEFORE accepting the parsed value. Escaped key names are
 * compared decoded, not as source bytes. No eval, URL loading or callbacks. */
export function parseTiandao(text: string) {
  if (typeof text !== 'string' || text.length > PACK_BYTES ||
    new TextEncoder().encode(text).byteLength > PACK_BYTES) throw new Error('卷幅太长。');
  const value: unknown = JSON.parse(text);
  const keys: Set<string>[] = [];
  for (const [part] of text.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}\[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
    if (part === '{' || part === '[') {
      if (keys.length >= 12) throw new Error('卷中复卷，层数太多。');
      keys.push(new Set());
    } else if (part === '}' || part === ']') keys.pop();
    else if (part.endsWith(':')) {
      const key = JSON.parse(part.slice(0, -1)) as string;
      const at = keys.at(-1)!;
      if (at.has(key)) throw new Error('一处落了两笔。');
      at.add(key);
    } else if (!part.startsWith('"') && !/^\d+$/.test(part)) throw new Error('数目不合。');
  }
  return readPack(value);
}

export function installTiandao(s: GameState, text: string): Result {
  try {
    const pack = parseTiandao(text);
    const volumes = s.tiandao?.volumes ?? [];
    if (volumes.some(v => v.pack.id === pack.id)) return reject('这卷已在案头，不必再收。');
    if (volumes.length >= VOLUME_LIMIT) return reject('匣中八卷已满，且读旧篇。');
    const volume = { pack, path: [] };
    return accept(currentLetter(s, volume) ? '卷中有信，可拆来读。' : '已收入匣，待有缘时再读。',
      { tiandao: { volumes: [volume, ...volumes] } });
  } catch {
    // Never reflect untrusted parser output, file paths, or story content in errors.
    return reject('此卷有越分之处，未曾收入。');
  }
}

type Lines = { title: string; body: string; answers: [Counsel, string, string][] };

function discipleStory(p: Pupil, year: number): Lines {
  if (p.persona === 'qingxuan') {
    const art = p.technique && TECHNIQUE_MAP[p.technique];
    const opening = art && p.taught !== undefined && year - p.taught >= 30
      ? '师父，跟您练了三十年' + art.name + '，最盼的竟是丹房开炉那一刻。'
      : p.recipe ? '师父，《' + p.recipe.name + '》我背熟了。闭上眼，却想不出火该有多大。'
      : p.gift ? '师父，裹' + p.gift.name + '的旧布沾了药香。是我又去了丹房。'
      : art ? '师父，练' + art.name + '，末一式慢了半拍。那时丹房正开炉。'
      : '师父，昨儿下山送药，回来时药篓里多了两个热馒头。';
    return {
      title: '值夜',
      body: opening + '\n丹房肯留我一月，明晚偏轮我守阵。\n师兄肯替我。两块木牌并排搁着，还没换。',
      answers: [
        ['free', '去试一月', '把牌换了，回来替他守一夜。'],
        ['stay', '留守阵眼', '明早下了值，我陪你去趟丹房。'],
        ['wait', '我来替你', '把牌送来。夜里风大，给我留壶热茶。'],
      ],
    };
  }
  if (p.persona === 'asheng') return {
    title: '草鞋',
    body: (p.gift ? '师父，' + p.gift.name + '在包袱底下。上头是三双草鞋。' : '师父，鞋我打了三双。') +
      '\n他们御剑，一顿饭就到。我算过，走山路得十一天。\n来时我爹背我上山。回去的路，我想自己走。',
    answers: [
      ['free', '下山去罢', '到家替我问你爹好。'],
      ['stay', '先别远行', '山道新塌了一截，过了雨季再走。'],
      ['wait', '先走一程', '我送你到山脚，往后你自己走。'],
    ],
  };
  return {
    title: '半颗废丹',
    body: (p.recipe ? '师父，我照《' + p.recipe.name + '》起了两炉。' : '师父，昨夜我又守着废丹炉。') +
      '\n掰开焦壳，里头竟有半颗是白的。我没敢给人吃。\n山下郎中明日过岭出诊。我想背他的药箱，顺道问问。',
    answers: [
      ['free', '随郎中去', '路上听他说，一路别忙着试药。'],
      ['stay', '留在丹房', '把炉温记清。那半颗先搁着。'],
      ['wait', '先写方子', '托人请他看过，再试火候。'],
    ],
  };
}

const names: Record<Persona, string> = { qingxuan: '清玄', asheng: '阿生', zhiyao: '芷药' };

/** Trusted student identity comes from the current world, NEVER from JSON.
 * Both sources pass the same whole-pack checks, trigger predicate, projection,
 * action lookup and stale-token checks. Native decisions live on the pupil,
 * so taking a pupil doesn't consume one of the eight guest volumes. */
function pupilVolume(p: Pupil, year: number): Volume {
  const story = discipleStory(p, year);
  const pack = readPack({
    format: 'TiandaoArcPack', version: 1, id: 'counsel-' + p.persona, title: story.title,
    scenes: [{
      id: 'crossing', title: story.title, from: /^[\p{L}·]{1,5}$/u.test(p.name) ? p.name : names[p.persona], body: story.body, when: { student: p.persona },
      choices: story.answers.map(([id, label, hint]) => ({ id, label, hint, effects: [] })),
    }],
  });
  return { pack, path: [] };
}

interface Cue { token: string; volume: Volume; scene: TiandaoScene; pupil?: Pupil }
function* playable(s: GameState, studentId?: string): Generator<Cue> {
  if (studentId === undefined) for (const volume of s.tiandao?.volumes ?? []) {
    const scene = currentLetter(s, volume);
    if (scene) yield { token: ['guest', volume.pack.id, scene.id, s.reincarnationCount].join(':'), volume, scene };
  }
  for (const pupil of s.lives?.students ?? []) {
    if ((studentId !== undefined && studentId !== pupil.id) || !studentReady(s, pupil)) continue;
    const volume = pupilVolume(pupil, worldYear(s));
    const scene = currentLetter(s, volume);
    if (scene) yield { token: 'local:' + pupil.id + ':' + scene.id, volume, scene, pupil };
  }
}

// The author writes the reply; the host names the actual enclosure.
function invitation(s: GameState, c: TiandaoChoice) {
  const contents: string[] = [];
  for (const e of c.effects) {
    if (e.kind === 'herb') contents.push(HERB_MAP[e.id].name + '一两三'[e.count - 1] + '株');
    if (e.kind === 'pill') contents.push(PILL_MAP[e.id].name + '一枚');
  }
  const hint = contents.length ? c.hint + '　随信附' + contents.join('、') + '。' : c.hint;
  return { id: c.id, label: c.label, hint: hint + (deliveryBlock(s, c) ?? '') };
}

export function pendingTiandao(s: GameState, studentId?: string): TiandaoLetter | null {
  for (const { token, scene, pupil } of playable(s, studentId)) return {
    token, title: scene.title, from: pupil ? scene.from : '客札·' + scene.from, body: scene.body, studentId: pupil?.id,
    choices: scene.choices.map(c => invitation(s, c)),
  };
  return null;
}

export function answerTiandao(s: GameState, token: string, choiceId: string): Result {
  const stale = reject('信里的人已另有打算。且看新来的那一封。');
  try {
    readTiandao(s.tiandao, s);
    for (const cue of playable(s)) {
      if (cue.token !== token) continue;
      const choice = cue.scene.choices.find(c => c.id === choiceId);
      if (!choice) return stale;
      if (cue.pupil) {
        const patch = actLives(s, { type: 'choose', id: cue.pupil.id, choice: choice.id as Counsel });
        return patch ? accept('信已送出。', patch) : stale;
      }
      return deliver(s, cue.volume, choice);
    }
  } catch {
    return reject('有一页看不分明，原卷未动。');
  }
  return stale;
}

function deliver(s: GameState, volume: Volume, choice: TiandaoChoice): Result {
  // No change to a shared object, even if a later effect is refused.
  const blocked = deliveryBlock(s, choice);
  if (blocked) return reject(blocked);
  const patch: Partial<GameState> = {};
  for (const effect of choice.effects) {
    if (effect.kind !== 'herb' && effect.kind !== 'pill') continue;
    const slot = effect.kind === 'herb' ? 'herbs' : 'pills';
    const count = s[slot][effect.id] ?? 0;
    patch[slot] = { ...s[slot], [effect.id]: count + effect.count };
  }
  const at = { life: s.reincarnationCount + 1, year: worldYear(s), id: choice.id };
  patch.tiandao = readTiandao({ volumes: s.tiandao!.volumes.map(v => v === volume ? { pack: v.pack, path: [...v.path, at] } : v) });
  return accept('信已收妥。', patch);
}

export function tiandaoShelf(s: GameState) {
  return (s.tiandao?.volumes ?? []).map(v => ({
    id: v.pack.id, title: v.pack.title,
    status: !unfold(v) ? 'finished' as const : currentLetter(s, v) ? 'ready' as const : 'waiting' as const,
  }));
}

export function tiandaoEntries(s: GameState) {
  const entries: { life: number; year: number; title: string; text: string }[] = [];
  for (const v of s.tiandao?.volumes ?? []) unfold(v, (scene, c, { life, year }) => {
    // One entry per chosen scene, even if names/years coincide across volumes.
    const lines = c.effects.flatMap(e => e.kind === 'seed' || e.kind === 'record' ? [e.text] : []);
    const bond = c.effects.find(e => e.kind === 'bond');
    if (bond) lines.push('与' + scene.from + '结为' + bond.relation + '。');
    if (lines.length) entries.push({ life, year, title: '客卷·' + scene.title, text: lines.join('\n') });
  });
  return entries.sort((a, b) => b.year - a.year);
}

export function tiandaoFriends(s: GameState) {
  const friends = new Map<string, { name: string; relation: string; life: number; year: number }>();
  for (const v of s.tiandao?.volumes ?? []) unfold(v, (scene, choice, { life, year }: Decision) => {
    for (const effect of choice.effects) if (effect.kind === 'bond') {
      friends.set(v.pack.id + ':' + scene.from, { name: '客札·' + scene.from, relation: effect.relation, life, year });
    }
  });
  return [...friends.values()];
}
