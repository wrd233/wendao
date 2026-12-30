/**
 * The only authoring/import grammar, shared verbatim by Node 24 and Vite.
 * Keep all imports type-only. A pack is data, never a module or a state diff.
 */
import type { LifeDoctrine } from '../../types/game';
import type { Persona } from './livesTypes';

export const PACK_BYTES = 24 * 1024;
export const REWARD_LIMITS = Object.freeze({ supplies: 6, stones: 60, spirit: 3 });
export const MOODS = ['mist', 'lantern', 'rain', 'snow', 'blade', 'incense'] as const;
export const MERCHANTS = ['herbalist', 'taoist', 'swordsman', 'smith'] as const;
export const FOES = ['横刀客', '白鹭庵主', '鹤衣童子', '北岸钱九'] as const;
export const ORIGINALS = ['night-ferry', 'pine-furnace', 'second-lamp'] as const;
// v2.1 is an additive authoring profile of v2, not a new save version.
// Only stage directions live here. No asset paths, code or choice authority.
export const PORTRAITS = [
  'keeper', 'liu-tingchao', 'lu-qinghe', 'lu-qingsong', 'lantern-keeper', 'ferryman-guest',
  'qingxuan', 'asheng', 'zhiyao', 'traveler', 'xiaoman', 'yunxiu',
] as const;
export const EXPRESSIONS = ['still', 'lowered', 'smile', 'sword', 'lamp'] as const;
export type TiandaoPortrait = typeof PORTRAITS[number];
export type TiandaoExpression = typeof EXPRESSIONS[number];
export interface TiandaoBeat {
  text: string;
  speaker?: string;
  portrait?: TiandaoPortrait;
  side?: 'left' | 'right' | 'center';
  mood?: TiandaoExpression;
  /** Extra rest after this line, in milliseconds. Never blocks manual input. */
  pause?: number;
}
export type TiandaoMood = typeof MOODS[number];
export type TiandaoMerchant = typeof MERCHANTS[number];
export type TiandaoFoe = typeof FOES[number];

export type TiandaoChallenge =
  | { kind: 'challenge'; target: 'tower'; floor: number }
  | { kind: 'challenge'; target: 'arena'; id: 'lu_qingsong' };

export type TiandaoEffect =
  | { kind: 'herb'; id: 'green_spirit_grass' | 'corrosive_vine'; count: number }
  | { kind: 'pill'; id: 'qi_gathering_pill'; count: 1 }
  | { kind: 'seed'; key: string; text: string }
  | { kind: 'bond'; relation: '茶友' | '同行' | '药友' }
  | { kind: 'record' | 'titleNote'; text: string }
  | { kind: 'stones' | 'spirit'; count: number }
  | TiandaoChallenge;

export interface TiandaoWhen {
  life?: number;
  year?: number;
  realm?: number;
  tower?: number;
  afterLives?: number;
  afterYears?: number;
  student?: Persona;
  seed?: string;
  victory?: 'lu_qingsong';
  ghostGrudge?: true | TiandaoFoe;
  ghostInspected?: true;
  gatheringFavor?: { merchant: TiandaoMerchant; min: 1 | 2 };
  hasSignatureRecipe?: true;
  hasHeirloomHerb?: true;
  heirloomYears?: 100 | 1000;
  doctrine?: LifeDoctrine;
}

export interface TiandaoChoice {
  id: string;
  label: string;
  hint: string;
  when?: TiandaoWhen;
  effects: TiandaoEffect[];
  next?: string;
}
export interface TiandaoScene {
  id: string;
  title: string;
  from: string;
  body: string;
  beats?: TiandaoBeat[];
  when?: TiandaoWhen;
  mood?: TiandaoMood;
  choices: TiandaoChoice[];
}
export interface TiandaoArcPack {
  format: 'TiandaoArcPack';
  version: 1 | 2;
  id: string;
  title: string;
  scenes: TiandaoScene[];
}

