import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = join(here, '../../..')
const require = createRequire(import.meta.url)
const idb = process.env.FAKE_INDEXEDDB_PATH || 'fake-indexeddb'
const { IDBFactory } = require(idb)
const dependency = require(join(require.resolve(idb), '../../../package.json'))
assert.equal(dependency.name, 'fake-indexeddb')
globalThis.indexedDB = new IDBFactory()

async function load() {
  const outDir = await mkdtemp(join(tmpdir(), 'g19-stress-'))
  try {
    await build({
      root, configFile: false, envFile: false, publicDir: false, logLevel: 'warn',
      build: {
        ssr: join(here, 'stress-workload.ts'), outDir, emptyOutDir: false, target: 'node24',
        rollupOptions: { output: { entryFileNames: 'workload.mjs', inlineDynamicImports: true } },
      },
    })
    return await import(pathToFileURL(join(outDir, 'workload.mjs')).href)
  } finally { await rm(outDir, { recursive: true, force: true }) }
}

const { storage, runtime, sample, order, seed, workshop, worldId, checkSamples, marks, pointers } = await load()
const { create, open } = runtime
const { decodeSave, equal, hash } = storage
const base = '1e1e4fcdb9554bd7d76a9189deaaca1357ae5036'
assert(process.argv.length <= 3 && [undefined, '--baseline', '--retention'].includes(process.argv[2]))
const baseline = process.argv[2] === '--baseline'
const steps = baseline ? 500 : 2000
if (baseline) {
  // Never label the candidate as a measured pre-change control.
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  assert.equal(git('rev-parse', 'HEAD'), base)
  git('diff', '--exit-code', base, '--', 'src/game/contracts/', 'src/rebuild/runtime/', 'src/rebuild/storage/')
}
const round = value => +value.toFixed(3)

// Measure real WebCrypto calls *inside submit* only. No toy digest loop or
// substituted cryptography; restore the process-local method even on failure.
async function observeHashes(measurements, task) {
  const subtle = crypto.subtle
  const digest = subtle.digest
  subtle.digest = async function(algorithm, bytes) {
    const start = performance.now()
    const output = await digest.call(this, algorithm, bytes)
    if (algorithm === 'SHA-256') measurements.push({ ms: performance.now() - start, bytes: bytes.byteLength })
    return output
  }
  try { return await task() }
  finally { subtle.digest = digest }
}

function latency(interval) {
  const sorted = [...interval].sort((a, b) => a - b)
  const q = p => round(sorted[Math.ceil(p * sorted.length) - 1])
  return { n: sorted.length, p50: q(0.50), p95: q(0.95) }
}

async function metrics(session) {
  const raw = await session.exportRaw()
  const { databaseVersion, dump } = JSON.parse(new TextDecoder().decode(raw))
  const view = session.query()
  const stores = Object.fromEntries(dump.map(s => [s.name, s]))
  const { keys } = stores.records
  const current = keys.indexOf(view.pointer)
  assert.notEqual(current, -1)
  for (const name of pointers) assert.deepEqual(stores[name].keys, keys)
  assert(stores.originals.keys.includes(view.originalPointer))
  const metaRows = prefix => stores.meta.keys.filter(key => key.startsWith(prefix)).length
  const archivePages = metaRows('receipt-page:')
  const coldAnchors = metaRows('g19:anchor:')
  const counts = Object.fromEntries(dump.map(s => [s.name, s.keys.length]))
  const bytes = Object.fromEntries(dump.map(s => [s.name, Buffer.byteLength(JSON.stringify(s))]))
  const index = stores.indexes.values[current]
  const tail = stores.records.values[current].receipts.length
  const archived = index.archive?.count ?? 0
  assert.equal(archived + tail, view.snapshot.world.receipts.length)
  assert.equal(archived + tail, Number(view.snapshot.world.version.value))
  assert.equal(index.operations.length, tail)
  assert.equal(index.checksum, view.checksum)
  const frameBytes = pointers.reduce((total, name) =>
    total + Buffer.byteLength(JSON.stringify(stores[name].values[current])), 0)
  return {
    databaseVersion, counts, archivePages, coldAnchors, bytes, totalBytes: raw.byteLength, frameBytes,
    frameReceipts: tail, archived, version: view.snapshot.world.version.value,
    produced: view.snapshot.domain.produced,
  }
}

