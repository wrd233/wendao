import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installProbe } from './browser-driver.mjs'
import { startDemo } from './demo.mjs'
import { seed, spent, claimed, settled, cuts } from './expected.mjs'

const temp = await realpath(tmpdir())
const repo = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
assert.ok(temp !== repo && !temp.startsWith(repo + sep), 'Set TMPDIR to a directory outside the repository')
const output = await mkdtemp(join(temp, 'g05-evidence-'))
console.log('G05 evidence:', output)
const work = await mkdtemp(join(temp, 'g05-browser-'))
// Chromium extraction, Playwright artifacts and both launches stay isolated.
process.env.TMPDIR = work
const report = { node: process.version, started: new Date().toISOString(), steps: [], matrix: [], errors: [] }
let service, context, browserOptions, chromium

async function configure() {
  const prefix = process.env.G05_BROWSER_DEPS || process.cwd()
  const require = createRequire(resolve(prefix, 'package.json'))
  chromium = require('playwright').chromium
  report.playwright = require('playwright/package.json').version
  let executablePath = process.env.G05_CHROMIUM
  if (!executablePath && !existsSync(chromium.executablePath())) {
    executablePath = await require('@sparticuz/chromium').executablePath()
  }
  if (executablePath) assert.ok(existsSync(executablePath), 'G05 Chromium executable missing')
  browserOptions = {
    executablePath, headless: true, serviceWorkers: 'block',
    env: { ...process.env, HOME: work, XDG_CACHE_HOME: work, XDG_CONFIG_HOME: work },
  }
}

async function launch() {
  context = await chromium.launchPersistentContext(join(work, 'profile'), browserOptions)
  context.setDefaultTimeout(10_000)
  report.chromium = context.browser().version()
  context.on('page', page => {
    page.on('pageerror', error => report.errors.push(error.message))
    page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text()) })
  })
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === new URL(service.url).origin) return route.continue()
    report.errors.push('Unexpected non-demo request')
    return route.abort()
  })
}

async function instrument(page) {
  await page.waitForFunction(() => Boolean(window.g05))
  await page.evaluate(installProbe)
}

async function tab() {
  const page = await context.newPage()
  await page.goto(service.url + '?verify')
  await instrument(page)
  return async (method, ...args) => {
    if (method === 'closePage') return page.close()
    if (method === 'reload') { await page.reload(); return instrument(page) }
    return page.evaluate(async ([method, args]) => {
      let timer
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('stalled: ' + method)), 10_000)
      })
      try { return await Promise.race([window.probe[method](...args), deadline]) }
      finally { clearTimeout(timer) }
    }, [method, args])
  }
}

function check(label, actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    assert.deepStrictEqual(actual[key], value, label + '.' + key + ': expected ' +
      JSON.stringify(value) + ', got ' + JSON.stringify(actual[key]))
  }
}

function rejected(result, ...allowed) {
  check('refused', result, { kind: 'rejected', changes: [] })
  assert.ok(allowed.includes(result.reason), 'unexpected reason: ' + result.reason)
}

function committed(result) {
  assert.equal(result.kind, 'committed')
  assert.equal(result.receipt.kind, 'receipt')
  assert.equal(result.receipt.result.status, 'accepted')
  assert.ok(result.changes.length > 0)
}

function replay(result, receipt) {
  check('replay', result, { kind: 'replay', changes: [], receipt })
}

function summary(view) {
  const { world } = view.snapshot
  const quantity = id => world.assets.find(a => a.subject === 'batch:' + id).quantity.value
  return { version: world.version.value, stock: quantity('stock'), reward: quantity('reward'),
    receipts: world.receipts.length, pointer: view.pointer, checksum: view.checksum, branch: view.branch }
}

