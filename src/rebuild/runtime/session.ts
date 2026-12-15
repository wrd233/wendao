import { readCommand, type Command, type OperationId, type Receipt, type WorldId } from '../../game/contracts'
import {
  checked, decodeSave, encodeSave, ensure, equal, hash, seal,
  type Fault, type Frame, type Links, type Repository, type Slot, type Snapshot,
} from '../storage'
import { forDomain, sealAppend } from '../storage/format'
import { prepare, refused, type Domain, type Result } from './commands'

export type View = Frame & { epoch: string }
export type Mode = 'writer' | 'observer' | 'readonly'
export interface Options {
  keepRecent?: number
  notify?: (view: View, receipt: Receipt) => void
  fault?: (point: Fault) => void
}
export interface Preview {
  kind: 'rollback' | 'import'
  current: View
  target: View
  lost: OperationId[]
}
interface Choice {
  base: Slot
  target: Frame
  original?: Uint8Array
  generation: number
}

function initialLinks(branch: string): Links {
  return { branch, previous: null, irreversible: null, forkedFrom: null, originalPointer: null, originalHash: null }
}

function view(frame: Frame, epoch: string): View {
  return structuredClone({ ...frame, epoch })
}

function reason(error: unknown): string {
  return error instanceof Error ? error.name === 'QuotaExceededError' ? 'quota' : error.message : String(error)
}

// One local FIFO per writing session. The durable per-world generation is
// authoritative; neither BroadcastChannel delivery nor tab liveness is assumed.
export class Session {
  private readonly owner = crypto.randomUUID()
  private generation = 0
  private tail: Promise<void> = Promise.resolve()
  private slot: Slot | null = null
  private state: Mode = 'observer'
  private problem: string | null = null
  private closed = false
  private started = false
  private choices = new WeakMap<Preview, Choice>()

  constructor(
    private readonly id: WorldId, private readonly repo: Repository,
    private readonly domain: Domain, private readonly options: Options = {},
  ) {}

  get mode(): Mode { return this.state }
  get diagnostic(): string | null { return this.problem }
  query(): View | null { return this.slot && view(this.slot.frame, this.slot.head.epoch) }

  private serial<T>(run: () => Promise<T>): Promise<T> {
    const job = this.tail.then(run)
    this.tail = job.then(() => undefined, () => undefined)
    return job
  }

  private requireOpen() { ensure(!this.closed, 'closed') }
  private assertValid(snapshot: Snapshot) {
    ensure(snapshot.world.world === this.id, 'wrong-world')
    this.domain.validate(forDomain(snapshot))
  }

  private quarantine(error: unknown) {
    this.state = 'readonly'
    this.generation++
    this.problem = reason(error)
    if (this.problem !== 'quota') this.slot = null
  }

  private async reload(): Promise<Slot | null> {
    this.requireOpen()
    try {
      const fresh = await this.repo.load()
      this.assertValid(fresh.frame.snapshot)
      this.requireOpen()
      if (this.state === 'writer' && (fresh.head.owner !== this.owner
        || (this.slot && fresh.head.epoch !== this.slot.head.epoch))) {
        this.state = 'observer'
        this.generation++
      }
      this.slot = fresh
      return fresh
    } catch (error) {
      this.quarantine(error)
      return null
    }
  }

  async start(seed?: Snapshot) {
    ensure(!this.started && !this.closed, 'already-started')
    this.started = true
    if (seed) {
      const snapshot = checked(seed)
      this.assertValid(snapshot)
      const next = await seal(snapshot, initialLinks('main'))
      await this.repo.write({ next, base: null, owner: this.owner, active: () => !this.closed })
    }
    const current = await this.reload()
    if (current?.head.owner === this.owner) this.state = 'writer'
    else if (current && !current.head.owner) await this.claim(current)
    return this
  }

  private async claim(current: Slot) {
    const generation = this.generation
    try {
      const won = await this.repo.transfer(current.head, this.owner)
      const actual = await this.reload()
      if (won && actual?.head.owner === this.owner && generation === this.generation) {
        this.state = 'writer'
        this.generation++
      } else if (won && actual?.head.owner === this.owner && this.state === 'readonly') {
        // A newer readOnly() can outrun a pending CAS. Do not strand this lease.
        await this.repo.transfer(actual.head, null)
        await this.reload()
      }
    } catch (error) {
      this.quarantine(error)
    }
  }

