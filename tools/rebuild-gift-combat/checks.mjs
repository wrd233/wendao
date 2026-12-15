import assert from 'node:assert/strict'
import { join } from 'node:path'
import { combatDb, giftDb, publication, verifyArchive, verifyAssets, verifyHit } from './ledger-checks.mjs'

const giftPage = '[data-gift-page]'
const battle = '[data-testid="combat"]'
const archive = '[data-archive]'
const modal = 'dialog[open]'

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

  async function layer(title) {
    const dialog = locator(modal)
    await dialog.waitFor({ state: 'visible' })
    assert.equal(await dialog.count(), 1)
    assert.match(await dialog.locator('header').innerText(), title)
    const state = await dialog.evaluate(d => {
      const heading = d.querySelector('header')
      const closer = heading.querySelector('button')
      const body = d.querySelector('[data-local-scroll]')
      const rect = heading.getBoundingClientRect()
      return {
        title: heading.innerText, focused: d.contains(document.activeElement),
        visible: rect.y >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth,
        close: closer.matches(':enabled'), scroll: getComputedStyle(body).overflowY,
        scrollable: body.scrollHeight > body.clientHeight,
      }
    })
    assert(state.focused && state.visible && state.close)
    assert(['auto', 'scroll'].includes(state.scroll))
    log.layers.push(state)
    return dialog
  }

  async function dismissed(opener, how) {
    if (how === 'Escape') await page.keyboard.press('Escape')
    if (how === 'backdrop') {
      const rect = await locator(modal).boundingBox()
      assert(rect && (rect.x > 5 || rect.y > 5), '没有可点的遮罩')
      if (phone) await page.touchscreen.tap(4, 4)
      else await page.mouse.click(4, 4)
    }
    await locator(modal).waitFor({ state: 'hidden' })
    const returned = await locator(opener).evaluate(el => document.activeElement === el)
    log.focus.push({ opener, how, returned })
    if (!returned) log.errors.push('焦点未归还：' + opener + ' · ' + how)
  }

  async function claimFromOtherTab(panel, selector) {
    const peer = await page.context().newPage()
    peer.setDefaultTimeout(8000)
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
        tiny: Array.from(document.querySelectorAll('button, summary')).filter(el => {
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

  async function checkGift(expected, failures = []) {
    const ui = await wait(giftPage, expected)
    const displayed = await locator('.hc-desk .hc-facts dd').allInnerTexts()
    assert.deepEqual(displayed, [ui.owner + ' / ' + ui.holder, ui.stones + ' 石'])
    const stored = await publication(page, giftDb)
    const { pointer, branch, version, receipts } = stored
    assert.equal(ui.pointer, pointer)
    assert.equal(ui.branch, branch)
    assert.equal(ui.version, version)
    assert.equal(ui.receipts, String(receipts))
    assert.deepEqual(stored.failures, failures)
    const evidence = verifyAssets(ui, stored)
    if (log.gift.length) assert.equal(evidence.origin, log.gift[0].origin)
    log.gift.push({ ...ui, displayed, ...evidence, irreversible: stored.irreversible, failures })
    return ui
  }

  const original = await checkGift({ ...idle, mode: 'writer' })
  assert.deepEqual(await locator('[role="tablist"] button').allInnerTexts(), ['候潮与清玄', '寒潭再战'])
  await shot('01-original')
  await gift('history')
  const firstHistory = await layer(/剑历/)
  assert.match(await firstHistory.innerText(), /五层/)
  assert.match(await firstHistory.innerText(), /时刻/)
  await shot('02-history')
  await dismissed('[data-gift="history"]', 'backdrop')
  await gift('loan')
  const loan = await checkGift({ ...idle, holder: '清玄', version: +original.version + 1 })
  assert.match(await locator(giftPage).innerText(), /能用，不能转赠/)
  assert.notEqual(loan.pointer, original.pointer)
  for (const key of ['gift', 'carry']) assert(await locator('[data-gift="' + key + '"]').isDisabled())
  await shot('03-loan')
  await gift('return')
  const returned = await checkGift({ ...idle, version: +original.version + 2 })
  const before = await publication(page, giftDb)
  for (const choice of ['gift', 'carry']) {
    await gift(choice)
    await locator('[data-gift="confirm"]').waitFor({ state: 'visible' })
    await layer(/因果镜/)
    const path = choice === 'gift' ? given : carried
    await wait('[data-gift-preview]', { giftPreview: choice, nextOwner: path.owner, nextStones: path.stones })
    const terms = await locator('[data-gift-preview] dd').allInnerTexts()
    assert.deepEqual(terms, ['沈砚 → ' + path.owner, choice === 'gift' ? '携 300 · 药庐 600' : '携 0 · 药庐 900',
      '75 石', path.stones + ' 石'])
    await wait(giftPage, { ...idle, pointer: returned.pointer, status: 'sign' })
    assert.deepEqual(await publication(page, giftDb), before)
    await shot('04-preview-' + choice)
    await gift('cancel')
    await dismissed('[data-gift="' + choice + '"]', 'cancel')
    await checkGift({ ...idle, pointer: returned.pointer, version: returned.version, receipts: returned.receipts })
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
  const accepted = await publication(page, giftDb)
  assert.equal(accepted.irreversible, returned.pointer)
  assert.equal(accepted.previous, returned.pointer)
  assert.deepEqual(accepted.operations.slice(0, -1), before.operations)
  assert.equal(accepted.operations.at(-1), 'op:g08:' + returned.pointer + ':gift')
  assert.deepEqual(Object.values(accepted.claims), [accepted.operations.at(-1)])
  await shot('05-given')
  await page.reload()
  await checkGift({ ...given, mode: 'observer', pointer: written.pointer })
  await shot('06-given-reload')
  await gift('history')
  const receipt = await layer(/剑历/)
  assert.match(await receipt.innerText(), /落笔回执/)
  assert.match(await receipt.innerText(), /赠与清玄/)
  assert.match(await receipt.innerText(), /沈砚\s*→\s*清玄/)
  assert.match(await receipt.innerText(), /初资 75 石，合计 375 石/)
  await shot('06-given-receipt')
  await dismissed('[data-gift="history"]', 'Escape')
  await gift('takeover')
  await checkGift({ ...given, mode: 'writer', pointer: written.pointer })
  await gift('rollback')
  await wait('[data-gift-rollback]', { giftRollback: returned.pointer })
  const anchor = await layer(/落笔前/)
  assert.match(await anchor.innerText(), /当时私财 900 石，现在 375 石/)
  await shot('06-rollback')
  await gift('cancel')
  await dismissed('[data-gift="rollback"]', 'cancel')
  assert.deepEqual(await publication(page, giftDb), accepted)
  await gift('again')
  await checkGift({ ...given, refusal: 'forbidden', receipts: +written.receipts + 1, version: written.version }, ['forbidden'])
  assert.match(await locator(giftPage + ' [role=status]').innerText(), /拒绝重赠.*旧主无权再赠/)
  const denied = await publication(page, giftDb)
  assert.equal(denied.previous, written.pointer)
  assert.deepEqual(denied.operations.slice(0, -1), accepted.operations)
  for (const field of ['branch', 'version', 'changes', 'sources', 'claims', 'domain', 'assets', 'irreversible']) {
    assert.deepEqual(denied[field], accepted[field], '重赠拒绝不应改变 ' + field)
  }
  await shot('06-regift-refused')

  // An ordinary gift outside the mirror must not allocate a second life.
  await gift('reset')
  await layer(/重置本卷/)
  await dismissed('[data-gift="reset"]', 'Escape')
  assert.deepEqual(await publication(page, giftDb), denied)
  await gift('reset')
  await gift('confirm-reset')
  const plain = await checkGift({ ...idle, version: original.version })
  assert.notEqual(plain.branch, written.branch)
  await gift('loan')
  await checkGift({ ...idle, holder: '清玄', version: +plain.version + 1 })
  await gift('return')
  const preGive = await checkGift({ ...idle, version: +plain.version + 2 })
  const beforeDirect = await publication(page, giftDb)
  await gift('history')
  await gift('give')
  const direct = await layer(/当面赠剑/)
  assert.match(await direct.innerText(), /仍是第一世。私财 900 石不变/)
  await dismissed('[data-gift="history"]', 'Escape')
  assert.deepEqual(await publication(page, giftDb), beforeDirect)
  await gift('history')
  await gift('give')
  await gift('confirm')
  const immediate = { ...idle, owner: '清玄', holder: '清玄', givenNow: 'true' }
  const delivered = await checkGift({ ...immediate, version: +preGive.version + 1 })
  await dismissed('[data-gift="history"]', 'confirmed')
  assert.equal((await publication(page, giftDb)).irreversible, preGive.pointer)
  await page.reload()
  await checkGift({ ...immediate, mode: 'observer', pointer: delivered.pointer })
  await shot('06-direct-gift-reload')
  await gift('takeover')
  await wait(giftPage, { mode: 'writer' })
  await gift('reset')
  await gift('confirm-reset')
  const reset = await checkGift({ ...idle, version: original.version })
  assert.notEqual(reset.branch, plain.branch)
  await gift('carry')
  await gift('confirm')
  const kept = await checkGift({ ...carried, branch: reset.branch, version: +reset.version + 1 })
  await page.reload()
  await checkGift({ ...carried, mode: 'observer', pointer: kept.pointer })
  assert.equal((await publication(page, giftDb)).irreversible, reset.pointer)
  await shot('07-carry-reload')
  await gift('history')
  assert.match(await receipt.innerText(), /落笔回执/)
  assert.match(await receipt.innerText(), /随身携剑/)
  assert.match(await receipt.innerText(), /初资 75 石，合计 75 石/)
  await shot('07-carry-receipt')
  await gift('close')
  const giftAfter = await publication(page, giftDb)

  async function checkBattle(style, count, outcome) {
    const ui = await wait(battle, { style, eventCount: count, outcome, rewards: 0, busy: 'false' })
    const hit = [ui.seconds, ui.lastAmount, ui.foeHp, ui.selfHp].map(Number)
    if (count > 0) verifyHit(style, count, hit)
    const passage = await locator('.fr-passage').innerText()
    if (outcome === '败') assert.match(passage, /14\.4 秒\s*败[\s\S]*妖尊还余 163\.2/)
    if (outcome === '胜') assert.match(passage, /11\.6 秒\s*胜[\s\S]*余血 1200，试影不领真赏/)
    if (style === '迟归' && count === 2) assert.match(passage, /1\.6 秒[\s\S]*回剑 · 穿隙 823\.68/)
    log.hits.push({ style, count, outcome, hit, passage })
    return hit
  }
  async function checkSaved(style, step, mode, trialWon = true) {
    const saved = await publication(page, combatDb)
    const { pointer, branch, version } = saved
    await wait(archive, { mode, pointer, version, branch })
    verifyArchive(saved, style, step, trialWon)
    await wait(battle, { trialWin: trialWon })
    log.saved.push({ pointer, branch, mode, version, style, step, trialWon, firstWin: saved.firstWin,
      checkedRows: trialWon ? 42 : 24, checkedColumns: 10 })
    return saved
  }

  await tab('combat')
  await wait(archive, { mode: 'writer' })
  const loss = await checkBattle('照水', 24, '败')
  const initialArchive = await checkSaved('照水', 24, 'writer', false)
  assert.match(await locator(battle).innerText(), /冰痕/)
  assert.match(await locator(battle).innerText(), /试影不领真赏/)
  await shot('08-defeat')
  await combat('details')
  const details = await layer(/逐击战报/)
  assert.equal(await details.locator('.fr-log li').count(), 24)
  await details.locator('.fr-log li').last().scrollIntoViewIfNeeded()
  assert(await details.locator('[data-local-scroll]').evaluate(body => body.scrollTop > 0))
  await shot('08-local-scroll')
  await dismissed('[data-action="combat-details"]', 'Escape')
  await combat('conditions')
  const conditions = await layer(/神通留拍/)
  await combat('hold-33')
  assert.match(await conditions.locator('[data-trial-hold="33"]').innerText(), /288.*14\.4 秒败/)
  await combat('hold-34')
  assert.match(await conditions.locator('[data-trial-hold="34"]').innerText(), /1584.*12\.3 秒胜/)
  await shot('08-hold')
  await dismissed('[data-action="combat-conditions"]', 'backdrop')
  assert.deepEqual(await publication(page, combatDb), initialArchive)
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
  const savedHit = await checkSaved('迟归', 2, 'writer', false)
  await page.reload()
  await checkBattle('迟归', 2, '进行中')
  assert.deepEqual(await checkSaved('迟归', 2, 'observer', false), savedHit)
  await shot('11-hit-reload')
  await act('[data-host="takeover"]')
  await wait(archive, { mode: 'writer' })
  for (let i = 3; i <= 18; i++) {
    await combat('next')
    await checkBattle('迟归', i, i === 18 ? '胜' : '进行中')
  }
  const win = await checkBattle('迟归', 18, '胜')
  const firstWin = await checkSaved('迟归', 18, 'writer')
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
  assert.equal(savedWin.firstWin, firstWin.firstWin)
  await shot('13-win-reload')
  await tab('gift')
  await checkGift({ ...carried, pointer: kept.pointer })
  assert.deepEqual(await publication(page, giftDb), giftAfter)
  await locator('[data-tab="gift"]').focus()
  await page.keyboard.press('ArrowRight')
  assert.deepEqual(await checkBattle('迟归', 18, '胜'), win)
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tab), 'combat')
  assert.deepEqual(await publication(page, combatDb), savedWin)
  await act('[data-host="takeover"]')
  await wait(archive, { mode: 'writer' })
  await combat('original')
  assert.deepEqual(await checkBattle('照水', 24, '败'), loss)
  const returnedLoss = await checkSaved('照水', 24, 'writer')
  assert.equal(returnedLoss.firstWin, firstWin.firstWin)
  await page.reload()
  assert.deepEqual(await checkBattle('照水', 24, '败'), loss)
  assert.deepEqual(await checkSaved('照水', 24, 'observer'), returnedLoss)
  await combat('history')
  const history = await layer(/交手录/)
  assert.match(await history.innerText(), /试胜/)
  await combat('record-original')
  assert.equal(await history.locator('[data-archive-report="照水"] .fr-log li').count(), 24)
  await combat('record-late')
  assert.equal(await history.locator('[data-archive-report="迟归"] .fr-log li').count(), 18)
  assert.match(await history.innerText(), /11\.6 秒胜/)
  assert.match(await history.innerText(), /试影不领真赏/)
  await shot('14-archive-after-switch')
  await combat('close')
  await dismissed('[data-action="combat-history"]', 'button')
  assert.deepEqual(await publication(page, combatDb), returnedLoss)
  assert.deepEqual(await publication(page, giftDb), giftAfter)
  const stores = await page.evaluate(async () => (await indexedDB.databases()).map(db => db.name).sort())
  assert.deepEqual(stores, [giftDb, combatDb])
  log.databases = stores
}
