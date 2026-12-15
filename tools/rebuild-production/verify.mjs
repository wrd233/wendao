import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { serve, temporary } from './demo.mjs'
import { audit, blocks } from './idb-audit.mjs'

// Independent acceptance vectors: seconds, available herbs, committed input,
// pills in stock and remaining milliseconds. No answers from application code.
const expected = [
  ['200', '1', '0', '0', ''], ['400', '0', '2', '0', '180000'],
  ['490', '0', '2', '0', '90000'], ['580', '0', '0', '1', ''],
  ['600', '1', '0', '1', ''], ['800', '0', '2', '1', '180000'],
  ['980', '0', '0', '2', ''],
]
const zero = ['0', '0', '0', '0', '']
const out = await temporary('evidence')
console.log('证据目录：' + out)
const report = { node: process.version, runs: [], errors: [], passed: false }
let browser, host

function geometry() {
  const root = document.querySelector('dialog[open]') ?? document
  const controls = [...root.querySelectorAll('button,input')].filter(el => el.getClientRects().length)
  const clipped = controls.filter(el => {
    const r = el.getBoundingClientRect()
    const over = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width < 44 || r.height < 44 || r.left < 0 || r.top < 0 || r.right > innerWidth ||
      r.bottom > innerHeight || !el.contains(over)
  }).map(el => el.dataset.testid || el.textContent)
  return { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, clipped }
}

async function visit(context) {
  const page = await context.newPage()
  page.on('pageerror', error => report.errors.push(error.message))
  page.on('console', entry => { if (entry.type() === 'error') report.errors.push(entry.text()) })
  await page.goto(host.url)
  return page
}

async function read(page, filter = '[data-ready="true"]') {
  const world = page.locator('[data-testid="world"]' + filter)
  await world.waitFor()
  return world.evaluate(el => ({ ...el.dataset }))
}

async function verifyViewport(context, width, height) {
  const run = { width, height, checks: [], screenshots: [] }
  report.runs.push(run)
  let page = await visit(context)
  const click = id => width < 500 ? page.getByTestId(id).tap() : page.getByTestId(id).click()
  async function capture(label) {
    const name = width + '-' + label + '.png'
    await page.screenshot({ path: join(out, name), animations: 'disabled' })
    run.screenshots.push(name)
  }
  async function check(label, [time, ...stock]) {
    const value = await read(page)
    const layout = await page.evaluate(geometry)
    const db = await audit(page, value)
    run.checks.push({ label, value, geometry: layout, db })
    assert.deepEqual([value.timeMs, value.herbs, value.inProcess, value.pills, value.remainingMs],
      [String(BigInt(time) * 1000n), ...stock], width + ':' + label)
    assert.deepEqual(layout, { width, height, clipped: [] }, label + ': 布局或控件溢出')
    return db
  }
  async function recover(row, saved, reopen) {
    if (reopen) {
      await page.close()
      page = await visit(context)
    } else {
      await page.reload()
    }
    const restored = await check((reopen ? '关页重开 ' : '刷新 ') + row[0], row)
    assert.deepEqual(restored, saved, '恢复后档案变化')
    await capture(row[0] + (reopen ? '-reopen' : '-reload'))
    if ((await read(page)).mode === 'observer') await click('takeover')
    const writer = await read(page, '[data-mode="writer"][data-ready="true"]')
    assert.deepEqual(await audit(page, writer), saved, '接管修改了档案')
  }
  async function ledger(replay) {
    await click('ledger')
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    const text = await dialog.innerText()
    assert.match(text, /青灵草-1、青灵草-2/)
    assert.match(text, /400 秒投入丹台/)
    assert.match(text, /580 秒耗去两株，成丹一枚入本人药库/)
    const summary = await dialog.getByTestId('conservation').innerText()
    assert.match(summary, replay ? /实采 2 ＝ 库存 0 ＋ 在制 0 ＋ 成丹耗草 2/ : /实采 4 ＝ 库存 0 ＋ 在制 0 ＋ 成丹耗草 4/)
    assert.deepEqual(await page.evaluate(geometry), { width, height, clipped: [] }, '详情控件溢出')
    if (replay) {
      await click('retry')
      await read(page, '[data-status="replay"][data-ready="true"]')
    } else {
      assert.match(text, /青灵草-3、青灵草-4/)
      assert.match(text, /980 秒耗去两株/)
      await capture('history')
      const pane = dialog.locator('[data-local-scroll]')
      await pane.focus()
      await page.keyboard.press('End')
      await page.waitForFunction(() => {
        const el = document.querySelector('dialog [data-local-scroll]')
        return el.scrollTop > 0 && document.documentElement.scrollTop === 0
      })
    }
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await page.locator('[data-testid="ledger"]:focus').waitFor()
    return summary
  }

  const fresh = await check('新档', zero)
  assert.equal(fresh.receipts, '0')
  await click('start')
  await read(page, '[data-version="1"][data-ready="true"]')
  let previous = await check('确认生产安排', zero)
  assert.equal(previous.previous, fresh.pointer)
  for (const [i, row] of expected.entries()) {
    const time = row[0]
    if (time === '200') {
      await click('next')
    } else if (time === '580') {
      await page.getByTestId('target').fill('90')
      await click('stride')
    } else {
      await page.getByTestId('target').fill(time)
      await click('advance')
    }
    const ui = await read(page, '[data-version="' + (i + 2) + '"][data-ready="true"]')
    assert.equal(ui.status, 'committed')
    const saved = await check('推进 ' + time, row)
    assert.equal(saved.receipts, String(i + 2))
    assert.equal(saved.previous, previous.pointer)
    assert.notEqual(saved.pointer, previous.pointer)
    previous = saved
    await capture(time)
    if (time === '490' || time === '580') {
      await recover(row, saved, false)
      await recover(row, saved, true)
    }
    if (time === '580') {
      run.first = await ledger(true)
      assert.deepEqual(await check('回执重放 580', row), saved, '复核再次生效')
    }
  }
  run.final = await ledger(false)
}

