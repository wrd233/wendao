import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { hash } from '../V8-13A/browser-profile.mjs'
import { marketKey, oldMarket } from './browser-profile.mjs'
import { instruments } from './browser-observe.mjs'
import { controls, lesson, reenter } from './browser-lesson.mjs'

// Fixed itinerary, not a second rules engine. In particular, neither the
// scoring module nor the balance solver sits on the browser's input path.
const watches = [
  {rule: '行话谱', relic: 'oath', gild: '并蒂璧', hammers: [
    ['jade-3 bronze-4 charm-1 porcelain-4 jade-4', 11804],
  ]},
  {rule: '各归其门', relic: 'ring', hammers: [
    ['bronze-1 odd-2 odd-5 jade-1 porcelain-1', 17402],
    ['charm-4 porcelain-3 bronze-4 odd-7 porcelain-8', 9120],
  ]},
  {rule: '留白为贵', relic: 'last', gild: '双鱼佩', hammers: [
    ['porcelain-5 porcelain-2 jade-4 porcelain-6', 18096],
    ['porcelain-7 bronze-5 jade-7 jade-1', 18240],
  ]},
  {rule: '行话谱', hammers: [
    ['bronze-6 jade-4 jade-2 odd-3 jade-1', 70670],
  ]},
  {rule: '孤灯抬价', hammers: [
    ['jade-3 charm-7 bronze-5 porcelain-5 odd-3', 59155],
    ['jade-8 charm-4 bronze-8 porcelain-6 odd-7', 45472],
  ]},
]

async function continueTrip(io, kind) {
  const {hub, page, market, raw, enter, phase, step, main, booth, record} = io
  const before = await raw(marketKey)
  const at = await booth.getAttribute('data-phase')
  const stones = (await main()).spiritStones
  await page.reload()
  await hub()
  await market()
  await instruments(io)
  await enter()
  await phase(at)
  const after = await raw(marketKey)
  assert.equal(hash(after), hash(before))
  assert.equal((await main()).spiritStones, stones)
  step('reload', {kind, phase: at, before: hash(before), after: hash(after), stones})
  await record('reload-' + kind)
}

const currentBeat = (page, name) => page.waitForFunction(n =>
  document.querySelector('[data-appraisal]')?.dataset.beat === n, name, {polling: 'raf'})

async function strike(io, watch, points, hit, destination) {
  const {at, booth, record, page, book, info, use, step, extra, listed} = io
  const [ids, expected] = hit
  for (const id of ids.split(' ')) await io.select(id)
  assert.equal(await booth.getAttribute('data-ids'), ids)
  assert.equal(await listed(), expected)
  const first = watch === 1
  const pattern = await at('.ad-pattern').innerText()
  const fast = await booth.getAttribute('data-fast')
  const value = points + expected
  const revision = (await book()).revision
  if (!extra && !points && [1, 3, 4, 5].includes(watch)) await record('watch-' + watch)
  await page.evaluate(() => window.marketProbes.begin())
  await use('[data-hammer]')
  const frame = async (beat, name) => {
    await currentBeat(page, beat)
    await record(name, beat === 'total-0' ? 245 : 38)
  }
  if (first) {
    // A second, real press while the hammer is disabled must not queue.
    await currentBeat(page, 'good-0')
    const button = at('[data-hammer]')
    assert(await button.isDisabled())
    const {x, y, width, height} = await button.boundingBox()
    if (io.phone) await page.touchscreen.tap(x + width / 2, y + height / 2)
    else await page.mouse.click(x + width / 2, y + height / 2)
    info.gestures++
    if (extra) await frame('good-2', info.lane)
    else {
      await frame('good-1', 'rising')
      await frame('relic-1', 'chime')
      await frame('total-0', 'burst')
    }
  }
  if (watch === 4) await frame('relic-3', 'replay')
  await at('[data-appraisal][data-phase="' + destination + '"][data-score="' + value + '"]:not([data-beat])')
    .waitFor({timeout: 14000})
  const trace = await page.evaluate(() => window.marketProbes.end())
  const persisted = await book()
  assert.equal(persisted.revision, revision + 1)
  assert.equal(persisted.night.moves.at(-1).type, 'hammer')
  assert.equal(persisted.night.moves.at(-1).ids.join(' '), ids)
  const names = trace.beats.map(b => b.name)
  assert.equal(names.at(-1), 'total-0')
  assert.deepEqual(trace.beats.map(b => b.seq), trace.beats.map((b, i) => i))
  assert(names.indexOf('good-0') < names.indexOf('relic-0'))
  assert.deepEqual(names.filter(b => b.startsWith('good-')), ids.split(' ').map((id, i) => 'good-' + i))
  if (first) assert.deepEqual(names.filter(b => b.startsWith('relic-')), ['relic-0', 'relic-1'])
  assert(trace.tones.length > 0)
  assert(trace.beats.every(b => b.points === points))
  step('strike', {watch, ids, fast, pattern, expected, value, destination, revision: persisted.revision, ...trace})
  return value
}

