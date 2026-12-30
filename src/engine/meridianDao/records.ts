// Only accepted inputs persist. The journal, the current body and the first
// proof on each page are reconstructed from the same public trial reducer.
import { TRIALS, type TrialId, type TrialMove, type TrialProof } from '../../data/meridianDao/titles'
import { SAVE_KEY } from '../../saveKey'
import { saveSession } from '../../store/saveSession'
import type { GameState } from '../../types/game'
import {
  availableHearts, meridianDate, meridianKey, openMeridianPage, ownsMeridianPage, sealMeridianPage,
  validChoices, validMeridianName, type MeridianAct, type MeridianChoice, type MeridianHeart, type MeridianPage,
} from './archive'
import { replayTrial, type TrialState } from './trial'

export { availableActs, availableHearts, heartDescription, meridianKey, validChoices, validMeridianName } from './archive'
export type { MeridianAct, MeridianChoice, MeridianHeart } from './archive'
export interface MeridianBook {
  name: string
  heart: MeridianHeart
  proofs: TrialProof[]
  active: TrialState | null
  choices: Partial<Record<MeridianAct, MeridianChoice>>
  actNames: Partial<Record<MeridianAct, string>>
  error: string
}
export type MeridianAction =
  | { type: 'start'; id: TrialId }
  | { type: 'move'; move: TrialMove }
  | { type: 'leave' }
  | { type: 'rename'; name: string }
  | { type: 'heart'; heart: MeridianHeart }
  | { type: 'choose'; act: MeridianAct; choice: MeridianChoice }

type Result = { ok: true; book: MeridianBook } | { ok: false; error: string }
type State = GameState & { saveStatus?: string; saveEpoch?: number }
const failed = (error: string): Result => ({ ok: false, error })
const stained = '手记字迹漫漶，暂不添笔。山中旧卷无恙。'
const stale = '卷中已是另一刻。请合上手记，再入内景。'
const unavailable = '此处暂不能留字，请留好旧卷，稍后再试。'
// A view is not a capability to mint a proof. Match both the world and the
// exact page that was shown, then compute from a fresh read, not React state.
const seen = new WeakMap<MeridianBook, { raw: string | null; owner: string; epoch?: number }>()

function restore(page: MeridianPage): MeridianBook | undefined {
  const proofs: TrialProof[] = []
  for (const { id, history, route, days, rerouteDay } of page.proofs) {
    const trial = replayTrial(id, history)
    const proof = trial?.proof
    if (trial?.status !== 'won' || !proof || proof.route !== route || proof.days !== days || proof.rerouteDay !== rerouteDay) return
    proofs.push(proof)
  }
  const { active, name, heart, choices, actNames } = page
  const now = active && replayTrial(active.id, active.history)
  if (active && (!now || (now.status === 'won' && now.id > proofs.length))) return
  return { name, heart, choices, actNames, proofs, active: now, error: '' }
}

function remember(s: State, book: MeridianBook, owner: MeridianPage['owner'], raw: string | null) {
  seen.set(book, { raw, owner: JSON.stringify(owner), epoch: s.saveEpoch })
  return book
}
export function readMeridianBook(s: State): MeridianBook {
  const opened = openMeridianPage(s)
  const view = opened && restore(opened.page)
  if (opened && view) return remember(s, view, opened.page.owner, opened.raw)
  return { name: '', heart: '守神', choices: {}, actNames: {}, proofs: [], active: null, error: stained }
}

function apply(s: State, page: MeridianPage, action: MeridianAction): string | undefined {
  switch (action.type) {
    case 'start':
      if (!TRIALS.some(t => t.id === action.id) || action.id > page.proofs.length + 1) return '前一试尚未亲证。'
      page.active = { id: action.id, history: [] }
      break
    case 'move': {
      if (!page.active) return '请先择一处入境。'
      const { id, history } = page.active
      const trial = replayTrial(id, [...history, action.move])
      if (!trial) return '此处不能这样行气。'
      page.active.history = trial.history
      if (trial.status === 'won' && trial.proof && id === page.proofs.length + 1) {
        const { route, days, rerouteDay } = trial.proof
        const date = meridianDate(s)
        page.proofs.push({ ...date, id, route, days, rerouteDay, history: trial.history })
        if (id === 1) {
          page.name = '蛰龙息'
          page.named = date
        }
      }
      break
    }
    case 'leave':
      page.active = null
      break
    case 'rename':
      if (!page.proofs.length) return '待寒潭归来，再为此法题名。'
      if (!validMeridianName(action.name)) return '请用二至八个汉字，为此法取个雅名。'
      page.name = action.name
      page.named = meridianDate(s)
      break
    case 'heart':
      if (!availableHearts(page).includes(action.heart)) return '此心尚待亲证。'
      page.heart = action.heart
      break
    case 'choose':
      if (page.choices[action.act] || !validChoices(page, action.act).includes(action.choice)) return '只记亲历之事，旧事重温不再落笔。'
      page.choices[action.act] = action.choice
      page.actNames[action.act] = page.name
      page.actDates[action.act] = meridianDate(s)
      break
    default: return '这一步不合，未曾落笔。'
  }
}

export function writeMeridianBook(s: State, prior: MeridianBook, action: MeridianAction): Result {
  try {
    const ticket = seen.get(prior)
    if (!ticket || ticket.epoch !== s.saveEpoch || (s.saveStatus !== undefined && s.saveStatus !== 'ready')) return failed(stale)
    const opened = openMeridianPage(s)
    if (!opened) return failed(stained)
    const { page, raw } = opened
    if (ticket.raw !== raw || ticket.owner !== JSON.stringify(page.owner)) return failed(stale)
    if (!restore(page)) return failed(stained)
    const error = apply(s, page, action)
    if (error) return failed(error)
    page.revision++
    const next = restore(page)
    if (!next || !Number.isSafeInteger(page.revision)) return failed(stained)
    const packed = sealMeridianPage(page)
    const main = saveSession.original()
    if (!ownsMeridianPage(page.owner, main) || localStorage.getItem(SAVE_KEY) !== main ||
        localStorage.getItem(meridianKey) !== raw) return failed(stale)
    localStorage.setItem(meridianKey, packed)
    if (localStorage.getItem(meridianKey) !== packed) return failed(unavailable)
    if (typeof window !== 'undefined' && (action.type === 'heart' || action.type === 'rename' ||
        next.proofs.length !== prior.proofs.length)) {
      window.dispatchEvent?.(new Event('wendao:meridian-book'))
    }
    return { ok: true, book: remember(s, next, page.owner, packed) }
  } catch { return failed(unavailable) }
}
