import assert from 'node:assert/strict'

// Called by the stand-alone stress runner with its own fake IDB factory. No
// dependency on a player's profile, public service or UI build is introduced.
export async function verifyRetention(storage, runtime, sample) {
  const { dbName, connect } = storage
  const { create, open } = runtime
  const { initial, sample: rules, request } = sample
  const faultOrder = ['before-facts', 'after-facts', 'before-debit', 'after-debit', 'before-index', 'after-index',
    'before-pointer', 'after-pointer', 'after-commit']
  const id = 'world:g19-retention'
  for (const invalid of [0, -1, 0.5, Infinity]) {
    await assert.rejects(connect(id, invalid), /invalid-keep-recent/)
  }
  let cut, allowed = true
  const domain = { ...rules, authorize: (s, c) => allowed && rules.authorize(s, c) }
  const options = { keepRecent: 2, fault(point) { if (point === cut) throw Error('cut:' + point) } }
  let writer = await create(initial(id), domain, options)
  async function read() {
    const { dump } = JSON.parse(new TextDecoder().decode(await writer.exportRaw()))
    const byName = Object.fromEntries(dump.map(s => [s.name, s]))
    for (const table of ['facts', 'debits', 'indexes']) assert.deepEqual(byName[table].keys, byName.records.keys)
    return byName
  }
  // Durable refusals advance pointers without spending the tiny sample stock.
  let counter = 0
  async function fill(n) {
    allowed = false
    try {
      for (let i = 0; i < n; i++) {
        const submit = request(writer.query().snapshot, 'claim', 'op:deny:' + ++counter)
        const result = await writer.submit(submit)
        assert.equal(result.receipt.result.reason, 'forbidden')
      }
    } finally { allowed = true }
  }
  async function restart(keepRecent = 2) {
    writer.close()
    writer = await open(id, domain, { ...options, keepRecent })
    assert.equal(writer.mode, 'observer')
    await writer.takeOver()
    assert.equal(writer.mode, 'writer')
  }
  async function edit(name, fn) {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName(id))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(name, 'readwrite')
        tx.oncomplete = resolve
        tx.onabort = () => reject(tx.error)
        fn(tx.objectStore(name))
      })
    } finally { db.close() }
  }

  try {
    const initialFrame = writer.query()
    const initialBytes = await writer.exportSave()
    await fill(2)
    const before = await writer.exportRaw()
    const spend = request(writer.query().snapshot, 'spend', 'op:cut')
    for (const point of faultOrder) {
      cut = point
      await assert.rejects(writer.submit(spend), new RegExp('cut:' + point))
      cut = undefined
      const reader = await open(id, domain)
      try {
        assert.equal(reader.diagnostic, null)
        const stored = await reader.exportRaw()
        if (point === 'after-commit') {
          assert.notDeepEqual(stored, before)
          assert.equal(reader.query().snapshot.world.assets[0].quantity.value, '1')
          assert.equal((await writer.submit(spend)).kind, 'replay')
        } else {
          // In particular after-pointer fires after deletion. The aborted
          // transaction must restore both the old head and all evicted rows.
          assert.deepEqual(stored, before)
          assert.equal((await reader.readAt(initialFrame.pointer)).checksum, initialFrame.checksum)
        }
      } finally { reader.close() }
    }
    await assert.rejects(writer.readAt(initialFrame.pointer), /missing-block:records/)
    const originalTip = writer.query()
    const imported = await writer.restore(await writer.previewImport(initialBytes))
    await fill(4)
    const early = writer.query()
    await writer.submit(request(early.snapshot, 'spend', 'op:first'))
    await fill(6)
    const late = writer.query()
    await writer.submit(request(late.snapshot, 'spend', 'op:second'))
    await fill(6)
    await restart()
    const state = await read()
    for (const p of [writer.query().pointer, writer.query().previous, imported.pointer, originalTip.pointer, late.pointer]) {
      assert(state.records.keys.includes(p))
    }
    assert(!state.records.keys.includes(early.pointer))
    assert(state.meta.keys.includes('g19:anchor:' + early.pointer))
    assert.equal((await writer.readAt(early.pointer)).checksum, early.checksum)
    assert.equal((await writer.readAt(early.previous)).pointer, early.previous)
    // The public Repository API can re-root previous on a cold frame even
    // though Session.previewRollback normally chooses an immediate hot root.
    // The next ordinary write must return it to cold, not erase it: late
    // still refers to early as its irreversible checkpoint.
    const repository = await connect(id, 2)
    try {
      const base = await repository.load()
      const { branch, irreversible, forkedFrom, originalPointer, originalHash } = base.frame
      const next = await storage.seal(base.frame.snapshot, {
        branch, irreversible, forkedFrom, originalPointer, originalHash, previous: early.pointer,
      })
      await repository.write({ base, next, owner: base.head.owner, active: () => true })
    } finally { repository.close() }
    await writer.refresh()
    assert((await read()).records.keys.includes(early.pointer))
    await fill(1)
    assert(!(await read()).records.keys.includes(early.pointer))
    assert.equal((await writer.readAt(early.pointer)).checksum, early.checksum)
    const firstUndo = await writer.restore(await writer.previewRollback('irreversible'))
    assert.equal(firstUndo.previous, late.pointer)
    assert.equal(firstUndo.irreversible, early.pointer)
    assert((await read()).records.keys.includes(early.pointer))
    const secondUndo = await writer.restore(await writer.previewRollback('irreversible'))
    assert.equal(secondUndo.previous, early.pointer)
    assert.equal(secondUndo.snapshot.world.assets[0].quantity.value, '2')
    await fill(5)
    assert.equal((await writer.readAt(originalTip.pointer)).checksum, originalTip.checksum)
    assert.deepEqual(await writer.original(writer.query().pointer), initialBytes)
    assert.equal((await writer.submit(spend)).reason, 'branch-changed')
    const afterUndo = await writer.exportSave()
    const secondImport = await writer.restore(await writer.previewImport(afterUndo))
    await fill(4)
    assert.deepEqual(await writer.original(imported.pointer), initialBytes)
    assert.deepEqual(await writer.original(secondImport.pointer), afterUndo)
    assert.equal((await read()).originals.keys.length, 2)

    // Bootstrap from the old six-store schema with no retention metadata.
    await restart(24)
    await fill(15)
    const large = await read()
    await edit('meta', store => store.delete('g19:retention'))
    await restart()
    assert.equal((await read()).records.keys.length, large.records.keys.length)
    await fill(1)
    const small = await read()
    assert(small.records.keys.length < large.records.keys.length)
    assert.deepEqual(await writer.original(writer.query().pointer), afterUndo)
    const damaged = new Uint8Array(initialBytes)
    damaged[0] ^= 1
    await edit('originals', store => store.put(damaged, imported.pointer))
    await assert.rejects(writer.original(imported.pointer), /original-checksum/)
    assert.deepEqual(await writer.original(secondImport.pointer), afterUndo)
    return {
      injectedCuts: faultOrder, exactRollbacks: 8, afterCommitReplay: true, nestedRollback: 2,
      repromotedPrevious: true, retainedImports: 2, corruptOriginalRejected: true, keepRecent: 2,
      bootstrap: { before: large.records.keys.length, after: small.records.keys.length },
    }
  } finally { writer.close() }
}
