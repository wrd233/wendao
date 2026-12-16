// Shared by the inner landscape and the chronicle. Neither needs to load the
// trial engine, the theatre, or player-supplied prose to open this page.
import { TRIALS, type TrialId, type TrialMove, type TrialRoute } from '../../data/meridianDao/titles'
import { SAVE_KEY } from '../../saveKey'
import type { GameState } from '../../types/game'
import { worldYear } from '../chronicle/livesClock'

export const meridianKey = 'wendao:meridian-book:v1'
export type MeridianHeart = '守神' | '炼体' | '生息'
export type MeridianAct = 1 | 2 | 3
export type MeridianChoice = 'lend' | 'half' | 'guard' | 'force' | 'stone' | 'breath'
type Acts<T> = Partial<Record<MeridianAct, T>>
interface DateLine {
  life: number
  start: number
  year: number
}
interface Owner {
  life: number
  start: number
  era: number
  seed: number
  replaced: number
}
interface Attempt { id: TrialId; history: TrialMove[] }
interface Witness extends Attempt, DateLine {
  route: TrialRoute
  days: number
  rerouteDay: number
}

export interface MeridianPage {
  version: 1
  owner: Owner
  revision: number
  proofs: Witness[]
  active: Attempt | null
  name: string
  named: DateLine | null
  heart: MeridianHeart
  choices: Acts<MeridianChoice>
  actNames: Acts<string>
  actDates: Acts<DateLine>
}

const thought: Record<MeridianHeart, string> = {
  守神: '身静如潭，分一缕清气，守眉间一点明。',
  炼体: '气入四肢，借风雷之重，长一身筋骨。',
  生息: '引泉入脉，旧痕自合，去而复来。',
}
export const heartDescription = (heart: MeridianHeart) => thought[heart]
export function availableHearts(book: { proofs: readonly unknown[] }): MeridianHeart[] {
  const n = book.proofs.length
  return n >= 4 ? ['守神', '炼体', '生息'] : n >= 2 ? ['守神', '炼体'] : n ? ['守神'] : []
}

const acts: MeridianAct[] = [1, 2, 3]
const opening = (act: MeridianAct) => 2 * act - 1
export function availableActs(book: { proofs: readonly unknown[] }) {
  return acts.filter(act => book.proofs.length >= opening(act))
}
type RecordView = { proofs: readonly { route: TrialRoute }[]; choices: Acts<MeridianChoice> }
function options(act: MeridianAct, route?: TrialRoute): MeridianChoice[] {
  if (act === 1) return ['lend', 'half']
  if (act === 2) return route === 'guard' || route === 'force' ? [route] : []
  return act === 3 ? ['stone', 'breath'] : []
}
export function validChoices(book: RecordView, act: MeridianAct): MeridianChoice[] {
  if (!availableActs(book).includes(act)) return []
  const taken = book.choices[act]
  return taken ? [taken] : options(act, book.proofs[2]?.route)
}

// In this narrow alphabet only the Han parts of the theatre's `reserved` and
// `stageJargon` can match. Keep this page reader independent of the theatre's
// full authoring/import validator. Additional terms also exclude secrets and
// mixed orthographies of common technical vocabulary from the public title.
const blockedName = /执笔|指针|回执|封存|核账|核帐|账本|帐本|入账|结算|对账|交易流水|资产负债|先验录像|版本号|工程师|程序员|源代码|调试|接口|白名单|测试用例|用户界面|记账|转账|台账|凭证号|流水号|审计|核销|账号|账单|账户|总账|对账单|收支表|数据库|服务器|脚本|协议版本|缓存|报错|提交成功|全局变量|执行器|幂等|落盘|存档|任务队列|任务状态|加载中|任务进度|点击按钮|触发条件|奖励上限|代码|前端|后端|状态机|命令行|参数|回滚|回调|渲染|序列化|持久化|埋点|哈希|分包|帧率|键值|核算|应收款|应付款|财务|流水账|发票|凭证编号|系统|数据|數據|后台|密钥|密码|网址|程序|模块|代币|充值|到账|帳本|賬本|調試|代碼/
export function validMeridianName(name: unknown): name is string {
  return typeof name === 'string' && /^\p{Unified_Ideograph}{2,8}$/u.test(name) &&
    name === name.normalize('NFKC') && !blockedName.test(name)
}

