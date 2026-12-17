// A real old player, made here, not an edited save. Both production versions
// run on the same loopback origin in one disposable browser context.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hash } from '../V8-13A/browser-profile.mjs'
import { marketKey } from '../V8-18A/browser-profile.mjs'
import { dist, fingerprint, pinned, run } from './browser-common.mjs'

if (process.argv.length !== 3) throw Error('node browser-migration.mjs /path/to/built-pinned-worktree')
const old = resolve(process.argv[2])
const git = (...args) => execFileSync('git', args, {cwd: old, encoding: 'utf8'}).trim()
assert.equal(git('rev-parse', 'HEAD'), pinned)
assert.equal(git('status', '--porcelain', '--untracked-files=no'), '')
const previous = join(old, 'dist')
const rehearsal = previous === dist
const legacy = name => import(pathToFileURL(join(old, 'src/engine/marketDao', name + '.ts')).href)
const {choose} = await legacy('balance')
const {act, newSession} = await legacy('session')
const seed = 1

async function oldNight(io, n) {
  const {at, use, phase, book, push, select, step, drag, order, listed} = io
  await push('凡间小集')
  await phase('play')
  if (n === 1) await push('常速')
  const s0 = (seed + Math.imul(n - 1, 0x9e3779b9)) >>> 0
  let table = newSession(s0, 1, [])
  const actions = []
  while (table.phase !== 'won' && (n < 4 || table.watch === 1)) {
    assert(table.phase !== 'lost' && actions.length < 80)
    let move = choose(table, '血契豪赌')
    if (move.type === 'raise' || move.type === 'craft' || move.replace != null) move = {type:'next'}
    const next = act(table, move)
    assert.notEqual(next, table)
    const prior = (await book()).revision
    switch (move.type) {
      case 'move':
        // Old seats animate into position; read their final centers, not a tween.
        await io.page.waitForFunction(() => [...document.querySelectorAll('[data-relic]')]
          .every(n => getComputedStyle(n).transform === 'none'))
        await drag(move.from, move.to)
        await order(next.relics.map(r => r.id))
        break
      case 'hammer':
        for (const id of move.ids) await select(id)
        assert.equal(await listed(), next.last.total)
        await use('[data-hammer]')
        await at('[data-appraisal][data-phase="' + next.phase + '"][data-score="' + next.score + '"]:not([data-beat])').waitFor({timeout: 20000})
        break
      case 'box':
        assert(move.open)
        await push('再押血契暗匣')
        await phase('shop')
        break
      case 'buy': {
        const offer = at('[data-offer="' + move.id + '"]')
        await use(offer)
        await offer.waitFor({state:'detached'})
        break
      }
      case 'next':
        await push('下一更')
        await phase('play')
        break
      default: throw Error('No legacy gesture for ' + move.type)
    }
    assert.equal((await book()).revision, prior + 1)
    actions.push(move)
    table = next
  }
  step('old-night', {n, seed: s0, phase: table.phase, watch: table.watch, best: table.best,
    hammers: actions.filter(a => a.type === 'hammer').length, count: actions.length, trace: hash(JSON.stringify(actions))})
  if (n === 4) return table
  assert.equal((await book()).wins, n)
  await push(/夜渡三约/)
  await use('[data-avg=skip]')
  await use(at('[data-market-choice]').first())
  await use('[data-market-return]')
  await push('回到渡口')
  await phase('hall')
}

function history(book) {
  const {owner, version, nights, wins, best, marks, paid, choices, collected} = book
  return {owner: hash(JSON.stringify(owner)), version, nights, wins, best, marks, paid, choices, collected}
}
async function wallet(io) {
  const {schemaVersion, spiritStones, ownedCurios} = await io.main()
  return {schemaVersion, spiritStones, ownedCurios}
}

await run(rehearsal ? 'legacy-only' : 'migration', ['desktop'], async io => {
  io.report.baseline = await fingerprint(previous)
  // This is an archive compatibility test, not a service-worker update test.
  // Force fresh network responses without clearing or planting browser storage.
  const cdp = await io.page.context().newCDPSession(io.page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setBypassServiceWorker', {bypass:true})
  await cdp.send('Network.setCacheDisabled', {cacheDisabled:true})
  await io.bootMarket(seed)
  const {page, at, phase, push, enter, market, hub, step, book, raw, record, use, booth} = io
  await enter()
  await push('跳过演练')
  await phase('hall')
  for (let n = 1; n <= 3; n++) await oldNight(io, n)
  const oldTable = await oldNight(io, 4)
  const oldSeats = oldTable.relics.map(r => r.id)
  const oldMoves = hash(JSON.stringify((await book()).night.moves))
  const before = history(await book())
  const oldBytes = hash(await raw(marketKey))
  const purses = await wallet(io)
  assert.deepEqual(before.choices, {1:'sign', 2:'say', 3:'coin'})
  assert.deepEqual([before.wins, before.nights, before.best, before.paid[9].wins, before.paid[9].box], [3,4,139200,3,true])
  assert.deepEqual(purses, {schemaVersion:21, spiritStones:838, ownedCurios:['merchant_weights']})
  await record('legacy-v18a')
  step('old-book', {before, oldBytes, purses, oldSeats, oldMoves})
  if (rehearsal) return

  const origin = new URL(page.url()).origin
  await page.goto('about:blank')
  await io.switchVersion()
  await page.goto(origin)
  await hub()
  await market()
  await enter()
  if (await at('[data-tutorial]').count()) await push('跳过演练')
  await at('[data-appraisal][data-watch="2"]:not([data-tutorial]) [data-good][data-rank]').first().waitFor()
  assert.equal(await at('[data-good][data-rank]').count(), 8)
  const notice = await at('[role=alert]:visible').innerText()
  assert.match(notice, /旧夜续局/)
  await push('知道了')
  assert.equal(await at('[role=alert]:visible').count(), 0)
  assert.equal(hash(await raw(marketKey)), oldBytes)
  assert.deepEqual(await wallet(io), purses)
  const newSeats = await io.seats()
  assert.equal(newSeats.length, oldSeats.length)
  assert.equal(new Set(newSeats).size, oldSeats.length)
  await record('legacy-resumed')
  const afterRead = hash(await raw(marketKey))
  const beforeRevision = (await book()).revision
  const other = at('[data-sort][aria-pressed=false]')
  await use(other.first())
  await page.waitForFunction(([key, rev]) => JSON.parse(localStorage.getItem(key)).revision === rev + 1, [marketKey, beforeRevision])
  const saved = await book()
  assert.deepEqual(history(saved), before)
  assert.equal(saved.night.edition, 'spirit')
  const priorMoves = hash(JSON.stringify(saved.night.prior.moves))
  assert.equal(priorMoves, oldMoves)
  assert.equal(await booth.getAttribute('data-watch'), '2')
  assert.deepEqual(await wallet(io), purses)
  const newBytes = hash(await raw(marketKey))
  await page.reload()
  await hub()
  await market()
  await enter()
  await at('[data-appraisal][data-watch="2"]:not([data-tutorial]) [data-good][data-rank]').first().waitFor()
  assert.equal(hash(await raw(marketKey)), newBytes)
  assert.deepEqual(await wallet(io), purses)
  assert.deepEqual(await io.seats(), newSeats)
  step('cross-version', {notice, newSeats, priorMoves, oldBytes, afterRead, newBytes, afterReload:hash(await raw(marketKey)), edition:saved.night.edition,
    beforeRevision, revision:saved.revision, after:history(saved), watch:2, cards:8, purses:await wallet(io)})
}, previous)
