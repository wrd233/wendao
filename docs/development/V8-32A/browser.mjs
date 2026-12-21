import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { engine } from './probe.mjs'
import { setup, reward as fight } from '../V8-31B/rewards.mjs'
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright')
const api = await engine()
const browser = await chromium.launch()
const errors = []
async function capture(phone, floor) {
  const id = (phone ? 'phone' : 'desktop') + '-' + (floor || 'defense')
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: phone,
    isMobile: phone,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(4500)
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push([id, m.text()])
  })
  p.on('pageerror', (e) => errors.push([id, e.message]))
  const at = (sel) => p.locator(sel).first()
  const click = (sel) => at(sel)[phone ? 'tap' : 'click']()
  const wait = (ms) => p.waitForTimeout(ms)
  const shot = () => p.screenshot({ path: import.meta.dirname + '/' + id + '.jpg', quality: 92 })
  const s = api.createInitialState(1798471800000, api.seededRandom(8))
  if (!floor) setup('siege', s, api)
  else {
    s.mainQuest = { meditate: 'claimed', first_meridian: 'claimed' }
    s.unlockedMeridians = ['dantian', 'qi_1']
    s.unlockedSystems = ['meridian', 'combat']
    s.bestTowerWave = s.towerPeakWave = s.towerRewardWave = floor - 1
    s.towerInk.started = true
  }
  s.sceneIntrosSeen = s.unlockedSystems
  await p.clock.setFixedTime(s.lastSavedAt)
  await p.addInitScript((s) => (localStorage.wendao_changsheng_save_v1 = JSON.stringify(s)), s)
  try {
    await p.goto(process.env.URL || 'http://127.0.0.1:43281')
    await at('.hub-mountain').waitFor()
    await wait(800)
    const scene = floor ? 'combat' : 'sect'
    const direct = '[data-hub-entry=' + scene + ']:visible,[data-hub-entry=dock-' + scene + ']:visible'
    if (await at(direct).count()) await click(direct)
    else {
      await click('[data-hub-entry=gates]')
      await click('[data-route=' + scene + ']')
    }
    if (floor) {
      await click('[data-guide=tower-enter]')
      await at('[data-ink-duel][data-floor="' + floor + '"]').waitFor()
      await wait([0, 480, 800, 1350, 1560, 1970][floor] ?? 930)
    } else {
      await fight({
        p,
        at,
        click,
        wait,
        phone,
        enter: async () => {},
        name: 'siege',
        after: true,
        shot: async (suffix) => {
          if (suffix === '-roster') {
            const badge = at('.sect-battle-reward')
            await badge.scrollIntoViewIfNeeded()
            assert.match(await badge.innerText(), /灵石 \+2,?800/)
            await shot()
          } else if (!suffix)
            await p.screenshot({ path: import.meta.dirname + '/' + id + '-result.jpg', quality: 92 })
        },
      })
      return
    }
    await shot()
    console.log(id, (await p.locator('body').innerText()).slice(-200))
  } catch (e) {
    console.error(id, e.message, (await p.locator('body').innerText()).slice(-450))
    throw e
  } finally {
    await ctx.close()
  }
}
try {
  for (const f of process.argv.length > 2 ? process.argv.slice(2).map(Number) : [1, 2, 3, 4, 5, 20, 0])
    await Promise.all([false, true].map((phone) => capture(phone, f)))
} finally {
  await browser.close()
  console.log({ errors })
  assert.deepEqual(errors, [])
}