  takeOver() {
    const ticket = this.generation
    return this.serial(async () => {
      if (ticket !== this.generation) return this.query()
      ensure(!this.problem, this.problem ?? 'diagnostic')
      const current = await this.reload()
      if (current && ticket === this.generation && this.state !== 'writer') await this.claim(current)
      return this.query()
    })
  }

  async readOnly() {
    this.requireOpen()
    // Fence in-flight plans and already queued requests synchronously.
    this.generation++
    this.state = 'readonly'
    if (this.problem) return
    const current = await this.reload()
    if (current?.head.owner === this.owner) {
      try {
        await this.repo.transfer(current.head, null)
        await this.reload()
      } catch (error) { this.quarantine(error) }
    }
  }

  close() {
    this.closed = true
    this.generation++
    this.state = 'readonly'
    this.repo.close() // no automatic release: a crash cannot run cleanup
  }

  async refresh() {
    await this.reload()
    return this.query()
  }

  private active(ticket: number) {
    return !this.closed && this.state === 'writer' && this.generation === ticket
  }

  private writerSlot() {
    this.requireOpen()
    if (this.state !== 'writer') return this.state === 'readonly' ? 'readonly' : 'not-writer'
    return this.slot ?? 'no-save'
  }

  // Capture defaults together, before entering the FIFO. Delayed retries should
  // always carry the branch and source evidence of the ORIGINAL intent.
  submit(input: unknown, expectedSources?: Record<string, string>, observedBranch?: string): Promise<Result> {
    const slot = this.writerSlot()
    if (typeof slot === 'string') return Promise.resolve(refused(slot))
    const command = readCommand(input)
    const expected = structuredClone(expectedSources ?? slot.frame.snapshot.sources)
    const implicit = observedBranch === undefined
    const branch = implicit ? slot.frame.branch : observedBranch
    const ticket = this.generation
    return this.serial(() => this.run(command, expected, branch, ticket, implicit))
  }

  // A rollback can restore exactly the same root and source revisions. Do not
  // reinterpret an untagged retry of a discarded operation as a new intent.
  private async discarded(frame: Frame, command: Command) {
    const hasOperation = (f: Frame) => f.snapshot.world.receipts.some(r => r.command.operation === command.operation)
    if (command.world !== this.id || hasOperation(frame)) return false
    const seen = new Set<string>()
    let pointer = frame.forkedFrom
    while (pointer) {
      ensure(!seen.has(pointer), 'invalid-fork')
      seen.add(pointer)
      const previous = await this.repo.at(pointer)
      if (hasOperation(previous)) return true
      pointer = previous.forkedFrom
    }
    return false
  }

  private async run(
    command: Command, expected: Record<string, string>, branch: string, ticket: number, implicit: boolean,
  ): Promise<Result> {
    const active = () => this.active(ticket)
    if (!active()) return refused('lost-writer')
    const base = await this.reload()
    if (!base || !active()) return refused('lost-writer')
    const { frame } = base
    if (frame.branch !== branch) return refused('branch-changed')
    if (implicit && frame.forkedFrom && await this.discarded(frame, command)) return refused('branch-changed')
    if (!active()) return refused('lost-writer')
    const candidate = await prepare(frame.snapshot, command, expected, this.domain)
    if (!active()) return refused('lost-writer')
    if ('kind' in candidate) return structuredClone(candidate)
    const { receipt, snapshot, review, irreversible } = candidate
    const next = await sealAppend(snapshot, {
      branch: frame.branch, previous: frame.pointer,
      irreversible: irreversible ? frame.pointer : frame.irreversible,
      forkedFrom: frame.forkedFrom, originalPointer: frame.originalPointer, originalHash: frame.originalHash,
    }, frame)
    try {
      await this.repo.write({ base, next, owner: this.owner, review, active, fault: this.options.fault })
    } catch (error) {
      const why = reason(error)
      if (why === 'quota') this.quarantine(error)
      else if (['lost-writer', 'head-moved', 'source-changed', 'stale', 'forbidden', 'already-claimed'].includes(why)) {
        if (!this.closed) await this.reload()
        return refused(why)
      } else if (!this.closed) await this.reload()
      throw error
    }
    this.options.fault?.('after-commit')
    const published = await this.verifyPublication(next)
    const result = receipt.result
    if (result.status === 'rejected') return { ...refused(result.reason), receipt }
    this.options.notify?.(published(), structuredClone(receipt))
    return { kind: 'committed', receipt, changes: result.changes }
  }