// Independent assertions on IDB, not just the runtime's own integrity verdict.
function verifyRows(label, { rows, view, mode, diagnostic }, expected) {
  assert.ok(view && !diagnostic, label + ': ' + diagnostic)
  const { head, records, debits, facts, indexes, keys } = rows
  const { world, domain, sources, claims } = view.snapshot
  const { assets, receipts } = world
  check(label + '.head', head, { world: world.world, pointer: view.pointer,
    checksum: view.checksum, branch: view.branch, format: 'G05/1' })
  for (const key of Object.keys(keys)) assert.deepStrictEqual(keys[key], keys.records, label + '.orphan:' + key)
  assert.deepStrictEqual({ ...records, assets }, world, label + '.record')
  check(label + '.debits', debits, { assets, domain, sources, claims })
  const refs = receipts.flatMap(r => r.result.facts.map(({ event, source }) => ({ event, source })))
  assert.deepStrictEqual(facts, refs, label + '.facts')
  check(label + '.index', indexes, {
    pointer: view.pointer,
    operations: receipts.map(r => r.command.operation), changes: receipts.flatMap(r => r.result.changes),
    branch: view.branch, checksum: view.checksum, previous: view.previous, irreversible: view.irreversible,
  })
  const { operations, changes, checksum, ...identity } = indexes
  const payload = JSON.stringify({ ...identity, snapshot: view.snapshot }, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
  })
  assert.equal(createHash('sha256').update(payload).digest('hex'), checksum, label + '.sha256')
  const current = { label, world: world.world, mode, epoch: head.epoch, ...summary(view),
    operation: receipts.at(-1).command.operation,
    records: keys.records.length, facts: facts.length, indexed: operations.length, changes: changes.length }
  report.steps.push(current)
  check(label, current, expected)
  return current
}

const step = async (tab, label, expected) => verifyRows(label, await tab('checkpoint'), expected)
const identity = ({ pointer, checksum, branch }) => ({ pointer, checksum, branch })

async function visibleDemo() {
  const page = await context.newPage()
  await page.goto(service.url)
  async function read(label, expected, kind) {
    await page.waitForSelector('#mode[data-mode]', { state: 'attached' })
    if (kind) await page.waitForSelector('#result[data-kind=' + kind + ']')
    const fields = await page.evaluate(() => {
      const text = id => document.getElementById(id).textContent.trim()
      return { version: text('version'), stock: text('stock'), reward: text('reward'),
        receipts: Number(text('receipts')), pointer: text('pointer'), checksum: text('checksum'),
        operation: text('operation'), mode: document.getElementById('mode').dataset.mode }
    })
    assert.ok(fields.pointer && fields.checksum)
    report.steps.push({ label, ...fields })
    check(label, fields, expected)
    return fields
  }
  await read('ui.seed', { ...seed, mode: 'writer', operation: 'op:seed' })
  await page.click('#spend')
  await read('ui.spend', { ...spent, operation: 'op:spend-1' }, 'committed')
  await page.click('#claim')
  await page.waitForFunction(() => document.getElementById('operation').textContent.includes('claim'))
  const oracle = { ...settled, operation: 'op:claim-2' }
  if (process.env.G05_TAMPER === '1') oracle.reward = '2'
  const last = await read('ui.claim', oracle, 'committed')
  await page.click('#retry')
  await read('ui.retry', last, 'replay')
  await page.screenshot({ path: join(output, 'consumer.png'), fullPage: true })
  await page.reload()
  await read('ui.refresh', { ...settled, pointer: last.pointer, checksum: last.checksum })
  await page.close()
}

