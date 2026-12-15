import type { OperationId, WorldId } from '../../../game/contracts'
import { create, open, type Session, type View } from '../../runtime'
import { ensure } from '../../storage'
import { actionText, type HeavenAction, type HeavenRecord } from './runtimeState'
import { heavenCommand, heavenDomain, initialHeaven, recordOf } from './runtimeLedger'

export type { HeavenAction } from './runtimeState'
export type HeavenView = HeavenRecord & Readonly<{
  version: string; writer: boolean; pointer: string; branch: string; epoch: string; receipts: number
}>

export const heavenWorld = 'world:问鼎长生-g15'

// Retain this envelope, including seen branch and source revisions, until
// receipt. Reusing an envelope after a lost response is not a fresh action.
export function intent(view: View, action: HeavenAction, operation: OperationId = `op:g15:${view.pointer}`) {
  return {
    command: heavenCommand(view.snapshot, actionText(action), operation),
    sources: { ...view.snapshot.sources }, branch: view.branch,
  }
}

export type HeavenIntent = ReturnType<typeof intent>

function latest(session: Session): View {
  const view = session.query()
  ensure(view && !session.diagnostic, session.diagnostic ?? '档案不可用')
  return view
}

export function send(session: Session, input: HeavenIntent) {
  const { branch, sources, command } = input
  ensure(branch?.trim() && sources, '缺少原分支或所见来源')
  const { snapshot } = latest(session)
  if (command.seen.value === snapshot.world.version.value) {
    ensure(Object.keys(snapshot.sources).every(k => Object.hasOwn(sources, k)), '缺少所见物账版本')
  }
  return session.submit(command, sources, branch)
}

function bind(session: Session) {
  function read(): HeavenView {
    const { snapshot, branch, pointer, epoch } = latest(session)
    return {
      ...recordOf(snapshot), version: snapshot.world.version.value,
      writer: session.mode === 'writer', pointer, branch, epoch, receipts: snapshot.world.receipts.length,
    }
  }

  function prepare(action: HeavenAction) { return intent(latest(session), action) }

  async function submitPrepared(request: HeavenIntent) {
    const result = await send(session, request)
    ensure(result.kind !== 'rejected', result.reason ?? '该笔未落档')
    if (result.receipt?.result.status === 'rejected') throw Error(result.receipt.result.reason)
    return read()
  }

  return {
    read, prepare, submitPrepared,
    async submit(action: HeavenAction) { return submitPrepared(prepare(action)) },
    async takeover() { await session.takeOver(); return read() },
    async refresh() { await session.refresh(); return read() },
    close() { session.close() },
  }
}
export type HeavenSession = ReturnType<typeof bind>

export async function openHeaven(slot?: string): Promise<HeavenSession> {
  ensure(slot === undefined || /^[a-zA-Z0-9_-]{1,48}$/.test(slot), '试玩档名只收 1–48 位字母、数字、下划线或短横线')
  const id: WorldId = slot === undefined ? heavenWorld : `${heavenWorld}:${slot}`
  const domain = heavenDomain(id)
  let session = await open(id, domain)
  if (session.diagnostic === 'not-found') {
    session.close()
    try { session = await create(initialHeaven(id), domain) }
    catch (error) {
      if (!(error instanceof Error) || error.message !== 'already-exists') throw error
      session = await open(id, domain)
    }
  }
  // Missing is the only case that creates. Never replace an unverified save.
  if (session.diagnostic) {
    session.close()
    throw Error(session.diagnostic)
  }
  return bind(session)
}
