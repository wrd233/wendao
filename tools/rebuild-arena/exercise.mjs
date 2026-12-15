import assert from 'node:assert/strict'
import { driver } from './driver.mjs'
import { measure } from './measure.mjs'
import { captureReplay } from './video.mjs'

export async function exercise(page, log, out, engine) {
  const ui = driver(page, log, out, engine)
  const { control, button, waitState, waitMode, waitTick, configure, shot, download, stats } = ui

  await waitState('paused')
  assert.equal(await control('domain').locator('option').count(), 14)
  assert.equal(await control('form').locator('option').count(), 5)
  assert.equal(await control('stance').locator('option').count(), 2)
  assert.equal(await ui.root.getAttribute('data-reduced'), 'false')
  await configure(14, 1000, '周天', '乙')
  await button('play')
  await waitTick(120)
  await measure(page, log, out)
  await button('play')
  await waitState('paused')
  await shot('01-peak')
  const peak = await download('peak')
  assert(peak.result.log.some(row => row.kind === '束'))

  for (const [label, domain, floor, form, stance, tick, kind] of [
    ['02-grove', 1, 1, '御剑', '甲', 110, '回'],
    ['03-shadow-peak', 14, 875, '斩岳', '乙', 182, '劈'],
    ['04-ice', 3, 50, '引雷', '甲', 88, '余'],
    ['05-mist', 1, 1, '千蛊', '乙', 123, '蛊'],
  ]) {
    await configure(domain, floor, form, stance)
    await button('play')
    await waitTick(tick)
    await button('play')
    await waitState('paused')
    await shot(label)
    const { result } = await download(label)
    assert.equal(result.enemies.length, domain === 1 ? 6 : 1)
    assert(result.log.some(row => row.kind === kind && row.damage > 0), '未见 ' + form + ' 的实击')
    if (label === '04-ice') assert(result.log.some(row => row.phase === '冰'))
  }

  // The first ultimate fills at 2.9 s. Hold for the true opening, not just a timer.
  await configure(3, 50, '御剑', '甲')
  await ui.select('hold', 'ice')
  await button('play')
  await waitTick(411)
  await button('play')
  await waitState('paused')
  await shot('06-hold')
  const ice = await download('ice-opening')
  const release = ice.result.log.find(row => row.kind === '神')
  assert.deepEqual([release?.tick, release?.damage, release?.phase], [408, 1584, '露'])

  // Actual live input, independent of the clock-controlled boundary exercise.
  await configure(3, 50, '御剑', '乙')
  await button('play')
  await waitTick(35)
  await waitMode('auto')
  await ui.select('hold', 'manual')
  await ui.move()
  await waitTick(265)
  await ui.press('guard', 'e')
  await waitTick(290)
  await shot('07-parry')
  await waitTick(360)
  await ui.press('art', 'r')
  await waitTick(410)
  await ui.press('dash', 'Shift')
  await waitTick(624)
  await ui.press('q', 'q')
  await waitTick(662)
  await button('mode')
  await waitMode('auto')
  await waitTick(705)
  await button('play')
  await waitState('paused')
  const before = await stats()
  await button('speed')
  await button('sound')
  assert.equal(await control('speed').getAttribute('aria-pressed'), 'true')
  assert.equal(await control('sound').getAttribute('aria-pressed'), 'true')
  await page.waitForTimeout(250)
  await button('sound')
  await button('speed')
  assert.equal(await control('speed').getAttribute('aria-pressed'), 'false')
  assert.equal(await control('sound').getAttribute('aria-pressed'), 'false')
  const after = await stats()
  log.paused = { before: before.tick, after: after.tick }
  assert.equal(after.tick, before.tick)
  assert.equal(after.inputs, before.inputs)
  await shot('08-paused')
  const live = await download('manual')
  const events = live.replay.inputs
  const kinds = events.map(e => e.input.type)
  for (const k of ['point', 'move', 'guard', 'art', 'dash', 'q', 'mode', 'hold']) assert(kinds.includes(k), '缺少输入 ' + k)
  if (!log.settings.hasTouch) assert(kinds.includes('aim'))
  assert(events.some(e => e.input.type === 'move' && Math.abs(e.input.x) > .1))
  assert(events.some(e => e.input.type === 'move' && e.input.x === 0 && e.input.y === 0))
  assert(events.some(e => e.input.type === 'mode' && e.input.mode === 'auto'))
  assert(live.result.log.some(h => h.kind === '化解' && h.tick === 288 && h.damage === 336))
  assert(live.result.log.some(h => h.kind === '神' && h.tick >= 360))
  assert(live.result.log.some(h => h.q && h.tick >= 624), '手动 Q 没有实击')

  await captureReplay(page, log, out, async () => {
    await button('replay')
    await waitState('replay')
    await waitTick(225)
    await shot('09-replay')
    await waitState('paused')
  })
  const reviewed = await download('reviewed')
  assert.deepEqual(reviewed, live, '浏览器重放前后录像或战报不一致')

  // Continue to the real end, not merely a matching intermediate frame.
  await button('play')
  await waitState('ended')
  await shot('10-ended')
  const ended = await download('ended')
  assert.notEqual(ended.result.status, 'running')
  assert(ended.result.tick > live.result.tick)
  assert.deepEqual(ended.result.log.slice(0, live.result.log.length), live.result.log)
  assert.deepEqual(ended.replay.inputs, live.replay.inputs)
  await button('log')
  const book = page.getByRole('dialog', { name: '逐击战报' })
  await book.waitFor()
  const shown = await book.locator('li span').allTextContents()
  assert.deepEqual(shown, ended.result.log.map(row => row.description))
  await page.keyboard.press('Escape')
  await book.waitFor({ state: 'hidden' })
  log.matchedVisibleHits = shown.length

  await configure(3, 50, '御剑', '甲')
  await ui.select('artMode', 'shield')
  await button('play')
  await waitTick(355)
  await button('play')
  await waitState('paused')
  const shield = await download('shield')
  assert.equal(shield.result.shield, 960)
  assert(shield.result.log.some(row => row.tick === 348 && row.kind === '护'))
  assert(!shield.result.log.some(row => row.kind === '神'))

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForSelector('[data-arena][data-reduced="true"]')
  await configure(3, 50, '引雷', '甲')
  await button('play')
  await waitTick(222)
  await button('play')
  await waitState('paused')
  await shot('11-quiet-warning')
  const quiet = await download('quiet')
  assert(quiet.result.tick >= 216 && quiet.result.tick < 288, '未拍到静景白尖预警')
  assert.equal((await stats()).peak.particles, 0)
  assert.deepEqual(new Set(log.recordings.map(r => r.config.form)), new Set(['御剑', '斩岳', '引雷', '千蛊', '周天']))
  delete log.pending
}

