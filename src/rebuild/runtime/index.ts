import type { WorldId } from '../../game/contracts'
import { checked, connect, type Snapshot } from '../storage'
import type { Domain } from './commands'
import { Session, type Options } from './session'

export type { Json, Snapshot, Fault } from '../storage'
export type { Decision, Domain, Result } from './commands'
export type { Mode, View, Preview, Session, Options } from './session'

async function start(id: WorldId, domain: Domain, options?: Options, seed?: Snapshot) {
  const storage = await connect(id, options?.keepRecent)
  const session = new Session(id, storage, domain, options)
  try { return await session.start(seed) }
  catch (error) { session.close(); throw error }
}

export function create(initial: Snapshot, domain: Domain, options?: Options): Promise<Session> {
  const seed = checked(initial)
  return start(seed.world.world, domain, options, seed)
}

export function open(id: WorldId, domain: Domain, options?: Options): Promise<Session> {
  return start(id, domain, options)
}
