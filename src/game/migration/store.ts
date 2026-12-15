import type { WorldId } from '../contracts'
import { create, open, type Domain, type Mode, type Options, type Preview, type View } from '../../rebuild/runtime'
import { Session } from '../../rebuild/runtime/session'
import {
  dbName, encodeSave, ensure, equal, hash, type Frame, type Repository, type Slot,
} from '../../rebuild/storage'
import { blank, originalBytes, prepareSave, unpack } from './ledger'
import { reviewed, type MigrationPreview, type MigrationReport } from './preview'

export interface MigrationRecord {
  pointer:string
  branch:string
  sha256:string
  fingerprint:string
  boundaryMs:number
  report:MigrationReport
}

const domain:Domain = {
  authorize:()=>false, plan:()=>{ throw Error('迁移库只接受已校验的整卷') },
  validate(snapshot) { unpack(snapshot) },
}

function record(view:View):MigrationRecord|null {
  const data = unpack(view.snapshot)
  return data && { ...data, pointer:view.pointer, branch:view.branch }
}

// Probe *only* this world's own name, and roll back an absent database's
// upgrade. Reading a preview never commits a seed or scans the classic store.
function exists(id:WorldId) {
  return new Promise<boolean>((resolve,reject)=>{
    const request = indexedDB.open(dbName(id))
    let absent = false
    request.onupgradeneeded = () => { absent = true; request.transaction!.abort() }
    request.onerror = event => {
      event.preventDefault()
      if (absent) resolve(false)
      else reject(request.error)
    }
    request.onsuccess = () => { request.result.close(); resolve(true) }
  })
}

function makeStore(id:WorldId, options:Options, memory?:Repository) {
  dbName(id)
  let session:Session|null = null
  let closed = false
  let choice:Preview|null = null
  let tail:Promise<void> = Promise.resolve()
  function queue<T>(run:()=>Promise<T>) {
    const call = tail.then(async()=>{ ensure(!closed,'迁移库已关闭'); return run() })
    tail = call.then(()=>undefined,()=>undefined)
    return call
  }
  async function acquire(write:boolean) {
    if (session) return session
    let current:Session
    if (memory) {
      if (!write) return null
      current = await new Session(id,memory,domain,options).start(blank(id))
    } else if (await exists(id)) {
      current = await open(id,domain,options)
    } else {
      if (!write) return null
      current = await create(blank(id),domain,options)
    }
    if (closed) { current.close(); throw Error('迁移库已关闭') }
    session = current
    return current
  }
  async function fresh(s:Session) {
    const view = await s.refresh()
    ensure(view, s.diagnostic ?? '分界快照不可读')
    return view
  }
  async function checkedOriginal(s:Session,pointer:string) {
    const view = await s.readAt(pointer)
    return originalBytes(await s.original(pointer),view.snapshot)
  }
  function dropChoice() {
    if (choice) session?.cancel(choice)
    choice = null
  }
  return {
    get mode():Mode|null { return session?.mode ?? null },
    get diagnostic():string|null { return session?.diagnostic ?? null },
    read() {
      return queue(async()=>{
        const s = await acquire(false)
        return s ? record(await fresh(s)) : null
      })
    },
    takeOver() {
      return queue(async()=>{
        dropChoice()
        const s = await acquire(false)
        if (!s) return null
        await s.takeOver()
        return record(await fresh(s))
      })
    },
    restore(input:MigrationPreview) {
      return queue(async()=>{
        const candidate = reviewed(input)
        dropChoice()
        const s = (await acquire(true))!
        const base = await fresh(s)
        ensure(s.mode === 'writer','当前只读，须显式接管')
        let target:Frame|null = base
        const visited = new Set<string>()
        // An older fork may already own this original. Reuse the frozen
        // boundary, never add its refund to the currently active wallet.
        while (target) {
          ensure(!visited.has(target.pointer),'历史分支成环')
          visited.add(target.pointer)
          const archived = unpack(target.snapshot)
          if (archived?.sha256 === candidate.sha256) {
            await checkedOriginal(s,target.pointer)
            ensure(archived.boundaryMs === candidate.boundaryMs,
              '此原件已于 ' + archived.boundaryMs + ' 分界（' + target.pointer + '），请复用原时点')
            if (target.pointer === base.pointer) return record(base)!
            break
          }
          target = target.forkedFrom ? await s.readAt(target.forkedFrom) : null
        }
        const snapshot = target?.snapshot ?? prepareSave(id,candidate)
        const ticket = await s.previewImport(await encodeSave(snapshot))
        ensure(ticket.current.pointer === base.pointer,'试迁期间分支已变，请重读')
        const after = await s.restore(ticket)
        await checkedOriginal(s,after.pointer)
        return record(after)!
      })
    },
    original(pointer:string) {
      return queue(async()=>{
        const s = await acquire(false)
        ensure(s,'暂无可验原件')
        return checkedOriginal(s,pointer)
      })
    },
    previewRollback() {
      return queue(async()=>{
        dropChoice()
        const s = await acquire(false)
        ensure(s,'尚无分界可退')
        const base = await fresh(s)
        ensure(base.forkedFrom && record(base),'尚无分界可退')
        const prior = await s.readAt(base.forkedFrom)
        const target = record(prior)
        if (target) await checkedOriginal(s,prior.pointer)
        // Imports are deliberately new G05 branches (no previous on them).
        // The old verified branch lives at forkedFrom; re-offer that snapshot
        // without its post-boundary actions or any reversed classic writes.
        choice = await s.previewImport(await encodeSave(prior.snapshot))
        ensure(choice.current.pointer === base.pointer,'分支已变，请重读')
        return { lost:[...choice.lost] as string[], target }
      })
    },
    cancelRollback() { dropChoice() },
    rollback() {
      return queue(async()=>{
        const s = await acquire(false)
        ensure(s && choice,'请先预览回退差异')
        const ticket = choice
        choice = null
        const after = await s.restore(ticket)
        const restored = record(after)
        if (restored) await checkedOriginal(s,after.pointer)
        return restored
      })
    },
    close() { closed=true; dropChoice(); session?.close() },
  }
}