function check(pass: unknown, path: string, why: string): asserts pass {
  if (!pass) throw new Error(path + '：' + why);
}
function field(path: string, key: string) {
  // A CLI diagnostic must not echo arbitrary payload text, filenames or terminal escapes.
  return path + (/^[a-zA-Z_][a-zA-Z0-9_-]{0,48}$/.test(key) ? '.' + key : '[?]');
}
function shape(value: unknown, path: string, required: string, optional = '') {
  check(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype, path, '须为对象');
  const keys = required ? required.split(' ') : [];
  const all = optional ? keys.concat(optional.split(' ')) : keys;
  for (const k of keys) check(Object.hasOwn(value, k), field(path, k), '缺少此项');
  for (const k of Object.keys(value)) check(all.includes(k), field(path, k), '此项不在许可之列');
}
function uint(n: number, path: string, max: number, min = 1) {
  check(Number.isSafeInteger(n) && n >= min && n <= max, path, '须为整数 ' + min + ' 至 ' + max);
}
function tag(id: string, path: string) {
  check(typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id) &&
    id !== 'constructor' && id !== 'prototype', path, '用小写字母起首，可续小写字母、数字、短横线，最多三十二位');
}
function list(value: unknown[], path: string, max: number, min = 1) {
  check(Array.isArray(value) && value.length >= min && value.length <= max, path, '须有 ' + min + ' 至 ' + max + ' 项');
}

const reserved = /执笔|指针|回执|封存|核账|核帐|账本|帐本|入账|结算|对账|交易流水|资产负债|先验录像|版本号|工程师|程序员|源代码|调试|接口|白名单|测试用例|用户界面|记账|转账|台账|凭证号|流水号|审计|核销|账号|账单|账户|总账|对账单|收支表|数据库|服务器|脚本|协议版本|缓存|报错|提交成功|全局变量|执行器|幂等|落盘|存档|任务队列|任务状态|加载中|任务进度|点击按钮|触发条件|奖励上限|[a-z]*json|https?|localhost|\b(?:api|cli|debug|schema|token|npm|git|url|agent|prompt|callback|console|undefined|localhost|sql|payload|typescript|javascript|html|sdk|uuid|dag|frontend|backend)\b/iu;
const link = /(?:[a-z][a-z0-9+.-]*:\/{1,}|\/\/|\\\\|(?:javascript|vbscript|mailto|data|file|blob|tel|ftp):|www\.|[a-z0-9-]+\.[a-z]{2,}\b|\d{1,3}(?:\.\d{1,3}){3})/iu;
function prose(v2: boolean, value: string, path: string, max: number, lines = 1) {
  check(typeof value === 'string' && value.length <= max && !!value && value.trim() === value &&
    value.split('\n').length <= lines, path, '文字须非空、首尾无空白，最多 ' + max + ' 字、' + lines + ' 行');
  if (!v2) {
    check(!/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>]|:\/\//u.test(value.replaceAll('\n', '')), path, '卷文不合');
    return;
  }
  const normalized = value.normalize('NFKC').replaceAll('\n', '');
  check(!/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>�]/u.test(normalized), path, '不可含标签、隐形控制符或坏字');
  const joined = normalized.replace(/\s/g, '');
  check(!link.test(joined), path, '不可夹带地址或外链');
  check(!reserved.test(normalized) && !reserved.test(joined), path, '请将行话改作卷中人的话');
}

// Extra diction checks only for the added lines. Never invalidate a v2
// manuscript that was legal before it could contain stage directions.
const stageJargon = /代码|前端|后端|状态机|命令行|参数|回滚|回调|渲染|序列化|持久化|埋点|哈希|分包|帧率|键值|核算|应收款|应付款|财务|流水账|发票|凭证编号|\b(?:css|vite|node|canvas|react|dom|fps|javascript|tsconfig|utf-?8|commit|sha|webp)\b/iu;
function line(value: string, path: string, max: number) {
  prose(true, value, path, max);
  const normalized = value.normalize('NFKC');
  check(!stageJargon.test(normalized) && !stageJargon.test(normalized.replace(/\s/g, '')), path, '请用戏中人的口吻');
}

