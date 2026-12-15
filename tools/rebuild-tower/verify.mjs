import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { exercise } from './journey.mjs'
import { monitorStorage } from './publication.mjs'
import { buildPage, preview, temporary } from './server.mjs'

const out = await temporary('evidence')
console.log('G12 浏览器证据：' + out)
const audit = { node: process.version, runs: [], ok: false }
let service, browser
try {
  const require = createRequire(import.meta.url)
  const path = process.env.PLAYWRIGHT_PATH || 'playwright'
  const { chromium } = require(path)
  audit.playwright = require(path + '/package.json').version
  const build = await buildPage()
  await writeFile(join(out, 'graph.json'), JSON.stringify(build.graph, null, 2) + '\n', { flag: 'wx' })
  service = await preview(build)
  const origin = new URL(service.url).origin
  for (const url of ['/', '/rebuild/', '/index.html', '/src/main.tsx', '/tools/rebuild-gift-combat/']) {
    assert.equal((await fetch(origin + url)).status, 404, '意外回落 ' + url)
  }
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true })
  audit.chromium = browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const phone = width === 390
    const viewport = { width, height }
    const context = await browser.newContext({
      locale: 'zh-CN', viewport, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1,
      reducedMotion: phone ? 'reduce' : 'no-preference', serviceWorkers: 'block',
    })
    const log = { viewport, errors: [], actions: [], focus: [], shadows: [], publications: [], screens: [], storageViolations: [] }
    audit.runs.push(log)
    context.on('weberror', event => log.errors.push(event.error().message))
    context.on('console', msg => { if (msg.type() === 'error') log.errors.push(msg.text()) })
    context.on('requestfailed', req => log.errors.push(req.url() + ': ' + req.failure()?.errorText))
    context.on('response', res => { if (res.status() >= 400) log.errors.push(res.url()) })
    await context.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort('blockedbyclient'))
    await monitorStorage(context, log)
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    try {
      await page.goto(service.url)
      log.reducedMotion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      assert.equal(log.reducedMotion, phone)
      await exercise(page, out, log)
      assert.deepEqual(log.errors, [])
      assert.deepEqual(log.storageViolations, [])
      assert.deepEqual((await context.storageState()).origins, [])
      console.log(width + '×' + height + '：' + log.actions.length + ' 次操作，' + log.screens.length +
        ' 张实拍，' + log.publications.length + ' 次核验 G05 发布，' + log.focus.length + ' 次焦点归还。')
    } catch (error) {
      console.error('最后操作', log.actions.at(-1), '页面错误', log.errors)
      await page.screenshot({ path: join(out, width + '-failure.png') }).catch(() => {})
      throw error
    } finally { await context.close() }
  }
  audit.ok = true
} catch (error) {
  audit.failure = String(error.stack || error)
  throw error
} finally {
  try { await browser?.close() } finally {
    await service?.close()
    await writeFile(join(out, 'report.json'), JSON.stringify(audit, null, 2) + '\n', { flag: 'wx' })
  }
}
