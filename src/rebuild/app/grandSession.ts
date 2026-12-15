import type { Command, OperationId } from '../../game/contracts'
import { cancelMigration, previewMigration, type MigrationPreview } from '../../game/migration'
import { create, open, type Preview, type Session, type Snapshot, type View } from '../runtime'
import { encodeSave, ensure, equal } from '../storage'
import { arenaChallenge, grandDomain, grandOrder, grandWorld, initialGrand, inspectGrand, previewGift, unopened } from './grandCore'
import { checkedOriginal, confirmed, sealed } from './grandMigration'
import type { ArenaChallenge, ArenaPurpose, GiftPreview, GrandAction, GrandState } from './grand'

type Witness = Pick<View, 'branch' | 'pointer' | 'epoch'>
type Attempt = { branch: string; command: Command; expectedSources: Record<string, string> }
const op = (): OperationId => 'op:r10:' + crypto.randomUUID() as OperationId
const witness = (v: View | null) => v && ({ branch: v.branch, pointer: v.pointer, epoch: v.epoch })
const stale = '此卷已变化，请重新核对。'
const notWriter = '本页只读，请先接管。'
const explain = (why: string) => {
  switch (why) {
    case 'lost-writer': case 'not-writer': case 'readonly': return notWriter
    case 'source-changed': case 'branch-changed': case 'head-moved': case 'stale': return stale
    case 'quota': return '本机空间不足，已锁定卷册，请导出诊断。'
    case 'forbidden': return '无权处置，此笔未入账。'
    default: return why
  }
}

// One G05 session for all domains. An unopened scene has no durable pointer
// (including throughout preview/cancel). Loading another book always forks;
// neither an imported world nor a reset destroys its predecessor.
export class GrandDesk {
  private state: GrandState
  private listeners = new Set<() => void>()
  private gifts = new WeakMap<GiftPreview, GiftPreview>()
  private imports = new WeakMap<MigrationPreview, Witness | null>()
  private battle: { challenge: ArenaChallenge; seen: Witness; sources: Record<string, string> } | null = null
  private rollback: Preview | null = null
  private unresolved: Attempt | null = null
  private dirty = false
  private closed = false
  private readonly channel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel(grandWorld) : null

  constructor(private port: Session) {
    this.state = this.read('已重读本机卷册。')
    if (this.channel) this.channel.onmessage = () => {
      if (this.closed) return
      if (this.state.pending) this.dirty = true
      else void this.run({ kind: 'refresh' })
    }
  }

