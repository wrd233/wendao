import assert from 'node:assert/strict'
import { rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { database } from './ledger.mjs'
import { buildPage, preview, temporary } from './server.mjs'
import { exercise } from './walk.mjs'

const out = await temporary('evidence')
console.log('G13 浏览器证据：' + out)
const report = { node: process.version, ok: false, runs: [] }

// No connection to an existing browser. On restart only the disposable profile
// of this viewport is reused. Do not seed a database or auto-take writer rights.
async function run(chromium, url, viewport) {
  const { width, height } = viewport
  const touch = width < 500
  const log = { viewport, touch, actions: [], checkpoints: [], screens: [], errors: [], violations: [] }
  report.runs.push(log)
  const home = await temporary('chromium')
  let context, page
  async function launch() {
    await context?.close()
    context = await chromium.launchPersistentContext(join(home, 'profile'), {
      executablePath: process.env.CHROME || undefined, headless: true, locale: 'zh-CN',
      env: { ...process.env, HOME: home, XDG_CONFIG_HOME: join(home, 'config'), XDG_CACHE_HOME: join(home, 'cache') },
      viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference', serviceWorkers: 'block',
    })
    report.chromium = context.browser().version()
    context.on('console', msg => { if (msg.type() === 'error') log.errors.push(msg.text()) })
    context.on('weberror', event => log.errors.push(event.error().message))
    context.on('requestfailed', req => log.errors.push(req.url() + ': ' + req.failure()?.errorText))
    context.on('response', response => { if (response.status() >= 400) log.errors.push(response.url()) })
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin
      ? route.continue() : route.abort('blockedbyclient'))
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
    page = context.pages()[0] ?? await context.newPage()
    page.setDefaultTimeout(15_000)
    await page.goto(touch ? url : url + 'index.html')
    return page
  }
  try {
    await exercise(await launch(), out, log, launch)
    assert.deepEqual(log.violations, [], '访问了独立存档以外的存储')
    assert.deepEqual(log.errors, [], '浏览器错误')
    console.log(width + '×' + height + '：' + log.sale.town + ' 寄售、' + log.firstPillSeconds.join('→')
      + ' 秒、80% 仙、过江与保供、刷新及浏览器重启通过（' + log.screens.length + ' 张实拍）')
  } catch (error) {
    console.error('最后操作：', log.actions.at(-1), '页面错误：', log.errors)
    if (page && !page.isClosed()) {
      log.lastScreen = await page.locator('body').innerText().catch(() => '')
      await page.screenshot({ path: join(out, width + '-failure.png') }).catch(() => {})
    }
    throw error
  } finally {
    await context?.close()
    await rm(home, { recursive: true, force: true })
  }
}

let service
try {
  const require = createRequire(import.meta.url)
  const module = process.env.PLAYWRIGHT_PATH || 'playwright'
  let chromium
  try {
    chromium = require(module).chromium
    report.playwright = require(module + '/package.json').version
  } catch (cause) {
    throw Error('请在仓库外安装 Playwright，并设置 PLAYWRIGHT_PATH=…/node_modules/playwright', { cause })
  }
  const result = await buildPage()
  const { modules, classicModules } = result.graph
  report.graph = { g13Modules: modules.length, classicModules, violations: [] }
  await writeFile(join(out, 'graph.json'), JSON.stringify(result.graph, null, 2) + '\n', { flag: 'wx' })
  service = await preview(result)
  for (const path of ['/', '/index.html', '/rebuild/', '/src/main.tsx', '/tools/rebuild-cave/audit.mjs']) {
    assert.equal((await fetch(new URL(path, service.url))).status, 404, '独立入口不应提供：' + path)
  }
  await run(chromium, service.url, { width: 390, height: 844 })
  await run(chromium, service.url, { width: 1280, height: 800 })
  const [phone, desktop] = report.runs.map(run => run.checkpoints[0])
  assert.notEqual(phone.pointer, desktop.pointer, '两份临时资料意外共用首帧')
  assert.equal(phone.domainHash, desktop.domainHash, '相同合成开局内容不符')
  report.ok = true
} catch (error) {
  report.failure = String(error.stack || error)
  throw error
} finally {
  try { await service?.close() }
  finally {
    await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  }
}
