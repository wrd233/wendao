import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { hash } from '../V8-13A/browser-profile.mjs'
import { marketKey, oldMarket } from '../V8-18A/browser-profile.mjs'
import { instruments } from '../V8-18A/browser-observe.mjs'
import { act, newSession } from '../../../src/engine/marketDao/pokerSession.ts'
import { replay } from '../../../src/engine/marketDao/pokerArchive.ts'
import { routes, seed } from './browser-routes.mjs'
import { beat, begin, end, lesson } from './browser-lesson.mjs'
import { observe } from './browser-observe.mjs'
import { badge, cast, checkHand, finger, opening, shelf, trade } from './browser-hand.mjs'

async function resume(io,kind) {
  const {page,raw,main,hub,market,enter,step,book} = io
  const before = hash(await raw(marketKey))
  const stones = (await main()).spiritStones
  await page.reload()
  await hub()
  await market()
  await instruments(io)
  await observe(io)
  await enter()
  const s = replay(await book())
  await io.phase(s.phase)
  const after = hash(await raw(marketKey))
  assert.equal(before,after)
  assert.equal((await main()).spiritStones,stones)
  if (s.phase === 'play') await checkHand(io,s)
  step('reload',{kind,phase:s.phase,watch:s.watch,before,after,stones})
}

async function select(io,ids) {
  if (!await finger(io)) for (const id of ids) await io.select(id)
  assert.equal(await finger(io),ids.join(' '))
  await shelf(io)
}

async function strike(io,s,a,t,n) {
  const {use,at,page,booth,book,record,step,phone,info} = io
  await select(io,a.ids)
  const price = await io.listed()
  assert.equal(price,t.last.total)
  const pattern = await booth.getAttribute('data-pattern')
  assert.equal(pattern,t.last.pattern)
  const lit = await at('[data-shelf][data-scoring=true]').evaluateAll(els => els.map(el => Number(el.dataset.shelf)))
  const scored = await at('[data-good][data-scoring=true]').evaluateAll(els => els.map(e => e.dataset.good))
  assert.deepEqual(scored.sort(),[...t.last.scoring].sort())
  if (io.report.phase === 'round1' && lit.length > scored.length) {
    step('stale-shelf',{watch:s.watch,intended:scored.length,lit})
  } else assert.deepEqual(lit.map(i => a.ids[i]).sort(),[...t.last.scoring].sort())
  const fast = await booth.getAttribute('data-fast') === 'true'
  const first = n === 1 && s.watch === 1
  if (!io.quiet && (first || n === 1 && [2,5].includes(s.watch) && !s.hits)) await record('watch-' + s.watch)
  const revision = (await book()).revision
  await begin(io)
  await use('[data-hammer]')
  if (first) {
    // Try an actual double strike during the committed first replay.
    await beat(io,'[data-beat-kind=good]')
    const hammer = at('[data-hammer]')
    assert(await hammer.isDisabled())
    const {x,y,width,height} = await hammer.boundingBox()
    const point = [x + width/2,y + height/2]
    if (phone) await page.touchscreen.tap(...point)
    else await page.mouse.click(...point)
    info.gestures++
    assert.equal((await book()).revision,revision+1)
    if (io.quiet) {
      await record('quiet-' + info.lane,0)
    } else {
      await beat(io,'.ad-resonance[data-from="0"][data-to="1"]')
      await record('resonance',10)
      await beat(io,'[data-beat-kind=total]')
      await record('burst',170)
    }
  } else if (n === 2 && s.watch === 1 && !s.hits) {
    await beat(io,'[data-repeat="3"]')
    await record('repeated',5)
  } else if (n === 3 && s.watch === 2 && !s.hits) {
    await beat(io,'[data-beat-kind=held]')
    await record('held',5)
  }
  await at('[data-appraisal][data-phase="' + t.phase + '"][data-score="' + t.score + '"]:not([data-beat])')
    .waitFor({timeout:32000})
  const trace = await end(io)
  const saved = await book()
  assert.equal(saved.revision,revision + 1)
  assert.deepEqual(saved.night.moves.at(-1),a)
  assert.deepEqual(trace.beats.map(b => b.name),t.last.beats.map(b => b.kind + '-' + b.index))
  assert.deepEqual(trace.beats.map(b => b.seq),trace.beats.map((_,i) => i))
  assert.deepEqual(trace.tags.map(b => b.kind),t.last.beats.map(b => b.kind))
  assert.deepEqual(trace.tags.map(b => b.target),t.last.beats.map(b => b.echo === undefined ? undefined : String(b.echo)))
  assert(trace.beats.every(b => b.points === s.score))
  assert(trace.tones.length > 0)
  if (io.quiet) assert.deepEqual(trace.animations,[])
  step('strike',{n,watch:s.watch,ids:a.ids,pattern,score:s.score,price,total:t.score,phase:t.phase,fast,
    revision:saved.revision,growth:s.relics.map(r => [r.id,r.growth || 0,r.eye || 0]), ...trace})
}

