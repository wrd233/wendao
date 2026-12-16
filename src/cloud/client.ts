import { meridianKey } from '../engine/meridianDao/archive'
import { SAVE_KEY, serializeSave } from '../engine/saveEngine'
import { saveSession } from '../store/saveSession'
import { useWorldStore } from '../store/worldStore'
import { packLocal, rebindJournal, unpackCloud, type Snapshot } from './envelope'
import {
  MAX_CLOUD_BYTES, isCloudHead, isCloudRecord, isCloudWrite, type CloudHead, type CloudRecord, type CloudSummary,
} from './protocol'
import { bindingKey, journalBackupKey, recoverCloudRestore, restoreSlots, txKey } from './recovery'
import { CloudFailure, decryptSave, deriveSeal, encryptSave, normalizeSeal } from './seal'

export { generateSeal, normalizeSeal } from './seal'
export type { CloudHead, CloudSummary } from './protocol'

interface Binding { seal: string; rev: number; updatedAt: number }
export interface CloudPreview {
  local: { summary: CloudSummary; updatedAt: number }
  remote: CloudHead
}

type Keys = Awaited<ReturnType<typeof deriveSeal>>
const offline = '山雾未散，云阁暂隔；本地玉匣与存档码备份照常可用。'
const full = '本机难以落笔，请先留好存档码。'
const stale = '卷页已有变化，请重新寻卷对照。'
const tooBig = '此卷太长，暂不能入云阁。请以本地存档码备份。'
const fail = (message: string): never => { throw new CloudFailure(message) }
export const cloudErrorMessage = (error: unknown) => error instanceof CloudFailure ? error.message : full
const device = () => globalThis.matchMedia?.('(pointer: coarse)').matches ? '掌中卷' : '案头卷'
const consistent = (a: CloudSummary, b: CloudSummary) =>
  a.realmName === b.realmName && a.lifeNumber === b.lifeNumber && a.bestWave === b.bestWave &&
  a.hasMeridianJournal === b.hasMeridianJournal && a.deviceLabel === b.deviceLabel
const size = (s: string) => new TextEncoder().encode(s).length

export function getBinding(): Binding | null {
  try {
    const raw = localStorage.getItem(bindingKey)
    if (!raw) return null
    const b: unknown = JSON.parse(raw)
    if (!b || typeof b !== 'object' || !('seal' in b && 'rev' in b && 'updatedAt' in b) ||
        typeof b.seal !== 'string' || typeof b.rev !== 'number' || !Number.isSafeInteger(b.rev) || b.rev < 1 ||
        typeof b.updatedAt !== 'number' || !Number.isSafeInteger(b.updatedAt) || b.updatedAt < 0) return null
    return { seal: normalizeSeal(b.seal), rev: b.rev, updatedAt: b.updatedAt }
  } catch { return null }
}

function set(key: string, raw: string | null) {
  if (raw === null) localStorage.removeItem(key)
  else localStorage.setItem(key, raw)
  if (localStorage.getItem(key) !== raw) fail(full)
}

let conflict: { seal: string; expected: number; binding: string | null; epoch: number } | undefined
export function unbindSeal() {
  set(bindingKey, null)
  conflict = undefined
}

function ready() {
  const world = useWorldStore.getState()
  if (world.saveStatus !== 'ready' || localStorage.getItem(SAVE_KEY) !== saveSession.original() ||
      localStorage.getItem(txKey) !== null) fail('请先确认本机原卷完整，并从持卷的一页入山。')
  return world
}

function localSnapshot() {
  const world = ready()
  return packLocal(serializeSave(world, world.lastSavedAt), device())
}

async function responseData(response: Response): Promise<unknown> {
  const cap = MAX_CLOUD_BYTES + 1024
  if (Number(response.headers.get('content-length')) > cap) return fail(tooBig)
  const reader = response.body?.getReader()
  if (!reader) return fail(offline)
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let length = 0, text = ''
  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      length += chunk.value.length
      if (length > cap) {
        void reader.cancel().catch(() => {})
        return fail(tooBig)
      }
      text += decoder.decode(chunk.value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } finally { reader.releaseLock() }
}

