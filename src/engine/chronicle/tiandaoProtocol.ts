import type { GameState } from '../../types/game';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { actLives } from './lives';
import { studentReady, worldYear } from './livesClock';
import type { Counsel, Persona, Pupil } from './livesTypes';
import { REALMS } from '../../data/realms';
import {
  ARCHIVE_LIMIT, VOLUME_LIMIT, challengeOf, deliveryBlock,
  readTiandao, unfold, type Decision, type Volume,
} from './tiandaoRead';
import { currentLetter, gate, letterState, mark } from './tiandaoLens';
import {
  parseTiandao, readPack, type TiandaoArcPack, type TiandaoChallenge, type TiandaoChoice,
  type TiandaoBeat, type TiandaoMood, type TiandaoScene, type TiandaoWhen,
} from './tiandaoSchema';
import { sceneBeats, splitTiandaoBeats } from './tiandaoBeats';
import { folded, originalId, readable, verified } from './tiandaoGuard';

export type * from './tiandaoSchema';
export type { TiandaoState } from './tiandaoRead';
export { exportTiandao, herbGate } from './tiandaoExport';
export { parseTiandao } from './tiandaoSchema';

export interface TiandaoLetter {
  token: string;
  title: string;
  from: string;
  body: string;
  beats: TiandaoBeat[];
  studentId?: string;
  volumeId?: string;
  volumeTitle?: string;
  mood?: TiandaoMood;
  ordinal: number;
  choices: { id: string; label: string; hint: string; spoken?: string; attached?: string; blocked?: string }[];
}
interface Result { ok: boolean; message: string; patch: Partial<GameState> | null }
const reject = (message: string): Result => ({ ok: false, message, patch: null });
const accept = (message: string, patch: Partial<GameState>): Result => ({ ok: true, message, patch });

type Preview = { ok: true; message: string; pack: TiandaoArcPack } | { ok: false; message: string };
const bad = '此卷有些地方不合。旧卷未动，请来稿人再校一遍。';

/** A preview holds no capability: install re-parses the source against the
 * current shelf. Discard it to cancel, without touching the world or clock. */
export function previewTiandao(s: GameState, text: string, builtin = false): Preview {
  try {
    const pack = parseTiandao(text);
    const volumes = verified(s);
    if (volumes.some(v => v.pack.id === pack.id)) return { ok: false, message: '这卷已在案头，不必再收。' };
    if (builtin ? pack.version !== 2 || !originalId(pack.id) : pack.version === 2 && originalId(pack.id)) {
      return { ok: false, message: '此名已留给山中旧事，请另取卷名。' };
    }
    if (!builtin) {
      const guest = volumes.filter(v => !v.builtin);
      if (guest.length >= ARCHIVE_LIMIT) return { ok: false, message: '新篇旧卷已满三十二卷，暂难再收。' };
      if (guest.filter(v => unfold(v)).length >= VOLUME_LIMIT) {
        return { ok: false, message: '尚有八卷未读完，读罢一卷再来吧。' };
      }
    }
    const ready = currentLetter(s, { pack, path: [] });
    return { ok: true, pack, message: ready ? '卷中有信，可拆来读。' : '已收入匣，待有缘时再读。' };
  } catch {
    return { ok: false, message: bad };
  }
}
function install(s: GameState, text: string, builtin: boolean): Result {
  const seen = previewTiandao(s, text, builtin);
  if (!seen.ok) return reject(seen.message);
  const volume = folded({ pack: seen.pack, path: [], ...(builtin && { builtin: true }) });
  return accept(seen.message, { tiandao: { volumes: [volume, ...s.tiandao?.volumes ?? []] } });
}
export const installTiandao = (s: GameState, text: string) => install(s, text, false);
// The UI calls this only with the three bundled, reviewed strings, never a file.
export const installOriginal = (s: GameState, text: string) => install(s, text, true);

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
function* playable(s: GameState, studentId?: string, volumeId?: string, writing = false): Generator<Cue> {
  if (studentId === undefined) for (const volume of writing ? verified(s) : readable(s)) {
    if (volumeId !== undefined && volume.pack.id !== volumeId) continue;
    const scene = currentLetter(s, volume);
    if (!scene) continue;
    const parts = ['guest', volume.pack.id, scene.id, s.reincarnationCount];
    if (volume.pack.version === 2) {
      // If the record changes while the invitation is on screen, show the
      // new terms first. Never silently raise the stakes of a challenge.
      parts.push(volume.seal!, ...scene.choices.map(c => {
        const target = challengeOf(c);
        return target ? mark(s, target) : '';
      }));
    }
    yield { token: parts.join(':'), volume, scene };
  }
  if (volumeId !== undefined) return;
  for (const pupil of s.lives?.students ?? []) {
    if ((studentId !== undefined && studentId !== pupil.id) || !studentReady(s, pupil)) continue;
    const volume = pupilVolume(pupil, worldYear(s));
    const scene = currentLetter(s, volume);
    if (scene) yield { token: 'local:' + pupil.id + ':' + scene.id, volume, scene, pupil };
  }
}

