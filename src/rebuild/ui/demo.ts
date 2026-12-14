import { decisions, type Decision, type Inheritance } from './evening'

export const sessionKey = 'wendao.lujin.demo.g06.v1'
export const scenarios = {
  normal: '正常回执', reject: '拒绝一次', stale: '过时一次', late: '迟到一次', loading: '重看加载',
} as const
export type Scenario = keyof typeof scenarios
export type Preview = Readonly<{ choice: Decision; version: number }>
export type Acknowledgement = Readonly<{ choice: Decision; version: number; id: string }>
export type Projection = Readonly<{
  version: number
  arranged: boolean
  won: boolean
  fate: Inheritance | null
  owner: '清玄' | '沈砚'
  stones: 900 | 375 | 75
  receipts: readonly Acknowledgement[]
  rewards: 0
}>
type Phase = 'loading' | 'ready' | 'preview' | 'submitting' | 'rejected' | 'stale' | 'success'
type Reply = Readonly<{ status: 'rejected' | 'stale' | 'discarded' } | {
  status: 'success'; receipt: Acknowledgement; result: Projection
}>
type Delay = (milliseconds: number) => Promise<void>
type Tab = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function note(choice: Decision, version: number): Acknowledgement {
  return Object.freeze({ choice, version, id: 'LJ-' + version + '-' + choice })
}

function project(receipts: readonly Acknowledgement[], won: boolean, version: number): Projection {
  const last = receipts.at(-1)?.choice
  const fate = last === 'gift' || last === 'carry' ? last : null
  return Object.freeze({
    version, won, fate, receipts: Object.freeze(receipts), rewards: 0,
    arranged: last === 'water',
    owner: fate ? decisions[fate].owner : '沈砚',
    stones: fate ? decisions[fate].stones : 900,
  })
}

// Only accepted demo receipts and the trial bookmark survive a reload. Never hydrate
// pending decisions, displayed values, arbitrary narratives, or a game save.
function restore(raw: string | null): Projection {
  if (!raw) return project([], false, 0)
  const data = JSON.parse(raw)
  if (!Array.isArray(data.receipts) || typeof data.won !== 'boolean') throw Error('invalid demo')
  let previous = 0
  const entries: Acknowledgement[] = []
  for (const entry of data.receipts) {
    const { choice, version } = entry
    const last = entries.at(-1)?.choice
    if (last === 'carry' || last === 'gift' || !Number.isSafeInteger(version) ||
        version <= previous || version >= Number.MAX_SAFE_INTEGER ||
        (choice !== 'gift' && choice !== 'carry' && choice !== (last === 'water' ? 'restore' : 'water'))) {
      throw Error('invalid demo history')
    }
    previous = version
    entries.push(note(choice, version))
  }
  return project(entries, data.won, previous)
}

export function tabStorage(): Tab | undefined {
  try { return window.sessionStorage } catch { return undefined }
}

export function scenarioFrom(search: string): Scenario {
  const name = new URLSearchParams(search).get('scenario')
  return name && Object.hasOwn(scenarios, name) ? name as Scenario : 'normal'
}

export function prepare(base: Projection, choice: Decision): Preview | null {
  if (base.fate || (choice === 'water' && base.arranged) || (choice === 'restore' && !base.arranged)) return null
  return Object.freeze({ choice, version: base.version })
}

// Local seam for G05: use a query projection and the committed response together.
// Refresh/navigation can detach a view without cancelling a request already sent.
export class EveningAdapter {
  private committed: Projection
  private generation = 0
  private sending = false
  requests = 0
  reads = 0

  constructor(private storage?: Tab, private wait: Delay = ms => new Promise(resolve => setTimeout(resolve, ms))) {
    let raw: string | null = null
    try { raw = storage?.getItem(sessionKey) ?? null } catch { this.storage = undefined }
    try { this.committed = restore(raw) } catch { this.committed = project([], false, 0) }
  }

  get mode() { return this.storage ? 'session' : 'memory' }
  get busy() { return this.sending }
  get current() { return this.committed }

  private remember() {
    const { receipts, won } = this.committed
    try { this.storage?.setItem(sessionKey, JSON.stringify({ receipts, won })) }
    catch { this.storage = undefined }
  }

  async read(slow = false) {
    this.reads++
    await this.wait(slow ? 1400 : 110)
    return this.committed
  }