async function longRun() {
  let session = await create(seed(), workshop)
  const samples = []
  const elapsed = []
  const digests = []
  const milestones = []
  const original = await session.exportSave()
  const first = order(session.query().snapshot, 1)
  let firstReceipt, discarded
  try {
    await session.restore(await session.previewImport(original))
    for (let n = 1; n <= steps; n++) {
      const before = session.query()
      const command = order(before.snapshot, n)
      const result = await observeHashes(digests, async () => {
        const started = performance.now()
        const submitted = await session.submit(command, before.snapshot.sources, before.branch)
        elapsed.push(performance.now() - started)
        return submitted
      })
      if (n % 128 === 1) milestones.push([before.pointer, before.checksum])
      assert.equal(result.kind, 'committed', 'submit #' + n + ': ' + result.reason)
      assert.equal(result.receipt.command.operation, command.operation)
      assert.equal(result.changes.length, 1)
      if (n === 1) firstReceipt = result.receipt
      if (n === 350) {
        discarded = command
        const preview = await session.previewRollback('previous')
        assert.deepEqual(preview.lost, [command.operation])
        const fork = await session.restore(preview)
        assert.equal(fork.snapshot.domain.produced, 349)
        assert.notEqual(fork.branch, before.branch)
      }
      if (!marks.includes(n)) continue
      const head = session.query()
      const stats = await metrics(session)
      session.close()
      const start = performance.now()
      session = await open(worldId, workshop)
      const openMs = round(performance.now() - start)
      assert.equal(session.diagnostic, null)
      assert.equal(session.mode, 'observer')
      assert.equal(session.query().checksum, head.checksum)
      await session.takeOver()
      assert.equal(session.mode, 'writer')
      assert.equal(stats.produced, n - Number(n >= 350))
      assert.deepEqual(await session.original(head.pointer), original)
      const digestMs = latency(digests.map(d => d.ms))
      const maxDigestBytes = Math.max(...digests.splice(0).map(d => d.bytes))
      assert(digestMs.n >= elapsed.length && maxDigestBytes > 0, 'expected actual SHA-256 for each submission')
      if (!baseline) assert(maxDigestBytes <= 384 * 1024, 'unbounded SHA-256 input')
      const sample = { n, ...stats, submitMs: latency(elapsed.splice(0)), openMs, digestMs, maxDigestBytes }
      console.error(JSON.stringify(sample))
      if (!baseline && n > 256) {
        assert(stats.archivePages > 0 && stats.archived >= 256, 'missing archived receipts')
        assert(stats.frameReceipts > 0 && stats.frameReceipts <= 32, 'expected bounded receipt window')
      }
      samples.push(sample)
    }
    const end = session.query()
    // Prove pre-action anchors are addressable, not merely counted in meta.
    for (const [pointer, checksum] of milestones) assert.equal((await session.readAt(pointer)).checksum, checksum)
    const retry = await session.submit(first)
    assert.equal(retry.kind, 'replay')
    assert(equal(retry.receipt, firstReceipt))
    assert.equal(retry.changes.length, 0)
    const conflict = await session.submit({ ...first, input: { ...first.input, action: 'other' } })
    assert.equal(conflict.reason, 'conflict')
    assert.equal((await session.submit(discarded)).reason, 'branch-changed')
    assert.equal(session.query().pointer, end.pointer)
    const bytes = await session.exportSave()
    assert(equal((await decodeSave(bytes)).world, end.snapshot.world))
    const preview = await session.previewRollback('irreversible')
    const lastMarker = 1 + 128 * Math.floor((steps - 1) / 128)
    assert.equal(preview.target.pointer, end.irreversible)
    assert.deepEqual(preview.lost, Array.from({ length: steps - lastMarker + 1 }, (_, i) => 'op:produce:' + (lastMarker + i)))
    const fork = await session.restore(preview)
    assert.equal(fork.snapshot.domain.produced, lastMarker - 2)
    assert.equal(fork.forkedFrom, end.pointer)
    const back = await session.restore(await session.previewImport(bytes))
    assert(equal(back.snapshot, end.snapshot))
    assert.deepEqual(await session.original(back.pointer), bytes)
    assert.equal((await session.submit(first)).kind, 'replay')
    assert.equal(session.query().pointer, back.pointer)
    const checks = {
      submitted: steps, forkAfter: 350, verifiedMilestones: milestones.length, lastMarker, lostOnRollback: preview.lost.length,
      replay: retry.kind, changedPayload: conflict.reason, discarded: 'branch-changed',
      exportedBytes: bytes.byteLength, sha256: await hash(bytes),
      restored: back.snapshot.domain.produced, firstClaim: back.snapshot.claims['g19:first'],
    }
    return { samples, checks }
  } finally { session.close() }
}

const result = { node: process.version, fakeIndexedDB: dependency.version, base, baseline }
if (process.argv[2] !== '--retention') {
  const started = performance.now()
  const run = await longRun()
  Object.assign(result, run, { elapsedMs: round(performance.now() - started) })
  if (!baseline) result.bounds = checkSamples(run.samples)
}
if (!baseline) {
  const { verifyRetention } = await import('../storage/retention.verify.mjs')
  result.retention = await verifyRetention(storage, runtime, sample)
  const { verifyArchive } = await import('./archive.verify.mjs')
  result.archive = await verifyArchive({ storage, runtime, sample })
}
console.log(JSON.stringify(result, null, 2))
