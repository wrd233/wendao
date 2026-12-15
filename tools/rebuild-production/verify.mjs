import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { serve, temporary } from './demo.mjs'

// Independent milestones, not read from the scheduler or the rendered labels.
const expected = [
  ['200', '1', '0', '0', ''], ['400', '0', '2', '0', '180000'],
  ['490', '0', '2', '0', '90000'], ['580', '0', '0', '1', ''],
  ['980', '0', '0', '2', ''],
]
const out = await temporary('evidence')
console.log('证据目录：' + out)
const report = { node: process.version, runs: [], errors: [], passed: false }
let browser, host
try {
  const require = createRequire(import.meta.url)
  const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
  host = await serve()
  report.modules = host.modules
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined })
  report.browser = browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, locale: 'zh-CN' })
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(12_000)
      const run = { width, height, checks: [], screenshots: [] }
      report.runs.push(run)
      page.on('pageerror', error => report.errors.push(error.message))
      page.on('console', entry => { if (entry.type() === 'error') report.errors.push(entry.text()) })
      const world = page.getByTestId('world')
      const read = async () => {
        await page.locator('[data-testid="world"][data-ready="true"]').waitFor()
        return world.evaluate(el => ({ ...el.dataset }))
      }
      async function capture(label) {
        const name = width + '-' + label + '.png'
        await page.screenshot({ path: join(out, name), animations: 'disabled' })
        run.screenshots.push(name)
      }
      async function check(label, expectedRow) {
        const value = await read()
        const geometry = await page.evaluate(() => {
          const controls = [...document.querySelectorAll('button,input')].filter(el => el.getClientRects().length)
          return {
            width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
            clipped: controls.filter(el => {
              const r = el.getBoundingClientRect()
              const over = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
              return r.width < 44 || r.height < 44 || r.left < 0 || r.top < 0 || r.right > innerWidth ||
                r.bottom > innerHeight || !el.contains(over)
            }).map(el => el.id || el.textContent),
          }
        })
        run.checks.push({ label, value, geometry })
        const [time, ...actual] = expectedRow
        assert.deepEqual([value.timeMs, value.herbs, value.inProcess, value.pills, value.remainingMs],
          [String(BigInt(time) * 1000n), ...actual], width + ':' + label)
        assert.deepEqual(geometry, { width, height, clipped: [] }, label + ': 布局或控制溢出')
        return value
      }
      async function reload(row, old) {
        await page.reload()
        const restored = await check('刷新 ' + row[0], row)
        for (const key of ['pointer', 'checksum', 'version', 'receipts', 'branch']) {
          assert.equal(restored[key], old[key], '刷新后 ' + key)
        }
        await capture(row[0] + '-reload')
        if (restored.mode === 'observer') await page.getByTestId('takeover').click()
        await page.locator('[data-mode="writer"][data-ready="true"]').waitFor()
        const acquired = await read()
        assert.equal(acquired.checksum, old.checksum)
      }
      await page.goto(host.url)
      const zero = ['0', '0', '0', '0', '']
      const fresh = await check('新档', zero)
      assert.equal(fresh.receipts, '0')
      await page.getByTestId('start').click()
      await page.locator('[data-version="1"][data-ready="true"]').waitFor()
      await check('确认播种续炉', zero)
      for (const [i, row] of expected.entries()) {
        await page.getByTestId('target').fill(row[0])
        await page.getByTestId('advance').click()
        await page.locator('[data-version="' + (i + 2) + '"][data-ready="true"]').waitFor()
        const saved = await check('推进 ' + row[0], row)
        assert.equal(saved.receipts, String(i + 2))
        assert.equal(saved.status, 'committed')
        if (['400', '490', '580', '980'].includes(row[0])) await capture(row[0])
        if (['490', '580'].includes(row[0])) await reload(row, saved)
        if (row[0] === '580') {
          await page.getByRole('button', { name: '查阅炉账' }).click()
          await page.getByTestId('retry').click()
          await page.locator('[data-status="replay"][data-ready="true"]').waitFor()
          await page.keyboard.press('Escape')
          const retried = await check('回执重放 580', row)
          for (const key of ['pointer', 'checksum', 'version', 'receipts']) assert.equal(saved[key], retried[key])
        }
      }
      await page.getByRole('button', { name: '查阅炉账' }).click()
      const ledger = page.getByRole('dialog')
      assert.match(await ledger.innerText(), /青灵草-1、青灵草-2/)
      assert.match(await ledger.innerText(), /青灵草-3、青灵草-4/)
      await capture('history')
    } catch (error) {
      const active = context.pages().at(-1)
      if (active) await active.screenshot({ path: join(out, width + '-failure.png') }).catch(() => {})
      throw error
    } finally { await context.close() }
  }
  assert.deepEqual(report.errors, [], '浏览器运行异常')
  report.passed = true
  console.log('G07 两档浏览器验证通过：' + report.runs.map(run => run.checks.length).join(' + ') + ' 项')
} catch (error) {
  report.failure = String(error)
  throw error
} finally {
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  await browser?.close()
  await host?.close()
}
