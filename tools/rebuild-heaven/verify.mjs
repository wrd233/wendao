// Run the actual production bundle in disposable, independent Chromium profiles.
// No existing browser, game API, fixture injection or direct IndexedDB writes.
import assert from 'node:assert/strict'
import { rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildPage, preview, temporary } from './run.mjs'
import { database, world } from './verify-ledger.mjs'
import { play } from './verify-tour.mjs'

const out = await temporary('evidence')
console.log('G15 浏览器证据：' + out)
const report = { node: process.version, ok: false, runs: [] }

// Observe isolation in addition to using a fresh browser origin and profile.
function watchStorage(allowed) {
  for (const key of ['localStorage', 'sessionStorage']) {
    const original = Object.getOwnPropertyDescriptor(window, key)
    Object.defineProperty(window, key, {
      ...original, get() {
        void window.reportViolation(key)
        return original.get.call(this)
      },
    })
  }
  for (const method of ['open', 'deleteDatabase']) {
    const original = IDBFactory.prototype[method]
    IDBFactory.prototype[method] = function (name, ...args) {
      if (method !== 'open' || name !== allowed) void window.reportViolation(method + ':' + name)
      return original.call(this, name, ...args)
    }
  }
}

async function verify(chromium, url, viewport, aided = false) {
  const touch = viewport.width === 390
  const run = { viewport, touch, world: aided ? world + ':aided' : world, actions: [], frames: [], screens: [], errors: [], violations: [] }
  if (aided) report.aided = run
  else report.runs.push(run)
  const home = await temporary('profile')
  let context, page
  async function launch() {
    await context?.close()
    context = await chromium.launchPersistentContext(join(home, 'user'), {
      executablePath: process.env.CHROME || undefined, headless: true, locale: 'zh-CN',
      viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, serviceWorkers: 'block',
      reducedMotion: touch ? 'reduce' : 'no-preference',
      env: { ...process.env, HOME: home, XDG_CONFIG_HOME: join(home, 'config'), XDG_CACHE_HOME: join(home, 'cache') },
    })
    report.chromium = context.browser().version()
    context.on('console', msg => { if (msg.type() === 'error') run.errors.push(msg.text()) })
    context.on('weberror', e => run.errors.push(e.error().message))
    context.on('requestfailed', req => run.errors.push(req.url() + ': ' + req.failure()?.errorText))
    context.on('response', r => { if (r.status() >= 400) run.errors.push(r.status() + ': ' + r.url()) })
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin
      ? route.continue() : route.abort('blockedbyclient'))
    await context.exposeBinding('reportViolation', (_, key) => run.violations.push(key))
    await context.addInitScript(watchStorage, database(run.world))
    page = context.pages()[0] ?? await context.newPage()
    page.setDefaultTimeout(15_000)
    await page.goto(aided ? url + '?slot=aided' : url)
    return page
  }
  try {
    await play(await launch(), run, out, launch)
    assert.deepEqual(run.errors, [], 'Chromium 运行错误')
    assert.deepEqual(run.violations, [], '接触了独立世界以外的存储')
    run.writes = run.frames.filter(f => f.write).length
    run.recoveryCount = run.frames.filter(f => f.label.endsWith('-takeover')).length
    const route = aided ? '三变三助、摄雷与恢复' : '九击、交割、天赋、五阶与回凡恢复'
    console.log(viewport.width + '×' + viewport.height + '：' + route + '通过；'
      + run.actions.length + ' 次交互、' + run.frames.length + ' 次原始读档、' + run.screens.length + ' 张实拍')
  } catch (error) {
    console.error('最后一次操作：', run.actions.at(-1), run.errors)
    if (page && !page.isClosed()) {
      run.lastScreen = await page.locator('body').innerText().catch(() => '')
      await page.screenshot({ path: join(out, viewport.width + (aided ? '-aided' : '') + '-failure.png') }).catch(() => {})
    }
    throw error
  } finally {
    try { await context?.close() }
    finally { await rm(home, { recursive: true, force: true }) }
  }
}

let server
try {
  const require = createRequire(import.meta.url)
  const pkg = process.env.PLAYWRIGHT_PATH || 'playwright'
  let chromium
  try {
    chromium = require(pkg).chromium
    report.playwright = require(pkg + '/package.json').version
  } catch (cause) {
    throw Error('请在仓库外安装 Playwright 并设置 PLAYWRIGHT_PATH=…/node_modules/playwright', { cause })
  }
  const built = await buildPage()
  report.moduleCount = built.graph.modules.length
  server = await preview(built)
  assert.equal(new URL(server.url).hostname, '127.0.0.1')
  for (const path of ['/', '/src/main.tsx', '/rebuild/', '/tools/rebuild-heaven/audit.mjs']) {
    assert.equal((await fetch(new URL(path, server.url))).status, 404, '生产预览越界：' + path)
  }
  await verify(chromium, server.url, { width: 390, height: 844 })
  await verify(chromium, server.url, { width: 1280, height: 800 })
  const [first, second] = report.runs.map(r => r.frames[0])
  assert.notEqual(first.pointer, second.pointer, '两个视口继承了同一存档')
  assert.equal(first.domainHash, second.domainHash, '相同独立合成初态不一致')
  await verify(chromium, server.url, { width: 1280, height: 800 }, true)
  report.ok = true
} catch (error) {
  report.failure = String(error.stack || error)
  throw error
} finally {
  try { await server?.close() }
  finally { await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' }) }
}