async function twoTabs() {
  const world = 'world:handoff'
  const a = await tab(), b = await tab()
  check('a', await a('attach', world, true), { mode: 'writer' })
  check('b', await b('attach', world), { mode: 'observer' })
  const start = await step(a, 'A.created', seed)
  const old = { ...seed, ...identity(start) }
  const observer = await b('submit', await b('pack', 'claim'))
  rejected(observer, 'not-writer')
  await step(b, 'B.observer-blocked', old)
  await a('suspend')
  const independent = await a('parallel', 'world:independent')
  committed(independent.result)
  verifyRows('A.other-world-during-plan', independent, claimed)
  check('B.takeover', await b('takeOver'), { mode: 'writer' })
  const taken = await step(b, 'B.took-over', old)
  assert.ok(BigInt(taken.epoch) > BigInt(start.epoch))
  const stale = await a('resume')
  assert.equal(stale.length, 2)
  for (const outcome of stale) rejected(outcome, 'lost-writer', 'not-writer')
  await step(a, 'A.late-and-queued-refused', old)
  report.handoff = { observer: observer.reason, priorWriter: stale.map(r => r.reason) }

  const debit = await b('pack', 'spend')
  const loss = await b('cut', 'after-commit', debit)
  assert.equal(loss.error?.message, 'cut:after-commit')
  assert.deepStrictEqual(loss.notifications, [])
  const paid = await a('checkpoint')
  const durable = verifyRows('A.read-without-notification', paid, spent)
  const receipt = paid.view.snapshot.world.receipts.at(-1)
  replay(await b('submit', debit), receipt)
  await step(b, 'B.retry-lost-receipt', { ...spent, ...identity(durable) })

  const award = await b('pack', 'claim')
  const success = await b('submit', award)
  committed(success)
  const after = await b('checkpoint')
  const result = verifyRows('B.claim', after, settled)
  const intact = { ...settled, ...identity(result) }
  assert.deepStrictEqual(after.notifications, [{ pointer: result.pointer, operation: award.command.operation }])
  await b('reload')
  await b('attach', world)
  await step(b, 'B.reload', intact)
  await b('takeOver')
  replay(await b('submit', award), success.receipt)
  await step(b, 'B.repeat-after-reload', intact)
  // A real page disappears while the proposal has not reached IndexedDB.
  await b('suspend')
  await b('closePage')
  await a('takeOver')
  await step(a, 'A.recovered-after-page-close', intact)

  await a('suspend')
  check('A.switch', await a('fenceQueue'), { mode: 'readonly' })
  const fenced = await a('resume')
  assert.equal(fenced.length, 2)
  for (const outcome of fenced) rejected(outcome, 'lost-writer', 'readonly')
  report.handoff.readonlyQueue = fenced.map(r => r.reason)
  rejected(await a('submit', await a('pack', 'spend')), 'readonly')
  await step(a, 'A.readonly', { ...intact, mode: 'readonly' })
  await context.close()
  await launch() // same temporary profile; entirely new Chromium process
  const c = await tab()
  await c('attach', world)
  await c('takeOver')
  const reboot = await c('checkpoint')
  verifyRows('C.browser-restart', reboot, intact)
  assert.deepStrictEqual(reboot.view.snapshot, after.view.snapshot)
  replay(await c('submit', award), success.receipt)
  await step(c, 'C.retry-after-restart', intact)
  await c('attach', 'world:independent')
  await step(c, 'C.other-world-after-restart', claimed)
  await c('closePage')
}

async function atomicity(page) {
  for (const [index, point] of cuts.entries()) {
    const id = 'world:' + point
    await page('attach', id, true)
    const before = await step(page, point + '.before', seed)
    const debit = await page('pack', 'spend')
    const cut = await page('cut', point, debit)
    assert.deepStrictEqual(cut.hits, cuts.slice(0, index + 1), point + ': missing fault boundary')
    assert.equal(cut.error?.message, 'cut:' + point, point + ': did not stop')
    assert.deepStrictEqual(cut.notifications, [])
    await page('attach', id)
    const fresh = await page('checkpoint')
    const committedBeforeCut = point === 'after-commit'
    const state = verifyRows(point + '.reopened', fresh,
      committedBeforeCut ? { ...spent, records: 2 } : { ...seed, ...identity(before), records: 1 })
    report.matrix.push({ point, injected: true, outcome: committedBeforeCut ? 'new' : 'old',
      label: state.label, noNotification: true, checkedIndexes: true })
    await page('takeOver')
    const retry = await page('submit', debit)
    if (committedBeforeCut) replay(retry, fresh.view.snapshot.world.receipts.at(-1))
    else committed(retry)
    await step(page, point + '.retry', { ...spent, records: 2 })
  }
}

