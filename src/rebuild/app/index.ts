import type { Command, OperationId } from '../../game/contracts'
import { create, open, type Mode, type Session, type View } from '../runtime'
import { encodeSave, ensure, equal } from '../storage'
import {
  eveningDomain, eveningOrder, eveningWorld, initialEvening, inspectEvening, mirrorTerms, type Game, type Order,
} from './world'

export {
  eveningDomain, eveningOrder, eveningWorld, initialEvening, inspectEvening, readLedger, type Game, type Order,
} from './world'
export type { Mark } from './frost'

interface Attempt {
  command: Command
  expectedSources: Record<string, string>
  branch: string
}

type Confirmation = Attempt & Pick<View, 'pointer' | 'epoch'>
export type GiftPreview = ReturnType<typeof mirrorTerms> & Confirmation
export type Action = Order | { kind: 'confirm'; preview: GiftPreview }
  | { kind: 'reset' | 'takeover' | 'refresh' | 'retry' }
export interface EveningState {
  view: View | null
  game: Game | null
  pending: boolean
  mode: Mode
  diagnostic: string | null
  message: string
  uncertain: boolean
}

const messages: Record<string, string> = {
  'lost-writer': '写权已变更，此笔未入账。请重读或接管。',
  'not-writer': '当前为观测页，请先接管。',
  'branch-changed': '已另开新档，请按当前档案重新确认。',
  'source-changed': '物账已变，请重读。',
  'reduce-interval': '跨度过长，请分次推进。',
  'already-settled': '目标必须晚于已结时刻。',
  'not-arranged': '请先确认播种续炉。',
  'invalid-initial-order': '不能重复播种。',
  'unchanged-order': '续炉安排未改变。',
  forbidden: '物权不允许，原身无权再借、再赠或强收候潮。',
  stale: '先前所见已变化，请重新预览。',
  'sign-first': '此事不可逆，请先预览再确认。',
  quota: '存储空间不足，已转只读。请导出诊断包。',
}

function explain(code: string) {
  return Object.hasOwn(messages, code) ? messages[code] : '未确认：' + code
}

function observe(view: View, command: Command): Attempt {
  return { command, branch: view.branch, expectedSources: { ...view.snapshot.sources } }
}

function identity(): OperationId { return `op:r2:${crypto.randomUUID()}` }

type Port = Pick<Session, 'mode' | 'diagnostic' | 'query' | 'submit' | 'refresh' | 'takeOver'
  | 'previewImport' | 'restore' | 'cancel' | 'close' | 'exportRaw'>

// An invalidation is only a hint. No message payload is treated as a grant,
// inventory or receipt. IDB verifies the generation again on every write.
export class Evening {
  private state: EveningState
  private listeners = new Set<() => void>()
  private offers = new WeakMap<GiftPreview, GiftPreview>()
  private unresolved: Attempt | null = null
  private dirty = false
  private closed = false
  private readonly channel: BroadcastChannel | null

  constructor(private readonly port: Port) {
    this.state = this.read('已读本地档案。')
    this.channel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(eveningWorld) : null
    if (this.channel) this.channel.onmessage = () => {
      if (this.closed) return
      if (this.state.pending) this.dirty = true
      else void this.dispatch({ kind: 'refresh' }, true)
    }
  }

  current = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  close() {
    this.closed = true
    this.listeners.clear()
    this.channel?.close()
    this.port.close()
  }
  exportRaw() { return this.port.exportRaw() }

  private read(message: string): EveningState {
    const view = this.port.query()
    const { mode, diagnostic } = this.port
    return {
      view, mode, diagnostic, pending: false, uncertain: !!this.unresolved,
      game: view && inspectEvening(view.snapshot), message: diagnostic ? explain(diagnostic) : message,
    }
  }

  private publish(next: EveningState) {
    this.state = next
    for (const listener of this.listeners) listener()
  }

  preview(action: 'gift' | 'carry' | 'give'): GiftPreview {
    const { view } = this.state
    ensure(view && !this.state.pending && !this.unresolved, 'stale')
    const terms = mirrorTerms(view.snapshot, action, `op:r2:${view.pointer}:${action}`)
    const proof = { ...observe(view, terms.command), pointer: view.pointer, epoch: view.epoch }
    const offer = { ...terms, ...proof }
    if (this.port.mode === 'writer' && offer.after) this.offers.set(offer, structuredClone(offer))
    return offer
  }

  cancel(preview: GiftPreview) { this.offers.delete(preview) }

  private attempt(view: View, action: Action): Attempt {
    if (action.kind === 'confirm') {
      const saved = this.offers.get(action.preview)
      this.offers.delete(action.preview)
      ensure(saved && saved.pointer === view.pointer && saved.epoch === view.epoch &&
        saved.branch === view.branch && equal(saved, action.preview), 'stale')
      return { command: saved.command, branch: saved.branch, expectedSources: saved.expectedSources }
    }
    if (action.kind === 'retry') {
      ensure(this.unresolved, 'no-pending-request')
      return this.unresolved
    }
    ensure(action.kind === 'production' || action.kind === 'gift' || action.kind === 'combat', 'invalid-action')
    const command = eveningOrder(view.snapshot, action, identity())
    // A physical refusal probe may reach G05. Never let the same shortcut
    // perform an otherwise legal *irreversible* transfer without an offer.
    if (action.kind === 'gift' && ['gift', 'carry', 'give'].includes(action.action)) {
      ensure(!eveningDomain.authorize(view.snapshot, command), 'sign-first')
    }
    return observe(view, command)
  }

