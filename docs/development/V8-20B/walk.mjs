import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'

const menu = ['common', 'night', 'gathering', 'seeking']
const title = {market: '万宝仙坊', alchemy: '控火丹房'}
const tab = id => '[data-market-tab=' + id + ']'
const scene = id => '[data-scene=' + id + ']'
const anchors = {common: '[data-guide=market-bazaar]', night: '[data-night=inspect]',
  gathering: '[data-gathering=favor]', seeking: '[data-guide=market-gacha]'}
const sayings = {
  first: '船工起得早，赶不上开城门。匀些青灵草给我？',
  familiar: '还记得那只缺角的碗么？今朝，里头又盛满了。',
  thanks: '天没亮也有药吃了。这盏茶，船工托我敬你。',
}

// Check every existing first / familiar / invited / thanks line, not just one sample.
const dialogueSource = await readFile(new URL('../../../src/engine/gatheringEngine.ts', import.meta.url), 'utf8')
const dialogue = [...dialogueSource.matchAll(/(?:first|familiar|friend|thanks): '([^']+)'/g)].map(m => m[1])
assert.equal(dialogue.length, 16)
const barkCount = text => dialogue.filter(t => text.includes(t)).length

async function to(io, id) {
  const {at, use} = io
  if (id === 'cave') await use(at('[data-hub-entry=cave]:visible,[data-hub-entry=dock-cave]:visible').first())
  else {
    await use('[data-hub-entry=gates]')
    await use('button[title^="' + title[id] + '"]')
  }
  await at(scene(id)).waitFor()
  await at('dialog[open]').waitFor({state: 'hidden'})
}

async function home({at, use, hub}) {
  await use('.game-scene .scene-back-btn')
  await hub()
  await at('.game-scene').waitFor({state: 'detached'})
}

async function enter({at, use}, stop) {
  if (stop !== 'common') await use(tab(stop))
  await at(anchors[stop]).first().waitFor()
  if (stop === 'night') await at('[data-night=opening]').waitFor({state: 'detached'})
}

async function detail(io, id) {
  await wait(250)
  const frame = await io.photo(io.profile + '-' + id)
  ;(io.info.details ??= []).push({id, ...frame})
}

async function guide(io, tier, label, anchor) {
  const {at, use, press, step} = io
  await use('.singularity-stamp')
  await use(at('.dao-stele-node').nth(tier - 1))
  const task = at('.dao-proof-list li').filter({hasText: label}).first()
  await use(task.locator('button'))
  const focused = at('[data-guide="' + anchor + '"].guide-spotlight')
  // A pinned pre-refactor guide can have an empty target or missing drawer.
  // Capture that observation rather than silently counting it as a success.
  if (io.phase !== 'base') await focused.waitFor()
  await wait(500)
  if (tier === 2) await detail(io, 'guide-' + anchor)
  if (io.phase === 'base' && !(await focused.isVisible())) {
    const found = await focused.count()
    step('stele-guide', {anchor, visible: false, found})
    if (await at('dialog[open]').count()) await press('Escape')
    await at('dialog[open]').waitFor({state: 'hidden'})
    if (await at('.scene-guide-dismiss').isVisible()) await use('.scene-guide-dismiss')
    return
  }
  const location = await focused.evaluate(n => {
    const r = n.getBoundingClientRect()
    return {anchor: n.dataset.guide, x: Math.round(r.x), y: Math.round(r.y),
      visible: r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0,
      sheet: n.closest('dialog')?.dataset.sheet || null, focus: n.contains(document.activeElement)}
  })
  assert(location.visible)
  step('stele-guide', location)
  if (location.sheet) {
    await press('Escape')
    await at('dialog[open]').waitFor({state: 'hidden'})
  }
  if (await at('.scene-guide-dismiss').isVisible()) await use('.scene-guide-dismiss')
}