  current = () => this.state
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }
  close() {
    this.closed = true
    this.battle = null
    this.listeners.clear()
    this.channel?.close()
    this.port.close()
  }
  exportRaw() { return this.port.exportRaw() }
  private read(message: string): GrandState {
    const view = this.port.query()
    const { mode, diagnostic } = this.port
    return { view, mode, diagnostic, message: diagnostic && diagnostic !== 'not-found' ? explain(diagnostic) : message,
      pending: false, uncertain: !!this.unresolved, game: view && inspectGrand(view.snapshot) }
  }
  private publish(state: GrandState) {
    this.state = state
    for (const fn of this.listeners) fn()
  }

  // An unsubmitted scene never advances the head. A branch change, another
  // command or takeover invalidates the opening, even with identical stats.
  challenge(purpose: ArenaPurpose): ArenaChallenge {
    const { pending, uncertain } = this.state
    const view = this.port.query()
    ensure(!this.closed && view && !pending && !uncertain && this.port.mode === 'writer', notWriter)
    ensure(equal(witness(view), witness(this.state.view)), stale)
    const challenge = arenaChallenge(view.snapshot, purpose, op(), Date.now())
    this.battle = { challenge, seen: witness(view)!, sources: { ...view.snapshot.sources } }
    return challenge
  }
  cancelArena(challenge: ArenaChallenge) {
    if (this.battle?.challenge === challenge) this.battle = null
  }

  preview(action: 'gift' | 'carry' | 'give'): GiftPreview {
    const { view } = this.state
    ensure(view && !this.state.pending && !this.unresolved && this.port.mode === 'writer', notWriter)
    const offer = { ...previewGift(view.snapshot, action, op(), Date.now()), ...witness(view)!,
      expectedSources: { ...view.snapshot.sources } }
    this.gifts.set(offer, structuredClone(offer))
    return offer
  }
  cancel(offer: GiftPreview) { this.gifts.delete(offer) }

  async previewMigration(bytes: Uint8Array | string, boundaryMs: number) {
    const { view, pending } = this.state
    ensure(!pending && !this.unresolved && (view ? this.port.mode === 'writer' :
      this.port.diagnostic === 'not-found'), notWriter)
    const seen = witness(view)
    const result = await previewMigration(bytes, boundaryMs)
    if (result.ok) this.imports.set(result, seen)
    return result
  }
  cancelMigration(offer: MigrationPreview) {
    this.imports.delete(offer)
    cancelMigration(offer)
  }

  async original(pointer?: string) {
    const v = pointer ? await this.port.readAt(pointer) : this.port.query()
    ensure(v, '没有原卷')
    return checkedOriginal(this.port, v)
  }

  private async proposal(view: View, next: Snapshot) {
    const offer = await this.port.previewImport(await encodeSave(next))
    if (this.port.mode !== 'writer' || !equal(witness(offer.current), witness(view))) {
      this.port.cancel(offer)
      throw Error(stale)
    }
    return offer
  }
  async previewRollback() {
    this.cancelRollback()
    const { view, pending } = this.state
    ensure(!pending && !this.unresolved && view?.forkedFrom && this.port.mode === 'writer', notWriter)
    await checkedOriginal(this.port, view)
    const prior = await this.port.readAt(view.forkedFrom)
    const ticket = await this.proposal(view, prior.snapshot)
    // G04 opening receipts are not player actions. Only list what has been
    // written since the verified import, leaving the archive itself readable.
    const start = await this.port.readAt(view.originalPointer!)
    const lost = view.snapshot.world.receipts.slice(start.snapshot.world.receipts.length)
      .filter(r => r.result.status === 'accepted').map(r => r.result.facts.at(-1)?.action ?? '卷中落笔')
    this.rollback = ticket
    return { lost, from: view.pointer, to: prior.pointer }
  }
  cancelRollback() {
    if (this.rollback) this.port.cancel(this.rollback)
    this.rollback = null
  }

  private async restore(offer: Preview, view: View) {
    ensure(equal(witness(view), witness(offer.current)), stale)
    const fork = await this.port.restore(offer)
    ensure(fork.branch !== view.branch && fork.forkedFrom === view.pointer &&
      equal(fork.snapshot, offer.target.snapshot), '分支回读不符')
    this.battle = null
    this.gifts = new WeakMap()
    this.imports = new WeakMap()
    this.cancelRollback()
    return fork
  }
  private async first(seed: Snapshot) {
    const previous = this.port
    ensure(previous.diagnostic === 'not-found', stale)
    try {
      this.port = await create(seed, grandDomain)
    } catch (error) {
      if (error instanceof Error && error.message === 'already-exists') {
        this.port = await open(grandWorld, grandDomain)
        throw Error('另一页已先开卷，请重读。')
      }
      throw error
    } finally {
      if (previous !== this.port) previous.close()
      if (this.closed) this.port.close()
    }
    const view = this.port.query()
    ensure(!this.closed && view && this.port.mode === 'writer', notWriter)
    return view
  }
  private async begin(action: Extract<GrandAction, { kind: 'legacy' | 'begin' }>, view: View | null) {
    ensure(!view || this.port.mode === 'writer', notWriter)
    if (action.kind === 'begin') {
      const seed = initialGrand(action.start, Date.now())
      if (!view) await this.first(seed)
      else await this.restore(await this.proposal(view, seed), view)
      return
    }
    const seen = this.imports.get(action.preview)
    ensure(seen !== undefined && equal(seen, witness(view)), stale)
    const proof = confirmed(action.preview)
    this.cancelMigration(action.preview)
    if (view && this.state.game?.migration) {
      ensure(sealed(view.snapshot)?.sha256 !== proof.sha256, '此原卷已迁入，不能重复核发。')
    }
    const seed = initialGrand('legacy', Date.now(), proof)
    // G05 requires a parent to atomically store import bytes with the new
    // branch. On first confirmation only, give it an explicitly unopened
    // parent (no player, claims or receipts). A failed import stays unopened.
    const parent = view ?? await this.first(unopened())
    const fork = await this.restore(await this.proposal(parent, seed), parent)
    await checkedOriginal(this.port, fork)
  }

  private attempt(view: View, a: GrandAction): Attempt {
    if (a.kind === 'retry') {
      ensure(this.unresolved, '没有待查回执')
      return this.unresolved
    }
    if (a.kind === 'arena') {
      const held = this.battle
      ensure(held && held.challenge === a.challenge && equal(held.seen, witness(view)), stale)
      this.cancelArena(a.challenge)
      const command = grandOrder(view.snapshot, a, a.challenge.id, Math.max(a.challenge.openedWall, Date.now()))
      return { command, branch: held.seen.branch, expectedSources: held.sources }
    }
    if (a.kind === 'confirm') {
      const saved = this.gifts.get(a.preview)
      this.cancel(a.preview)
      ensure(saved && equal(saved, a.preview) && saved.branch === view.branch &&
        saved.pointer === view.pointer && saved.epoch === view.epoch, stale)
      const quoted = previewGift(view.snapshot, saved.action, saved.command.operation, Date.now())
      // The authorization binds all material terms, not the two historical
      // wall stamps shown in the new movement's provenance. Do not silently
      // re-sign an altered price, a different title, or an ineligible asset.
      ensure(saved.after && equal(quoted.before, saved.before) &&
        equal({ ...quoted.after, history: null }, { ...saved.after, history: null }), stale)
      return { command: quoted.command, branch: saved.branch, expectedSources: saved.expectedSources }
    }
    if (a.kind === 'gift' && ['gift', 'carry', 'give'].includes(a.action)) throw Error('此笔不可逆，请先预览。')
    switch (a.kind) {
      case 'activities': case 'advance': case 'combat': case 'exercise': case 'field': case 'gift':
      case 'forge': case 'personal': case 'production': case 'resume': case 'theme': case 'voyage':
        return { command: grandOrder(view.snapshot, a, op(), Date.now()), branch: view.branch, expectedSources: view.snapshot.sources }
      default: throw Error('未知落笔')
    }
  }
  private async submit(view: View, action: GrandAction) {
    const attempt = this.attempt(view, action)
    this.unresolved = structuredClone(attempt)
    const { command, expectedSources, branch } = attempt
    const result = await this.port.submit(command, expectedSources, branch)
    const { receipt } = result
    if (receipt) {
      const fresh = this.port.query()
      const actual = fresh?.snapshot.world.receipts.find(r => r.command.operation === command.operation)
      ensure(fresh?.branch === branch && actual && equal(actual, receipt) && equal(command, actual.command),
        '回执与当前卷册不符')
    }
    if (result.kind === 'rejected' || receipt?.result.status === 'rejected') {
      this.unresolved = null
      throw Error(receipt?.result.status === 'rejected' ? receipt.result.reason : result.reason ?? '未获准')
    }
    ensure(receipt?.result.status === 'accepted', '回执未至')
    this.unresolved = null
    return result.kind === 'replay' ? '已核对原回执，不重复结算。' : '已落档。'
  }

  async run(action: GrandAction): Promise<boolean> {
    if (this.closed || this.state.pending || this.unresolved &&
      !['refresh', 'takeover', 'retry'].includes(action.kind)) return false
    const { view } = this.state
    this.publish({ ...this.state, pending: true, message: '正在核账…' })
    let message = ''
    let notify = false
    try {
      if (action.kind === 'refresh' || action.kind === 'takeover') {
        const taking = action.kind === 'takeover'
        if (this.port.diagnostic === 'not-found') {
          this.port.close()
          this.port = await open(grandWorld, grandDomain)
        }
        const next = taking ? await this.port.takeOver() : await this.port.refresh()
        ensure(next, this.port.diagnostic ?? '无卷册')
        ensure(!taking || this.port.mode === 'writer', notWriter)
        notify = taking
        message = taking ? '此页已接管。' : '已重读本机卷册。'
        if (this.unresolved) {
          const held = this.unresolved
          const found = next.snapshot.world.receipts.find(r => r.command.operation === held.command.operation)
          if (found && held.branch === next.branch && equal(found.command, held.command)) {
            this.unresolved = null
            message = found.result.status === 'accepted' ? '已核对原回执，不重复结算。' : explain(found.result.reason)
          } else if (held.branch !== next.branch || held.command.seen.value !== next.snapshot.world.version.value) {
            this.unresolved = null
            message = stale
          } else message = '尚未找到回执，可原号重试。'
        } else if (taking) {
          const game = inspectGrand(next.snapshot)
          const wall = Date.now()
          if (game && wall !== game.wall) {
            await this.submit(next, { kind: 'resume', wall })
            message = '已接管并结算离山时日。'
          }
        }
      } else if (action.kind === 'begin' || action.kind === 'legacy') {
        await this.begin(action, view)
        notify = true
        message = action.kind === 'legacy' ? '原件已封，试迁另卷落地。' : '新卷已启。'
      } else {
        ensure(view && this.port.mode === 'writer', notWriter)
        if (action.kind === 'rollback') {
          const ticket = this.rollback
          ensure(ticket, '请先预览回退')
          this.rollback = null
          await this.restore(ticket, view)
          message = '已从试迁之前另启一卷，迁入卷仍封存可查。'
        } else message = await this.submit(view, action)
        notify = true
      }
      return true
    } catch (error) {
      message = this.unresolved ? '回执待查，请重读或原号重试。'
        : explain(error instanceof Error ? error.message : '未能落笔')
      return false
    } finally {
      if (!this.closed) {
        const next = this.read(message)
        this.publish(next)
        if (notify || (view?.pointer !== next.view?.pointer && action.kind !== 'refresh')) {
          this.channel?.postMessage('reread')
        }
        if (this.dirty) {
          this.dirty = false
          void this.run({ kind: 'refresh' })
        }
      }
    }
  }
}

export async function openGrand() {
  const desk = new GrandDesk(await open(grandWorld, grandDomain))
  const { mode, game } = desk.current()
  const wall = Date.now()
  if (mode === 'writer' && game && wall !== game.wall) await desk.run({ kind: 'resume', wall })
  return desk
}