  private async reset(view: View) {
    // Import the checked seed into a new branch. No table is cleared; the
    // previous root stays linked and readable even after repeated resets.
    const preview = await this.port.previewImport(await encodeSave(initialEvening()))
    if (this.port.mode !== 'writer' || preview.current.pointer !== view.pointer || preview.current.epoch !== view.epoch) {
      this.port.cancel(preview)
      throw Error('stale')
    }
    const saved = await this.port.restore(preview)
    ensure(saved.forkedFrom === view.pointer && saved.branch !== view.branch, 'r2:invalid-fork')
    this.offers = new WeakMap()
  }

  run(action: Action) { return this.dispatch(action, false) }

  private async dispatch(action: Action, hint: boolean): Promise<boolean> {
    if (this.closed || this.state.pending) return false
    const { view, message: prior, mode } = this.state
    if (this.unresolved && !['refresh', 'takeover', 'retry'].includes(action.kind)) return false
    // Set the gate synchronously, before the first await or a React re-render.
    this.publish({ ...this.state, pending: true, message: '正在核账…' })
    let message = ''
    let notify = false
    try {
      if (action.kind === 'refresh' || action.kind === 'takeover') {
        const taking = action.kind === 'takeover'
        const next = taking ? await this.port.takeOver() : await this.port.refresh()
        ensure(next, this.port.diagnostic ?? 'no-save')
        notify = taking && this.port.mode === 'writer'
        message = taking ? notify ? '已接管此档。' : '接管未完成，请重读。' : '已重读本地档案。'
        if (hint && this.port.mode === 'observer') {
          if (prior === explain('lost-writer')) message = prior
          else if (mode === 'writer') message = '另一页已接管，本页转为观测。'
        }
        if (this.unresolved) {
          const attempt = this.unresolved
          const found = next.snapshot.world.receipts.find(r => r.command.operation === attempt.command.operation)
          if (found && attempt.branch === next.branch && equal(found.command, attempt.command)) {
            this.unresolved = null
            message = found.result.status === 'accepted' ? '已找到原回执，不重复结算。' : explain(found.result.reason)
          } else if (attempt.branch !== next.branch || attempt.command.seen.value !== next.snapshot.world.version.value) {
            this.unresolved = null
            message = explain('stale')
          } else message = '本档尚无该回执，可原号重试。'
        }
        return !taking || notify
      }
      ensure(view && this.port.mode === 'writer', 'not-writer')
      if (action.kind === 'reset') {
        await this.reset(view)
        notify = true
        message = '已另开隔离新档，前档仍保留。'
        return true
      }
      const attempt = this.attempt(view, action)
      this.unresolved = structuredClone(attempt)
      const { command, expectedSources, branch } = structuredClone(attempt)
      const result = await this.port.submit(command, expectedSources, branch)
      const fresh = this.port.query()
      const { receipt } = result
      if (receipt) {
        const actual = fresh?.snapshot.world.receipts.find(r => r.command.operation === command.operation)
        ensure(fresh?.branch === branch && actual && equal(actual, receipt) && equal(command, actual.command),
          'inconsistent-receipt')
        notify = result.kind !== 'replay'
      }
      if (result.kind === 'rejected' || receipt?.result.status === 'rejected') {
        this.unresolved = null
        message = explain(receipt?.result.status === 'rejected' ? receipt.result.reason : result.reason ?? 'rejected')
        return false
      }
      ensure(receipt?.result.status === 'accepted', 'missing-receipt')
      this.unresolved = null
      message = result.kind === 'replay' ? '已核对原回执，不重复结算。' : '已落档。'
      return true
    } catch (error) {
      message = this.unresolved ? '回执尚未确认，请重读或原号重试。'
        : explain(error instanceof Error ? error.message : 'unknown')
      return false
    } finally {
      if (!this.closed) {
        this.publish(this.read(message))
        if (notify) this.channel?.postMessage('reread')
        if (this.dirty) {
          this.dirty = false
          void this.dispatch({ kind: 'refresh' }, true)
        }
      }
    }
  }
}

export async function openEvening() {
  const saved = await open(eveningWorld, eveningDomain)
  if (saved.diagnostic !== 'not-found') return new Evening(saved)
  saved.close()
  try {
    return new Evening(await create(initialEvening(), eveningDomain))
  } catch (error) {
    // The other first tab may already have won initialization.
    if (error instanceof Error && error.message === 'already-exists') {
      return new Evening(await open(eveningWorld, eveningDomain))
    }
    throw error
  }
}
