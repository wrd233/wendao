import { ms, readCommand, type Command, type Millis } from '../../../game/contracts'
import { order, type Intent } from '../../../game/production'
import type { Mode, Session, View } from '../../runtime'

interface Attempt {
  readonly command: Command
  readonly sources: Record<string, string>
  readonly branch: string
}

export type DeskState = {
  view: View
  status: 'open' | 'pending' | 'committed' | 'replay' | 'uncertain' | 'rejected'
  mode: Mode
  message: string
  attempt: Attempt | null
  diagnostic: string | null
}

type Port = Pick<Session, 'mode' | 'diagnostic' | 'submit' | 'query' | 'refresh' | 'takeOver'>
type Action = { kind: 'order'; action: Intent; at: Millis } | { kind: 'retry' | 'review' | 'read' | 'takeover' }

export function seconds(value: string) {
  const whole = BigInt(value) / 1000n
  const fraction = String(BigInt(value) % 1000n).padStart(3, '0').replace(/0+$/, '')
  return String(whole) + (fraction ? '.' + fraction : '')
}

export function targetTime(input: string, offset = ms(0n)) {
  if (!/^\d{1,12}(?:\.\d{1,3})?$/.test(input)) throw Error('请填写秒数，最多三位小数。')
  const [s, fraction = ''] = input.split('.')
  return ms(BigInt(offset.value) + BigInt(s) * 1000n + BigInt(fraction.padEnd(3, '0')))
}

const messages: Record<string, string> = {
  'lost-writer': '写权已变更，请先重读。',
  'not-writer': '当前只读，请先接管。',
  'branch-changed': '档案已切换，请重读后重新安排。',
  'source-changed': '原料状态已变化，请重读后重新安排。',
  'reduce-interval': '跨度过长，请缩短这次推进。',
  'already-settled': '目标须晚于当前时刻。',
  stale: '档案已变化，请重读后重新安排。',
  forbidden: '无权进行这次安排。',
  quota: '存储空间不足，档案转为只读。',
}

function reason(code: string) {
  return Object.hasOwn(messages, code) ? messages[code] : '未能确认：' + code
}

function capture(view: View, command: Command): Attempt {
  return { command: readCommand(command), sources: { ...view.snapshot.sources }, branch: view.branch }
}

// Submitting and retrying share a synchronous gate, including before React has
// committed its disabled state. Never derive a retry from a newer projection.
export class ProductionDesk {
  private state: DeskState
  private unresolved: Attempt | null = null
  private listeners = new Set<() => void>()

  constructor(private port: Port, first: View) {
    this.state = {
      view: first, status: 'open', mode: port.mode, diagnostic: port.diagnostic, attempt: null,
      message: first.snapshot.world.receipts.length ? '已从本地档案重读' : '未落笔，不开工',
    }
  }

  current = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private publish(status: DeskState['status'], message: string, view = this.state.view, attempt = this.state.attempt) {
    this.state = { status, message, view, attempt, mode: this.port.mode, diagnostic: this.port.diagnostic }
    for (const notify of this.listeners) notify()
  }

  private async read(takeover: boolean) {
    const view = takeover ? await this.port.takeOver() : await this.port.refresh()
    if (!view || this.port.diagnostic) throw Error(this.port.diagnostic ?? 'no-save')
    const pending = this.unresolved
    if (pending && pending.branch === view.branch && pending.command.seen.value === view.snapshot.world.version.value
      && !view.snapshot.world.receipts.some(r => r.command.operation === pending.command.operation)) {
      this.publish('uncertain', '重读后仍无回执，可按原号重试。', view, pending)
      return
    }
    this.unresolved = null
    this.publish('open', takeover && this.port.mode === 'writer' ? '已接管本地档案' : '已重读本地档案', view)
  }

  async run(action: Action) {
    if (this.state.status === 'pending') return
    const { view } = this.state
    if (action.kind === 'read' || action.kind === 'takeover') {
      this.publish('pending', '正在重读档案…')
      try { await this.read(action.kind === 'takeover') }
      catch (error) {
        this.publish(this.unresolved ? 'uncertain' : 'rejected', reason(error instanceof Error ? error.message : '读取失败'))
      }
      return
    }
    if (this.unresolved && action.kind !== 'retry') return
    let attempt = this.unresolved
    if (action.kind === 'order') {
      attempt = capture(view, order(view.snapshot, action.action, action.at))
    } else if (action.kind === 'review') {
      const last = view.snapshot.world.receipts.at(-1)
      if (!last) return
      attempt = capture(view, last.command)
    }
    if (!attempt) return
    this.unresolved = structuredClone(attempt)
    this.publish('pending', '处理中，正在核对入账…', view, attempt)
    try {
      const { command, sources, branch } = structuredClone(attempt)
      const result = await this.port.submit(command, sources, branch)
      if (result.kind === 'rejected' || result.receipt?.result.status === 'rejected') {
        const why = result.receipt?.result.status === 'rejected' ? result.receipt.result.reason : result.reason
        this.unresolved = null
        this.publish('rejected', reason(why ?? '操作未获准'))
        return
      }
      const latest = this.port.query()
      const record = latest?.snapshot.world.receipts.find(r => r.command.operation === command.operation)
      if (!latest || latest.branch !== branch || record?.result.status !== 'accepted'
        || JSON.stringify(readCommand(record.command)) !== JSON.stringify(readCommand(attempt.command))) {
        throw Error('inconsistent-receipt')
      }
      this.unresolved = null
      this.publish(result.kind, result.kind === 'replay' ? '已查到原回执，不重复结算' : '变更已落档', latest)
    } catch {
      this.publish('uncertain', this.port.diagnostic ? reason(this.port.diagnostic) : '回执未确认，保留上次可信状态。')
    }
  }
}