  async send(preview: Preview, scenario: Scenario): Promise<Reply> {
    if (this.sending) return { status: 'rejected' }
    const generation = this.generation
    this.sending = true
    this.requests++
    try {
      await this.wait(scenario === 'late' ? 2200 : 320)
      if (generation !== this.generation) return { status: 'discarded' }
      const base = this.committed
      if (scenario === 'reject') return { status: 'rejected' }
      if (scenario === 'stale') {
        // Simulate a new upstream edition, without inventing a transfer.
        this.committed = project(base.receipts, base.won, base.version + 1)
        return { status: 'stale' }
      }
      if (preview.version !== base.version || !prepare(base, preview.choice)) return { status: 'stale' }
      const receipt = note(preview.choice, base.version + 1)
      this.committed = project([...base.receipts, receipt], base.won, receipt.version)
      this.remember()
      return { status: 'success', receipt, result: this.committed }
    } finally {
      if (generation === this.generation) this.sending = false
    }
  }

  bookmarkTrial() {
    const base = this.committed
    if (!base.won) {
      this.committed = project(base.receipts, true, base.version)
      this.remember()
    }
    return this.committed
  }

  reset() {
    this.generation++
    this.sending = false
    this.requests = this.reads = 0
    this.committed = project([], false, 0)
    try { this.storage?.removeItem(sessionKey) } catch { this.storage = undefined }
    return this.committed
  }
}

export type Reading = Readonly<{
  phase: Phase
  model: Projection
  preview: Preview | null
  scenario: Scenario
  detached: boolean
  requests: number
  reads: number
  storage: 'session' | 'memory'
}>

// The ticket fences the visible page; the adapter generation fences the entire
// example. A late success may be read on a future visit, but cannot replace a page.
export class ReadingDesk {
  private ticket = 0
  private listeners = new Set<() => void>()
  private state: Reading
  constructor(private port: EveningAdapter, scenario: Scenario = 'normal') {
    this.state = Object.freeze({
      phase: 'loading', model: port.current, preview: null, scenario, detached: false,
      requests: 0, reads: 0, storage: port.mode,
    })
  }

  snapshot = () => this.state
  listen = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private update(changes: Partial<Reading>) {
    this.state = Object.freeze({
      ...this.state, ...changes, requests: this.port.requests, reads: this.port.reads,
      storage: this.port.mode,
    })
    this.listeners.forEach(listener => listener())
  }

  arm(scenario: Scenario) {
    if (scenario === 'loading') return this.read(true)
    this.update({ scenario })
  }

  async read(slow = this.state.scenario === 'loading') {
    const ticket = ++this.ticket
    const choice = this.state.phase === 'stale' ? this.state.preview?.choice : undefined
    const pending = this.port.read(slow)
    this.update({ phase: 'loading', scenario: slow ? 'normal' : this.state.scenario })
    const model = await pending
    if (ticket !== this.ticket) return
    const preview = choice ? prepare(model, choice) : null
    this.update({ model, preview, phase: preview ? 'preview' : 'ready', detached: this.port.busy })
  }

  leave() {
    this.ticket++
    this.update({ phase: 'ready', model: this.port.current, preview: null, detached: this.port.busy })
  }

  open(choice: Decision) {
    if (this.port.busy || this.state.phase === 'loading' || this.state.preview) return false
    const preview = prepare(this.state.model, choice)
    if (!preview) return false
    this.ticket++
    this.update({ preview, phase: 'preview', detached: false })
    return true
  }

  async confirm(): Promise<Acknowledgement | undefined> {
    const { phase, preview, scenario } = this.state
    if (!preview || (phase !== 'preview' && phase !== 'rejected')) return
    const ticket = ++this.ticket
    const pending = this.port.send(preview, scenario)
    this.update({ phase: 'submitting', scenario: 'normal' })
    const reply = await pending
    if (ticket !== this.ticket || reply.status === 'discarded') return
    if (reply.status !== 'success') {
      this.update({ phase: reply.status })
      return
    }
    this.update({ phase: 'success', preview: null, model: reply.result })
    return reply.receipt
  }

  finishTrial() {
    this.update({ model: this.port.bookmarkTrial() })
  }

  reset() {
    this.ticket++
    this.update({ model: this.port.reset(), scenario: 'normal', preview: null, phase: 'ready', detached: false })
  }
}
