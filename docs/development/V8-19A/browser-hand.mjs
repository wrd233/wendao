import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { review, toggle, targetReset } from './browser-lesson.mjs'

export const hand = io => io.at('[data-good]').evaluateAll(els =>
  els.map(e => ({id:e.dataset.good, rank:Number(e.dataset.rank), suit:e.dataset.suit})))
export const finger = io => io.booth.getAttribute('data-ids')
export const badge = io => io.at('[data-relic]').evaluateAll(els =>
  els.map(e => [e.dataset.relicId, e.querySelector('[data-growth]')?.textContent]))
export async function shelf(io, stage) {
  if (io.report.phase !== 'final') return
  const snapshot = await io.at('.ad-shelf').evaluate(el => ({
    count:el.children.length, slots:[...el.querySelectorAll('[data-shelf]')].map(c => Number(c.dataset.shelf)),
    selected:el.closest('[data-appraisal]').dataset.ids.split(' ').filter(Boolean),
  }))
  assert.equal(snapshot.count,5,stage)
  assert.deepEqual(snapshot.slots,snapshot.selected.map((_,i) => i),stage)
  if (stage) io.step('shelf',{stage,...snapshot})
}

export async function checkHand(io,s) {
  await shelf(io)
  const expected = s.hand.map(({id,rank,suit}) => ({id,rank,suit}))
  assert.deepEqual(await hand(io),expected)
  assert.deepEqual(await io.seats(),s.relics.map(r => r.id))
  assert.equal(await io.at('[data-spell]').count(),2)
  assert.deepEqual(await io.at('[data-spell-id]').evaluateAll(els => els.map(el => el.dataset.spellId)),
    s.spells.map(p => p.id))
}

async function loupe(io,id) {
  const {at,page,info,step,push,phone} = io
  const el = at('[data-good="' + id + '"]')
  const prior = await finger(io)
  if (phone) {
    const box = await el.boundingBox()
    const pt = {x:box.x+box.width/2,y:box.y+box.height/2,id:4,radiusX:3,radiusY:3}
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]})
    await wait(530)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  } else await el.click({delay:530})
  info.gestures++
  await at('[data-loupe="' + id + '"]').waitFor()
  await io.record('loupe')
  await push('收起')
  assert.equal(await finger(io),prior)
  step('inspect',{card:id, before:prior,after:await finger(io)})
}

export async function opening(io,s) {
  const {page, use, at, push, step, select, record, booth, book} = io
  await checkHand(io,s)
  await record('hand-rank')
  const prior = (await book()).revision
  const before = await hand(io)
  await page.evaluate(() => window.marketProbes.selection())
  for (const {id} of before) {
    await select(id)
    assert.equal(await finger(io),id)
    await select(id)
    assert.equal(await finger(io),'')
    await shelf(io)
  }
  const times = await page.evaluate(() => window.marketProbes.selection())
  assert.deepEqual(times.map(t => t.id),before.flatMap(c => [c.id,c.id]))
  assert(times.every(t => t.pointer === io.info.input))
  step('taps',{times})
  const pair = before.find(c => before.filter(n => c.rank === n.rank).length === 2)
  const ids = before.filter(c => c.rank === pair.rank).map(c => c.id)
  const spare = before.find(c => c.rank !== pair.rank)
  for (const id of [...ids,spare.id]) await select(id)
  assert.equal(await booth.getAttribute('data-pattern'),'对子')
  const tally = await at('[data-shelf]').evaluateAll(els => els.map(el => el.dataset.scoring))
  if (io.report.phase === 'round1' && tally.length > 3) {
    step('stale-shelf',{intended:3,tally})
    assert.deepEqual(tally.slice(-3),['true','true','false'])
  } else assert.deepEqual(tally,['true','true','false'])
  await shelf(io,'pair')
  await record('pair')
  await review(io)
  const onRack = await finger(io)
  await use('[data-sort=suit]')
  await at('[data-sort=suit][aria-pressed=true]').waitFor()
  const sorted = await hand(io)
  const suits = ['赤丹','鎏剑','青阵','幽符']
  assert.deepEqual(sorted,[...before].sort((a,b) => suits.indexOf(a.suit) - suits.indexOf(b.suit) || a.rank-b.rank))
  assert.equal(await finger(io),onRack)
  await shelf(io,'suit')
  await record('hand-suit')
  await use('[data-sort=rank]')
  await at('[data-sort=rank][aria-pressed=true]').waitFor()
  assert.deepEqual(await hand(io),before)
  assert.equal(await finger(io),onRack)
  assert.equal((await book()).revision,prior + 2)
  await shelf(io,'rank')
  step('sort',{before,sorted,onRack,tally})
  for (const id of [...ids,spare.id].reverse()) await select(id)
  assert.equal(await finger(io),'')
  await shelf(io,'cleared')
  if (io.report.phase === 'final') {
    const five = before.slice(0,5).map(c => c.id)
    for (const id of five) await select(id)
    await shelf(io,'filled')
    await use('[data-shelf="0"]')
    await wait(220)
    assert.deepEqual((await finger(io)).split(' '),five.slice(1))
    await shelf(io,'removed-one')
    await record('shelf-four')
    for (const id of five.slice(1)) await select(id)
    assert.equal(await finger(io),'')
    await shelf(io)
  }
  await loupe(io,before.find(c => c.rank === 1).id)
  await use('[data-deck]')
  const cards = at('.ad-deck button')
  await cards.first().waitFor()
  const deck = await cards.evaluateAll(els => els.map(e => e.getAttribute('aria-label')))
  assert.equal(deck.length,52)
  assert.equal(new Set(deck).size,52)
  await record('catalogue')
  await use('.ad-choices [data-face=幽符]')
  assert.equal(await cards.count(),13)
  await push('收起')
  step('deck',{count:deck.length,unique:new Set(deck).size,filtered:13})
}