export type MigrationStore = ReturnType<typeof makeStore>
export function openMigrationStore(id:WorldId='world:g16-migration', options:Options={}) {
  return makeStore(id,options)
}

// Node audit exercises the same G05 Session and wire codec. Only the final
// storage primitive is substituted; IDB timing is covered by browser tests.
export function createMemoryMigrationStore(options:Options={}) {
  let current:Slot|null = null
  const frames = new Map<string,Frame>()
  const originals = new Map<string,Uint8Array>()
  const repository:Repository = {
    async load() { ensure(current,'not-found'); return structuredClone(current) },
    async at(pointer) {
      const f = frames.get(pointer)
      ensure(f,'missing-frame')
      return structuredClone(f)
    },
    async write({ original,base,next,owner,active,review,fault }) {
      ensure(equal(base,current),'head-moved')
      if (base) { ensure(base.head.owner===owner,'lost-writer'); review?.(structuredClone(base.frame.snapshot)) }
      for (const phase of ['before-facts','after-facts','before-debit','after-debit',
        'before-index','after-index','before-pointer','after-pointer'] as const) {
        ensure(active(),'lost-writer')
        fault?.(phase)
      }
      ensure(active() && !frames.has(next.pointer),'lost-writer')
      current = { frame:structuredClone(next), head:{ format:'G05/1', pointer:next.pointer,
        owner, epoch:base?.head.epoch ?? '1', world:next.snapshot.world.world, branch:next.branch, checksum:next.checksum } }
      frames.set(next.pointer,current.frame)
      if (original) originals.set(next.pointer,original.slice())
    },
    async transfer(base,owner) {
      if (!current || !equal(base,current.head)) return false
      current.head = { ...base, owner, epoch:String(BigInt(base.epoch)+1n) }
      return true
    },
    async original(pointer) {
      const frame = await this.at(pointer)
      const bytes = frame.originalPointer && originals.get(frame.originalPointer)
      ensure(bytes && await hash(bytes) === frame.originalHash,'original-checksum')
      return bytes.slice()
    },
    async raw() { return new TextEncoder().encode(JSON.stringify(current)) },
    close() {},
  }
  return makeStore('world:g16-memory',options,repository)
}
