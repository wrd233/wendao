import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildPage, preview, temporary } from './server.mjs'
import { exercise } from './checks.mjs'
import { combatDb, giftDb } from './ledger-checks.mjs'

const out = await temporary('evidence')
console.log('双卷实测证据：' + out)
const audit = { node: process.version, runs: [], ok: false }
let service, browser
try {
  const require = createRequire(import.meta.url)
  const playwright = require(process.env.PLAYWRIGHT_PATH || 'playwright')
  const result = await buildPage()
  await writeFile(join(out, 'graph.json'), JSON.stringify(result.graph, null, 2) + '\n', { flag: 'wx' })
  service = await preview(result)
  for (const path of ['/', '/rebuild/', '/index.html', '/src/main.tsx']) {
    assert.equal((await fetch(new URL(path, service.url))).status, 404, '意外回落：' + path)
  }
  browser = await playwright.chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true })
  audit.chromium = browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const phone = width < 500
    const viewport = { width, height }
    const context = await browser.newContext({
      locale: 'zh-CN', viewport, isMobile: phone, hasTouch: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference', deviceScaleFactor: 1,
    })
    const log = {
      viewport, actions: [], screens: [], errors: [], gift: [], hits: [], saved: [],
      layers: [], focus: [], storageViolations: [],
    }
    audit.runs.push(log)
    context.on('console', event => { if (event.type() === 'error') log.errors.push(event.text()) })
    context.on('weberror', error => log.errors.push(error.error().message))
    context.on('requestfailed', request => log.errors.push(request.url() + ': ' + request.failure()?.errorText))
    context.on('response', response => { if (response.status() >= 400) log.errors.push(response.url()) })
    // Refuse all outside requests, including from any second tab.
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(service.url).origin
      ? route.continue() : route.abort('blockedbyclient'))
    // A fresh context has no real saves. Observe access, not just the final
    // absence of old keys: even a read followed by no writes must fail here.
    await context.exposeBinding('reportStorageViolation', (_, key) => log.storageViolations.push(key))
    await context.addInitScript(allowed => {
      for (const key of ['localStorage', 'sessionStorage']) {
        const descriptor = Object.getOwnPropertyDescriptor(window, key)
        Object.defineProperty(window, key, {
          ...descriptor, get() {
            void window.reportStorageViolation(key)
            return descriptor.get.call(this)
          },
        })
      }
      const open = IDBFactory.prototype.open
      IDBFactory.prototype.open = function (name, ...args) {
        if (!allowed.includes(name)) void window.reportStorageViolation('indexedDB:' + name)
        return open.call(this, name, ...args)
      }
    }, [giftDb, combatDb])
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    try {
      await page.goto(service.url)
      log.reducedMotion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      assert.equal(log.reducedMotion, phone)
      await exercise(page, out, log)
      assert.deepEqual(log.storageViolations, [], '不得访问经典版、G06 或其他档域')
      assert.deepEqual(log.errors, [])
      assert.deepEqual((await context.storageState()).origins, [], '不应使用 localStorage')
      console.log(width + '×' + height + '：逐击与交手录 24+18、快进、留招、双路落笔、当世赠与、重赠拒绝与重读通过，' +
        log.actions.length + ' 次点击/触控，' + log.screens.length + ' 张截图')
    } catch (error) {
      console.error('最后操作：', log.actions.at(-1), '页面错误：', log.errors)
      await page.screenshot({ path: join(out, width + '-failure.png') }).catch(() => {})
      throw error
    } finally {
      await context.close()
    }
  }
  audit.ok = true
} catch (error) {
  audit.failure = String(error.stack || error)
  throw error
} finally {
  try { await browser?.close() }
  finally {
    await service?.close()
    await writeFile(join(out, 'report.json'), JSON.stringify(audit, null, 2) + '\n', { flag: 'wx' })
  }
}