  private async verifyPublication(next: Frame) {
    const fresh = await this.reload()
    ensure(fresh, this.problem ?? 'readback-failed')
    // A takeover immediately after commit can advance the pointer again.
    // Verify this receipt's own immutable frame, not the intervening action.
    const written = fresh.frame.pointer === next.pointer ? fresh.frame : await this.repo.at(next.pointer)
    ensure(written.checksum === next.checksum, 'readback-mismatch')
    // Clone the public view only if a consumer asks for it. Do not copy a
    // full logical archive simply to discard it on a silent submission.
    return () => view(written, fresh.head.epoch)
  }

  async readAt(pointer: string) {
    this.requireOpen()
    const saved = await this.repo.at(pointer)
    this.assertValid(saved.snapshot)
    return view(saved, this.slot?.head.epoch ?? '0')
  }

  async exportSave() {
    const slot = await this.reload()
    ensure(slot, this.problem ?? 'no-save')
    return encodeSave(slot.frame.snapshot)
  }
  exportRaw() { return this.repo.raw() }
  original(pointer: string) { return this.repo.original(pointer) }

  // Read-only inspection is safe. Bind confirmation to the generation at
  // request time, never to a write lease acquired while the read was pending.
  private async previewBase() {
    const generation = this.generation
    const base = await this.reload()
    ensure(base, this.problem ?? 'no-save')
    return { base, generation }
  }

  private offer(choice: Choice): Preview {
    this.requireOpen()
    const { base, target, original } = choice
    const a = base.frame.snapshot.world.receipts
    const b = target.snapshot.world.receipts
    let i = 0
    while (i < a.length && i < b.length && equal(a[i], b[i])) i++
    const preview: Preview = {
      kind: original ? 'import' : 'rollback',
      current: view(base.frame, base.head.epoch), target: view(target, base.head.epoch),
      lost: a.slice(i).map(r => r.command.operation),
    }
    // Only this session can redeem this exact confirmation. Do not trust a
    // mutable copy returned to UI code for either data or the loss list.
    this.choices.set(preview, choice)
    return preview
  }

  async previewRollback(which: 'previous' | 'irreversible') {
    const { base, generation } = await this.previewBase()
    ensure(which === 'previous' || which === 'irreversible', 'no-rollback')
    const pointer = base.frame[which]
    ensure(pointer, 'no-rollback')
    const target = await this.repo.at(pointer)
    this.assertValid(target.snapshot)
    return this.offer({ base, target, generation })
  }

  async previewImport(bytes: Uint8Array) {
    const original = new Uint8Array(bytes)
    const { base, generation } = await this.previewBase()
    const snapshot = await decodeSave(original)
    this.assertValid(snapshot)
    const target = await seal(snapshot, initialLinks('preview'))
    return this.offer({ base, target, original, generation })
  }

  cancel(preview: Preview) { this.choices.delete(preview) }

  async restore(preview: Preview): Promise<View> {
    const slot = this.writerSlot()
    if (typeof slot === 'string') throw new Error(slot)
    const ticket = this.generation
    return this.serial(async () => {
      const choice = this.choices.get(preview)
      ensure(choice, 'invalid-preview')
      this.choices.delete(preview)
      const { base, original, target, generation } = choice
      const active = () => this.active(ticket)
      ensure(active() && ticket === generation && base.head.owner === this.owner, 'lost-writer')
      const pointer = crypto.randomUUID()
      const next = await seal(target.snapshot, {
        branch: 'branch:' + crypto.randomUUID(), forkedFrom: base.frame.pointer,
        previous: original ? null : target.pointer, irreversible: target.irreversible,
        originalPointer: original ? pointer : target.originalPointer,
        originalHash: original ? await hash(original) : target.originalHash,
      }, pointer)
      try {
        await this.repo.write({ base, next, owner: this.owner, active, original, fault: this.options.fault })
      } catch (error) {
        if (reason(error) === 'quota') this.quarantine(error)
        else if (!this.closed) await this.reload()
        throw error
      }
      this.generation++ // invalidate requests queued on the old fork
      this.options.fault?.('after-commit')
      const published = await this.verifyPublication(next)
      return published()
    })
  }
}