const host = { herbalist: '陆青禾', smith: '铁九', swordsman: '沈照雪', taoist: '云岫' };
const paths = {
  formation: '阵道', merchant: '商道', polymath: '通才', free: '随心',
  sword: '剑道', alchemy: '丹道', body: '脉道', star: '星道', sect: '宗道',
};
function challengeLine(s: GameState, e: TiandaoChallenge, at?: Decision) {
  const prior = at ? at.prior! : mark(s, e);
  const same = !at || at.life === s.reincarnationCount + 1;
  if (e.target === 'tower') {
    const king = '锁妖塔第' + e.floor + '层妖王';
    if (same && prior === 1) return '此战方过。来世亲手再破' + king + '。';
    return '亲手斩过' + king + (prior < 0 ? '。' : '，便来拆信。');
  }
  if (same && prior >= 4) return '今生四约已尽。来世再胜陆青松。';
  if (same && prior >= 0) return '去论道台，立下至少' + '一二三四'[prior] + '重约，再胜陆青松。';
  return '去论道台，胜过陆青松。';
}
function explain(s: GameState, code?: string, w?: TiandaoWhen, prev?: Decision) {
  switch (code) {
    case 'destiny': return '定下今生天命，再拆此信。';
    case 'time': {
      const life = Math.max(w?.life ?? 1, (prev?.life ?? 1) + (w?.afterLives ?? 0));
      const year = Math.max(w?.year ?? 1, (prev?.year ?? 1) + (w?.afterYears ?? 0));
      if (life > s.reincarnationCount + 1) return life === s.reincarnationCount + 2 ? '待来世再会。' : '待到第' + life + '世。';
      return '待天地' + year + '年。';
    }
    case 'realm': return '待入' + REALMS[w!.realm!].name + '。';
    case 'tower': return '登到锁妖塔第' + w!.tower + '层。';
    case 'student': return '待' + names[w!.student!] + '拜入门下。';
    case 'victory': return '今生须在论道台胜过陆青松。';
    case 'doctrine': return '待主修' + paths[w!.doctrine!] + '。';
    case 'grudge': return '待在夜渡鬼市与' + (w!.ghostGrudge === true ? '人' : w!.ghostGrudge) + '结下梁子。';
    case 'inspect': return '去夜渡鬼市辨一回宝。';
    case 'favor': return '待得雅集' + host[w!.gatheringFavor!.merchant] + (w!.gatheringFavor!.min === 2 ? '邀看私藏。' : '青眼。');
    case 'recipe': return '待在丹房为一味丹方题名。';
    case 'herb': return '待洞府留养一株' + (w!.heirloomYears === 1000 ? '千年' : w!.heirloomYears ? '百年' : '') + '灵草。';
    case 'pill': return '此身尚不能收丹。信先搁着。';
    case 'size': return '行囊装不下了，信还在。';
  }
}

// The author writes the reply; the host names the actual enclosure and terms.
function invitation(s: GameState, c: TiandaoChoice, volume: Volume) {
  const contents: string[] = [];
  for (const e of c.effects) {
    if (e.kind === 'herb') contents.push(HERB_MAP[e.id].name + '一两三'[e.count - 1] + '株');
    if (e.kind === 'pill') contents.push(PILL_MAP[e.id].name + '一枚');
    if (e.kind === 'stones') contents.push('灵石' + e.count + '枚');
    if (e.kind === 'spirit') contents.push('神识' + e.count + '点');
  }
  const prev = volume.path.at(-1);
  const blocked = explain(s, gate(s, c, prev) ?? deliveryBlock(s, c), c.when, prev);
  const duel = challengeOf(c);
  const attached = [contents.length ? '随信附' + contents.join('、') + '。' : '',
    duel ? challengeLine(s, duel) : ''].filter(Boolean).join('　');
  const hint = c.hint + (attached ? '　' + attached : '');
  return volume.pack.version === 1
    ? { id: c.id, label: c.label, hint: hint + (blocked ?? '') }
    : { id: c.id, label: c.label, hint, spoken: c.hint, attached: attached || undefined, blocked };
}