async function shop(io, watch) {
  const {at, book, step, use, push, phase, main, record, extra} = io
  const {gild, relic} = watches[watch - 1]
  if (watch === 1 && !extra) await record('box')
  const risk = watch !== 4
  await push(risk ? '再押血契暗匣' : '见好就收')
  await phase('shop')
  const caption = await at('.ad-shopword').innerText()
  assert.match(caption, watch < 3 ? /凶匣染煞/ : watch === 3 ? /真奇珍/ : /见好就收/)
  const before = await book()
  assert.equal(before.night.moves.at(-1).open, risk)
  const s = await main()
  assert.equal(s.spiritStones, watch < 3 ? 750 : 766)
  if (watch === 3) assert(s.ownedCurios.includes('merchant_weights'))
  step('box', {watch, risk, caption, stones: s.spiritStones, curios: s.ownedCurios})
  if (!extra && [1, 3].includes(watch)) await record(watch === 1 ? 'curse' : 'treasure')
  if (extra) {
    await push('下一更')
    await phase('play')
    const hand = () => at('[data-good]').evaluateAll(els => els.map(el => el.dataset.good))
    const prior = await hand()
    await push(/换货重挑/)
    await at('[data-good="' + prior[0] + '"]').waitFor({state: 'detached'})
    const after = await hand()
    assert.equal(after.length, 8)
    assert(!after.some(id => prior.includes(id)))
    step('swap-all', {before: prior, after})
    return
  }
  if (gild) {
    await push('古玩手艺')
    if (watch === 3) await push('下一件')
    assert((await at('.ad-anvil').innerText()).includes(gild))
    await use('[data-craft=点翠贴金]')
    await at('.ad-anvil').filter({hasText: '点翠贴金'}).waitFor()
    assert.equal((await book()).night.moves.at(-1).craft, '点翠贴金')
    if (watch === 1) await record('forge')
    await push('掌眼秘器')
  }
  if (relic) {
    const buy = at('.ad-trade [data-offer="' + relic + '"]')
    await use(buy)
    await buy.waitFor({state: 'detached'})
    assert.equal((await book()).night.moves.at(-1).id, relic)
  }
  if (watch === 2) {
    await push('涨价签')
    await push(/五德镇堂/)
    await at('.ad-raises button').filter({hasText: /五德镇堂.*1 签/}).waitFor()
    assert.equal((await book()).night.moves.at(-1).pattern, '五德镇堂')
    await record('sign')
  }
  step('stall', {watch, gild, relic, silver: await at('.ad-taps span').innerText()})
  await push('下一更')
  await phase('play')
  if (gild) assert((await at('[data-good]').first().getAttribute('aria-label')).includes('点翠贴金'))
}

async function arrange(io, watch) {
  const {at, seats, use, order, push, drag, extra, phone, step, record} = io
  const old = await seats()
  const index = old.indexOf('bell')
  assert.equal(index, old.length - 2)
  const next = [...old.filter(id => id !== 'bell'), 'bell']
  if (extra) {
    if (phone) {
      await use('[data-relic="0"]')
      await push('向右移')
    } else {
      await at('[data-relic="0"]').press('ArrowRight')
      io.info.gestures++
    }
  } else {
    await drag(index, index + 1)
  }
  await order(next)
  // Natural reading beat; rapid & goods lanes deliberately add no pause.
  if (phone && !extra) await wait(390)
  step('seats', {watch, old, next, method: extra ? phone ? 'adjust' : 'key' : 'drag'})
  if (extra) return
  if (watch === 1) {
    await push('按类理货')
    const order = await at('[data-good]').evaluateAll(els => els.map(el => el.dataset.kind))
    const ranks = order.map(t => ['玉器', '青铜', '古瓷', '丹符', '异宝'].indexOf(t))
    assert.deepEqual(ranks, ranks.slice().sort((a, b) => a - b))
    await push('原样摆回')
    await io.select('jade-3')
    await reenter(io)
    assert.equal(await io.booth.getAttribute('data-ids'), 'jade-3')
    await use('[data-shelf="0"]')
    assert.equal(await io.booth.getAttribute('data-ids'), '')
  }
  if (watch === 4) {
    await use('[data-relic="4"]')
    await at('dialog.ad-sheet[open]').waitFor()
    await record('rightmost')
    await push('收起')
  }
}