// Corruption detector and local import fence, not a signature or anti-cheat.
function stamp(value: string) {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619)
  return h >>> 0
}

export function meridianDate(s: GameState): DateLine {
  return { life: s.reincarnationCount + 1, start: s.lives?.start ?? 1, year: worldYear(s) }
}

function identity(s: GameState): Owner {
  const { life, start } = meridianDate(s)
  return {
    life, start, era: s.ascensionCount, seed: s.idleClock?.seed ?? s.lastSavedAt >>> 0,
    replaced: stamp(localStorage.getItem(SAVE_KEY + ':beforeReplace') ?? ''),
  }
}

// On first opening the clock is absent until one tick has run. Its seed is
// then exactly the low word of the launch save's lastSavedAt. Do not require
// the current year's elapsed progress to have reached the 15 s autosave yet.
export function ownsMeridianPage(owner: Owner, raw: string | null) {
  if (!raw) return false
  const s: unknown = JSON.parse(raw)
  if (!row(s) || !nat(s.reincarnationCount) || !nat(s.ascensionCount) || !nat(s.lastSavedAt) ||
      (s.lives !== undefined && !row(s.lives)) || (s.idleClock !== undefined && !row(s.idleClock))) return false
  return owner.life === s.reincarnationCount + 1 && owner.era === s.ascensionCount &&
    owner.start === (s.lives?.start ?? 1) && owner.seed === (s.idleClock?.seed ?? s.lastSavedAt >>> 0)
}

function blank(owner: Owner): MeridianPage {
  return {
    version: 1, owner, revision: 0, proofs: [], active: null, name: '', named: null,
    heart: '守神', choices: {}, actNames: {}, actDates: {},
  }
}

const row = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
function fields(v: Record<string, unknown>, keys: string) {
  const expected = keys.split(' ')
  return Object.keys(v).length === expected.length && expected.every(k => Object.hasOwn(v, k))
}
const nat = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max
function isOwner(v: unknown): v is Owner {
  return row(v) && fields(v, 'life start era seed replaced') && nat(v.life, 1) && nat(v.start, 1) &&
    nat(v.era) && nat(v.seed, 0, 0xffffffff) && nat(v.replaced, 0, 0xffffffff)
}
function isMove(v: unknown, id: number): v is TrialMove {
  return row(v) && fields(v, 'gate verb') && (v.gate !== 'student' || id === 4) &&
    ['main', 'mind', 'body', 'break', 'student'].some(gate => v.gate === gate) &&
    ['rest', 'borrow', 'seal', 'rush'].some(verb => v.verb === verb)
}
function isAttempt(v: unknown, last: number): v is Attempt {
  if (!row(v) || !nat(v.id, 1, Math.min(TRIALS.length, last + 1))) return false
  const id = v.id
  return Array.isArray(v.history) && v.history.length <= TRIALS[id - 1].days && v.history.every(move => isMove(move, id))
}

function dated(v: unknown, s: GameState, firstYear: number, witness = false): v is DateLine {
  if (!row(v) || !fields(v, witness ? 'life start year id route days rerouteDay history' : 'life start year') ||
      !nat(v.life, 1, s.reincarnationCount + 1) || !nat(v.start, 1)) return false
  const { life, start, year } = meridianDate(s)
  const leaf = v.life === life ? { start, end: year } : s.lives?.history.find(h => h.life === v.life)
  return !!leaf && leaf.start === v.start && nat(v.year, Math.max(firstYear, leaf.start), leaf.end)
}

