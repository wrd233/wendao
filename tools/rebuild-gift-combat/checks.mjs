import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// This comparison file runs only in Node. Nothing feeds expected values to the page.
const csv = new URL('../../docs/specs/current-design/model/results/frost-events.csv', import.meta.url)
const rows = (await readFile(csv, 'utf8')).trim().split(/\r?\n/).slice(1).map(row => row.split(','))
function hitList(name) {
  return rows.filter(row => row[0] === name).map(([, seconds, , , amount, foeHp, selfHp]) =>
    [seconds, amount, foeHp, selfHp].map(Number))
}
const originals = hitList('原局')
const rematch = hitList('单改迟归')
assert.equal(originals.length, 24)
assert.equal(rematch.length, 18)

const giftPage = '[data-gift-page]'
const battle = '[data-testid="combat"]'
const archive = '[data-archive]'
const giftDb = 'wendao.rebuild.g05:world:g08-houchao-v1'
const combatDb = 'wendao.rebuild.g05:world:g09-frost-bookmark-v1'

// Independent, read-only observations of the G05 publications. Never seed,
// rewrite or call engine/session code from the browser verifier.
async function publication(page, dbName) {
  return page.evaluate(async name => {
    const request = r => new Promise((ok, fail) => {
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
    if (!(await indexedDB.databases()).some(db => db.name === name)) throw Error('G05 尚未建档：' + name)
    const db = await request(indexedDB.open(name))
    try {
      const tx = db.transaction(['meta', 'records', 'debits', 'indexes'], 'readonly')
      const head = await request(tx.objectStore('meta').get('head'))
      const [records, debits, indexes] = await Promise.all(['records', 'debits', 'indexes']
        .map(store => request(tx.objectStore(store).get(head.pointer))))
      return {
        pointer: head.pointer, branch: head.branch, version: records.version.value,
        receipts: records.receipts.length, changes: indexes.changes.length,
        assets: debits.assets, claims: Object.keys(debits.claims), domain: debits.domain,
        failures: records.receipts.filter(entry => entry.result.status !== 'accepted').length,
        kinds: [...new Set(records.receipts.flatMap(entry => entry.result.facts.map(fact => fact.kind)))],
      }
    } finally { db.close() }
  }, dbName)
}

export async function exercise(page, out, log) {
  const { width, height } = page.viewportSize()
  const phone = width < 500
  const locator = selector => page.locator(selector)
  const dataset = selector => locator(selector).evaluate(element => ({ ...element.dataset }))
  const wait = async (selector, expected) => {
    await page.waitForFunction(({ selector, expected }) => {
      const el = document.querySelector(selector)
      return el && el.getClientRects().length && Object.entries(expected)
        .every(([key, value]) => el.dataset[key] === String(value))
    }, { selector, expected })
    return dataset(selector)
  }

  async function act(selector, target = page) {
    const control = target.locator(selector)
    const action = { selector, tab: target === page ? 'primary' : 'peer' }
    log.actions.push(action)
    await control.waitFor({ state: 'visible' })
    await control.scrollIntoViewIfNeeded()
    await target.waitForFunction(sel => {
      const button = document.querySelector(sel)
      if (!button || button.disabled) return false
      const r = button.getBoundingClientRect()
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }, selector)
    const rect = await control.boundingBox()
    assert(rect && rect.width >= 44 && rect.height >= 44, selector + ' 触控区：' + JSON.stringify(rect))
    action.target = rect
    if (phone) await control.tap()
    else await control.click()
  }

  async function claimFromOtherTab(panel, selector) {
    const peer = await page.context().newPage()
    peer.setDefaultTimeout(8000)
    peer.on('pageerror', error => log.errors.push(error.message))
    peer.on('console', event => { if (event.type() === 'error') log.errors.push(event.text()) })
    try {
      await peer.goto(page.url())
      await peer.locator(panel + '[data-mode="observer"]').waitFor({ state: 'visible' })
      await act(selector, peer)
      await peer.locator(panel + '[data-mode="writer"]').waitFor({ state: 'visible' })
    } finally {
      await peer.close()
      await page.bringToFront()
    }
  }

  async function shot(key) {
    const state = await page.evaluate(() => {
      const viewport = document.documentElement
      return {
        size: [innerWidth, innerHeight],
        outside: [viewport.scrollWidth - innerWidth, viewport.scrollHeight - innerHeight, scrollX, scrollY],
        panels: Array.from(document.querySelectorAll('[role=tabpanel]')).filter(node => node.getClientRects().length)
          .map(node => node.id),
        tiny: Array.from(document.querySelectorAll('button')).filter(el => {
          const rect = el.getBoundingClientRect()
          return rect.width && rect.height && (rect.width < 44 || rect.height < 44)
        }).map(el => el.textContent),
      }
    })
    const file = width + 'x' + height + '-' + key + '.png'
    await page.screenshot({ path: join(out, file), animations: 'disabled' })
    log.screens.push({ file, ...state })
    assert.deepEqual(state.size, [width, height])
    assert.deepEqual(state.outside, [0, 0, 0, 0], '外层滚动：' + file)
    assert.equal(state.panels.length, 1)
    assert.deepEqual(state.tiny, [], '触控目标不足：' + file)
  }

  const gift = name => act('[data-gift="' + name + '"]')
  const combat = name => act('[data-action="combat-' + name + '"]')
  const tab = name => act('[data-tab="' + name + '"]')
  const idle = { owner: '沈砚', holder: '沈砚', stones: 900, choice: 'none' }
  const given = { owner: '清玄', holder: '清玄', stones: 375, choice: 'gift' }
  const carried = { owner: '沈砚', holder: '沈砚', stones: 75, choice: 'carry' }

  async function checkGift(expected) {
    const ui = await wait(giftPage, expected)
    const stored = await publication(page, giftDb)
    const { pointer, branch, version, receipts, claims, assets, domain } = stored
    assert.equal(ui.pointer, pointer)
    assert.equal(ui.branch, branch)
    assert.equal(ui.version, version)
    assert.equal(ui.receipts, String(receipts))
    assert.equal(stored.failures, 0)
    assert.equal(assets.length, 1)
    assert.equal(assets[0].subject, 'item:houchao-001')
    assert.equal(assets[0].title.owner, 'person:' + ui.owner)
    assert.equal(assets[0].holder, 'person:' + ui.holder)
    assert.deepEqual(assets[0].quantity, { unit: 'piece', value: '1' })
    assert.equal(domain.settlement?.choice ?? 'none', ui.choice)
    assert.equal(domain.settlement?.stones ?? 900, Number(ui.stones))
    assert.equal(claims.length, ui.choice === 'none' ? 0 : 1)
    log.gift.push(ui)
    return ui
  }

  const original = await checkGift({ ...idle, mode: 'writer' })
  await shot('01-original')
  await gift('history')
  await locator('[data-gift="close"]').waitFor({ state: 'visible' })
  await shot('02-history')
  await gift('close')
  await gift('loan')
  const loan = await checkGift({ ...idle, holder: '清玄', version: +original.version + 1 })
  assert.notEqual(loan.pointer, original.pointer)
  for (const key of ['gift', 'carry']) assert(await locator('[data-gift="' + key + '"]').isDisabled())
  await shot('03-loan')
  await gift('return')
  const returned = await checkGift({ ...idle, version: +original.version + 2 })
  const before = await publication(page, giftDb)
  for (const choice of ['gift', 'carry']) {
    await gift(choice)
    await locator('[data-gift="confirm"]').waitFor({ state: 'visible' })
    const path = choice === 'gift' ? given : carried
    await wait('[data-gift-preview]', { giftPreview: choice, nextOwner: path.owner, nextStones: path.stones })
    await wait(giftPage, { ...idle, pointer: returned.pointer, status: 'sign' })
    assert.deepEqual(await publication(page, giftDb), before)
    await shot('04-preview-' + choice)
    await gift('cancel')
    await checkGift({ ...idle, pointer: returned.pointer })
    assert.deepEqual(await publication(page, giftDb), before)
  }
  await gift('gift')
  await wait(giftPage, { status: 'sign' })
  await claimFromOtherTab(giftPage, '[data-gift="takeover"]')
  await gift('confirm')
  await checkGift({ ...idle, status: 'ready', mode: 'observer', pointer: returned.pointer })
  assert.deepEqual(await publication(page, giftDb), before)
  await shot('04-stale-decision')
  await gift('takeover')
  await checkGift({ ...idle, mode: 'writer', pointer: returned.pointer })
  await gift('gift')
  await gift('confirm')
  const written = await checkGift({ ...given, version: +returned.version + 1 })
  assert.equal(+written.receipts, +returned.receipts + 1)
  for (const key of ['loan', 'gift', 'carry', 'return']) {
    assert.equal(await locator('[data-gift="' + key + '"]:enabled').count(), 0)
  }
  await shot('05-given')
  await page.reload()
  await checkGift({ ...given, mode: 'observer', pointer: written.pointer })
  await shot('06-given-reload')
  await gift('history')
  const receipt = locator('dialog[open]')
  assert.match(await receipt.innerText(), /落笔回执/)
  assert.match(await receipt.innerText(), /赠与清玄/)
  await shot('06-given-receipt')
  await page.keyboard.press('Escape')
  await receipt.waitFor({ state: 'hidden' })
  await gift('takeover')
  await checkGift({ ...given, mode: 'writer', pointer: written.pointer })
  await gift('reset')
  await gift('confirm-reset')
  const reset = await checkGift({ ...idle, version: original.version })
  assert.notEqual(reset.branch, written.branch)
  await gift('carry')
  await gift('confirm')
  const kept = await checkGift({ ...carried, branch: reset.branch, version: +reset.version + 1 })
  await page.reload()
  await checkGift({ ...carried, mode: 'observer', pointer: kept.pointer })
  await shot('07-carry-reload')
  await gift('history')
  assert.match(await receipt.innerText(), /落笔回执/)
  assert.match(await receipt.innerText(), /随身携剑/)
  await shot('07-carry-receipt')
  await gift('close')
  const giftAfter = await publication(page, giftDb)

  async function checkBattle(style, count, outcome) {
    const ui = await wait(battle, { style, eventCount: count, outcome, rewards: 0, busy: 'false' })
    const hit = [ui.seconds, ui.lastAmount, ui.foeHp, ui.selfHp].map(Number)
    const expected = style === '照水' ? originals : rematch
    if (count > 0) assert.deepEqual(hit, expected[count - 1], style + ' 第 ' + count + ' 击')
    log.hits.push({ style, count, outcome, hit })
    return hit
  }
  async function checkSaved(style, step, mode) {
    const saved = await publication(page, combatDb)
    const { pointer, branch, version } = saved
    await wait(archive, { mode, pointer, version, branch })
    assert.deepEqual(saved.domain, { style, step })
    assert.deepEqual(saved.assets, [])
    assert.deepEqual(saved.claims, [])
    assert.deepEqual(saved.kinds, ['checkpoint'])
    assert.equal(saved.changes, 0)
    assert.equal(saved.failures, 0)
    log.saved.push({ pointer, branch, mode, version, style, step })
    return saved
  }

  await tab('combat')
  await wait(archive, { mode: 'writer' })
  const loss = await checkBattle('照水', 24, '败')
  await shot('08-defeat')
  await combat('trace-0')
  await checkBattle('照水', 2, '进行中')
  await shot('09-trace')
  await combat('reset')
  await checkBattle('照水', 0, '进行中')
  for (let i = 1; i <= 24; i++) {
    await combat('next')
    const strike = await checkBattle('照水', i, i === 24 ? '败' : '进行中')
    if (i === 24) assert.deepEqual(strike, loss)
  }
  await combat('late')
  await checkBattle('迟归', 0, '进行中')
  for (let i = 1; i <= 2; i++) {
    await combat('next')
    await checkBattle('迟归', i, '进行中')
  }
  await shot('10-return-hit')
  const savedHit = await checkSaved('迟归', 2, 'writer')
  await page.reload()
  await checkBattle('迟归', 2, '进行中')
  assert.deepEqual(await checkSaved('迟归', 2, 'observer'), savedHit)
  await shot('11-hit-reload')
  await act('[data-host="takeover"]')
  await wait(archive, { mode: 'writer' })
  for (let i = 3; i <= 18; i++) {
    await combat('next')
    await checkBattle('迟归', i, i === 18 ? '胜' : '进行中')
  }
  const win = await checkBattle('迟归', 18, '胜')
  await shot('12-win')
  await combat('reset')
  await checkBattle('迟归', 0, '进行中')
  await combat('fast')
  assert.deepEqual(await checkBattle('迟归', 18, '胜'), win)
  await combat('original')
  assert.deepEqual(await checkBattle('照水', 24, '败'), loss)
  await combat('reset')
  await checkBattle('照水', 0, '进行中')
  await combat('fast')
  assert.deepEqual(await checkBattle('照水', 24, '败'), loss)
  await combat('late')
  await checkBattle('迟归', 0, '进行中')
  await combat('play')
  await page.waitForFunction(selector => Number(document.querySelector(selector).dataset.eventCount) > 0, battle)
  await combat('play')
  const paused = await wait(battle, { playing: 'false', busy: 'false' })
  const step = Number(paused.eventCount)
  assert(step >= 1 && step < 18)
  await checkBattle('迟归', step, '进行中')
  const savedPause = await checkSaved('迟归', step, 'writer')
  await tab('gift')
  await checkGift({ ...carried, pointer: kept.pointer })
  await tab('combat')
  await checkBattle('迟归', step, '进行中')
  assert.deepEqual(await publication(page, combatDb), savedPause)
  await combat('fast')
  assert.deepEqual(await checkBattle('迟归', 18, '胜'), win)
  const savedWin = await checkSaved('迟归', 18, 'writer')
  await claimFromOtherTab(archive, '[data-host="takeover"]')
  await combat('reset')
  await wait(archive, { mode: 'observer' })
  assert.deepEqual(await checkBattle('迟归', 18, '胜'), win)
  assert.deepEqual(await publication(page, combatDb), savedWin)
  await page.reload()
  assert.deepEqual(await checkBattle('迟归', 18, '胜'), win)
  assert.deepEqual(await checkSaved('迟归', 18, 'observer'), savedWin)
  await shot('13-win-reload')
  await tab('gift')
  await checkGift({ ...carried, pointer: kept.pointer })
  assert.deepEqual(await publication(page, giftDb), giftAfter)
  await locator('[data-tab="gift"]').focus()
  await page.keyboard.press('ArrowRight')
  assert.deepEqual(await checkBattle('迟归', 18, '胜'), win)
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tab), 'combat')
  assert.deepEqual(await publication(page, combatDb), savedWin)
  const stores = await page.evaluate(async () => (await indexedDB.databases()).map(db => db.name).sort())
  assert.deepEqual(stores, [giftDb, combatDb])
  log.databases = stores
}