async function conversation(io) {
  const {at, capture, profile, phase, step} = io
  const line = profile === 'heir' ? 'familiar' : 'first'
  const flow = await at('.hall-body').textContent()
  const hits = barkCount(flow)
  const rumors = Number(flow.includes('北岸早船缺药，拿听风剑阁的图来换。'))
  assert.equal(rumors, phase === 'base' ? 1 : 0)
  assert.equal(hits, phase === 'base' ? 1 : 0)
  step('gathering-idle', {hits, rumors, expectedConversation: line, domLength: Array.from(flow.replace(/\s/g, '')).length})
  await capture('gathering')
  if (phase !== 'base') await whisper(io, line)
  if (profile === 'veteran') {
    const guests = []
    for (const index of [1, 2, 3, 0]) {
      await io.use('[data-merchant="' + index + '"]')
      const flow = await at('.hall-body').textContent()
      const count = barkCount(flow)
      assert.equal(count, phase === 'base' ? 1 : 0)
      guests.push(count)
    }
    step('four-guests', {defaultLines: guests})
  }
}

async function whisper(io, line) {
  const {at, use, capture, press, page, step} = io
  const protectedGoods = async () => {
    const s = await io.main()
    return [s.bazaar.gathering, s.bazaar.blueprints, s.herbs, s.pills, s.immortalSeekTokens, s.gacha.heavenShards]
  }
  const before = await protectedGoods()
  const portrait = '.nm-portrait'
  const voice = at('[data-character-whisper][role=status]').filter({hasText: sayings[line]})
  await use(portrait)
  await voice.waitFor()
  await wait(280)
  if (line !== 'thanks') await capture('whisper', 0)
  else await detail(io, 'thanks')
  const rect = await voice.boundingBox()
  const {width, height} = page.viewportSize()
  const overflow = await voice.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])
  const safe = rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height &&
    overflow.every(n => n <= 1)
  if (io.phase === 'final') assert(safe, 'Whisper outside the viewport')
  await use(portrait)
  await voice.waitFor({state: 'detached'})
  await use('.nm-teacup')
  await voice.waitFor()
  await press('Escape')
  await voice.waitFor({state: 'detached'})
  await use(portrait)
  await voice.waitFor()
  // An inert patch of the title bar, not a close control.
  await use('.scene-topbar-title')
  await voice.waitFor({state: 'detached'})
  assert.equal(await at('[data-market-tab=gathering][aria-selected=true]').count(), 1)
  // The world autosaves every 15 seconds; compare the actual exchange assets,
  // not the ticking world clock and naturally accumulating qi.
  assert.deepEqual(await protectedGoods(), before)
  step('whisper', {line, safe, rect, overflow, goodsUnchanged: true, dismissed: ['toggle', 'Escape', 'outside']})
}

async function exchange(io) {
  const {at, use, main, step, phase} = io
  const before = await main()
  await use('button[data-gathering=trade]')
  await at('[data-gathering=receipt]').waitFor()
  const after = await main()
  const spent = before.herbs.green_spirit_grass - after.herbs.green_spirit_grass
  const gained = after.bazaar.blueprints.wind_bell_pavilion - (before.bazaar.blueprints.wind_bell_pavilion ?? 0)
  const favor = after.bazaar.gathering.favor.herbalist
  assert.deepEqual([spent, gained, favor], [24, 1, 1])
  step('exchange', {spent, gained, favor})
  const flow = await at('.hall-body').textContent()
  const thanks = flow.includes(sayings.thanks)
  assert.equal(barkCount(flow), phase === 'base' ? 1 : 0)
  assert.equal(thanks, phase === 'base')
  if (phase !== 'base') await whisper(io, 'thanks')
}

async function sheet(io, target, id, inside) {
  await io.use(target)
  const modal = io.at('dialog[open][data-sheet="' + id + '"]')
  await modal.waitFor()
  if (inside) await modal.locator(inside).first().waitFor()
  io.step('drawer', {sheet: id, anchor: inside ?? null})
  await io.press('Escape')
  await io.at('dialog[open]').waitFor({state: 'hidden'})
}

