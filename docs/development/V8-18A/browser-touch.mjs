import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { controls } from './browser-lesson.mjs'

// Same physical gesture as immediately tapping the bell you just moved.
// A native click need not follow touchend (e.g. double-tap suppression).
export async function rapid(io, good) {
  controls(io)
  const {page, push, phase, drag, order, use, at, enter, step, book} = io
  await enter()
  await push('跳过演练')
  await phase('hall')
  await push('凡间小集')
  await at('[data-relic="0"]').waitFor()
  await page.evaluate(() => {
    window.marketTapLog = []
    for (const name of ['pointerdown','pointerup','pointercancel','click']) {
      window.addEventListener(name, event => {
        const seat = event.target.closest?.('[data-relic],[data-good]')
        if (seat) window.marketTapLog.push([
          name, event.pointerType, seat.dataset.relicId || seat.dataset.good, Math.round(event.timeStamp),
        ])
      }, true)
    }
  })
  const sheet = at('dialog.ad-sheet[open]')
  const original = (await book()).revision
  let success = 0
  for (let i = 0; i < 12; i++) {
    const from = i % 2, dest = 1 - from
    await page.evaluate(() => { window.marketTapLog = [] })
    await drag(from, dest)
    await order(from ? ['bell','ink'] : ['ink','bell'])
    assert(!await sheet.isVisible(), 'drag alone opened details')
    await use(good ? '[data-good="jade-3"]' : '[data-relic="' + dest + '"]')
    await wait(340)
    const taps = await page.evaluate(() => window.marketTapLog)
    const opened = good ? (await io.booth.getAttribute('data-ids')) === 'jade-3' : await sheet.isVisible()
    if (opened && good) {
      assert(!await sheet.isVisible())
      await use('[data-shelf="0"]')
      await page.waitForFunction(() => document.querySelector('[data-appraisal]').dataset.ids === '')
      success++
    } else if (opened) {
      assert.equal(await sheet.getAttribute('aria-label'), '定音钟')
      await push('收起')
      await sheet.waitFor({state:'detached'})
      success++
    }
    assert.equal((await book()).revision, original + i + 1)
    const fingers = taps.filter(([action]) => action.startsWith('pointer'))
    assert.deepEqual(fingers.map(f => f[0]), ['pointerdown','pointerup','pointerdown','pointerup'])
    assert(fingers.every((f, k) => f[1] === 'touch' && f[2] === (good && k >= 2 ? 'jade-3' : 'bell')))
    const start = fingers[1][3]
    step('rapid', {i, gap: fingers[2][3] - start, opened,
      events: taps.map(([name,,, t]) => [name, t - start])})
  }
  step('rapid-result', {success, attempts: 12})
  if (io.strict) assert.equal(success, 12)
}
