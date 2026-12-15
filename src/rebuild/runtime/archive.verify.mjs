import assert from 'node:assert/strict'

// Isolated IDB fixture: true G02/G05 genesis and legal, zero-effect permission
// denials. Deliberately place the first real claim on a sealing boundary.
function fill(sample, from, n) {
  const receipts = [...from.world.receipts]
  for (let i = receipts.length; i < n; ++i) {
    const command = sample.request(from, 'spend', 'op:refused:' + i)
    receipts.push({ kind: 'receipt', command, result: {
      status: 'rejected', source: command.operation, before: from.world.version, after: from.world.version,
      reason: 'forbidden', facts: [], changes: [],
    } })
  }
  return { ...from, world: { ...from.world, receipts } }
}

async function edit(database, mutate) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(database)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('meta', 'readwrite')
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
      mutate(tx.objectStore('meta'))
    })
  } finally { db.close() }
}

export async function verifyArchive({ storage, runtime, sample }) {
  const id = 'world:g19-archive'
  const seed = fill(sample, sample.initial(id), 256)
  const denied = seed.world.receipts[1]
  const claim = sample.request(seed, 'claim', 'op:first-real-claim')
  let cut = true
  let writer = await runtime.create(seed, sample.sample, { fault(point) {
    if (cut && point === 'after-pointer') throw Error('stop-before-seal')
  } })
  try {
    const prior = await writer.exportRaw()
    await assert.rejects(writer.submit(claim), /stop-before-seal/)
    assert.deepEqual(await writer.exportRaw(), prior)
    cut = false
    const reward = await writer.submit(claim)
    assert.equal(reward.kind, 'committed')
    const choice = await writer.previewRollback('previous')
    assert.deepEqual(choice.lost, [claim.operation])
    writer.cancel(choice)
    const view = writer.query()
    assert.equal(view.snapshot.world.receipts.length, 257)
    view.snapshot.world.receipts[1].result.reason = 'mutated-by-reader'
    assert.deepEqual((await writer.submit(denied.command)).receipt, denied)
    const next = fill(sample, writer.query().snapshot, 321)
    const bytes = await storage.encodeSave(next)
    await writer.restore(await writer.previewImport(bytes))
    writer.close()
    writer = await runtime.open(id, sample.sample)
    assert.equal(writer.diagnostic, null)
    await writer.takeOver()
    const imported = writer.query()
    assert.deepEqual(imported.snapshot, next)
    assert.deepEqual(await writer.exportSave(), bytes)
    assert.deepEqual(await writer.original(imported.pointer), bytes)
    assert.deepEqual(await writer.submit(claim), { kind: 'replay', receipt: reward.receipt, changes: [] })
    assert.deepEqual(await writer.submit(denied.command), { kind: 'replay', receipt: denied, changes: [] })
    assert.equal((await writer.submit({ ...denied.command, input: claim.input })).reason, 'conflict')
    assert.equal(writer.query().pointer, imported.pointer)
    const raw = JSON.parse(new TextDecoder().decode(await writer.exportRaw()))
    const meta = raw.dump.find(s => s.name === 'meta')
    const keys = meta.keys.filter(key => key.startsWith('receipt-page:'))
    assert.equal(keys.length, 10) // shared initial 8 pages, not 8 + 10
    const first = keys.find(key => meta.values[meta.keys.indexOf(key)].parent === null)
    assert(first)
    const page = meta.values[meta.keys.indexOf(first)]
    // Break a deep ancestor, not the cheap, most recent tip.
    await edit(storage.dbName(id), store => store.put({ ...page, text: page.text + ' ' }, first))
    assert.equal(await writer.refresh(), null)
    assert.equal(writer.diagnostic, 'archive-checksum')
    writer.close()
    writer = await runtime.open(id, sample.sample)
    assert.equal(writer.mode, 'readonly')
    assert.equal(writer.query(), null)
    assert.equal(writer.diagnostic, 'archive-checksum')
    assert((await writer.exportRaw()).length > 0)
    writer.close()
    await edit(storage.dbName(id), store => store.delete(first))
    writer = await runtime.open(id, sample.sample)
    assert.equal(writer.diagnostic, 'missing-archive-page')
    writer.close()
    await edit(storage.dbName(id), store => store.add(page, first))
    writer = await runtime.open(id, sample.sample)
    assert.deepEqual(await writer.exportSave(), bytes)
  } finally { writer.close() }

  const other = 'world:g19-detached-frame'
  const repository = await storage.connect(other)
  try {
    const snapshot = fill(sample, sample.initial(other), 289)
    const links = { branch: 'main', previous: null, irreversible: null, forkedFrom: null,
      originalPointer: null, originalHash: null }
    const next = await storage.seal(snapshot, links)
    const opts = { owner: 'fixture', active: () => true }
    await repository.write({ ...opts, next: structuredClone(next), base: null })
    const slot = await repository.load()
    assert.deepEqual(slot.frame, next)
    const changed = await storage.seal(snapshot, { ...links, previous: next.pointer })
    await repository.write({ ...opts, next: structuredClone(changed), base: structuredClone(slot) })
    assert.deepEqual((await repository.load()).frame, changed)
  } finally { repository.close() }
  return {
    boundary: 256, rollbackAtFirstSeal: true, acceptedAndRejectedReplay: true,
    archivedClaim: true, warmTamperDetected: true, sharedPages: 8, copiedFrames: true,
    corruption: ['archive-checksum', 'missing-archive-page'], repaired: true,
  }
}