async function request(keys: Keys, body?: string, signal?: AbortSignal) {
  const abort = new AbortController()
  const stop = () => abort.abort()
  const timer = setTimeout(stop, 12000)
  signal?.addEventListener('abort', stop)
  try {
    if (signal?.aborted) return fail(offline)
    const response = await fetch('/api/cloud-save', {
      method: body ? 'PUT' : 'GET', body, cache: 'no-store', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', mode: 'same-origin', signal: abort.signal,
      headers: { 'x-seal-key': keys.sealKey, 'x-seal-proof': keys.proof,
        ...(body && { 'Content-Type': 'application/json' }) },
    })
    if (response.status === 413) return fail(tooBig)
    if (response.status === 429) return fail('山门暂歇，请稍候片刻再来。')
    if (![200, 409, 404].includes(response.status)) return fail(offline)
    if (!response.headers.get('Content-Type')?.includes('application/json')) return fail(offline)
    const value = await responseData(response)
    if (response.status === 404) {
      if (value && typeof value === 'object' && 'error' in value && value.error === 'not-found') {
        return fail('云阁未寻到这一卷，请核对四词与次序。')
      }
      return fail(offline)
    }
    return { value, status: response.status }
  } catch (e) {
    if (e instanceof CloudFailure) throw e
    return fail(offline)
  } finally {
    signal?.removeEventListener('abort', stop)
    clearTimeout(timer)
  }
}

async function readRemote(keys: Keys, signal?: AbortSignal) {
  const { value, status } = await request(keys, undefined, signal)
  if (status !== 200 || !isCloudRecord(value)) return fail(offline)
  return value
}

export async function uploadSeal(input: string, expectedRev?: number, signal?: AbortSignal):
    Promise<{ kind: 'stored' | 'conflict'; head: CloudHead }> {
  const seal = normalizeSeal(input)
  const epoch = ready().saveEpoch
  const binding = localStorage.getItem(bindingKey)
  const current = getBinding()
  const rev = expectedRev ?? current?.rev
  if (rev === undefined || (rev !== 0 && current?.seal !== seal)) return fail(stale)
  // A new, colliding seal must never acquire an existing cloud's write revision.
  if (expectedRev && (conflict?.seal !== seal || conflict.expected !== expectedRev ||
      conflict.binding !== binding || conflict.epoch !== epoch)) return fail(stale)
  conflict = undefined
  const keys = await deriveSeal(seal)
  const world = ready()
  if (world.saveEpoch !== epoch || localStorage.getItem(bindingKey) !== binding || signal?.aborted) return fail(stale)
  world.saveNow()
  const main = saveSession.original()
  if (!main || ready().saveEpoch !== epoch) return fail(full)
  const snapshot = packLocal(main, device())
  const encrypted = await encryptSave(keys, rev + 1, snapshot.summary, JSON.stringify(snapshot.env))
  const write = { ...encrypted, expectedRev: rev }
  const body = JSON.stringify(write)
  if (size(body) > MAX_CLOUD_BYTES) return fail(tooBig)
  if (!isCloudWrite(write) || ready().saveEpoch !== epoch || localStorage.getItem(bindingKey) !== binding) return fail(stale)
  const { value, status } = await request(keys, body, signal)
  if (!isCloudHead(value) || ready().saveEpoch !== epoch || localStorage.getItem(bindingKey) !== binding) return fail(stale)
  if (status === 409) {
    if (value.rev <= rev) return fail(stale)
    if (rev) {
      // Do not offer destructive resolution on a forged conflict summary.
      const proof = await readRemote(keys, signal)
      if (proof.rev !== value.rev || proof.updatedAt !== value.updatedAt ||
          !consistent(proof.summary, value.summary)) return fail(stale)
      openRecord(await decryptSave(keys, proof), proof)
      if (ready().saveEpoch !== epoch || localStorage.getItem(bindingKey) !== binding || signal?.aborted) return fail(stale)
      conflict = { seal, expected: value.rev, binding, epoch }
    }
    return { kind: 'conflict', head: value }
  }
  if (value.rev !== rev + 1 || !consistent(value.summary, snapshot.summary)) return fail(stale)
  set(bindingKey, JSON.stringify({ seal, rev: value.rev, updatedAt: value.updatedAt }))
  return { kind: 'stored', head: value }
}