export function checkTiandaoBeats(input: unknown, path = '$.beats'): asserts input is TiandaoBeat[] {
  const beats = input as TiandaoBeat[];
  list(beats, path, 12);
  for (const [i, beat] of beats.entries()) {
    const p = path + '[' + i + ']';
    shape(beat, p, 'text', 'speaker portrait side mood pause');
    line(beat.text, p + '.text', 72);
    if (Object.hasOwn(beat, 'speaker')) line(beat.speaker!, p + '.speaker', 10);
    if (Object.hasOwn(beat, 'portrait')) {
      check(PORTRAITS.includes(beat.portrait!), p + '.portrait', '无此画中人');
      check(Object.hasOwn(beat, 'speaker'), p + '.speaker', '请为画中人署名');
    }
    if (Object.hasOwn(beat, 'side')) {
      check(beat.portrait && ['left', 'right', 'center'].includes(beat.side!), p + '.side', '请为画中人选左、右或居中');
    }
    if (Object.hasOwn(beat, 'mood')) {
      check(beat.portrait && EXPRESSIONS.includes(beat.mood!), p + '.mood', '无此神态或未选画中人');
    }
    if (Object.hasOwn(beat, 'pause')) uint(beat.pause!, p + '.pause', 3000, 0);
  }
}

const bounds = { life: 9999, year: 999999, realm: 11, tower: 1000, afterLives: 99, afterYears: 9999 };
function checkWhen(w: TiandaoWhen, path: string, first: boolean, seeds: Set<string>, v2: boolean) {
  shape(w, path, '', 'life year realm tower afterLives afterYears student seed victory' +
    (v2 ? ' ghostGrudge ghostInspected gatheringFavor hasSignatureRecipe hasHeirloomHerb heirloomYears doctrine' : ''));
  check(Object.keys(w).length, path, '无门槛时请省去此项');
  for (const k of Object.keys(w) as (keyof TiandaoWhen)[]) {
    const p = field(path, k);
    switch (k) {
      case 'student': check(['qingxuan', 'asheng', 'zhiyao'].includes(w[k]!), p, '无此亲传'); break;
      case 'victory': check(w[k] === 'lu_qingsong', p, '无此论道之人'); break;
      case 'seed': check(seeds.has(w[k]!), p, '并非每一条来路都曾埋下此笔'); break;
      case 'ghostGrudge': check(w[k] === true || FOES.includes(w[k]!), p, '须为真或鬼市竞客的本名'); break;
      case 'gatheringFavor': {
        const f = w[k]!;
        shape(f, p, 'merchant min');
        check(MERCHANTS.includes(f.merchant), p + '.merchant', '无此雅集客商');
        uint(f.min, p + '.min', 2);
        break;
      }
      case 'ghostInspected': case 'hasSignatureRecipe': case 'hasHeirloomHerb':
        check(w[k] === true, p, '只接受真值 true'); break;
      case 'heirloomYears': check(w[k] === 100 || w[k] === 1000, p, '只可等百年或千年年轮'); break;
      case 'doctrine':
        check(['free', 'polymath', 'sword', 'alchemy', 'formation', 'body', 'star', 'sect', 'merchant'].includes(w[k]!), p, '无此主修'); break;
      default:
        check(!first || (k !== 'afterLives' && k !== 'afterYears'), p, '开篇并无上一幕');
        uint(w[k]!, p, bounds[k], k === 'realm' ? 0 : 1);
    }
  }
}