async function settle(io,s,a,t,n) {
  const {push,phase,at,main,record,step} = io
  if (n === 1 && s.watch === 1) await record('chest')
  await push(a.open ? '再押血契暗匣' : '见好就收')
  await phase('shop')
  const caption = await at('.ad-shopword').innerText()
  const outcome = !a.open ? 'skip' : t.treasures > s.treasures ? 'treasure' : t.curses > s.curses ? 'curse' : 'tool'
  const m = await main()
  if (n === 1 && !io.quiet) await record('stall-' + s.watch)
  step('chest',{n,watch:s.watch,open:a.open,outcome,caption,stones:m.spiritStones,curios:m.ownedCurios})
}

async function tale(io,n) {
  const {push,at,record,use,phone,step,book,main} = io
  const before = await book(), stones = (await main()).spiritStones
  await push(/夜渡三约/)
  const stage = at('[data-avg=stage]')
  await at('[data-avg=stage][data-ready=true]').waitFor()
  await use('[data-avg=advance]')
  await at('[data-avg=stage][data-index="1"][data-ready=true]').waitFor()
  await record('tale-' + n)
  let lines = 2
  const choice = at('[data-market-choice]')
  if (phone) await use('[data-avg=skip]')
  else {
    for (let j = 0; j < 48 && !await choice.first().isVisible(); j++) {
      const advance = at('[data-avg=advance]')
      if (await advance.getAttribute('aria-disabled') === 'true') break
      await use(advance)
      await wait(140)
      lines = Math.max(lines,1+Number(await stage.getAttribute('data-index')))
    }
    assert(lines >= 3)
  }
  await choice.first().waitFor()
  assert.equal(await choice.count(),2)
  if (n === 3) await record('oath')
  const option = choice.nth(phone ? 1 : 0)
  const reply = await option.getAttribute('data-market-choice')
  await use(option)
  await at('[data-market-return]').waitFor()
  const after = await book()
  assert.deepEqual(after.choices,{...before.choices,[n]:reply})
  assert.equal(after.revision,before.revision+1)
  assert.equal((await main()).spiritStones,stones)
  step('tale',{n,lines,skip:phone,reply,choices:after.choices,stones})
  await use('[data-market-return]')
  await stage.waitFor({state:'hidden'})
}

