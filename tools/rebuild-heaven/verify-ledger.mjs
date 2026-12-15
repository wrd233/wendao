import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export const world = 'world:问鼎长生-g15'
export const database = id => 'wendao.rebuild.g05:' + id

// Single readonly transaction over G05's *published* pointer. No calls to
// the game or its selector/replay code. Reject even a missing database.
async function readBlocks(name) {
  const dbs = await indexedDB.databases()
  if (dbs.length !== 1 || dbs[0].name !== name) throw Error('未找到唯一的临时 G15 世界')
  const read = req => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const request = indexedDB.open(name)
  request.onupgradeneeded = () => request.transaction.abort()
  const db = await read(request)
  try {
    const tables = ['records', 'debits', 'facts', 'indexes']
    const tx = db.transaction(['meta', ...tables], 'readonly')
    const head = await read(tx.objectStore('meta').get('head'))
    const data = await Promise.all(tables.map(t => read(tx.objectStore(t).get(head.pointer))))
    return [head, ...data]
  } finally {
    db.close()
  }
}

function digest(data) {
  const sorted = JSON.stringify(data, (_, obj) => obj && typeof obj === 'object' && !Array.isArray(obj)
    ? Object.fromEntries(Object.keys(obj).sort().map(key => [key, obj[key]])) : obj)
  return createHash('sha256').update(sorted).digest('hex')
}

export async function inspect(page, ui, id) {
  const [head, records, debits, facts, indexes] = await page.evaluate(readBlocks, database(id))
  const { domain, assets, claims, sources } = debits
  const { operations, changes, checksum, ...links } = indexes
  const { receipts, version } = records
  assert.equal(head.format, 'G05/1')
  assert.equal(head.world, id)
  assert.equal(records.world, id)
  assert.equal(head.pointer, links.pointer)
  assert.equal(head.branch, links.branch)
  assert.equal(head.checksum, checksum)
  const snapshot = { world: { ...records, assets }, domain, claims, sources }
  assert.equal(digest({ ...links, snapshot }), checksum, 'G05 原始块重组后的摘要不符')
  assert.deepEqual(operations, receipts.map(r => r.command.operation))
  assert.equal(new Set(operations).size, operations.length, '操作号复用')
  assert.deepEqual(changes, receipts.flatMap(r => r.result.changes))
  const events = receipts.flatMap(r => r.result.facts)
  assert.deepEqual(facts, events.map(({ event, source }) => ({ event, source })))
  assert.equal(new Set(facts.map(f => f.event)).size, facts.length, '事件号复用')
  for (const [i, { command, result }] of receipts.entries()) {
    assert.equal(command.world, id)
    assert.equal(result.status, 'accepted')
    assert.equal(result.source, command.operation)
    assert.equal(command.seen.value, result.before.value)
    if (i) assert.equal(result.before.value, receipts[i - 1].result.after.value)
    assert.equal(BigInt(result.after.value), BigInt(result.before.value) + 1n)
  }
  if (receipts.length) assert.equal(version.value, receipts.at(-1).result.after.value)
  assert.equal(domain.format, 'G15/1')
  const { trial, ascension: s } = domain
  assert.deepEqual(s.book.world.assets, assets, 'G04 实物与发布资产块不一致')
  assert(assets.length && assets.every(a => Object.hasOwn(sources, a.subject)))
  assert.equal(new Set(assets.map(a => a.subject)).size, assets.length, '重复实物')
  assert.equal(assets.find(a => a.subject === 'item:候潮')?.title.owner, 'person:清玄', '已赠器物归属改变')
  const state = {
    pointer: head.pointer, branch: head.branch, epoch: head.epoch, version: version.value, receipts: receipts.length,
    era: s.epoch, life: s.life, source: s.source, floor: s.floor, rank: s.rank, step: trial?.steps.length ?? 0,
  }
  const display = {
    ...state, world: id, trial: trial?.status ?? 'none', plane: s.plane, realm: s.realm, peak: s.peak, spirit: s.spirit,
  }
  for (const [key, value] of Object.entries(display)) {
    assert.equal(ui[key], String(value), '画面与存储不一致：' + key)
  }
  const balances = await page.locator('.h15-wallet b').allTextContents()
  assert.deepEqual(balances.map(text => Number(text.replaceAll(',', ''))), [s.spirit, s.source], '顶栏余额不符')
  const proof = {
    ...state, previous: links.previous, irreversible: links.irreversible, checksum, events: events.length,
    domainHash: digest(domain), assetsHash: digest(assets), operation: operations.at(-1),
    trial: trial?.status ?? null, spirit: s.spirit, plane: s.plane, read: s.read, peak: s.peak,
  }
  return { proof, trial, s, receipts, assets, claims }
}