function checkEffect(e: TiandaoEffect, path: string, seeds: Set<string>, v2: boolean, forward: boolean) {
  check(e && typeof e === 'object', path, '须为一项后果');
  const kind = path + '.kind';
  switch (e.kind) {
    case 'seed':
      shape(e, path, 'kind key text');
      tag(e.key, path + '.key');
      check(!seeds.has(e.key), path + '.key', '同一路不可重埋同名伏笔');
      seeds.add(e.key);
      prose(v2, e.text, path + '.text', 100);
      break;
    case 'record': case 'titleNote':
      check(e.kind === 'record' || v2, kind, '旧卷不可题号');
      shape(e, path, 'kind text');
      prose(v2, e.text, path + '.text', e.kind === 'record' ? 100 : 40);
      break;
    case 'bond':
      shape(e, path, 'kind relation');
      check(['茶友', '同行', '药友'].includes(e.relation), path + '.relation', '无此交情');
      break;
    case 'herb': case 'pill':
      shape(e, path, 'kind id count');
      check(e.kind === 'herb' ? e.id === 'green_spirit_grass' || e.id === 'corrosive_vine' : e.id === 'qi_gathering_pill',
        path + '.id', '不可赠此物');
      uint(e.count, path + '.count', e.kind === 'herb' ? 3 : 1);
      break;
    case 'stones': case 'spirit':
      check(v2, kind, '旧卷不可赠此物');
      shape(e, path, 'kind count');
      uint(e.count, path + '.count', REWARD_LIMITS[e.kind]);
      break;
    case 'challenge':
      check(v2 && forward, kind, '试剑须有后幕，且仅限新卷');
      if (e.target === 'tower') {
        shape(e, path, 'kind target floor');
        uint(e.floor, path + '.floor', 1000, 5);
        check(e.floor % 5 === 0, path + '.floor', '只可约战五层一遇的妖王');
      } else {
        check(e.target === 'arena', path + '.target', '只可约战锁妖塔或论道台');
        shape(e, path, 'kind target id');
        check(e.id === 'lu_qingsong', path + '.id', '只可约战陆青松');
      }
      break;
    default: check(false, kind, '不准写入此类后果');
  }
}

type Purse = Record<keyof typeof REWARD_LIMITS, number>;
const empty = (): Purse => ({ supplies: 0, stones: 0, spirit: 0 });
function reward(e: TiandaoEffect, purse: Purse, path: string) {
  const key = e.kind === 'herb' || e.kind === 'pill' ? 'supplies' : e.kind;
  if ('count' in e && (key === 'supplies' || key === 'stones' || key === 'spirit')) {
    purse[key] += e.kind === 'pill' ? 3 : e.count;
    check(purse[key] <= REWARD_LIMITS[key], path + '.count', '全卷合计超过 ' + key + ' 上限 ' + REWARD_LIMITS[key]);
  }
}
/** Count terminal paths exactly without expanding 3^12 leaves. At joins,
 * track the intersection of guaranteed seeds and the union of possible ones. */
