import assert from 'node:assert/strict'
import { hash, mainKey, now } from '../V8-13A/browser-profile.mjs'
import { instruments } from './browser-observe.mjs'

export const marketKey = 'wendao:market-book:v1'
const tabs = ['common', 'night', 'gathering', 'seeking']

// Earliest normal market realm. No tower income, no imported merchant
// book, no pre-installed run. Start from a clean V21 made by production.
function fixture(s, seed) {
  assert.deepEqual([s.schemaVersion, s.realmIndex], [21, 0])
  const open = 'meridian combat gear cave market codex'.split(' ')
  s.towerAuto.enabled = false
  return JSON.stringify(Object.assign(s, {
    lastSavedAt: now, unlockedSystems: open, sceneIntrosSeen: open, soundEnabled: true,
    realmIndex: 3, qi: 19000, spirit: 240, spiritStones: 750, caveLeylines: [],
    idleClock: {seed, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0},
  }))
}

export async function onboard(io, origin, seed = 18) {
  const {page, at, use, raw, step, main, hub, info} = io
  const power = {desktop: 'rich', phone: 'eco', still: 'still', reduced: 'rich'}[info.lane]
  const loaded = new Set()
  page.on('request', request => {
    const file = new URL(request.url()).pathname.split('/').at(-1)
    if (/market|apprais|antique|bazaar|gathering|nightriver/i.test(file)) loaded.add(file)
  })
  await page.goto(origin)
  await hub()
  await page.waitForFunction(k => !!localStorage.getItem(k), mainKey)
  assert.equal(await raw(marketKey), null)
  const bytes = fixture(await main(), seed)
  await use('[aria-label="存档与设置"]')
  await use('[data-save-tab=power]')
  await use('[data-ink-preset=effects]')
  await use('[data-power=' + power + ']')
  await at('html[data-ink-power=' + power + ']').waitFor({state: 'attached'})
  await use('[data-save-tab=local]')
  await at('#save-import').fill(bytes)
  await use(page.getByRole('button', {name: '导入并替换当前进度', exact: true}))
  await at('dialog[data-sheet="shell:save"]').waitFor({state: 'detached'})
  await hub()
  const s = await main()
  assert.deepEqual([s.schemaVersion, s.realmIndex, s.spiritStones, s.idleClock?.seed], [21, 3, 750, seed])
  assert.equal(await raw(marketKey), null)
  assert.deepEqual([...loaded], [])
  if (info.lane === 'reduced') {
    await page.emulateMedia({reducedMotion: 'reduce'})
    await at('html[data-ink-power=still]').waitFor({state: 'attached'})
  }
  step('ui-import', {sha256: hash(bytes), schema: s.schemaVersion, realm: s.realmIndex, stones: s.spiritStones,
    seed, power, effective: await at('html').getAttribute('data-ink-power'), coldMarketRequests: [...loaded]})
  const market = async () => {
    await use('[data-hub-entry=gates]')
    await use('button[title^="万宝仙坊"]')
    await at('[data-guide=market-bazaar]').waitFor()
    await at('dialog[open]').waitFor({state: 'hidden'})
    const labels = await at('[data-market-tab]').evaluateAll(els => els.map(e => e.dataset.marketTab))
    assert.deepEqual(labels, tabs)
  }
  await instruments(io)
  await market()
  step('market', {tabs, loaded: [...loaded].sort()})
  assert([...loaded].some(n => /^MarketPanel-.*\.js$/.test(n)))
  assert(![...loaded].some(n => /Appraisal|Antique/i.test(n)))
  if (!io.extra) await io.record('entrance', 380)
  Object.assign(io, {market, loaded})
}

export async function oldMarket(io) {
  const {at, use, record, step} = io
  for (const [mode, target] of [
    ['night', '[data-night=inspect]'], ['gathering', '[data-gathering=favor]'],
    ['seeking', '[data-guide=market-gacha]'], ['common', '[data-guide=market-bazaar]'],
  ]) {
    await use('[data-market-tab=' + mode + ']')
    await at(target).waitFor()
    if (mode === 'night') {
      await at('[data-night=opening]').waitFor({state:'detached'})
      await record('night')
    }
  }
  step('old-tabs', {tabs})
}
