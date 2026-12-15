import assert from 'node:assert/strict'
import { join } from 'node:path'

export const database = 'wendao.rebuild.g05:world:g11-cultivation-v1'

// Read only the published records in this empty test profile. No application
// imports, state injection, model calls, localStorage seeds or simulated clicks.
async function publication(page) {
  return page.evaluate(async name => {
    const read = request => new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const databases = await indexedDB.databases()
    if (databases.length !== 1 || databases[0].name !== name) throw Error('G11 档域不独立或未落笔')
    const db = await read(indexedDB.open(name))
    try {
      const tx = db.transaction(['meta', 'records', 'facts', 'debits', 'indexes'], 'readonly')
      const head = await read(tx.objectStore('meta').get('head'))
      const [records, facts, debits, indexes, writes] = await Promise.all([
        ...['records', 'facts', 'debits', 'indexes'].map(table => read(tx.objectStore(table).get(head.pointer))),
        read(tx.objectStore('records').count()),
      ])
      const { receipts, cursor } = records
      const { domain, assets, sources, claims } = debits
      const { journey } = domain
      const { growth, life, fruit, fate, archive, road, gates } = journey.self
      const canonical = data => JSON.stringify(data, (_, x) =>
        x === null || typeof x !== 'object' || Array.isArray(x) ? x :
          Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])))
      const { operations, changes, checksum, ...links } = indexes
      const bytes = new TextEncoder().encode(canonical({
        ...links, snapshot: { world: { ...records, assets }, domain, sources, claims },
      }))
      const computed = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
        x => x.toString(16).padStart(2, '0')).join('')
      if (computed !== checksum || canonical(facts) !== canonical(receipts.flatMap(r =>
        r.result.facts.map(({ event, source }) => ({ event, source })))) ||
        canonical(changes) !== canonical(receipts.flatMap(r => r.result.changes)) ||
        canonical(operations) !== canonical(receipts.map(r => r.command.operation)) ||
        canonical(assets) !== canonical(growth.book.world.assets)) {
        throw Error('G05 已发布快照、账本或索引不一致')
      }
      const jade = assets.find(a => a.subject === 'item:山月玉')
      if (!jade) throw Error('未找到山月玉实物')
      return {
        version: records.version.value, pointer: head.pointer, branch: head.branch, checksum: head.checksum,
        indexChecksum: indexes.checksum, previous: indexes.previous, irreversible: indexes.irreversible,
        claims: debits.claims, sources: debits.sources, draws: cursor.random.streams
          .reduce((sum, stream) => sum + Number(stream.triggered.value), 0),
        writes, facts: facts.length, receipts: receipts.length,
        rejected: receipts.filter(r => r.result.status === 'rejected').map(r => r.result.reason),
        lastOperation: receipts.at(-1)?.command.operation,
        unique: new Set(indexes.operations).size, assets: debits.assets.map(asset => asset.subject),
        projected: {
          life, fruit, rank: growth.r, stage: growth.s, elapsed: growth.elapsedMs, qi: growth.qi,
          mind: growth.mind, aspect: gates.aspect ?? '', seats: fate?.seats.map(s => s.fate).join('，') ?? '',
          chosen: fate?.chosen ?? '', road: road?.status ?? '',
        },
        archive: archive.map(r => ({ life: r.life, gain: r.gain, irreversible: r.irreversible })),
        jade: { owner: jade.title.owner, locks: jade.reservations.length, origin: jade.origin },
        currentActor: growth.actor, recoveredAtMs: road?.recoveredAtMs ?? null,
      }
    } finally {
      db.close()
    }
  }, database)
}

const control = (action, suffix) => '[data-action="' + action + '"]' + (suffix || '')
const nodes = ['灵海', '涌泉', '剑骨', '锋芒', '印堂', '泥丸']

