// Installed only by Playwright on the local ?verify page. No dependency on the
// application's storage internals to *read* a result: inspect the IDB rows too.
export function installProbe() {
  const { runtime, sample, dbName } = window.g05
  const { initial, request } = sample
  let session, id, gate, release, pending, preview, bytes, target
  let granted = true
  const hits = [], notifications = []
  const options = {
    notify(view, receipt) {
      notifications.push({ pointer: view.pointer, operation: receipt.command.operation })
    },
    fault(point) {
      if (!target) return
      hits.push(point)
      if (target === 'quota' && point === 'after-debit') throw new DOMException('quota', 'QuotaExceededError')
      if (target === point) throw new Error('cut:' + point)
    },
  }
  const domain = {
    ...sample.sample,
    authorize(s, c) { return granted && sample.sample.authorize(s, c) },
    async plan(snapshot, command) {
      if (gate) {
        const started = gate
        gate = null
        await new Promise(resolve => { release = resolve; started() })
      }
      return sample.sample.plan(snapshot, command)
    },
  }

  // Read all five stores from the same transaction. Only corruption tests ever
  // open a write transaction here. Never create a missing database as a fallback.
  async function raw(world, corrupt) {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName(world))
      req.onupgradeneeded = () => req.transaction.abort()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    try {
      return await new Promise((resolve, reject) => {
        const names = ['meta', 'records', 'debits', 'facts', 'indexes']
        const tx = db.transaction(names, corrupt ? 'readwrite' : 'readonly')
        const meta = tx.objectStore('meta')
        const head = meta.get('head')
        const rows = { keys: {} }
        tx.onabort = () => reject(tx.error ?? new Error('inspection aborted'))
        tx.oncomplete = () => resolve(rows)
        head.onsuccess = () => {
          rows.head = head.result
          const { pointer } = rows.head
          if (corrupt === 'checksum') meta.put({ ...rows.head, checksum: 'bad' }, 'head')
          if (corrupt === 'format') meta.put({ ...rows.head, format: 'G05/999' }, 'head')
          if (corrupt === 'missing') tx.objectStore('debits').delete(pointer)
          for (const name of names.slice(1)) {
            const store = tx.objectStore(name)
            const data = store.get(pointer)
            const keys = store.getAllKeys()
            keys.onsuccess = () => { rows.keys[name] = keys.result }
            data.onsuccess = () => {
              rows[name] = data.result
              if (name === 'indexes' && corrupt === 'index') {
                store.put({ ...rows.indexes, operations: [] }, pointer)
              }
              if (name === 'debits' && corrupt === 'source') {
                const changed = structuredClone(data.result)
                changed.sources['batch:stock'] = '2'
                store.put(changed, pointer)
              }
            }
          }
        }
      })
    } finally {
      db.close()
    }
  }

  function pack(action, operation) {
    const { snapshot, branch } = session.query()
    return { command: request(snapshot, action, operation), sources: snapshot.sources, observedBranch: branch }
  }
  const submit = ({ command, sources, observedBranch }) => session.submit(command, sources, observedBranch)
  const status = () => ({ mode: session.mode, diagnostic: session.diagnostic })
  window.probe = {
    async attach(world, create = false) {
      session?.close()
      id = world
      granted = true
      target = null
      hits.length = notifications.length = 0
      session = create ? await runtime.create(initial(id), domain, options) : await runtime.open(id, domain, options)
      return status()
    },
    async checkpoint() {
      const view = await session.refresh()
      return { ...status(), view, rows: await raw(id), notifications }
    },
    pack, submit,
    async takeOver() { await session.takeOver(); return status() },
    async fenceQueue() {
      // An earlier takeover queued behind the suspended plan must not undo
      // the user's later decision to switch this page to read-only.
      pending = Promise.all([pending, session.takeOver()]).then(([results]) => results)
      await session.readOnly()
      return status()
    },
    // Stop exactly between reading the world and submitting the pure plan.
    async suspend(queue = true) {
      const started = new Promise(resolve => { gate = resolve })
      const first = submit(pack('spend', 'op:late'))
      pending = Promise.all(queue ? [first, submit(pack('claim', 'op:queued'))] : [first])
      await Promise.race([started, first.then(() => { throw new Error('plan did not suspend') })])
    },
    async resume() { release(); return pending },
    async changeSource() { await raw(id, 'source') },
    revoke() { granted = false },
    async parallel(world) {
      const other = await runtime.create(initial(world), sample.sample)
      try {
        const { snapshot, branch } = other.query()
        const result = await other.submit(request(snapshot, 'claim'), snapshot.sources, branch)
        return { result, view: await other.refresh(), rows: await raw(world) }
      } finally {
        other.close()
      }
    },
    async cut(point, input) {
      target = point
      hits.length = notifications.length = 0
      let error = null, result = null
      try {
        result = await submit(input)
      } catch (e) {
        error = { name: e.name, message: e.message }
      } finally {
        target = null
      }
      return { ...status(), hits, error, result, notifications }
    },
    async damage(kind) {
      session.close()
      await raw(id, kind)
      session = await runtime.open(id, domain, options)
      return { ...status(), view: session.query(), rows: await raw(id) }
    },
    async diagnostics() {
      const data = await session.exportRaw()
      const { dump } = JSON.parse(new TextDecoder().decode(data))
      const read = (table, key) => {
        const { keys, values } = dump.find(t => t.name === table)
        return values[keys.indexOf(key)]
      }
      const { pointer, checksum, format } = read('meta', 'head')
      return { ...status(), rawBytes: data.byteLength, pointer, checksum, format,
        records: dump.find(t => t.name === 'records').keys.length,
        stockVersion: read('debits', pointer)?.sources['batch:stock'],
        missing: !read('debits', pointer), operations: read('indexes', pointer).operations.length }
    },
    async save() {
      bytes = await session.exportSave()
      return bytes.byteLength
    },
    async preview(kind) {
      preview = kind === 'import' ? await session.previewImport(bytes) : await session.previewRollback(kind)
      return { lost: preview.lost, target: preview.target }
    },
    async cancel() { await session.cancel(preview) },
    async restore() { return session.restore(preview) },
    async readAt(pointer) { return session.readAt(pointer) },
    async original(pointer) {
      const raw = await session.original(pointer)
      return { size: raw.byteLength, identical: raw.length === bytes.length && bytes.every((v, i) => raw[i] === v) }
    },
  }
}