async function story(io) {
  const {at, use, record, step, phone, push, book} = io
  await push(/夜渡三约/)
  const stage = at('[data-avg=stage]')
  await stage.waitFor()
  await at('[data-avg=stage][data-ready=true]').waitFor()
  await use('[data-avg=advance]')
  await at('[data-avg=stage][data-index="1"][data-ready=true]').waitFor()
  await record('tale')
  let lines = 2
  if (phone) await use('[data-avg=skip]')
  else {
    for (let i = 0; i < 48 && !await at('[data-market-choice]').first().isVisible(); i++) {
      const advance = at('[data-avg=advance]')
      if (await advance.getAttribute('aria-disabled') === 'true') break
      await use(advance)
      await wait(130)
      lines = Math.max(lines, 1 + Number(await stage.getAttribute('data-index')))
    }
    assert(lines >= 3)
  }
  await at('[data-market-choice]').first().waitFor()
  assert.equal(await at('[data-market-choice]').count(), 2)
  await record('choice')
  await use(at('[data-market-choice]').first())
  await at('[data-market-return]').waitFor()
  const c = (await book()).choices
  assert.deepEqual(c, {1: 'sign'})
  step('tale', {skip: phone, lines, choices: c})
  await use('[data-market-return]')
  await stage.waitFor({state:'hidden'})
}

export async function play(io) {
  controls(io)
  const {at, booth, book, main, step, push, phase, record, extra} = io
  await lesson(io)
  if (!extra) await record('hall')
  await push('凡间小集')
  await at('[data-relic="0"]').waitFor()
  assert.deepEqual(await io.seats(), ['bell', 'ink'])
  const initial = await book()
  assert.deepEqual([initial.owner.seed, initial.wins, initial.night.difficulty], [18, 0, 1])
  for (const [i, w] of watches.entries()) {
    const watch = i + 1
    assert.equal(Number(await booth.getAttribute('data-watch')), watch)
    assert.equal(await at('[data-good]').count(), 8)
    assert((await at('.ad-watch button').innerText()).includes(w.rule))
    if (watch <= 4) await arrange(io, watch)
    if (watch === 3) {
      await io.use('.ad-watch button')
      assert((await at('.ad-sheet').innerText()).includes('封尾禁鸣'))
      await record('rules')
      await push('收起')
      await push('常速')
    }
    if (watch === 4) assert.equal(await booth.getAttribute('data-fast'), 'false')
    let points = 0
    for (const [j, hit] of w.hammers.entries()) {
      const dest = j < w.hammers.length - 1 ? 'play' : watch < 5 ? 'box' : 'won'
      points = await strike(io, watch, points, hit, dest)
    }
    if (watch < 5) await shop(io, watch)
    if (extra) {
      await interrupt(io)
      return
    }
    if (watch === 3) await continueTrip(io, 'active')
  }
  const p = await book(), s = await main()
  assert.equal(p.pending, undefined)
  assert.equal(p.wins, 1)
  assert.equal(p.marks, 3)
  assert.equal(p.best, 70670)
  assert.equal(s.spiritStones, 790)
  assert.deepEqual(s.ownedCurios, ['merchant_weights'])
  step('first-win', {wallet: s.spiritStones, curios: s.ownedCurios, wins: p.wins, best: p.best, marks: p.marks,
    school: p.school, reward: p.night.reward, paid: p.paid})
  await record('victory')
  await story(io)
  await continueTrip(io, 'ending')
  await push('回到渡口')
  await phase('hall')
  await push(/商册 ·/)
  await record('book')
  // The catalogue can start below the fold. Open/close through its real
  // button, not the store, then assert local scrolling stayed local.
  await push('看掌眼秘器图鉴')
  await at('.ad-index').first().waitFor()
  const entries = await at('.ad-index b').allTextContents()
  assert.equal(entries.length, 36)
  assert.equal(new Set(entries).size, entries.length)
  const index = await at('.ad-paper').evaluate(el => [el.scrollTop, scrollX, scrollY])
  assert(index[0] > 0)
  assert.deepEqual(index.slice(1), [0,0])
  step('catalogue', {entries: entries.length, scroll: index})
  await push('收起图鉴')
  await push('收起')
  await push('离开')
  await booth.waitFor({state: 'detached'})
  assert.equal((await main()).spiritStones, 790)
  assert.equal((await book()).wins, 1)
  await oldMarket(io)
}

// Reload mid-sequence. The already committed hammer cannot vanish or repeat.
async function interrupt(io) {
  const {page, at, book, enter, hub, market, use, booth, record, info, step} = io
  const before = (await book()).revision
  const sample = at('[data-good]')
  for (let i = 0; i < 5; i++) await use(sample.nth(i))
  const expected = await io.listed()
  await use('[data-hammer]')
  await currentBeat(page, 'good-0')
  const committed = await book()
  assert.equal(committed.revision, before + 1)
  await page.reload()
  await hub()
  await market()
  await enter()
  await at('[data-appraisal][data-watch="2"]:not([data-tutorial])').waitFor()
  assert.equal(Number(await booth.getAttribute('data-score')), expected)
  assert.deepEqual(await book(), committed)
  step('mid-beat-reload', {watch: 2, before, revision: committed.revision, amount: expected, after: (await book()).revision})
  await record('resume-' + info.lane)
}