export async function exercise(page, out, log) {
  const { width, height } = log.viewport
  const early = log.touch
  const root = page.locator('[data-g11]')
  const read = () => root.evaluate(el => ({ ...el.dataset }))
  async function ready(version) {
    await page.waitForFunction(expected => {
      const el = document.querySelector('[data-g11]')
      if (!el) return false
      const { status, version } = el.dataset
      return ['observer', 'blocked', 'error'].includes(status) ||
        (status === 'ready' && (expected === null || Number(version) >= expected))
    }, version ?? null)
    const state = await read()
    if (state.status !== 'ready' && state.status !== 'observer') throw Error(await root.innerText())
    if (version !== undefined) assert.equal(Number(state.version), version)
    return state
  }
  async function expect(expected) {
    const state = await read()
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(state[key], String(value), '画面字段 ' + key + ' @ ' + log.actions.at(-1)?.action)
    }
    return state
  }
  async function measure() {
    const shape = await page.evaluate(() => {
      const el = document.documentElement
      return {
        width: innerWidth, height: innerHeight, x: scrollX, y: scrollY,
        extraX: el.scrollWidth - innerWidth, extraY: el.scrollHeight - innerHeight,
      }
    })
    assert.deepEqual(shape, { width, height, x: 0, y: 0, extraX: 0, extraY: 0 }, '外层溢出或错位')
    return shape
  }
  async function shot(name) {
    const file = width + 'x' + height + '-' + name + '.png'
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const shape = await measure()
    const state = await read()
    await page.screenshot({ path: join(out, file), animations: 'disabled' })
    log.screens.push({ file, ...shape, version: state.version, phase: state.phase })
  }
  async function save(label) {
    const ui = await read()
    const stored = await publication(page)
    for (const key of ['version', 'pointer', 'checksum', 'branch']) assert.equal(stored[key], ui[key], label + ' ' + key)
    assert.equal(stored.indexChecksum, stored.checksum)
    assert.equal(stored.irreversible ?? '', ui.irreversible)
    assert.equal(stored.draws, Number(ui.draws))
    assert.equal(Object.keys(stored.claims).length, Number(ui.claims))
    assert.equal(stored.receipts, stored.unique)
    assert.deepEqual(stored.rejected, [])
    await expect(stored.projected)
    assert.deepEqual(stored.archive, ui.life === '1' ? [] : [{ life: 1, gain: 28, irreversible: true }])
    for (const asset of stored.assets) assert(Object.hasOwn(stored.sources, asset))
    log.saved.push({ label, ...stored })
    return stored
  }
  async function act(action, { suffix, commit = false, keyboard = false } = {}) {
    const before = await read()
    const target = page.locator(control(action, suffix))
    await target.scrollIntoViewIfNeeded()
    const hit = await target.evaluate(el => {
      const { left, top, width, height } = el.getBoundingClientRect()
      const x = left + width / 2
      const y = top + height / 2
      return {
        text: el.innerText, width, height, x, y,
        center: el.contains(document.elementFromPoint(x, y)),
        focused: document.activeElement === el,
      }
    })
    const entry = { action, suffix, before, hit, method: keyboard ? 'keyboard' : log.touch ? 'tap' : 'click' }
    log.actions.push(entry)
    assert(hit.center && hit.width >= 44 && hit.height >= 44, '命中或尺寸：' + JSON.stringify(hit))
    if (keyboard) {
      await target.focus()
      assert(await target.evaluate(el => document.activeElement === el))
      await page.keyboard.press('Enter')
    } else if (log.touch) await target.tap()
    else await target.click()
    const after = await ready(Number(before.version) + (commit ? 1 : 0))
    entry.after = after
    entry.focus = await page.evaluate(() => document.activeElement?.getAttribute('data-action') ?? null)
    await measure()
    if (!commit) {
      for (const key of ['checksum', 'pointer', 'version', 'draws', 'fruit', 'claims', 'qi', 'mind', 'stone']) {
        assert.equal(after[key], before[key], '未落笔不得改动：' + action + '/' + key)
      }
    } else {
      assert.notEqual(after.pointer, before.pointer)
      assert.notEqual(after.checksum, before.checksum)
    }
    return after
  }
  async function reload(label) {
    const before = await read()
    const record = await save(label + '·刷新前')
    await page.reload()
    const next = await ready()
    if (next.mode === 'observer' || next.status === 'observer') await act('takeover')
    const after = await expect({ status: 'ready', mode: 'writer' })
    // Re-acquiring the G05 writer changes epoch, not the signed world.
    for (const key of ['version', 'pointer', 'checksum', 'branch', 'claims', 'irreversible',
      'draws', 'seats', 'fruit', 'life', 'rank', 'stage', 'opened', 'aspect', 'chosen',
      'road', 'phase', 'elapsed', 'qi', 'mind', 'stone']) {
      assert.equal(after[key], before[key], '刷新改变 ' + label + '/' + key)
    }
    assert.deepEqual(await save(label + '·刷新后'), record)
    log.reloads.push({ label, epochBefore: before.epoch, epochAfter: after.epoch, version: after.version })
  }
  const commit = (action, suffix) => act(action, { suffix, commit: true })
  const dialog = page.locator('[role="dialog"]')
  async function mirror(capture) {
    await act('preview')
    await dialog.waitFor()
    for (let n = 1; n <= 4; n++) {
      if (n > 1) await act('next')
      assert.equal(await dialog.getAttribute('data-page'), String(n))
      if (n === 3) {
        assert.equal(await page.locator(control('carry', '[data-carry="leave"]')).getAttribute('aria-pressed'), 'true')
        for (const carry of capture ? ['stones', 'jade'] : [early ? 'stones' : 'jade']) {
          const suffix = '[data-carry="' + carry + '"]'
          await act('carry', { suffix })
          assert.equal(await page.locator(control('carry', suffix)).getAttribute('aria-pressed'), 'true')
        }
      }
      if (capture && (n === 1 || n === 4)) await shot('mirror-' + n)
    }
  }

  await ready()
  await expect({ phase: 'breath', rank: 0, stage: 0, life: 1, qi: 20, mind: 10, stone: 75, fruit: 0, opened: 0 })
  await save('新档')
  await shot('start')
  await act('train', { commit: true, keyboard: !log.touch })
  await expect({ phase: 'points', rank: 1, opened: 0, qi: 90, elapsed: 146667 })
  for (const [i, node] of nodes.entries()) {
    await commit('node', '[data-node="' + node + '"]')
    await expect({ qi: 90 - (i + 1) * 15, opened: i + 1 })
    if (i === 2) await shot('circuit')
  }
  await expect({ phase: 'breath', rank: 1, opened: 6 })
  await commit('train')
  const storm = await expect({ phase: 'storm', rank: 1, stage: 2, elapsed: 946667 })
  const beforeWard = await save('筑基关前')
  for (const [ward, remaining, spent] of [['amulet', 31, 0], ['mind', 27, 10], ['self', 16, 0]]) {
    await act('ward', { suffix: '[data-ward="' + ward + '"]' })
    const preview = await page.locator('[data-thunder]').evaluate(el => ({ ...el.dataset }))
    assert.deepEqual([preview.total, preview.remaining, preview.spent].map(Number), [84, remaining, spent])
    if (ward !== 'self') await shot('ward-' + ward)
  }
  assert.deepEqual(await save('三案预演'), beforeWard)
  if (log.touch) await act('ward', { suffix: '[data-ward="mind"]' })
  await commit('cross')
  await expect({ rank: 2, stage: 0, phase: 'breath', mind: Number(storm.mind) - (log.touch ? 10 : 0) })
  await shot('foundation')
  await commit('train')
  const full = await expect({ rank: 3, stage: 2, phase: 'mirror' })
  await commit('mirror-fail')
  await expect({ rank: 3, qi: full.qi, mind: full.mind, phase: 'mirror' })
  await page.locator('[data-miss]').waitFor()
  await shot('miss')
  await act('mirror-pass')
  await shot('aspect')
  await commit('aspect', '[data-aspect="混元"]')
  await expect({ rank: 4, stage: 0, aspect: '混元', phase: 'breath' })
  await shot('gold')
  await commit('train')
  await expect({ rank: 4, stage: 2, phase: 'mirror' })
  await commit('mirror-pass')
  await expect({ rank: 5, stage: 0, phase: 'rebirth', life: 1, fruit: 0, claims: 0, draws: 0 })
  const before = await save('元婴')
  await mirror(true)
  await act('cancel')
  await dialog.waitFor({ state: 'hidden' })
  assert.deepEqual(await save('四页取消'), before)
  await reload('取消')
  await mirror(false)
  const earlyControl = page.locator(control('early'))
  assert.equal(await earlyControl.getAttribute('aria-checked'), 'false')
  if (early) {
    await act('early')
    assert.equal(await earlyControl.getAttribute('aria-checked'), 'true')
  }
  assert.deepEqual(await save('再入镜'), before)
  await commit('confirm')
  await dialog.waitFor({ state: 'hidden' })
  const chosen = await expect({ rank: 0, life: 2, phase: 'fate', fruit: 28, claims: 1, chosen: '',
    irreversible: before.pointer, road: early ? 'running' : 'await-fate' })
  const seats = chosen.seats.split('，')
  assert.equal(seats.length, 3)
  assert.equal(new Set(seats).size, 3)
  assert(seats.every(Boolean) && Number(chosen.draws) >= 3)
  const born = await save('兵解')
  assert.equal(born.writes, before.writes + 1)
  assert.equal(born.receipts, before.receipts + 1)
  assert.equal(born.previous, before.pointer)
  assert.equal(Object.values(born.claims)[0], born.lastOperation)
  assert.equal(chosen.stone, early ? '124' : '75')
  assert.deepEqual(born.jade, {
    owner: early ? 'person:药庐' : born.currentActor, locks: early ? 0 : 1, origin: before.jade.origin,
  })
  await shot('fate')
  await reload('未定命')
  let name = seats[0], fruit = 28, draws = chosen.draws
  if (early) {
    await commit('restore-step')
    await expect({ chosen: '', phase: 'fate', rank: 2, elapsed: Number(chosen.elapsed) + 240000 })
    await shot('early')
    await commit('fate', '[data-seat="0"]')
  } else {
    assert.equal(await page.locator(control('restore-step') + ':enabled').count(), 0)
    await act('adjust')
    await act('retain', { suffix: '[data-seat="0"]' })
    await commit('reroll')
    await dialog.waitFor({ state: 'hidden' })
    const next = await expect({ phase: 'fate', fruit: 23, chosen: '', claims: 1 })
    assert.equal(next.seats.split('，')[0], seats[0])
    assert.equal(new Set(next.seats.split('，')).size, 3)
    assert.equal(Number(next.draws), Number(draws) + 2)
    draws = next.draws
    await reload('保留首席后重推')
    await act('adjust')
    name = await page.locator(control('nominate')).first().getAttribute('data-fate')
    assert(name && !next.seats.split('，').includes(name))
    await act('nominate', { suffix: '[data-fate="' + name + '"]' })
    await shot('reroll')
    await commit('designate')
    await dialog.waitFor({ state: 'hidden' })
    fruit = 8
  }
  await expect({ chosen: name, phase: 'route', road: 'running', fruit, draws })
  if (!early) {
    await commit('restore-step')
    await expect({ rank: 2, elapsed: Number(chosen.elapsed) + 240000 })
  }
  await shot('route')
  await reload('已定命与四分钟')
  await commit('restore')
  const restored = await expect({ rank: 5, stage: 0, life: 2, phase: 'restored', road: 'recovered', fruit,
    claims: 1, draws, chosen: name, irreversible: before.pointer })
  const observed = await save('实际复境')
  assert.deepEqual(observed.jade, { ...born.jade, locks: 0 })
  assert.equal(observed.recoveredAtMs, Number(restored.elapsed) - Number(chosen.elapsed))
  assert(observed.recoveredAtMs > 3_600_000 && observed.recoveredAtMs < 10_800_000)
  await reload('复境')
  await shot('restored')
  await act('review', { keyboard: !log.touch })
  await dialog.waitFor()
  assert.match(await dialog.innerText(), /第 1 世结得 28 果/)
  await shot('history')
  if (log.touch) await act('close')
  else {
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-action')), 'review')
  }
  assert.deepEqual(await save('回望'), observed)
}
