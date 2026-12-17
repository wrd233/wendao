import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { hash, mainKey } from '../V8-13A/browser-profile.mjs'
import { marketKey } from '../V8-18A/browser-profile.mjs'

function rights(bytes) {
  const {schemaVersion, spiritStones, ownedCurios, equippedCurios, daoEvidence, marketTurnover,
    daoTiers, everDaoTiers, discoveredCodex, bazaar} = JSON.parse(bytes)
  return hash(JSON.stringify({schemaVersion, spiritStones, ownedCurios, equippedCurios, daoEvidence,
    marketTurnover, daoTiers, everDaoTiers, discoveredCodex, bazaar}))
}

async function isolated(io, kind, action) {
  const {raw, writes, step} = io
  const before = await raw(mainKey), book = await raw(marketKey), first = writes.length
  const start = performance.now()
  await action()
  const after = await raw(mainKey), next = await raw(marketKey)
  const events = writes.slice(first)
  const ms = Math.round(performance.now() - start)
  const crossing = kind === 'uninterrupted' && ms >= 14000 &&
    events.includes(mainKey + ':previous') && events.includes(mainKey)
  step('isolation', {
    kind:crossing ? 'timer-crossing' : kind, ms, main:hash(before), mainAfter:hash(after), book:book && hash(book), bookAfter:next && hash(next),
    rights:rights(before), rightsAfter:rights(after), events, stones:[JSON.parse(before).spiritStones,JSON.parse(after).spiritStones],
  })
  assert.equal(next,book)
  assert(!events.includes(marketKey))
  assert.equal(rights(before),rights(after))
  // The lengthy photographic pass can span the game's independent 15 s
  // autosave. A separate complete uninterrupted pass must be byte-identical.
  if (crossing) {
    // Keep this full trace (including the timer writes), and require another
    // complete rehearsal proving exact equality, never just a rights check.
    assert(events.every(e => e === mainKey || e === mainKey + ':previous'))
    return false
  }
  if (kind === 'uninterrupted') {
    assert.equal(hash(after),hash(before))
    assert(!events.includes(mainKey))
  }
  return true
}

export const beat = (io, selector) => io.page.waitForFunction(s => !!document.querySelector(s), selector, {polling:'raf',timeout:22000})
export const begin = io => io.page.evaluate(() => window.marketProbes.begin())
export const end = io => io.page.evaluate(() => window.marketProbes.end())

async function touch(io, selector) {
  const el = io.at(selector)
  const [x,y] = await el.evaluate(e => {
    const b = e.getBoundingClientRect(), x = b.x+b.width/2, y = b.y+b.height/2
    if (e.disabled || !e.contains(document.elementFromPoint(x,y))) throw Error('Blocked: '+e.innerText)
    return [x,y]
  })
  if (io.phone) await io.page.touchscreen.tap(x,y)
  else await io.page.mouse.click(x,y)
  io.info.gestures++
}

export async function targetReset(io) {
  const marked = io.at('[data-target][aria-pressed=true]')
  const picked = await marked.evaluateAll(els => els.map(el => el.dataset.target))
  if (picked.length === 0) return
  if (io.report.phase !== 'round1') assert.deepEqual(picked,[])
  io.step('opening-fallthrough',{picked})
  for (const id of picked) await io.use('[data-target="' + id + '"]')
  assert.equal(await marked.count(),0)
}

export async function toggle(io,selector,use=io.use) {
  const el = io.at(selector)
  await use(selector)
  const ready = () => io.at(selector+'[aria-pressed=true]').waitFor({timeout:4000})
  try { await ready() } catch (e) {
    if (io.report.phase === 'final' || await el.getAttribute('aria-pressed') !== 'false') throw e
    io.step('missed-tap',{selector})
    await use(selector)
    await ready()
  }
}