async function inspectMarket(io, stop) {
  const {at, use, step, phase, press} = io
  if (stop === 'seeking') {
    await sheet(io, '[data-market-up=relic]', 'market:up:relic')
    await sheet(io, '.hall-exchange', 'market:exchange')
  } else if (stop === 'night') {
    if (phase !== 'base') {
      await use('.nm-rumor')
      await at('[data-character-whisper]').waitFor()
      await press('Escape')
      await at('[data-character-whisper]').waitFor({state: 'detached'})
    }
    await use('[data-night=inspect]')
    await at('[data-night=buy]').waitFor()
    await detail(io, 'inspected')
    if (phase !== 'base') {
      await use('.nm-reading-note')
      const reading = at('[data-character-whisper]')
      await reading.waitFor()
      if (phase === 'final') {
        await detail(io, 'night-reading')
        const check = await reading.evaluate(el => {
          const r = el.getBoundingClientRect()
          const data = {
            rect: [r.x, r.y, r.width, r.height],
            inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
            scroll: [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight],
          }
          const actions = ['.nm-reading-note', '[data-night=haggle]', '[data-night=buy]'].map(sel => {
            const n = document.querySelector(sel), b = n.getBoundingClientRect()
            return {key: n.dataset.night || 'detail',
              overlap: Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) *
                Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)),
              hit: n.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))}
          })
          return {...data, actions}
        })
        step('night-reading', check)
        assert(check.inside && check.scroll[0] <= 1 && check.actions.every(a => a.hit && a.overlap === 0))
        await use('.nm-reading-note')
      } else await press('Escape')
      await at('[data-character-whisper]').waitFor({state: 'detached'})
    }
    step('night-inspect', {loreOnRequest: phase !== 'base'})
  } else if (stop === 'common') {
    if (phase !== 'base') {
      await use(at('.hall-figure[data-whisper-trigger]').first())
      await at('[data-character-whisper]').waitFor()
      await press('Escape')
      await at('[data-character-whisper]').waitFor({state: 'detached'})
    }
    await sheet(io, '[data-market-slot="0"]', 'market:slot:0', '[data-market-buy="0"]')
    const lock = at('[data-market-fast-lock="0"]')
    await use(lock)
    assert.equal(await lock.getAttribute('aria-pressed'), 'true')
    await use(lock)
    assert.equal(await lock.getAttribute('aria-pressed'), 'false')
    step('fast-lock', {undone: true})
  }
}

async function market(io) {
  const {at, use, step, capture, phase, profile} = io
  await to(io, 'market')
  const tabs = await at('[data-market-tab]').evaluateAll(nodes => nodes.map(n => n.dataset.marketTab))
  assert.deepEqual(tabs, phase !== 'base' && profile === 'foundation' ? ['common'] : menu)
  assert(await at('.hall-ferry').isVisible())
  step('market', {tabs, ferry: await at('.hall-ferry').innerText()})
  for (const stop of tabs) {
    await enter(io, stop)
    if (stop === 'gathering') await conversation(io)
    else await capture(stop)
    if (profile === 'veteran') await inspectMarket(io, stop)
  }
  if (profile === 'foundation') {
    if (tabs.length > 1) await use(tab('common'))
    await use('.hall-ferry')
    await at('dialog[open][data-appraisal]').waitFor()
    if (await at('.ad-skip').isVisible()) await use('.ad-skip')
    await use(at('dialog[data-appraisal] .ad-taps button').filter({hasText: '离开'}).first())
    await at('[data-appraisal]').waitFor({state: 'detached'})
    await at(anchors.common).waitFor()
    step('appraisal-open-return')
    await guide(io, 1, '锁定并买入', 'market-bazaar')
  }
  await home(io)
}

