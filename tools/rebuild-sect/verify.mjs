import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { buildPage, preview, temporary } from './server.mjs'
import { verifyContext } from './walk.mjs'

const evidence = await temporary('evidence')
console.log('G14 浏览器证据：' + evidence)
const report = { started: new Date().toISOString(), simulation: 'Chromium，独立新上下文；非真机',
  sizes: [], result: 'failed' }
let browser, service
try {
  const require = createRequire(import.meta.url)
  const module = process.env.PLAYWRIGHT_PATH || process.env.PLAYWRIGHT_MODULE || 'playwright'
  const { chromium } = require(module)
  report.playwright = require(module + '/package.json').version
  const site = await buildPage()
  report.graph = join(site.dir, '..', 'graph.json')
  service = await preview(site)
  report.url = service.url
  for (const [path, status] of [['/', 404], ['/rebuild/', 404], ['/src/main.tsx', 404],
    ['/tools/rebuild-sect/index.html', 200]]) {
    const response = await fetch(new URL(path, service.url))
    assert.equal(response.status, status, path)
    await response.text()
  }
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined })
  report.chromium = browser.version()
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const item = { viewport: { width, height }, actions: [], screens: [], errors: [], storage: [], marks: [] }
    report.sizes.push(item)
    await verifyContext({ browser, url: service.url, evidence, item })
    console.log(width + '×' + height + '：' + item.actions.length + ' 个控件动作，' + item.screens.length +
      ' 张截图，G04 实拨与 G05 刷新、接管、旧页拒写已核验。')
  }
  report.result = 'passed'
} catch (e) {
  report.failure = String(e?.stack ?? e)
  throw e
} finally {
  const clean = await Promise.allSettled([browser?.close(), service?.close()])
  report.finished = new Date().toISOString()
  report.shutdown = clean.map(r => r.status)
  await writeFile(join(evidence, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  for (const r of clean) if (r.status === 'rejected') throw r.reason
}