// Hold a single hash so a real double click can hit the pending state. Abort
// the actual IndexedDB transaction after it enqueues the index write. Both
// one-shot hooks live in an additional disposable Chromium context only.
function injectAbort() {
  const hash = SubtleCrypto.prototype.digest
  SubtleCrypto.prototype.digest = async function (...args) {
    SubtleCrypto.prototype.digest = hash
    await new Promise(resolve => { window.releaseHash = resolve })
    return hash.apply(this, args)
  }
  const add = IDBObjectStore.prototype.add
  IDBObjectStore.prototype.add = function (...args) {
    const request = add.apply(this, args)
    if (this.name === 'indexes') {
      IDBObjectStore.prototype.add = add
      window.abortedOperation = args[0].operations.at(-1)
      this.transaction.abort()
    }
    return request
  }
}

async function verifyFailure(context) {
  const page = await visit(context)
  await read(page)
  await page.getByTestId('start').click()
  const original = await audit(page, await read(page, '[data-version="1"][data-ready="true"]'))
  await page.evaluate(injectAbort)
  await page.getByTestId('first-pill').dblclick()
  await page.waitForFunction(() => typeof window.releaseHash === 'function')
  const pending = await read(page, '[data-status="pending"][data-ready="false"]')
  assert(pending.attempt)
  assert(await page.getByTestId('first-pill').isDisabled())
  assert.match(await page.getByTestId('message').innerText(), /处理中/)
  assert.deepEqual(await audit(page, pending), original)
  await page.evaluate(() => window.releaseHash())
  const failed = await read(page, '[data-status="uncertain"][data-ready="true"]')
  assert.equal(await page.evaluate(() => window.abortedOperation), pending.attempt)
  assert.equal(failed.attempt, pending.attempt)
  assert.deepEqual(await audit(page, failed), original)
  await page.getByTestId('read-attempt').click()
  await page.getByTestId('message').filter({ hasText: '重读后仍无回执' }).waitFor()
  assert.deepEqual(await audit(page, await read(page)), original)
  await page.getByTestId('retry-attempt').click()
  const retried = await audit(page, await read(page, '[data-status="committed"][data-ready="true"]'))
  assert.equal(retried.operation, pending.attempt)
  assert.equal(retried.previous, original.pointer)
  assert.equal(retried.receipts, '2')
  assert.equal(retried.version, '2')
  assert.equal(retried.timeMs, '580000')
  assert.equal(retried.pills, '1')
  for (const run of report.runs) {
    const sliced = run.checks.find(check => check.label === '推进 580')
    assert.equal(retried.materials, sliced.db.materials, '直达首丹与分段物账、余量、炉次不同')
  }
  const corrupted = await page.evaluate(blocks, { corruptPointer: retried.pointer })
  await page.reload()
  const alert = page.getByTestId('diagnostic')
  await alert.waitFor()
  assert.match(await alert.innerText(), /未覆盖原档/)
  await alert.getByRole('button').click()
  await alert.waitFor()
  const after = await page.evaluate(blocks)
  assert.deepEqual(after, corrupted, '损坏后重读不得清档')
  assert.equal(await page.getByTestId('world').count(), 0)
  report.fault = {
    injected: 'abort-at-index', pendingOperation: pending.attempt, preserved: original.pointer,
    retried, corruptHeadPreserved: after.head.pointer, diagnostic: await alert.innerText(),
  }
}

async function isolated(width, height, task, label) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width < 500, locale: 'zh-CN',
    reducedMotion: width < 500 ? 'reduce' : 'no-preference',
  })
  context.setDefaultTimeout(12_000)
  try {
    await task(context, width, height)
  } catch (error) {
    const page = context.pages().at(-1)
    if (page) await page.screenshot({ path: join(out, label + '-failure.png') }).catch(() => {})
    throw error
  } finally { await context.close() }
}

try {
  const require = createRequire(import.meta.url)
  const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
  host = await serve()
  report.modules = host.modules
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined })
  report.browser = browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    await isolated(width, height, verifyViewport, width)
  }
  await isolated(1280, 800, verifyFailure, 'fault')
  assert.deepEqual(report.errors, [], '浏览器运行异常')
  report.passed = true
  console.log('G07 刷新、关页重开、独立读库、事务中止重试通过：' + report.runs.map(run => run.checks.length).join(' + ') + ' 项')
} catch (error) {
  report.failure = String(error)
  throw error
} finally {
  try {
    await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  } finally {
    try { await browser?.close() } finally { await host?.close() }
  }
}