async function archive(io) {
  const row = await io.at('[data-cave-tool],[data-cave-entry]').evaluateAll(nodes => nodes.map(n => {
    const r = n.getBoundingClientRect()
    return {key: n.dataset.caveTool || 'campaign', x: r.x, y: r.y, w: r.width, h: r.height,
      hit: n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))}
  }))
  assert.deepEqual(row.map(n => n.key), ['build', 'study', 'campaign', 'layout', 'archive'])
  const gaps = row.slice(1).map((n,i) => n.x - row[i].x - row[i].w)
  if (io.phase === 'final') {
    assert(row.every(n => n.hit && Math.min(n.w, n.h) >= 43.99))
    assert(Math.min(...gaps) >= 0)
  }
  await io.use('[data-cave-tool=archive]')
  const panel = io.at('dialog[open][data-sheet="cave:archive"]')
  const content = await panel.innerText()
  const features = ['地脉温养', '陈设小景', '奇观建造', '阵图铭心', '六方拓府', '掌中洞天']
  const offered = features.filter(name => content.includes(name))
  assert.deepEqual(offered, features.slice(0, {foundation: 2, veteran: 6, heir: 4}[io.profile]))
  io.step('cave-tools', {row, gaps, offered})
  await detail(io, 'archive')
  await io.press('Escape')
  await panel.waitFor({state: 'hidden'})
}

async function cave(io) {
  const {profile, at, capture, step} = io
  await to(io, 'cave')
  await at('[data-guide=cave-grid]').waitFor()
  const frame = await capture('cave')
  const cells = await at('[data-guide^="cave-cell-"]').count()
  step('cave', {cells, visible: frame.cells, entrance: await at('[data-cave-entry]').isVisible()})
  if (io.phase !== 'base') await archive(io)
  if (profile !== 'heir') {
    await io.use('[data-cave-entry]')
    await at('[data-campaign]').waitFor()
    await io.use('[data-action=close-campaign]')
    await at('[data-campaign]').waitFor({state: 'detached'})
    await at('[data-guide=cave-grid]').waitFor()
    step('campaign-open-return')
  }
  if (profile === 'foundation') await guide(io, 2, '循签', 'cave-wonders')
  if (profile === 'veteran') await sheet(io, '[data-guide=cave-cell-2-2]', 'cave:cell', '[data-v8-cave=move]')
  await home(io)
}

async function kiln(io) {
  const {at, use, capture, step, profile} = io
  await to(io, 'alchemy')
  await at('[data-guide=furnace-start]').waitFor()
  await capture('alchemy')
  if (io.phase !== 'base') {
    const advanced = profile !== 'gold'
    assert.equal(await at('.votive-slots').isVisible(), advanced)
    assert.equal(await at('[data-kiln=experiment]').isVisible(), advanced)
    step('kiln-tools', {advanced})
    if (advanced) {
      await sheet(io, '[data-kiln=experiment]', 'alchemy:experiment', '[data-guide=alchemy-experiment]')
      await sheet(io, '[data-kiln=fires]', 'alchemy:fires', '[data-guide=alchemy-fires]')
      await sheet(io, '[data-kiln=battle-0]', 'alchemy:battle:0', '[data-guide=alchemy-battle-0]')
    }
  }
  if (profile === 'gold') await guide(io, 2, '印证残方', 'alchemy-clues')
  if (profile !== 'heir') {
    await use('[data-guide=furnace-start]')
    const suppress = '.kiln[data-window=true] [data-guide=furnace-suppress][aria-disabled=false]'
    await at(suppress).waitFor()
    await capture('gold-window', 0)
    await use(suppress)
    await at('[data-guide=furnace-start]').waitFor()
    const result = await at('[data-guide=furnace] [role=status]').filter({hasText: /镇焰成功|异变镇成|上品|仙品|压成/}).first().innerText()
    assert.match(result, /镇焰成功|异变镇成|上品|仙品|压成/)
    step('suppress', {result})
  }
  await home(io)
}

export async function walk(io) {
  if (io.profile !== 'gold') {
    await market(io)
    await cave(io)
  }
  if (io.profile !== 'foundation') await kiln(io)
  if (io.profile === 'veteran') {
    await to(io, 'market')
    await enter(io, 'gathering')
    await exchange(io)
  }
}