export async function cast(io,s,a,t,n) {
  const {use,at,step,record} = io
  const spell = s.spells[a.slot].id
  const gestures = io.info.gestures
  await use('[data-spell="' + a.slot + '"][data-spell-id="' + spell + '"]')
  await at('[data-casting="' + spell + '"]').waitFor()
  if (a.ids.length) assert(await at('[data-cast]').isDisabled())
  if (io.phone && io.report.phase !== 'final') await wait(320)
  await targetReset(io)
  for (const id of a.ids) await toggle(io,'[data-target="' + id + '"]')
  if (a.suit || a.choice) await toggle(io,'[data-choice="' + (a.suit || a.choice) + '"]')
  await at('[data-cast]:enabled').waitFor()
  const caption = await at('[data-casting] [role=status]').innerText()
  assert(!await at('[data-cast]').isDisabled())
  if (n === 1 && !io.quiet) await record('cast-' + spell)
  await use('[data-cast]')
  await at('[data-casting]').waitFor({state:'detached'})
  await at('[data-appraisal] [data-good]:enabled').first().waitFor()
  await checkHand(io,t)
  if (spell === 'recolor') {
    for (const id of a.ids) assert.equal(await at('[data-good="' + id + '"]').getAttribute('data-suit'),a.suit)
  } else if (spell === 'destroy') {
    const remaining = (await hand(io)).map(c => c.id)
    assert(!a.ids.some(id => remaining.includes(id)))
    assert.match(await at('[data-deck]').innerText(),new RegExp(t.stock.length + ' 张'))
  }
  step('cast',{n,spell,ids:a.ids,suit:a.suit,caption,gestures:io.info.gestures-gestures,
    stock:[s.stock.length,t.stock.length],slots:[s.spells.length,t.spells.length]})
}

export async function trade(io,s,a,t,n) {
  const {push,at,use,step,record} = io
  switch (a.type) {
    case 'buy': {
      if (await at('[data-offer="' + a.id + '"]').count() === 0) await push('掌眼秘器')
      const el = at('[data-offer="' + a.id + '"]')
      await use(el)
      if (a.replace !== undefined) await use(at('dialog.ad-sheet .ad-folio button').nth(a.replace))
      await el.waitFor({state:'detached'})
      break
    }
    case 'craft':
      await push('灵牌手艺')
      await use('[data-anvil]')
      await use('[data-stock="' + a.id + '"]')
      await use('[data-craft="' + a.craft + '"]')
      await record('craft-' + (a.craft === '血契红印' ? 'seal' : 'iron'))
      break
    case 'raise':
      await push('涨价签')
      await use('[data-raise="' + a.pattern + '"]')
      break
    case 'next':
      await push('下一更')
      await io.phase('play')
      break
    default: throw Error('Unimplemented shop action: ' + a.type)
  }
  step('stall',{n,watch:s.watch,action:a,silver:[s.silver,t.silver]})
}
