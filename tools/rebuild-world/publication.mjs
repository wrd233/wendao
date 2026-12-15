import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const scoped = label => 'wendao.rebuild.g05:world:g16-' + label
export const digest = bytes => createHash('sha256').update(bytes).digest('hex')

// No real browser profile is ever attached. Flag even a read; looking only
// at keys after the run would miss transient writes or unintentional scans.
export async function observeStorage(context, log) {
  await context.exposeBinding('g16UnexpectedStorage', (_, value) => log.storageViolations.push(value))
  await context.addInitScript(allowed => {
    for (const key of ['localStorage', 'sessionStorage']) {
      const d = Object.getOwnPropertyDescriptor(window, key)
      Object.defineProperty(window, key, { ...d, get() {
        void window.g16UnexpectedStorage(key)
        return d.get.call(this)
      } })
    }
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (db, ...args) {
      if (!allowed.includes(db)) void window.g16UnexpectedStorage('indexedDB:' + db)
      return open.call(this, db, ...args)
    }
  }, ['travel', 'migration'].map(scoped))
}

function ordered(value) {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(ordered)
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, ordered(value[k])]))
}

// Independent verifier: read the immutable blocks at the pointer actually
// published to IndexedDB and recompute both G05 and the nested legacy hashes.
export async function publication(page, label) {
  const read = await page.evaluate(async name => {
    const request = req => new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    if (!(await indexedDB.databases()).some(d => d.name === name)) return null
    const db = await request(indexedDB.open(name))
    try {
      const stores = ['records', 'facts', 'debits', 'indexes']
      const tx = db.transaction(['meta', 'originals', ...stores], 'readonly')
      const head = await request(tx.objectStore('meta').get('head'))
      const [records, facts, debits, indexes] = await Promise.all(stores.map(table =>
        request(tx.objectStore(table).get(head.pointer))))
      const original = indexes.originalPointer
        ? Array.from(await request(tx.objectStore('originals').get(indexes.originalPointer))) : null
      const frames = await request(tx.objectStore('records').count())
      return { head, records, facts, debits, indexes, original, frames }
    } finally { db.close() }
  }, scoped(label))
  if (!read) return null
  const { head, records, facts, debits, indexes, original, frames } = read
  const { operations, changes, checksum, ...links } = indexes
  const { assets, claims, sources, domain } = debits
  const snapshot = { world: { ...records, assets }, domain, sources, claims }
  assert.equal(head.world, 'world:g16-' + label)
  assert.equal(records.world, head.world)
  assert.equal(links.branch, head.branch)
  assert.equal(links.pointer, head.pointer)
  assert.equal(head.checksum, checksum)
  assert.equal(digest(JSON.stringify(ordered({ ...links, snapshot }))), checksum)
  assert.deepEqual(operations, records.receipts.map(r => r.command.operation))
  assert.equal(new Set(operations).size, operations.length)
  assert.deepEqual(changes, records.receipts.flatMap(r => r.result.changes))
  assert.deepEqual(facts, records.receipts.flatMap(r => r.result.facts.map(({ event, source }) => ({ event, source }))))
  assert(Object.values(claims).every(op => operations.includes(op)))
  const stamp = { label, pointer: head.pointer, branch: head.branch, checksum, frames, version: records.version.value }
  if (label === 'travel') {
    assert.deepEqual(assets, [])
    assert.deepEqual(claims, {})
    assert.equal(sources['batch:g16-travel'], stamp.version)
    assert.equal(records.receipts.filter(r => r.result.status === 'accepted').length, Number(stamp.version))
    return { ...stamp, ...domain }
  }
  assert(original, '缺少已导入的原件')
  const wire = Buffer.from(original)
  assert.equal(digest(wire), links.originalHash)
  const { content, checksum: outer } = JSON.parse(wire.toString())
  assert.equal(digest(content), outer)
  const inner = JSON.parse(content)
  assert.deepEqual(inner.domain, domain)
  assert.deepEqual(JSON.parse(inner.world), snapshot.world)
  const bytes = Buffer.from(domain.original, 'base64')
  assert.equal(digest(bytes), domain.sha256)
  const classic = JSON.parse(bytes.toString())
  const report = JSON.parse(domain.report)
  assert.equal(report.version, classic.schemaVersion)
  const movements = JSON.parse(domain.movements)
  const wallet = name => movements.filter(m => m.request.action.kind === 'receive' &&
    m.request.action.material.name === name).reduce((sum, m) => sum + Number(m.request.quantity.value), 0)
  assert.equal(wallet('道果'), report.fruitAfter)
  assert.equal(wallet('仙源'), report.sourceAfter)
  assert.equal(Object.keys(claims).length, report.refunds.length)
  return {
    ...stamp, sha256: domain.sha256, bytes: bytes.length, versionEntered: classic.schemaVersion,
    wallet: [wallet('道果'), wallet('仙源')], levels: [report.tower, report.abyss],
    claims: Object.keys(claims).length, previous: links.forkedFrom,
  }
}