export function auditTiandao(input: unknown) {
  const pack = input as TiandaoArcPack;
  shape(pack, '$', 'format version id title scenes');
  check(pack.format === 'TiandaoArcPack', '$.format', '不是 TiandaoArcPack');
  check(pack.version === 1 || pack.version === 2, '$.version', '仅接受 1 或 2');
  const v2 = pack.version === 2;
  tag(pack.id, '$.id');
  check(!pack.id.startsWith('local-'), '$.id', '本地亲传专用');
  prose(v2, pack.title, '$.title', 18);
  list(pack.scenes, '$.scenes', 12);
  const ids = new Map<string, number>();
  for (const [i, scene] of pack.scenes.entries()) {
    const p = '$.scenes[' + i + ']';
    shape(scene, p, 'id title from body choices', v2 ? 'when mood beats' : 'when');
    tag(scene.id, p + '.id');
    check(!ids.has(scene.id), p + '.id', '幕名重复');
    ids.set(scene.id, i);
  }
  const total = empty();
  const maximum = empty();
  let paths = 0;
  const start = () => ({ common: new Set<string>(), any: new Set<string>(), purse: empty(), count: 1 });
  const incoming = new Map([[0, start()]]);
  for (const [i, scene] of pack.scenes.entries()) {
    const p = '$.scenes[' + i + ']';
    const at = incoming.get(i);
    check(at, p, '从开篇走不到此幕');
    prose(v2, scene.title, p + '.title', 18);
    prose(v2, scene.from, p + '.from', 10);
    prose(v2, scene.body, p + '.body', 300, 6);
    if (Object.hasOwn(scene, 'beats')) checkTiandaoBeats(scene.beats, p + '.beats');
    if (Object.hasOwn(scene, 'mood')) check(MOODS.includes(scene.mood!), p + '.mood', '无此氛围');
    if (Object.hasOwn(scene, 'when')) checkWhen(scene.when!, p + '.when', i === 0, at.common, v2);
    list(scene.choices, p + '.choices', 3);
    for (const [j, c] of scene.choices.entries()) {
      const q = p + '.choices[' + j + ']';
      shape(c, q, 'id label hint effects', v2 ? 'next when' : 'next');
      tag(c.id, q + '.id');
      prose(v2, c.label, q + '.label', 12);
      prose(v2, c.hint, q + '.hint', 44);
      check(scene.choices.findIndex(x => x.id === c.id) === j, q + '.id', '答语代号重复');
      check(scene.choices.findIndex(x => x.label === c.label) === j, q + '.label', '答语重名');
      if (Object.hasOwn(c, 'when')) {
        checkWhen(c.when!, q + '.when', i === 0, at.common, v2);
        check(!scene.when?.doctrine || !c.when?.doctrine || c.when.doctrine === scene.when.doctrine,
          q + '.when.doctrine', '与本幕主修矛盾');
      }
      const forward = Object.hasOwn(c, 'next');
      const to = forward ? ids.get(c.next!) : undefined;
      check(!forward || (to !== undefined && to > i), q + '.next', '只能指向其后的实有一幕');
      list(c.effects, q + '.effects', 4, 0);
      const common = new Set(at.common);
      const any = new Set(at.any);
      const purse = { ...at.purse };
      const kinds = new Set<string>();
      for (const [k, e] of c.effects.entries()) {
        const r = q + '.effects[' + k + ']';
        checkEffect(e, r, v2 ? any : common, v2, forward);
        if (e.kind === 'seed') common.add(e.key);
        check(!kinds.has(e.kind), r + '.kind', '同一答语不可重复同类后果');
        kinds.add(e.kind);
        reward(e, total, r);
        reward(e, purse, r);
      }
      const joint = to === undefined ? undefined : incoming.get(to);
      const high = to === undefined ? maximum : joint?.purse ?? purse;
      for (const key of Object.keys(high) as (keyof Purse)[]) high[key] = Math.max(high[key], purse[key]);
      if (to === undefined) paths += at.count;
      else if (!joint) incoming.set(to, { common, any, count: at.count, purse });
      else {
        for (const key of joint.common) if (!common.has(key)) joint.common.delete(key);
        for (const key of any) joint.any.add(key);
        joint.count += at.count;
      }
    }
    check(scene.choices.some(c => !c.when && !c.effects.some(e => e.kind === 'challenge')), p + '.choices',
      '至少留一条不另设门槛、也无需赴约的答语');
  }
  check(new TextEncoder().encode(JSON.stringify(pack)).byteLength <= PACK_BYTES, '$', '全卷不可超过 24 KiB');
  return { total, maximum, paths };
}

export function readPack(raw: unknown) {
  auditTiandao(raw);
  return raw as TiandaoArcPack;
}

/** JSON.parse checks syntax, but loses duplicate keys and rounds decimal
 * spellings. Walk the valid source once, preserving positions and decoded keys. */
export function parseTiandao(text: string): TiandaoArcPack {
  check(typeof text === 'string' && text.length <= PACK_BYTES &&
    new TextEncoder().encode(text).byteLength <= PACK_BYTES, '$', '原文不可超过 24 KiB');
  text = text.replace(/^\uFEFF/, '');
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch (error) {
    const pos = /(?:position|column) (\d+)/.exec(String(error));
    throw new Error('$：卷文语法不合' + (pos ? '，位置 ' + pos[1] : ''));
  }
  const stack: { path: string; keys?: Set<string>; next: number; key: string }[] = [];
  for (const [token] of text.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}\[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g)) {
    const at = stack.at(-1);
    if (token === '}' || token === ']') {
      stack.pop();
    } else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1)) as string;
      check(at?.keys && !at.keys.has(key), field(at?.path ?? '$', key), '同名项重复');
      at.key = key;
      at.keys.add(key);
    } else {
      const path = !at ? '$' : at.keys ? field(at.path, at.key) : at.path + '[' + at.next++ + ']';
      if (token === '{' || token === '[') {
        check(stack.length < 12, path, '嵌套过深');
        stack.push({ path, next: 0, key: '', keys: token === '{' ? new Set() : undefined });
      } else if (/^[-\d]/.test(token)) {
        check(/^\d+$/.test(token), path, '数字须用非负十进制整数写出');
      }
    }
  }
  return readPack(input);
}