async function practice(io, snapshots, returning = false) {
  const {at, drag, order, seats, listed, booth, step, phase} = io
  const use = snapshots ? io.use : sel => touch(io,sel)
  const select = id => use('[data-good="' + id + '"]')
  const shot = async (id, delay = 180) => { if (snapshots) await io.record('lesson-' + id, delay) }
  const scene = n => at('[data-tutorial="' + n + '"]:not([data-beat]) [data-spotlight]').waitFor({timeout:20000})
  await scene(1)
  await shot('suits')
  const picked = await at('[data-good][data-practice]').evaluateAll(nodes => nodes.map(el => el.dataset.good))
  assert.equal(picked.length,5)
  for (const id of picked) await select(id)
  await scene(2)
  const before = await listed()
  assert.equal(await booth.getAttribute('data-pattern'),'同花')
  assert.deepEqual(await seats(),['triple','mirror'])
  await shot('flush')
  if (snapshots) await begin(io)
  await use('[data-hammer]')
  await scene(3)
  if (snapshots) step('lesson-gavel',await end(io))
  await shot('mirror')
  if (snapshots) await begin(io)
  await drag(1,0,snapshots ? 'lesson-drag' : undefined)
  await order(['mirror','triple'])
  if (snapshots) {
    await beat(io,'.ad-resonance[data-from="0"][data-to="1"]')
    await shot('beam',20)
  }
  await at('[data-next-step]').waitFor({timeout:20000})
  if (snapshots) step('lesson-echo',await end(io))
  const after = await listed()
  assert.equal(after,before*3)
  await shot('gain')
  await use('[data-next-step]')
  await scene(4)
  assert.equal(await booth.getAttribute('data-pattern'),'顺子')
  const straight = await listed()
  await shot('edict')
  await use('[data-spell-id=recolor]')
  await at('[data-practice-target]').waitFor()
  if (io.phone && io.report.phase !== 'final') await wait(320)
  await targetReset(io)
  await toggle(io,'[data-practice-target]',use)
  await toggle(io,'[data-choice=赤丹]',use)
  await at('[data-cast]:enabled').waitFor()
  assert.match(await at('[data-casting] [role=status]').innerText(),/同花顺/)
  await shot('color')
  await use('[data-cast]')
  await at('[data-finish-step]').waitFor()
  assert.equal(await booth.getAttribute('data-pattern'),'同花顺')
  const flush = await listed()
  assert(flush > straight)
  await shot('finish')
  await use('[data-finish-step]')
  await at('[data-tutorial]').waitFor({state:'detached'})
  await phase(returning ? 'play' : 'hall')
  step('lesson',{snapshots,picked,before,after,straight,flush,returning})
}

export async function lesson(io, short = false) {
  const {page, enter, push, phase, raw} = io
  if (short) {
    await isolated(io,'skip',async () => {
      await enter()
      await push('跳过演练')
      await phase('hall')
    })
    return
  }
  await isolated(io,'photographs',async () => {
    await enter()
    await practice(io,true)
  })
  // The final gate runs this second, byte-exact walk on an actual live
  // hand, with a non-empty companion ledger, rather than on a blank ledger.
  if (io.report.phase !== 'final') await uninterrupted(io,false)
}

async function uninterrupted(io,returning) {
  const {page,push,raw} = io
  // Do not suspend the game's world timer or alter any production state.
  for (let trial = 0; trial < 4; trial++) {
    const original = await raw(mainKey)
    await page.waitForFunction(([key,bytes]) => localStorage.getItem(key) !== bytes,
      [mainKey,original],{polling:100,timeout:22000})
    if (await isolated(io,'uninterrupted',async () => {
      await push('重温演练')
      await practice(io,false,returning)
    })) return
  }
  throw Error('No complete rehearsal between ordinary world saves')
}

export async function review(io) {
  const before = await io.booth.getAttribute('data-ids')
  const seats = await io.seats()
  await isolated(io,'live-hand',async () => {
    await io.push('重温演练')
    await io.at('[data-tutorial="1"]').waitFor()
    await io.push('跳过演练')
    await io.at('[data-tutorial]').waitFor({state:'detached'})
    assert.deepEqual(await io.seats(),seats)
    assert.equal(await io.booth.getAttribute('data-ids'),before)
  })
  if (io.report.phase === 'final') {
    await io.push('常速')
    assert.equal(await io.booth.getAttribute('data-fast'),'true')
    await uninterrupted(io,true)
    assert.deepEqual(await io.seats(),seats)
    assert.equal(await io.booth.getAttribute('data-ids'),before)
    await io.use('.ad-taps button:first-of-type')
    assert.equal(await io.booth.getAttribute('data-fast'),'false')
  }
}