interface Ticket {
  seal: string
  binding: string | null
  epoch: number
  remote: CloudRecord
  local: CloudSummary
  journal: string | null
}
const tickets = new WeakMap<CloudPreview, Ticket>()

function openRecord(plain: string, remote: CloudRecord) {
  const snapshot = unpackCloud(plain, remote.summary.deviceLabel)
  if (!consistent(snapshot.summary, remote.summary)) return fail('云卷题签与正文不合，未替换原卷。')
  return snapshot
}

export async function previewSeal(input: string, signal?: AbortSignal): Promise<CloudPreview> {
  const seal = normalizeSeal(input)
  const binding = localStorage.getItem(bindingKey)
  const epoch = ready().saveEpoch
  const keys = await deriveSeal(seal)
  const remote = await readRemote(keys, signal)
  const current = getBinding()
  if (current?.seal === seal && current.rev > remote.rev) return fail(stale)
  openRecord(await decryptSave(keys, remote), remote)
  if (ready().saveEpoch !== epoch || localStorage.getItem(bindingKey) !== binding || signal?.aborted) return fail(stale)
  const { summary, updatedAt } = localSnapshot()
  const preview = {
    local: { summary: { ...summary }, updatedAt },
    remote: { summary: { ...remote.summary }, updatedAt: remote.updatedAt, rev: remote.rev },
  }
  tickets.set(preview, { seal, binding, epoch, remote, local: summary, journal: localStorage.getItem(meridianKey) })
  return preview
}

// Keep all writes synchronous under the game's exclusive writer lock. The
// only commit point is saveSession's guarded main write, after beforeReplace.
function replace(incoming: Snapshot, binding: Binding | null) {
  const world = ready()
  world.saveNow()
  ready()
  const prior = saveSession.original()
  if (!prior) return fail(full)
  const backup = packLocal(prior, device())
  const journal = rebindJournal(incoming.page, prior)
  const undo = JSON.stringify([prior, ...restoreSlots.map(k => localStorage.getItem(k))])
  try {
    set(txKey, undo)
    set(journalBackupKey, JSON.stringify(backup.env))
    set(meridianKey, journal)
    set(bindingKey, binding ? JSON.stringify(binding) : null)
    if (saveSession.write(incoming.env.mainSaveRaw, true) !== 'ready') fail(full)
  } catch {
    try { recoverCloudRestore() } catch { useWorldStore.setState({ saveStatus: 'stale' }) }
    return fail(full)
  }
  // The retiring view must not autosave a stale body on pagehide.
  useWorldStore.setState({ saveStatus: 'stale', saveEpoch: world.saveEpoch + 1 })
  conflict = undefined
  localStorage.removeItem(txKey)
  location.reload()
}

export async function restoreSeal(preview: CloudPreview, signal?: AbortSignal) {
  const ticket = tickets.get(preview)
  if (!ticket) return fail(stale)
  tickets.delete(preview)
  const { seal, remote, epoch, binding, local, journal } = ticket
  const keys = await deriveSeal(seal)
  const latest = await readRemote(keys, signal)
  if (latest.rev !== remote.rev || latest.updatedAt !== remote.updatedAt ||
      latest.iv !== remote.iv || latest.ciphertext !== remote.ciphertext) return fail(stale)
  const incoming = openRecord(await decryptSave(keys, latest), latest)
  if (ready().saveEpoch !== epoch || localStorage.getItem(bindingKey) !== binding ||
      localStorage.getItem(meridianKey) !== journal || !consistent(local, localSnapshot().summary) ||
      signal?.aborted || document.hidden) return fail(stale)
  replace(incoming, { seal, rev: latest.rev, updatedAt: latest.updatedAt })
}

// A local import of an unrelated code retains its original behaviour. Only
// the exact beforeReplace bytes may restore the corresponding journal too.
export function restoreLocalBackup(raw: string): boolean {
  if (saveSession.beforeReplace() !== raw) return false
  const backup = localStorage.getItem(journalBackupKey)
  if (!backup) return false
  const value: unknown = JSON.parse(backup)
  if (!value || typeof value !== 'object' || !('mainSaveRaw' in value) || value.mainSaveRaw !== raw) return false
  replace(unpackCloud(backup, device()), null)
  return true
}
