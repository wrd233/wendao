import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export const world = 'world:山中岁月-g13'
export const database = 'wendao.rebuild.g05:' + world

// Use one readonly IDB transaction in the isolated profile. Neither import the
// app nor ask its query API whether the write that we're testing succeeded.
async function published(name) {
  const list = await indexedDB.databases()
  if (list.length !== 1 || list[0].name !== name) throw Error('未找到唯一的山中岁月临时档')
  const read = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const opening = indexedDB.open(name)
  opening.onupgradeneeded = () => opening.transaction.abort()
  const db = await read(opening)
  try {
    const tables = ['records', 'debits', 'indexes', 'facts']
    const tx = db.transaction(['meta', ...tables], 'readonly')
    const head = await read(tx.objectStore('meta').get('head'))
    const [records, debits, indexes, facts] = await Promise.all(
      tables.map(table => read(tx.objectStore(table).get(head.pointer))),
    )
    return { head, records, debits, indexes, facts }
  } finally {
    db.close()
  }
}

function digest(value) {
  const json = JSON.stringify(value, (_, part) => part && typeof part === 'object' && !Array.isArray(part)
    ? Object.fromEntries(Object.keys(part).sort().map(k => [k, part[k]])) : part)
  return createHash('sha256').update(json).digest('hex')
}

export async function inspect(page, ui) {
  const { head, records, debits, indexes, facts } = await page.evaluate(published, database)
  const { assets, domain, sources, claims } = debits
  const { operations, changes, checksum, ...links } = indexes
  const { receipts, version } = records
  assert.equal(head.format, 'G05/1')
  assert.equal(head.world, world)
  assert.equal(records.world, world)
  assert.equal(links.branch, head.branch)
  assert.equal(links.pointer, head.pointer)
  assert.equal(checksum, head.checksum)
  const snapshot = { world: { ...records, assets }, domain, sources, claims }
  assert.equal(digest({ ...links, snapshot }), checksum, 'G05 四块重组后的 SHA-256 不符')
  assert.deepEqual(operations, receipts.map(r => r.command.operation))
  assert.equal(new Set(operations).size, operations.length)
  assert.deepEqual(changes, receipts.flatMap(r => r.result.changes))
  const events = receipts.flatMap(r => r.result.facts)
  assert.deepEqual(facts, events.map(({ event, source }) => ({ event, source })))
  assert.equal(new Set(events.map(f => f.event)).size, events.length)
  for (const [i, { result, command }] of receipts.entries()) {
    assert.equal(command.world, world)
    assert.equal(result.source, command.operation)
    assert.equal(result.status, 'accepted')
    if (i > 0) assert.equal(result.before.value, receipts[i - 1].result.after.value)
    assert.equal(BigInt(result.after.value), BigInt(result.before.value) + 1n)
  }
  if (receipts.length) assert.equal(receipts.at(-1).result.after.value, version.value)
  assert.equal(domain.format, 'G13/1')
  assert.deepEqual(domain.book.world.assets, assets, 'G04 实物与 G05 资产块不符')
  assert(assets.length && assets.every(a => Object.hasOwn(sources, a.subject)), '缺少实物或来源版本')
  const proof = {
    world, pointer: head.pointer, branch: head.branch, epoch: head.epoch, previous: links.previous, checksum,
    version: version.value, receipts: receipts.length, operation: operations.at(-1), events: events.length,
    assets: assets.length, assetsHash: digest(assets), domainHash: digest(domain),
  }
  for (const key of ['world', 'pointer', 'branch', 'version', 'receipts', 'epoch']) {
    assert.equal(ui[key], String(proof[key]), '画面与持久化头不符：' + key)
  }
  const { stock, shipment, lastBrew, shock } = domain
  for (const [key, value] of Object.entries({
    pills: stock.pills, stones: stock.stones, shock: Boolean(shock),
    ...(shipment && { shipping: shipment.status }), ...(lastBrew && { grade: lastBrew.grade }),
  })) assert.equal(ui[key], String(value), '画面与持久化领域不符：' + key)
  return { proof, domain, assets }
}