export function pendingTiandao(s: GameState, studentId?: string, volumeId?: string): TiandaoLetter | null {
  for (const { token, scene, pupil, volume } of playable(s, studentId, volumeId)) return {
    token, title: scene.title, from: pupil ? scene.from : (volume.builtin ? '' : '客札·') + scene.from,
    beats: pupil ? splitTiandaoBeats(scene.body, scene.from, pupil.persona) : sceneBeats(scene),
    body: scene.body, studentId: pupil?.id, mood: scene.mood, ordinal: volume.path.length + 1,
    ...(pupil ? {} : { volumeId: volume.pack.id, volumeTitle: volume.pack.title }),
    choices: scene.choices.map(c => invitation(s, c, volume)),
  };
  return null;
}

export function answerTiandao(s: GameState, token: string, choiceId: string): Result {
  const stale = reject('信里的人已另有打算。且看新来的那一封。');
  try {
    for (const cue of playable(s, undefined, undefined, true)) {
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
  // A refusal invalidates the whole selection, including any earlier enclosures.
  const prev = volume.path.at(-1);
  const blocked = explain(s, gate(s, choice, prev) ?? deliveryBlock(s, choice), choice.when, prev);
  if (blocked) return reject(blocked);
  const patch: Partial<GameState> = {};
  const at: Decision = { life: s.reincarnationCount + 1, year: worldYear(s), id: choice.id };
  for (const effect of choice.effects) {
    if (effect.kind === 'stones') patch.spiritStones = s.spiritStones + effect.count;
    if (effect.kind === 'spirit') patch.spirit = s.spirit + effect.count;
    if (effect.kind === 'challenge') at.prior = mark(s, effect);
    if (effect.kind !== 'herb' && effect.kind !== 'pill') continue;
    const slot = effect.kind === 'herb' ? 'herbs' : 'pills';
    patch[slot] = { ...s[slot], [effect.id]: (s[slot][effect.id] ?? 0) + effect.count };
  }
  const next = folded({ ...volume, path: [...volume.path, at] });
  patch.tiandao = readTiandao({ volumes: s.tiandao!.volumes.map(v => v === volume ? next : v) }, s);
  return accept('信已收妥。', patch);
}

function memory(scene: TiandaoScene, c: TiandaoChoice) {
  const lines = c.effects.flatMap(e => e.kind === 'seed' || e.kind === 'record' || e.kind === 'titleNote' ? [e.text] : []);
  const bond = c.effects.find(e => e.kind === 'bond');
  if (bond) lines.push('与' + scene.from + '结为' + bond.relation + '。');
  return lines.join('\n');
}
interface Moment {
  title: string; label: string; life: number; year: number; mood?: TiandaoMood; text?: string;
}

export function tiandaoShelf(s: GameState) {
  return readable(s).map(v => {
    const history: Moment[] = [];
    unfold(v, (scene, c, { life, year }) => history.push({
      title: scene.title, label: c.label, life, year, mood: scene.mood, text: memory(scene, c) || undefined,
    }));
    const { scene, waiting, duel, prev } = letterState(s, v);
    let reason = explain(s, waiting, scene?.when, prev);
    if (waiting === 'duel' && duel) reason = challengeLine(s, duel, prev);
    if (waiting === 'full' && scene) {
      const choice = scene.choices.find(c => !c.when)!;
      reason = explain(s, deliveryBlock(s, choice));
    }
    return {
      id: v.pack.id, title: v.pack.title, builtin: !!v.builtin, history, total: v.pack.scenes.length,
      mood: scene?.mood ?? history.at(-1)?.mood, next: scene?.title, reason, waiting,
      status: !scene ? 'finished' as const : waiting ? 'waiting' as const : 'ready' as const,
    };
  });
}

export function tiandaoEntries(s: GameState) {
  const entries: { life: number; year: number; title: string; text: string }[] = [];
  for (const v of readable(s)) unfold(v, (scene, c, { life, year }) => {
    const text = memory(scene, c);
    if (text) entries.push({ life, year, title: (v.builtin ? v.pack.title : '客卷') + '·' + scene.title, text });
  });
  return entries.sort((a, b) => b.year - a.year);
}

export function tiandaoFriends(s: GameState) {
  const friends = new Map<string, { name: string; relation: string; life: number; year: number }>();
  for (const v of readable(s)) unfold(v, (scene, choice, { life, year }: Decision) => {
    for (const effect of choice.effects) if (effect.kind === 'bond') {
      friends.set(v.pack.id + ':' + scene.from, { name: (v.builtin ? '' : '客札·') + scene.from, relation: effect.relation, life, year });
    }
  });
  return [...friends.values()];
}
