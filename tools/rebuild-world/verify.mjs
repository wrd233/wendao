import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildPage, external, preview } from './server.mjs'
import { observeStorage } from './publication.mjs'
import { exercise } from './exercise.mjs'

const output = await external('evidence')
console.log('G16 浏览器证据：' + output)
const report = { node: process.version, contexts: [], ok: false }
let server, browser
try {
  const require = createRequire(import.meta.url)
  const playwright = process.env.PLAYWRIGHT_PATH || 'playwright'
  const { chromium } = require(playwright)
  report.playwright = require(playwright + '/package.json').version
  const build = await buildPage()
  await writeFile(join(output, 'graph.json'), JSON.stringify(build.graph, null, 2) + '\n', { flag: 'wx' })
  server = await preview(build)
  const origin = new URL(server.url).origin
  for (const path of ['/', '/rebuild/', '/index.html', '/src/main.tsx', '/tools/rebuild-world/missing']) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 404, '预览意外回落：' + path)
    await response.text()
  }
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true })
  report.browser = 'Chromium ' + browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const mobile = width === 390
    const settings = {
      viewport: { width, height }, locale: 'zh-CN', deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference', serviceWorkers: 'block', acceptDownloads: true,
    }
    const log = { settings, actions: [], screenshots: [], publications: [], console: [], errors: [], storageViolations: [] }
    report.contexts.push(log)
    const context = await browser.newContext(settings)
    try {
      context.setDefaultTimeout(10000)
      context.on('console', m => {
        log.console.push([m.type(), m.text()])
        if (['error', 'warning'].includes(m.type())) log.errors.push(m.text())
      })
      context.on('weberror', e => log.errors.push(String(e.error())))
      context.on('requestfailed', r => log.errors.push([r.url(), r.failure()?.errorText]))
      context.on('response', r => { if (r.status() >= 400) log.errors.push([r.url(), r.status()]) })
      await context.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin === origin) return route.continue()
        log.errors.push('外部请求：' + url.origin)
        return route.abort()
      })
      await observeStorage(context, log)
      const page = await context.newPage()
      try {
        await page.goto(server.url)
        await exercise(page, log, output)
        assert.deepEqual(log.errors, [])
        assert.deepEqual(log.storageViolations, [])
        console.log(width + '×' + height + '：' + log.actions.length + ' 步，' + log.screenshots.length +
          ' 张图，' + log.publications.length + ' 次存卷对照，零页面错误、零越界访问')
      } catch (error) {
        log.failure = {
          message: String(error), action: log.pending, text: await page.locator('body').innerText().catch(() => null),
        }
        console.error(JSON.stringify({ ...log.failure, errors: log.errors, recent: log.actions.slice(-2) }, null, 2))
        await page.screenshot({ path: join(output, width + '-failure.png'), timeout: 3000 }).catch(() => {})
        throw error
      }
    } finally { await context.close() }
  }
  report.ok = true
} finally {
  try { await browser?.close() } finally {
    try { await server?.close() } finally {
      await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
}