async function admission(page) {
  await page('attach', 'world:admission', true)
  const initial = await step(page, 'admit.start', seed)
  const debit = await page('pack', 'spend')
  const stale = await page('pack', 'claim', 'op:stale')
  const foreign = structuredClone(debit)
  foreign.command.world = 'world:elsewhere'
  rejected(await page('submit', foreign), 'wrong-world')
  await step(page, 'admit.wrong-world', { ...seed, ...identity(initial) })
  committed(await page('submit', debit))
  const paid = await step(page, 'admit.debit', spent)
  rejected(await page('submit', await page('pack', 'claim', debit.command.operation)), 'conflict')
  await step(page, 'admit.conflict', { ...spent, ...identity(paid) })

  // Valid-world refusals are receipts, not business mutations. Replaying
  // them must not even append another rejection record.
  async function refuse(input, reason, expected) {
    const before = (await page('checkpoint')).view.snapshot
    const result = await page('submit', input)
    rejected(result, reason)
    check(reason, result.receipt.result, { status: 'rejected', reason, facts: [], changes: [] })
    const after = await page('checkpoint')
    const saved = verifyRows('admit.' + reason, after, expected)
    const withRejection = structuredClone(before)
    withRejection.world.receipts.push(result.receipt)
    assert.deepStrictEqual(after.view.snapshot, withRejection)
    replay(await page('submit', input), result.receipt)
    await step(page, 'admit.replay-' + reason, { ...expected, ...identity(saved) })
  }
  await refuse(stale, 'stale', { ...spent, receipts: 3 })
  const impostor = await page('pack', 'claim', 'op:unauthorized')
  impostor.command.actor = 'person:not-the-owner'
  await refuse(impostor, 'forbidden', { ...spent, receipts: 4 })
  const badSource = await page('pack', 'claim', 'op:source')
  badSource.sources['batch:reward'] = '0'
  await refuse(badSource, 'source-changed', { ...spent, receipts: 5 })
  committed(await page('submit', await page('pack', 'claim')))
  await step(page, 'admit.first-claim', { ...settled, receipts: 6 })
  await refuse(await page('pack', 'claim', 'op:different'), 'already-claimed', { ...settled, receipts: 7 })
}

async function diagnostics(page) {
  const id = 'world:quota'
  await page('attach', id, true)
  const before = await step(page, 'quota.start', seed)
  const debit = await page('pack', 'spend')
  const fault = await page('cut', 'quota', debit)
  assert.equal(fault.hits.at(-1), 'after-debit')
  assert.deepStrictEqual(fault.notifications, [])
  const quota = await page('diagnostics')
  check('quota', quota, { mode: 'readonly', diagnostic: 'quota', pointer: before.pointer, checksum: before.checksum })
  assert.ok(quota.rawBytes > 0)
  rejected(await page('submit', debit), 'readonly')
  await page('attach', id)
  await step(page, 'quota.reopened', { ...seed, ...identity(before), records: 1 })
  report.diagnostics = [{ kind: 'quota', ...quota }]

  // Keep the head, root version and writer identical. Only the entity version
  // is changed after the plan started. A check against cached state would pay.
  await page('attach', 'world:source-race', true)
  const base = await step(page, 'source.live-start', seed)
  await page('suspend')
  await page('changeSource')
  const [late, queued] = await page('resume')
  rejected(late, 'source-changed')
  rejected(queued, 'readonly', 'lost-writer')
  const damaged = await page('diagnostics')
  check('source.live-damage', damaged, { pointer: base.pointer, records: 1, stockVersion: '2',
    operations: 1, mode: 'readonly', diagnostic: 'checksum' })
  report.diagnostics.push({ kind: 'source-race', late: late.reason, queued: queued.reason, ...damaged })

  await page('attach', 'world:permission-race', true)
  const trusted = await step(page, 'permission.live-start', seed)
  await page('suspend', false)
  await page('revoke')
  const [revoked] = await page('resume')
  rejected(revoked, 'forbidden')
  await step(page, 'permission.revoked', { ...seed, ...identity(trusted) })

  for (const [kind, reason] of Object.entries({
    format: 'unknown-format', checksum: 'checksum', missing: 'missing-block:debits', index: 'index-mismatch',
  })) {
    const world = 'world:broken-' + kind
    await page('attach', world, true)
    const debit = await page('pack', 'spend')
    committed(await page('submit', debit))
    const current = await step(page, kind + '.before-damage', spent)
    const broken = await page('damage', kind)
    assert.equal(broken.rows.head.pointer, current.pointer)
    check(kind, broken, { mode: 'readonly', view: null })
    assert.ok(broken.diagnostic?.includes(reason), kind + ': ' + broken.diagnostic)
    const raw = await page('diagnostics')
    assert.ok(raw.rawBytes > 0)
    check('raw.' + kind, raw, { pointer: current.pointer, missing: kind === 'missing',
      checksum: kind === 'checksum' ? 'bad' : current.checksum,
      format: kind === 'format' ? 'G05/999' : 'G05/1', operations: kind === 'index' ? 0 : 2 })
    rejected(await page('submit', debit), 'readonly')
    // A corrupt active head may expose a separately verified previous
    // frame for inspection, never an automatic replacement or takeover.
    const fallback = summary(await page('readAt', broken.rows.indexes.previous))
    check(kind + '.verified-previous', fallback, { ...seed, pointer: broken.rows.indexes.previous })
    check(kind + '.still-damaged', await page('diagnostics'), { mode: 'readonly', pointer: current.pointer })
    report.diagnostics.push({ kind, ...raw, verifiedPrevious: fallback })
  }
}

