import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildPage, preview, temporary } from './server.mjs'
import { database, exercise } from './walk.mjs'

const out = await temporary('evidence')
console.log('G11 浏览器证据：' + out)
const report = { node: process.version, ok: false, runs: [] }
let service, browser
try {
  const require = createRequire(import.meta.url)
  const playwright = require(process.env.PLAYWRIGHT_PATH || 'playwright')
  const result = await buildPage()
  await writeFile(join(out, 'graph.json'), JSON.stringify(result.graph, null, 2) + '\n', { flag: 'wx' })
  service = await preview(result)
  const { origin } = new URL(service.url)
  for (const path of ['/', '/index.html', '/rebuild/', '/src/main.tsx', '/tools/rebuild-cultivation/simulate.mjs']) {
    assert.equal((await fetch(new URL(path, origin))).status, 404, '独立入口不应提供：' + path)
  }
  browser = await playwright.chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true })
  report.chromium = browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const phone = width < 500
    const viewport = { width, height }
    const context = await browser.newContext({
      locale: 'zh-CN', viewport, isMobile: phone, hasTouch: phone, serviceWorkers: 'block',
      reducedMotion: phone ? 'reduce' : 'no-preference', deviceScaleFactor: 1,
    })
    const log = {
      viewport, touch: phone, actions: [], screens: [], errors: [], saved: [], reloads: [], violations: [],
    }
    report.runs.push(log)
    context.on('console', msg => { if (msg.type() === 'error') log.errors.push(msg.text()) })
    context.on('weberror', event => log.errors.push(event.error().message))
    context.on('requestfailed', request => log.errors.push(request.url() + ': ' + request.failure()?.errorText))
    context.on('response', response => { if (response.status() >= 400) log.errors.push(response.url()) })
    await context.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort('blockedbyclient'))
    // This temporary profile starts empty. Observe *reads* as well as writes.
    await context.exposeBinding('unexpectedStorage', (_, key) => log.violations.push(key))
    await context.addInitScript(allowed => {
      for (const key of ['localStorage', 'sessionStorage']) {
        const property = Object.getOwnPropertyDescriptor(window, key)
        Object.defineProperty(window, key, {
          ...property, get() {
            void window.unexpectedStorage(key)
            return property.get.call(this)
          },
        })
      }
      for (const method of ['open', 'deleteDatabase']) {
        const original = IDBFactory.prototype[method]
        IDBFactory.prototype[method] = function (name, ...args) {
          if (name !== allowed || method !== 'open') void window.unexpectedStorage(method + ':' + name)
          return original.call(this, name, ...args)
        }
      }
    }, database)
    const page = await context.newPage()
    page.setDefaultTimeout(12_000)
    try {
      await page.goto(phone ? service.url : service.url + 'index.html')
      log.reducedMotion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      assert.equal(log.reducedMotion, phone)
      await exercise(page, out, log)
      assert.deepEqual(log.violations, [], '意外访问其他存储')
      assert.deepEqual(log.errors, [], '浏览器错误')
      assert.deepEqual((await context.storageState()).origins, [])
      console.log(width + '×' + height + '：六穴、三种护法、失利重试、凝丹、四页取消与落笔、三席、复境通过；' +
        log.actions.length + ' 次操作、' + log.reloads.length + ' 次刷新、' + log.screens.length + ' 张实拍')
    } catch (error) {
      console.error('最后操作：', log.actions.at(-1), '页面错误：', log.errors)
      await page.screenshot({ path: join(out, width + '-failure.png') }).catch(() => {})
      throw error
    } finally {
      await context.close()
    }
  }
  report.ok = true
} catch (error) {
  report.failure = String(error.stack || error)
  throw error
} finally {
  try { await browser?.close() }
  finally {
    try { await service?.close() }
    finally {
      await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
}
