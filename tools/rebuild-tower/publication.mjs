import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const name = 'wendao.rebuild.g05:world:G12'

// A clean context cannot contain a real save. Observe reads as well as writes;
// simply checking localStorage at exit would miss a read or a transient write.
export async function monitorStorage(context, log) {
  await context.exposeBinding('recordUnexpectedStorage', (_, key) => log.storageViolations.push(key))
  await context.addInitScript(allowed => {
    for (const key of ['sessionStorage', 'localStorage']) {
      const descriptor = Object.getOwnPropertyDescriptor(window, key)
      Object.defineProperty(window, key, {
        ...descriptor, get() {
          void window.recordUnexpectedStorage(key)
          return descriptor.get.call(this)
        },
      })
    }
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (db, ...rest) {
      if (db !== allowed) void window.recordUnexpectedStorage('indexedDB:' + db)
      return open.call(this, db, ...rest)
    }
  }, name)
}

function sorted(value) {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(sorted)
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, sorted(value[k])]))
}

// No login, session or game call. Reassemble the IDB publication by its actual
// head, independently verify its seal, then compare UI values with G04 legs.
export async function publication(page) {
  const { head, records, facts, debits, indexes } = await page.evaluate(async dbName => {
    const request = r => new Promise((resolve, reject) => {
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    if (!(await indexedDB.databases()).some(db => db.name === dbName)) throw Error('缺少已发布的 G05 世界')
    const db = await request(indexedDB.open(dbName))
    try {
      const stores = ['records', 'facts', 'debits', 'indexes']
      const tx = db.transaction(['meta', ...stores], 'readonly')
      const head = await request(tx.objectStore('meta').get('head'))
      const [records, facts, debits, indexes] = await Promise.all(stores.map(s =>
        request(tx.objectStore(s).get(head.pointer))))
      return { head, records, facts, debits, indexes }
    } finally { db.close() }
  }, name)
  const { operations, changes, checksum, ...chain } = indexes
  const { assets, domain, sources, claims } = debits
  const snapshot = { world: { ...records, assets }, domain, sources, claims }
  assert.equal(head.world, 'world:G12')
  assert.equal(records.world, head.world)
  assert.equal(domain.format, 'G12/1')
  assert.equal(chain.pointer, head.pointer)
  assert.equal(chain.branch, head.branch)
  assert.equal(head.checksum, checksum)
  const digest = createHash('sha256').update(JSON.stringify(sorted({ ...chain, snapshot }))).digest('hex')
  assert.equal(checksum, digest, '已发布快照与 G05 摘要不符')
  assert.deepEqual(operations, records.receipts.map(r => r.command.operation))
  assert.equal(new Set(operations).size, operations.length)
  assert.deepEqual(changes, records.receipts.flatMap(r => r.result.changes))
  assert.deepEqual(facts, records.receipts.flatMap(r => r.result.facts.map(({ event, source }) => ({ event, source }))))
  assert(records.receipts.every(r => r.result.status === 'accepted'))
  assert(Object.values(claims).every(op => operations.includes(op)))

  const lots = new Map()
  for (const movement of domain.history) {
    for (const leg of movement.legs) {
      assert.deepEqual(leg.before, lots.get(leg.subject) ?? null, '物账前后不连：' + leg.subject)
      if (!leg.after) lots.delete(leg.subject)
      else lots.set(leg.subject, leg.after)
    }
  }
  assert.equal(lots.size, assets.length)
  const collected = { 塔内首破: {}, 镇妖产路: {}, 浅岸独采: {} }
  const pills = {}
  for (const asset of assets) {
    assert(Object.hasOwn(sources, asset.subject))
    const lot = lots.get(asset.subject)
    assert.deepEqual(lot.asset, asset)
    if (['燃血', '玉露'].includes(lot.material.name)) {
      assert.equal(asset.reservations.length, 0, '战后不应残留战备锁')
      pills[asset.subject] = Number(asset.quantity.value)
    }
    const table = collected[lot.material.nature]
    if (!table) continue
    assert.equal(asset.state, 'stock')
    assert.equal(asset.quantity.unit, 'piece')
    assert.equal(asset.holder, 'person:shenyan')
    assert.deepEqual(asset.title, { kind: 'sole', owner: 'person:shenyan' })
    table[lot.material.name] = (table[lot.material.name] ?? 0) + Number(asset.quantity.value)
  }
  const { frontier, exploration, suppression, tab, gear } = domain.state
  const { stele, shore } = exploration
  assert.equal(suppression.sites.青林.delivered, collected.镇妖产路.旧鳞 ?? 0)
  assert.equal(suppression.sites.寒潭.delivered, collected.镇妖产路.寒髓 ?? 0)
  assert.equal(shore.lotus ? 1 : 0, collected.浅岸独采.寒莲 ?? 0)
  return {
    pointer: head.pointer, branch: head.branch, checksum, version: records.version.value,
    receipts: records.receipts.length, sourceVersions: Object.keys(sources).length,
    claims: Object.keys(claims), collected, pills, tab, style: gear.style, box: gear.box,
    cleared: frontier.cleared, credit: frontier.creditSeconds, battleTicks: frontier.battleTicks,
    learned: stele.learned, observations: stele.observations, shore,
  }
}
