import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { engine } from '../V8-32A/probe.mjs'
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright')
const api = await engine()
const browser = await chromium.launch()
const errors = []
async function capture(phone, name) {
  const id = (phone ? 'phone' : 'desktop') + '-' + name
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: phone,
    isMobile: phone,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(9000)
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push([id, m.text()])
  })
  p.on('pageerror', (e) => errors.push([id, e.message]))
  const at = (sel) => p.locator(sel).first()
  const click = (sel) => at(sel)[phone ? 'tap' : 'click']()
  const wait = (ms) => p.waitForTimeout(ms)
  const shot = () => p.screenshot({ path: import.meta.dirname + '/' + id + '.jpg', quality: 94 })
  const start = Date.now()
  const s = api.createInitialState(1798471800000, api.seededRandom(8))
  const floor = { queue: 3, pick: 3, sword: 13, blade: 13, first: 1 }[name]
  s.realmIndex = { qi: 1, core: 4, first: 0, queue: 1, pick: 1 }[name] ?? 2
  s.unlockedSystems = ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena'].slice(
    0,
    [2, 3, 4, 6, 8][s.realmIndex],
  )
  s.mainQuest = { meditate: 'claimed', first_meridian: 'claimed' }
  if (s.realmIndex >= 2) s.mainQuest.tower_two = 'claimed'
  s.unlockedMeridians = ['dantian', 'qi_1']
  s.spiritStones = 360
  s.qi = 160
  s.sceneIntrosSeen = s.unlockedSystems
  s.bestTowerWave = s.towerPeakWave = s.towerRewardWave = floor ? floor - 1 : [0, 1, 6, 16, 26][s.realmIndex]
  s.towerInk.started = true
  if (name === 'blade' || name === 'sword' || name === 'foundation') {
    const weapon = name === 'blade' ? 'relic_iron_cleaver' : 'relic_silk_sword'
    s.ownedRelics.push(weapon)
    s.historicalRelics.push(weapon)
    s.relicStars[weapon] = 1
    s.relicSpiritExp[weapon] = 0
    s.equippedBySlot.weapon = weapon
    s.equippedRelics = [weapon]
    s.towerInk.form = name === 'blade' ? 'blade' : 'sword'
  }
  if (name === 'queue') {
    s.pendingCuratedPick = {
      optionIds: ['relic:relic_jiuxiao_armor', 'relic:relic_shennian_mask', 'relic:relic_danhuo_robe'],
    }
    s.queuedCuratedPicks = ['thunder']
  }
  await p.clock.setFixedTime(s.lastSavedAt)
  await p.addInitScript((s) => (localStorage.wendao_changsheng_save_v1 ??= JSON.stringify(s)), s)
  try {
    await p.goto(process.env.URL || 'http://localhost:43289')
    await at('.hub-mountain').waitFor()
    await wait(700)
    const scene = floor ? 'combat' : 'gear'
    const direct = '[data-hub-entry=' + scene + ']:visible,[data-hub-entry=dock-' + scene + ']:visible'
    if (await at(direct).count()) await click(direct)
    else {
      await click('[data-hub-entry=gates]')
      await click('[data-route=' + scene + ']')
    }
    if (floor) {
      await click('[data-guide=tower-enter]')
      await at('[data-ink-duel][data-floor="' + floor + '"]').waitFor()
      if (name === 'queue') {
        const disk = () => p.evaluate(() => JSON.parse(localStorage.wendao_changsheng_save_v1))
        await p.waitForFunction(() => JSON.parse(localStorage.wendao_changsheng_save_v1).bestTowerWave === 3)
        assert.deepEqual((await disk()).pendingCuratedPick, s.pendingCuratedPick)
        assert.deepEqual((await disk()).queuedCuratedPicks, ['thunder', 'tower-weapons'])
        await p.reload()
        for (const count of [3, 2, 1]) {
          await click('[aria-label="天机择宝，待择 ' + count + ' 匣"]')
          await at('.pick-scroll').waitFor()
          assert.equal(await p.locator('.curated-card').count(), count === 1 ? 2 : 3)
          if (count === 1) assert.deepEqual((await disk()).pendingCuratedPick.optionIds,
            ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'])
          await click('.curated-choose-btn')
          await at('.pick-scroll').waitFor({ state: 'hidden' })
        }
        assert.equal((await disk()).pendingCuratedPick, null)
        assert((await disk()).ownedRelics.includes('relic_silk_sword'))
        console.log(id, 'ok')
        return
      }
      if (name === 'first') await at('.tf-tidings .ink-primary').waitFor()
      else if (name === 'pick') await at('.pick-scroll').waitFor()
      else {
        assert.equal(await at('[data-ink-duel]').getAttribute('data-form'), name)
        await p.waitForFunction(
          (rgb) => {
            const c = document.querySelector('[data-ink=canvas]')
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
            let n = 0
            for (let i = 0; i < d.length; i += 4)
              if (
                Math.abs(d[i] - rgb[0]) < 10 &&
                Math.abs(d[i + 1] - rgb[1]) < 10 &&
                Math.abs(d[i + 2] - rgb[2]) < 10 &&
                ++n > 12
              )
                return true
          },
          name === 'sword' ? [88, 227, 197] : [255, 211, 121],
        )
      }
    } else {
      await at('.zz').waitFor()
      if (name !== 'qi') await click('[data-relic-tab=归鞘]')
      if (name === 'core') await click('[data-relic-tab=雷痕]')
      await wait(350)
      const tabs = p.locator('.zz nav button')
      assert.deepEqual(await tabs.allTextContents(), [
        '锋芒',
        '形态',
        ...(name === 'core' ? ['铭纹'] : []),
        ...(name === 'qi' ? [] : ['器传']),
      ])
      assert.equal(await p.locator('.zz nav [aria-pressed=true]').count(), 1)
      assert(await at('.zz nav').evaluate((el) => el.scrollWidth <= el.clientWidth))
      if (name === 'qi') assert.doesNotMatch(await at('.zz').innerText(), /旧藏/)
    }
    await shot()
    if (name === 'first') {
      await click('.tf-tidings .ink-primary')
      await at('[data-relic-grow]').waitFor()
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.wendao_changsheng_save_v1).realmIndex), 1)
      await click('[data-relic-grow]')
      await click('[data-relic-confirm]')
      await click('.zz [data-gear=climb]')
      await click('[data-guide=tower-enter]')
      await at('.pick-scroll').waitFor({ timeout: 65000 })
      console.log(id, 'first-to-pick ms', Date.now() - start)
    }
    if (name === 'pick') {
      assert.equal(await p.locator('.curated-card').count(), 2)
      const readBox = () =>
        p.evaluate(() => JSON.parse(localStorage.wendao_changsheng_save_v1).pendingCuratedPick)
      const original = await readBox()
      assert.deepEqual(original.optionIds, ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'])
      await click('.pick-tools button')
      assert.deepEqual(await readBox(), original)
      await p.reload()
      await click('[aria-label="天机择宝，待择 1 匣"]')
      await at('.pick-scroll').waitFor()
      assert.deepEqual(await readBox(), original)
      const selected = phone ? 'relic_iron_cleaver' : 'relic_silk_sword'
      await click('[data-item-id=' + selected + '] .curated-choose-btn')
      await at('.pick-scroll').waitFor({ state: 'hidden' })
      assert.equal(await readBox(), null)
      await p.reload()
      await at('.hub-mountain').waitFor()
      assert.equal(await readBox(), null)
      const relics = await p.evaluate(() => JSON.parse(localStorage.wendao_changsheng_save_v1).ownedRelics)
      assert(relics.includes(selected))
      assert(!relics.includes(phone ? 'relic_silk_sword' : 'relic_iron_cleaver'))
    }
    if (name === 'core') {
      await click('.zz nav [data-relic-tab=器传]')
      await click('[data-relic-tab=立契]')
      assert.equal(await at('.zz nav [aria-pressed=true]').innerText(), '器传')
      await click('.zz nav [data-relic-tab=归鞘]')
      await click('[data-relic-tab=自由炼器]')
      await at('[data-guide=forge-trial]').waitFor()
      assert.equal(await at('.zz nav [aria-pressed=true]').innerText(), '形态')
      await at('[data-relic-tab=温养]').press('Enter')
      await click('.scene-info-btn')
      await click('[data-course=contract]')
      await at('[data-relic-tab=立契].guide-spotlight').waitFor()
      await p.keyboard.press('Escape')
      await at('[data-relic-tab=温养]').press('Enter')
      await click('.scene-info-btn')
      await click('[data-course=forge]')
      await at('[data-relic-tab=自由炼器].guide-spotlight').waitFor()
      await p.keyboard.press('Escape')
      for (const [label, anchor] of [
        ['功法主修', 'gear-techniques'],
        ['套装羁绊', 'gear-sets'],
      ]) {
        await at('[data-relic-tab=归鞘]').press('Enter')
        await p.getByRole('button', { name: label, exact: true }).press('Enter')
        const target = at('[data-guide=' + anchor + '].guide-spotlight')
        await target.waitFor()
        assert(await target.evaluate((el) => document.activeElement === el))
        await target.press('Enter')
        await click('[data-gear=library]')
        await at('.zz').waitFor()
      }
      await click('[data-quick-sword]')
      await at('.sd-desk').waitFor()
    }
    if (name === 'qi') {
      await click('[data-relic-grow]')
      await click('[data-relic-confirm]')
      await at('[data-relic-grow]').waitFor()
      assert.match(await at('.edge-card').innerText(), /强化 1 重/)
    }
    console.log(id, 'ok')
  } catch (e) {
    console.error(id, e.message, (await p.locator('body').innerText()).slice(-450))
    throw e
  } finally {
    await ctx.close()
  }
}
try {
  for (const name of process.argv.length > 2
    ? process.argv.slice(2)
    : ['qi', 'foundation', 'core', 'first', 'sword', 'blade', 'pick', 'queue'])
    for (const phone of [false, true]) await capture(phone, name)
} finally {
  await browser.close()
  console.log({ errors })
  assert.deepEqual(errors, [])
}