// A separate non-performance run: advance only Chromium's wall clock, never
// the stage. This makes the 6-tick Shift boundary repeatable on busy machines.
// We still click the normal controls, use real keyboard/touch events, and
// download the result, with no IPC into the simulation or mutations of it.
export async function exactFlash(page, url, log, out, engine) {
  const ui = driver(page, log, out, engine)
  const { button, configure, place, press, shot, stats, download, waitState } = ui
  const initial = new Date('2025-01-01T00:00:00Z')
  await page.clock.install({ time: initial })
  await page.goto(url)
  await ui.root.waitFor()
  await waitState('paused')
  await configure(3, 50, '御剑', '甲')
  await button('mode')
  const activate = async () => {
    const xy = await place('play')
    if (log.settings.hasTouch) await page.touchscreen.tap(...xy)
    else await page.mouse.click(...xy)
  }
  await page.clock.pauseAt(new Date(+initial + 60000))
  await activate()
  await page.clock.runFor(2250)
  for (let i = 0; i < 12 && (await stats()).tick < 274; i++) await page.clock.runFor(16)
  const tick = (await stats()).tick
  assert(tick >= 274 && tick <= 276, '无法定位临界刻：' + tick)
  await press('dash', 'Shift')
  await page.clock.runFor(190)
  await activate()
  await waitState('paused')
  await shot('12-flash-clock')
  const { replay, result } = await download('flash-clock')
  assert.equal(replay.inputs.find(e => e.input.type === 'dash')?.tick, tick + 1)
  const counter = result.log.find(h => h.kind === '极闪')
  assert.deepEqual([counter?.tick, counter?.damage, counter?.poise], [288, 216, 1])
  log.clockBoundary = { input: tick + 1, hit: counter.tick, damage: counter.damage, poise: counter.poise }
  delete log.pending
}
