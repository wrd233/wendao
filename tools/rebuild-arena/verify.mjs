import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildPage, external, loadDomains, preview } from './server.mjs'
import { exercise, exactFlash } from './exercise.mjs'

const out = await external('evidence')
console.log('G18 浏览器证据：' + out)
const save = (name, value) => writeFile(join(out, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
const report = {
  started: new Date().toISOString(), node: process.version, platform: process.platform + '/' + process.arch,
  videoRequested: process.env.G18_VIDEO === '1', contexts: [], ok: false,
}

async function exerciseContext(browser, url, engine, width, height) {
  const mobile = width === 390
  const settings = {
    viewport: { width, height }, locale: 'zh-CN', deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference',
    serviceWorkers: 'block', acceptDownloads: true,
  }
  const log = { settings, actions: [], screenshots: [], recordings: [], console: [], errors: [], storageAccess: [] }
  report.contexts.push(log)
  const context = await browser.newContext(settings)
  let page
  try {
    context.setDefaultTimeout(20000)
    context.on('console', msg => {
      log.console.push({ type: msg.type(), text: msg.text() })
      if (msg.type() === 'error') log.errors.push(msg.text())
    })
    context.on('weberror', e => log.errors.push(String(e.error())))
    context.on('requestfailed', r => log.errors.push([r.url(), r.failure()?.errorText]))
    context.on('response', r => { if (r.status() >= 400) log.errors.push([r.url(), r.status()]) })
    const origin = new URL(url).origin
    await context.route('**/*', route => {
      const target = new URL(route.request().url())
      if (target.origin === origin) return route.continue()
      log.errors.push('站外请求：' + target.origin)
      return route.abort()
    })

    // Observe only APIs in this fresh test context. No user browser or saved game.
    await context.addInitScript(() => {
      window.g18StorageAccess = []
      for (const name of ['localStorage', 'sessionStorage', 'indexedDB']) {
        const original = Object.getOwnPropertyDescriptor(window, name)
        if (!original?.get) throw Error('未能观测 ' + name)
        Object.defineProperty(window, name, {
          ...original,
          get() {
            window.g18StorageAccess.push(name)
            return original.get.call(this)
          },
        })
      }
    })

    page = await context.newPage()
    await page.goto(url)
    await page.waitForSelector('[data-arena]')
    await page.reload()
    await page.waitForSelector('[data-arena]')
    await exercise(page, log, out, engine)
    log.storageAccess.push(...await page.evaluate(() => window.g18StorageAccess))
    await page.close()
    page = await context.newPage()
    await exactFlash(page, url, log, out, engine)
    log.storageAccess.push(...await page.evaluate(() => window.g18StorageAccess))
    assert.deepEqual(log.storageAccess, [], '试锋不应访问存档或持久化')
    assert.deepEqual(log.errors, [], '浏览器异常')
    log.peak = Object.fromEntries(['swords', 'effects', 'labels', 'particles'].map(key =>
      [key, Math.max(...log.screenshots.map(s => s.peak[key]))]))
    console.log(width + '×' + height + '：' + log.screenshots.length + ' 张图、' + log.recordings.length +
      ' 份输入录像无头复核，零错误。' + JSON.stringify({ benchmark: log.benchmark, peak: log.peak }))
  } catch (err) {
    log.failure = { action: log.pending, error: String(err), errors: log.errors }
    if (page && !page.isClosed()) {
      log.failure.body = await page.locator('body').innerText({ timeout: 2000 }).catch(() => '')
      await page.screenshot({ path: join(out, width + '-failure.png'), timeout: 4000 }).catch(() => {})
    }
    console.error(log.failure)
    throw err
  } finally {
    await context.close()
  }
}

let server, browser
try {
  const require = createRequire(import.meta.url)
  const pkg = process.env.PLAYWRIGHT_PATH || 'playwright'
  const { chromium } = require(pkg)
  report.playwright = require(pkg + '/package.json').version
  const build = await buildPage()
  const { engine, graph } = await loadDomains()
  await save('graph.json', { production: build.graph, headless: graph })
  server = await preview(build)
  const origin = new URL(server.url).origin
  for (const path of ['/', '/index.html', '/src/main.tsx', '/rebuild/', '/tools/rebuild-arena/missing']) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 404, '预览意外回落：' + path)
    await response.text()
  }
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined })
  report.browser = 'Chromium ' + browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    await exerciseContext(browser, server.url, engine, width, height)
  }
  report.ok = true
} finally {
  try { await browser?.close() } finally {
    try { await server?.close() } finally {
      report.finished = new Date().toISOString()
      await save('report.json', report)
    }
  }
}
