import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

// Browser-side probe. Never open a missing database; only inspect the isolated
// synthetic world created in this run. The fault case alone changes its head.
export async function blocks({ corruptPointer } = {}) {
  const name = 'wendao.rebuild.g05:world:山居第一炉-g07'
  const databases = await indexedDB.databases()
  if (databases.length !== 1 || databases[0].name !== name) throw Error('非独立 G07 测试库')
  const get = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const request = indexedDB.open(name)
  request.onupgradeneeded = () => request.transaction.abort()
  const db = await get(request)
  try {
    const tables = ['records', 'debits', 'facts', 'indexes']
    const tx = db.transaction(['meta', ...tables], corruptPointer ? 'readwrite' : 'readonly')
    const meta = tx.objectStore('meta')
    const head = await get(meta.get('head'))
    if (corruptPointer) {
      if (head.pointer !== corruptPointer) throw Error('测试指针已变化')
      head.checksum = '0'.repeat(64)
      await get(meta.put(head, 'head'))
    }
    const [records, debits, facts, indexes] = await Promise.all(
      tables.map(table => get(tx.objectStore(table).get(head.pointer))),
    )
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
    return { head, records, debits, facts, indexes }
  } finally {
    db.close()
  }
}

function digest(value) {
  const sorted = JSON.stringify(value, (_, part) => part && typeof part === 'object' && !Array.isArray(part)
    ? Object.fromEntries(Object.keys(part).sort().map(k => [k, part[k]])) : part)
  return createHash('sha256').update(sorted).digest('hex')
}

// Independently reconstruct and hash the G05 frame. No page APIs, domain
// selectors or product code are used to count persisted G04 materials.
export async function audit(page, ui) {
  const { head, records, debits, facts, indexes } = await page.evaluate(blocks)
  const { assets, domain, sources, claims } = debits
  const { receipts, cursor } = records
  const { checksum, operations, changes, ...links } = indexes
  const snapshot = { world: { ...records, assets }, domain, sources, claims }
  assert.equal(head.format, 'G05/1')
  assert.equal(head.world, 'world:山居第一炉-g07')
  assert.equal(records.world, head.world)
  assert.equal(links.pointer, head.pointer)
  assert.equal(links.branch, head.branch)
  assert.equal(checksum, head.checksum)
  assert.equal(digest({ ...links, snapshot }), checksum, 'IndexedDB 记录与存储摘要不一致')
  assert.deepEqual(operations, receipts.map(r => r.command.operation))
  assert.equal(new Set(operations).size, operations.length)
  assert.deepEqual(changes, receipts.flatMap(r => r.result.changes))
  const events = receipts.flatMap(r => r.result.facts)
  assert.deepEqual(facts, events.map(({ event, source }) => ({ event, source })))
  assert.equal(new Set(events.map(f => f.event)).size, events.length)
  assert(receipts.every(r => r.result.status === 'accepted'))
  assert.deepEqual(assets, domain.journal.book.world.assets)
  const stock = { herbs: 0n, inProcess: 0n, pills: 0n }
  for (const item of assets) {
    assert.deepEqual(item.title, { kind: 'sole', owner: 'person:山居主人' })
    assert.equal(item.quantity.unit, 'piece')
    if (item.state === 'in-process') {
      assert.match(item.subject, /^batch:入炉-\d+$/)
      stock.inProcess += BigInt(item.quantity.value)
    } else {
      assert.equal(item.state, 'stock')
      assert.match(item.subject, /^batch:(青灵草|聚气丹)-\d+$/)
      stock[item.subject.startsWith('batch:青灵草-') ? 'herbs' : 'pills'] += BigInt(item.quantity.value)
    }
  }
  const { herbs, inProcess, pills } = stock
  assert.equal(herbs + inProcess + 2n * pills, BigInt(domain.harvested), '草料不守恒')
  const timeMs = domain.attention.settledAt.value
  const firing = domain.journal.firings.at(-1)
  const inFlight = firing && !firing.finished
  const remainingMs = inFlight ? String(BigInt(firing.due.value) - BigInt(timeMs)) : ''
  assert.equal(Boolean(inFlight), inProcess !== 0n)
  const frame = {
    pointer: head.pointer, checksum, branch: head.branch, version: records.version.value,
    receipts: String(receipts.length), timeMs, remainingMs, herbs: String(herbs),
    inProcess: String(inProcess), pills: String(pills),
  }
  for (const [key, value] of Object.entries(frame)) assert.equal(ui[key], value, '画面与独立读库不符：' + key)
  const last = receipts.at(-1)
  if (timeMs === '490000') {
    assert.equal(last.result.changes.length, 0)
    assert(last.result.facts.some(f => f.kind === 'checkpoint' && f.at.value === timeMs))
    assert(domain.pending.some(e => e.action === '聚气丹入库' && e.at.value === '580000'))
  }
  return {
    ...frame, previous: links.previous, operation: operations.at(-1) ?? null,
    harvested: domain.harvested, facts: facts.length, actions: last?.result.facts.map(f => f.action) ?? [],
    materials: digest({ assets, carries: cursor.carries, firings: domain.journal.firings, pending: domain.pending }),
  }
}
