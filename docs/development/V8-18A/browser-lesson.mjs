import assert from 'node:assert/strict'
import { hash, mainKey } from '../V8-13A/browser-profile.mjs'
import { marketKey } from './browser-profile.mjs'

export function controls(io) {
  const {page, use, at, raw} = io
  const booth = at('[data-appraisal]')
  const button = name => page.getByRole('button', {name, exact: typeof name === 'string'})
  const push = name => use(button(name))
  const phase = n => at('[data-appraisal][data-phase="' + n + '"]').waitFor()
  const enter = async () => {
    await use('.hall-ferry')
    await booth.waitFor()
  }
  const select = id => use('[data-good="' + id + '"]')
  const seats = () => at('[data-relic]').evaluateAll(list => list.map(el => el.dataset.relicId))
  const order = ids => page.waitForFunction(expected =>
    [...document.querySelectorAll('[data-relic]')].map(el => el.dataset.relicId).join(',') === expected,
  ids.join(','))
  const book = async () => JSON.parse(await raw(marketKey))
  const listed = async () => Number(await booth.getAttribute('data-preview'))
  return Object.assign(io, {booth, button, push, phase, enter, select, seats, order, book, listed})
}

function protectedFields(main) {
  const {schemaVersion, spiritStones, ownedCurios, equippedCurios, daoEvidence, marketTurnover,
    daoTiers, everDaoTiers, discoveredCodex, bazaar} = JSON.parse(main)
  return hash(JSON.stringify({schemaVersion, spiritStones, ownedCurios, equippedCurios, daoEvidence,
    marketTurnover, daoTiers, everDaoTiers, discoveredCodex, bazaar}))
}

async function untouched(io, action) {
  const {raw, writes, step} = io
  const before = await raw(mainKey), book = await raw(marketKey), prior = writes.length
  await action()
  const after = await raw(mainKey), next = await raw(marketKey)
  const events = writes.slice(prior)
  assert.equal(next, book)
  assert(!events.includes(marketKey))
  assert.equal(protectedFields(before), protectedFields(after))
  step('zero-pollution', {
    voyage: book === null ? 'unstarted' : 'underway', before: hash(before), after: hash(after),
    rights: protectedFields(before), rightsAfter: protectedFields(after), writes: events,
    book: book && hash(book), bookAfter: next && hash(next),
    stones: [JSON.parse(before).spiritStones, JSON.parse(after).spiritStones],
  })
}

export async function lesson(io) {
  const {record, page, at, select, use, seats, order, drag, push, listed, phase, enter, extra, step} = io
  const scene = n => at('[data-appraisal][data-tutorial="' + n + '"]').waitFor()
  await untouched(io, async () => {
    await enter()
    await scene(1)
    if (extra) {
      await push('跳过演练')
      await phase('hall')
      return
    }
    await record('lesson-pair')
    await select('jade-1')
    await select('jade-2')
    await scene(2)
    assert.equal(await at('.ad-pattern').innerText(), '成双成对')
    const before = await listed()
    assert.equal(before, 1216) // (20 + 60 + 72) × (2 × 2 + 4)
    assert.deepEqual(await seats(), ['bell', 'ink'])
    await record('lesson-hammer')
    await page.evaluate(() => window.marketProbes.begin())
    await use('[data-hammer]')
    await scene(3)
    const trace = await page.evaluate(() => window.marketProbes.end())
    step('lesson-playback', trace)
    await record('lesson-order')
    await drag(0, 1, 'lesson-drag')
    await order(['ink', 'bell'])
    const after = await listed()
    assert.equal(after, 1824) // (20 + 60 + 72) × ((2 + 4) × 2)
    await record('lesson-gain')
    await push('下一步')
    await scene(4)
    await push(/点翠贴金/)
    await io.button('演练收笔').waitFor()
    const gilded = await listed()
    assert.equal(gilded, 2128)
    await record('lesson-gold')
    step('lesson', {before, after, gilded, improved: after - before, seats: await seats()})
    await push('演练收笔')
    await phase('hall')
  })
}

export async function reenter(io) {
  await untouched(io, async () => {
    const seats = await io.seats()
    await io.push('重温演练')
    await io.at('[data-tutorial="1"]').waitFor()
    await io.push('跳过演练')
    await io.at('[data-tutorial]').waitFor({state:'detached'})
    await io.phase('play')
    assert.deepEqual(await io.seats(), seats)
  })
}
