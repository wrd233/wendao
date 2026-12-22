import { createRequire } from 'node:module'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const req = createRequire(import.meta.url)
const { chromium } = req(process.env.PW_PATH || 'playwright')
const heritage = req('../V8-28B/browser/fixtures/world17.v21.json')
const code = await build({
  stdin: {
    resolveDir: resolve('src'),
    contents: `
import {freshTwinState,apply} from './engine/natalCraft/lifetime/testKit'
import {actLives} from './engine/chronicle/lives'
const t=freshTwinState()
export const loan=apply({...t,...actLives(t,{type:'admit',id:'1:qingxuan'})},{kind:'lend',id:'r1',to:'1:qingxuan'})
`,
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
})
const { loan } = await import(
  'data:text/javascript;base64,' + Buffer.from(code.outputFiles[0].contents).toString('base64')
)
const browser = await chromium.launch()
const errors = []
async function verify(phone, seed) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const s = structuredClone(seed)
  s.unlockedSystems = [...new Set([...s.unlockedSystems, 'combat', 'gear'])]
  s.sceneIntrosSeen = s.unlockedSystems
  await p.clock.setFixedTime(s.lastSavedAt)
  await p.addInitScript((s) => (localStorage.wendao_changsheng_save_v1 ??= JSON.stringify(s)), s)
  const read = () => p.evaluate(() => JSON.parse(localStorage.wendao_changsheng_save_v1).relicLifetime)
  const tap = (x) => (typeof x === 'string' ? p.locator(x) : x).first()[phone ? 'tap' : 'click']()
  const button = (name) => p.locator('.zz').getByRole('button', { name, exact: true })
  const tab = (name) => tap('[data-relic-tab="' + name + '"]')
  const confirm = async () => {
    await tap('[data-relic-confirm]')
    await p.locator('.zz[data-deal=false]').waitFor()
  }
  async function hall() {
    await p.locator('.hub-mountain').waitFor()
    await p.waitForTimeout(700)
    const gear = '[data-hub-entry=gear]:visible,[data-hub-entry=dock-gear]:visible'
    if (await p.locator(gear).count()) await tap(gear)
    else {
      await tap('[data-hub-entry=gates]')
      await tap('[data-route=gear]')
    }
    await p.locator('.zz').waitFor()
  }
  try {
    await p.goto(process.env.URL || 'http://localhost:43289')
    await hall()
    if (seed === heritage) {
      const old = heritage.relicLifetime.contract
      await tap('[data-original="' + old + '"]')
      await tab('器传')
      await tab('立契')
      await tap(button('解除本命'))
      await tap('[data-cancel]')
      assert.equal((await read()).contract, old)
      await tab('雷痕')
      const scars = p.locator('.zz section article').filter({ hasText: '第 1 痕' })
      await tap(scars.getByRole('button', { name: '炼化', exact: true }))
      await confirm()
      const first = (b) => b.items.find((i) => i.id === old).scars[0].choice
      assert.equal(first(await read()), 'taken')
      await tap(scars.getByRole('button', { name: '反悔', exact: true }))
      await confirm()
      assert.equal(first(await read()), 'open')
      await tab('归鞘')
      await tab('自由炼器')
      await tap('[data-forge-preset="1"]')
      await tap('[data-try-shape]')
      await p.locator('[data-forge-result=ok]').waitFor()
      await tap(button('落锤'))
      await confirm()
      const fitted = (await read()).items.find((i) => i.id === old).installed
      assert(fitted)
      await p.reload()
      await hall()
      await tap('[data-original="' + old + '"]')
      await tab('自由炼器')
      assert.deepEqual((await read()).items.find((i) => i.id === old).installed, fitted)
    } else {
      const row = (b, id) => b.items.find((i) => i.id === id)
      assert.equal(await p.locator('[data-weapon=relic_wooden_sword]').count(), 3)
      await tap('[data-original=r1]')
      await tab('器传')
      await tap(button('收回'))
      await tap('[data-cancel]')
      assert.equal(row(await read(), 'r1').holder, 'pupil:1:qingxuan')
      await tap(button('收回'))
      await confirm()
      assert.equal(row(await read(), 'r1').holder, 'self')
      await tap('[data-original=r2]')
      await tab('器传')
      await tap(button('锁定'))
      await confirm()
      assert(row(await read(), 'r2').locked)
      assert(!row(await read(), 'r1').locked)
      await tap(button('解锁'))
      await confirm()
      assert(!row(await read(), 'r2').locked)
    }
    console.log(
      phone ? 'phone' : 'desktop',
      seed === heritage ? 'contract,scar,forge,reload' : 'loan,twins,lock',
      'OK',
    )
  } catch (e) {
    console.error((await p.locator('body').innerText()).slice(-450))
    throw e
  } finally {
    await ctx.close()
  }
}
try {
  for (const s of [loan, heritage]) for (const phone of [false, true]) await verify(phone, s)
} finally {
  await browser.close()
  console.log({ errors })
  assert.deepEqual(errors, [])
}
