import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildPage, preview, temporary } from './server.mjs'
import { exercise } from './checks.mjs'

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
    const log = { viewport, actions: [], screens: [], errors: [], gift: [], hits: [], saved: [] }
    audit.runs.push(log)
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    page.on('console', event => { if (event.type() === 'error') log.errors.push(event.text()) })
    page.on('pageerror', error => log.errors.push(error.message))
    page.on('requestfailed', request => log.errors.push(request.url() + ': ' + request.failure()?.errorText))
    page.on('response', response => { if (response.status() >= 400) log.errors.push(response.url()) })
    try {
      await page.goto(service.url)
      await exercise(page, out, log)
      assert.deepEqual(log.errors, [])
      assert.deepEqual((await context.storageState()).origins, [], '不应使用 localStorage')
      console.log(width + '×' + height + '：逐击 24+18、快进、双路落笔、接管与重读通过，' +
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