// Bound both the chapter and the evidence before using them in a book or a
// draft. The trial layer additionally replays every move before each action.
function isPage(p: Record<string, unknown>, s: GameState): p is Record<string, unknown> & MeridianPage {
  const { proofs, choices, actNames, actDates } = p
  if (!fields(p, 'version owner revision proofs active name named heart choices actNames actDates') ||
      p.version !== 1 || !isOwner(p.owner) || !nat(p.revision, 1) ||
      !Array.isArray(proofs) || proofs.length > TRIALS.length ||
      (p.active !== null && (!row(p.active) || !fields(p.active, 'id history') || !isAttempt(p.active, proofs.length))) ||
      !row(choices) || !row(actNames) || !row(actDates)) return false
  let year = 1
  for (const [i, item] of proofs.entries()) {
    const proof: unknown = item
    const trial = TRIALS[i]
    if (!row(proof) || !dated(proof, s, year, true) || !isAttempt(proof, i) || proof.id !== trial.id ||
        !trial.routes.some(r => r === proof.route) || proof.days !== proof.history.length ||
        !nat(proof.days, proof.route === 'force' ? 3 : trial.days, trial.days) ||
        !nat(proof.rerouteDay, 1, proof.days) || proof.history[proof.rerouteDay - 1].gate === 'main') return false
    year = proof.year
  }
  if (proofs.length ? !validMeridianName(p.name) || !dated(p.named, s, proofs[0].year) ||
      !availableHearts({ proofs }).some(h => h === p.heart) :
      p.name !== '' || p.named !== null || p.heart !== '守神') return false
  if (![choices, actNames, actDates].every(m => Object.keys(m).every(k => acts.some(a => k === String(a))))) return false
  for (const act of acts) {
    const choice = choices[act]
    if (choice === undefined) {
      if (actNames[act] !== undefined || actDates[act] !== undefined) return false
    } else if (proofs.length < opening(act) || !validMeridianName(actNames[act]) ||
        !options(act, proofs[2]?.route).some(c => c === choice) || !dated(actDates[act], s, proofs[opening(act) - 1].year)) return false
  }
  return true
}

const maxPage = 16384
export function sealMeridianPage(page: MeridianPage) {
  const raw = JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) })
  if (raw.length > maxPage) throw new Error('手记过长。')
  return raw
}

export function openMeridianPage(s: GameState): { page: MeridianPage; raw: string | null } | undefined {
  try {
    const now = identity(s)
    const raw = localStorage.getItem(meridianKey)
    const fresh = { page: blank(now), raw }
    if (raw === null) return fresh
    if (!raw || raw.length > maxPage) return
    const input: unknown = JSON.parse(raw)
    if (!row(input)) return
    const { check, ...page } = input
    const then = page.owner
    if (page.version !== 1 || stamp(JSON.stringify(page)) !== check || !isOwner(then)) return
    if (then.replaced !== now.replaced) return fresh
    const same = then.life === now.life && then.start === now.start && then.era === now.era && then.seed === now.seed
    // Ascending closes an age, not a life. A new body inherits only witnessed
    // memories, never an unfinished crisis, even when its life number matches.
    const ascended = then.life === now.life && then.start === now.start && now.era === then.era + 1 &&
      s.reincarnationChronicle.some(h => h.lifeNumber === then.life && h.ending === 'ascension')
    const succeeded = then.life < now.life && then.era <= now.era &&
      s.lives?.history.some(h => h.life === then.life && h.start === then.start)
    if (!same && !ascended && !succeeded) return fresh
    if (!isPage(page, s)) return
    return { page: same ? page : { ...page, owner: now, active: null }, raw }
  } catch { return }
}

export function readMeridianCover(s: GameState) {
  const page = openMeridianPage(s)?.page
  return { name: page?.name ?? '', heart: page?.heart ?? '守神', count: page?.proofs.length ?? 0 }
}