async function recovery(page) {
  const id = 'world:recovery'
  await page('attach', id, true)
  const original = await step(page, 'restore.seed', seed)
  const debit = await page('pack', 'spend')
  committed(await page('submit', debit))
  const mid = await step(page, 'restore.debit', spent)
  const size = await page('save')
  assert.ok(size > 0)
  const award = await page('pack', 'claim')
  committed(await page('submit', award))
  const old = await step(page, 'restore.claim', settled)
  const previous = await page('preview', 'previous')
  check('restore.previous', summary(previous.target), { ...spent, ...identity(mid) })
  assert.deepStrictEqual(previous.lost, [award.command.operation])
  await page('cancel')
  await step(page, 'restore.cancelled', { ...settled, ...identity(old) })
  const undo = await page('preview', 'irreversible')
  assert.deepStrictEqual(undo.lost, [debit.command.operation, award.command.operation])
  check('restore.irreversible', summary(undo.target), { ...seed, ...identity(original) })
  await step(page, 'restore.preview-no-write', { ...settled, ...identity(old) })
  await page('restore')
  const fork = await step(page, 'restore.fork', seed)
  assert.notEqual(fork.branch, old.branch)
  assert.notEqual(fork.pointer, old.pointer)
  check('restore.pre-fork', summary(await page('readAt', old.pointer)), { ...settled, ...identity(old) })
  // Root and source versions now match the original command again. The
  // original branch tag is the only fence against a delayed pre-fork retry.
  rejected(await page('submit', debit), 'branch-changed')
  await step(page, 'restore.old-retry-blocked', { ...seed, ...identity(fork) })
  rejected(await page('submit', { command: debit.command, sources: debit.sources }), 'branch-changed')
  await step(page, 'restore.untagged-blocked', { ...seed, ...identity(fork) })
  committed(await page('submit', await page('pack', 'claim', 'op:new-branch')))
  const conflict = await step(page, 'restore.branch-write', claimed)
  check('restore.old-unchanged', summary(await page('readAt', old.pointer)), { ...settled, ...identity(old) })
  const candidate = await page('preview', 'import')
  check('import.readonly', summary(candidate.target), spent)
  assert.deepStrictEqual(candidate.lost, ['op:new-branch'])
  await page('cancel')
  await step(page, 'import.cancelled', { ...claimed, ...identity(conflict) })
  await page('preview', 'import')
  await page('restore')
  const restored = await step(page, 'import.accepted', spent)
  assert.notEqual(restored.branch, conflict.branch)
  await page('attach', id)
  await step(page, 'import.reopened', { ...spent, ...identity(restored) })
  check('import.old-branch', summary(await page('readAt', conflict.pointer)), { ...claimed, ...identity(conflict) })
  const bytes = await page('original', restored.pointer)
  check('raw-import', bytes, { size, identical: true })
  report.recovery = { previous: previous.lost, irreversible: undo.lost, conflict: candidate.lost, bytes }
}

try {
  await configure()
  service = await startDemo()
  await launch()
  await visibleDemo()
  await twoTabs()
  const page = await tab()
  await atomicity(page)
  await admission(page)
  await diagnostics(page)
  await recovery(page)
  assert.deepStrictEqual(report.errors, [], 'unexpected browser errors: ' + report.errors.join('; '))
  report.ok = true
} catch (error) {
  report.ok = false
  report.failure = error.message
  console.error(error)
  process.exitCode = 1
} finally {
  try { await context?.close() }
  finally {
    await service?.close()
    await rm(work, { recursive: true, force: true })
  }
  report.finished = new Date().toISOString()
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  console.log(JSON.stringify({ ok: report.ok, steps: report.steps.length, cuts: report.matrix.length,
    evidence: join(output, 'report.json') }))
}