async function campaign(io,route,n) {
  const {plan,moves} = route
  const {at,use,push,phase,book,step,booth,record,main,drag,order} = io
  await push(/挑门路/)
  await use(at('dialog.ad-sheet button').filter({hasText:plan}))
  await push('凡间小集')
  await phase('play')
  const p = await book()
  const entry = (seed+Math.imul(n-1,0x9e3779b9))>>>0
  assert.deepEqual([p.owner.seed,p.nights,p.wins,p.night.school,p.night.edition],[seed,n,n-1,plan,'spirit'])
  let s = newSession(entry,1,[],plan)
  if (n === 1 && !io.quiet) {
    await opening(io,s)
    await resume(io,'after-inspection')
  }
  step('start',{n,plan,seed:entry,revision:(await book()).revision})
  const original = await badge(io)
  for (const [i,a] of moves.entries()) {
    const t = act(s,a)
    assert.notEqual(t,s,'Illegal itinerary action: ' + JSON.stringify(a))
    const prior = await book()
    assert.equal(Number(await booth.getAttribute('data-watch')),s.watch)
    if (s.phase === 'play') await checkHand(io,s)
    switch (a.type) {
      case 'cast':
        await cast(io,s,a,t,n)
        break
      case 'move': {
        const first = n === 1 && s.watch === 1
        if (first) await select(io,moves[i+1].ids)
        const before = await io.listed()
        await io.page.waitForFunction(() => [...document.querySelectorAll('[data-relic]')]
          .every(el => getComputedStyle(el).transform === 'none'))
        await drag(a.from,a.to,first && !io.quiet ? 'reorder' : undefined)
        await order(t.relics.map(r => r.id))
        const after = await io.listed()
        if (first) assert(after > before)
        step('order',{n,watch:s.watch,before,after,seats:await io.seats(),badges:await badge(io)})
        if (n === 2 && s.watch === 4 && a.from === 3) await record('long-badges')
        break
      }
      case 'swap':
        await select(io,a.ids)
        await use('[data-swap]')
        await at('[data-good="' + a.ids[0] + '"]').waitFor({state:'detached'})
        await checkHand(io,t)
        step('discard',{n,watch:s.watch,ids:a.ids})
        break
      case 'hammer':
        await strike(io,s,a,t,n)
        break
      case 'box':
        await settle(io,s,a,t,n)
        break
      default:
        await trade(io,s,a,t,n)
        break
    }
    await io.page.waitForFunction(([key, revision]) => JSON.parse(localStorage.getItem(key)).revision > revision,
      [marketKey,prior.revision],{timeout:12000})
    const updated = await book()
    assert.equal(updated.revision,prior.revision+1)
    assert.deepEqual(replay(updated),t)
    if (io.quiet && a.type === 'hammer') {
      await resume(io,'quiet')
      return
    }
    if (a.type === 'next' && n === 1 && t.watch === 2) {
      const current = await badge(io)
      const find = list => list.find(([id]) => id === 'moon')[1]
      assert.notEqual(find(current),find(original))
      step('growth',{before:original,after:current})
      await record('growth')
      await push('常速')
    }
    if (a.type === 'next' && n === 1 && t.watch === 3) {
      await use('.ad-watch button')
      assert.match(await at('dialog.ad-sheet').innerText(),/同花葫芦/)
      await record('rules')
      await push('收起')
      await resume(io,'underway')
      if (await booth.getAttribute('data-fast') !== 'true') await push('常速')
    }
    s = t
  }
  const p1 = await book(), m = await main()
  assert.equal(s.phase,'won')
  assert.equal(p1.wins,n)
  assert.equal(p1.pending,undefined)
  step('victory',{n,plan,watch:s.watch,best:s.best,record:p1.best,marks:p1.marks,paid:p1.paid,
    stones:m.spiritStones,curios:m.ownedCurios,reward:p1.night.reward})
  if (n === 1) await record('victory')
  await tale(io,n)
  if (n === 3) await resume(io,'won')
  await push('回到渡口')
  await phase('hall')
}

export async function play(io) {
  const {info,report,step} = io
  io.quiet = ['still','reduced'].includes(info.lane)
  await io.bootMarket(seed)
  const {at,push,book,main} = io
  await observe(io)
  if (!io.quiet) await io.record('entrance')
  await lesson(io,io.quiet)
  if (!io.quiet) await io.record('hall')
  if (report.phase === 'lesson') return
  for (const [idx,route] of routes.entries()) {
    await campaign(io,route,idx+1)
    if (io.quiet || report.phase === 'smoke') return
  }
  assert(await io.button('仙界秘拍').isEnabled())
  await push(/商册 ·/)
  await io.record('book')
  await push('看掌眼秘器图鉴')
  await at('dialog.ad-sheet .ad-index b').nth(55).waitFor({state:'attached'})
  const labels = await at('dialog.ad-sheet .ad-index b').allTextContents()
  assert.equal(labels.length,56)
  assert.equal(new Set(labels).size,56)
  step('register',{labels})
  await io.record('relics')
  await push('收起图鉴')
  await push('收起')
  await push('离开')
  await io.booth.waitFor({state:'detached'})
  const p = await book(), m = await main()
  assert.deepEqual([p.wins,p.paid[9].wins,p.paid[9].box,m.spiritStones,m.ownedCurios],[3,3,true,838,['merchant_weights']])
  step('return',{wins:p.wins,choices:p.choices,marks:p.marks,stones:m.spiritStones,curios:m.ownedCurios})
  await oldMarket(io)
}
