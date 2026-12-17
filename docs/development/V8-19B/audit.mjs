// Node 24. The audit is read-only: redirect stdout outside this checkout to compare.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { advanceDefense, authenticatedDefense, createDefense, issue, specFor, stepDefense, TICKS } from '../../../src/engine/caveDao/defense.ts'
import { VALLEYS } from '../../../src/data/caveDao/valleys.ts'
import { PaintCadence, powerProfile, setPowerMode } from '../../../src/utils/powerProfile.ts'
import { commander, styles } from './plays.mjs'

const seeds = 80
const rate = n => Math.round(n * 100) / 100
const check = (ok, message) => { if (!ok) throw Error(message) }
const inBounds = p => p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 750
const controls = ['idle', 'blind', 'noTower']
const earned = stage => Object.fromEntries(['sword', 'seal', 'rune', 'cannon'].slice(0, stage - 1).map(k => [k, 3]))
const initial = (stage, seed) => ({ stage, seed, talents: earned(stage), blueprints: 0, cores: 0 })
const mechanics = {}
const branches = new Set(), links = new Set()

// Test the actual live coordinates and magnitudes, rather than relying on
// JSON.stringify (which would quietly replace NaN and Infinity with null).
function verify(g, observed) {
  check(g.tick <= 360 * TICKS && g.hearts >= 0 && g.hearts <= 20 && g.qi >= 0 && Number.isSafeInteger(g.qi)
    && g.wave <= g.map.waves.length && g.cloneCd >= 0 && g.meteorCd >= 0, '心火、灵气、波次或时限失常')
  for (const e of g.enemies) {
    check(inBounds(e) && e.progress >= 0 && e.progress < 1 && e.distance >= 0
      && e.hp > 0 && e.hp <= e.maxHp && g.map.paths[e.path], '山道妖兽越界')
    if (e.blockedBy !== null && g.allies.some(a => a.id === e.blockedBy && a.kind === 'guard')) observed.guardContact = true
  }
  for (const a of g.allies) {
    check(inBounds(a) && inBounds(a.home) && a.hp >= 0 && a.hp <= a.maxHp && a.shield >= 0
      && a.respawn >= 0 && a.life >= 0 && a.attack >= 0, '阵主或剑傀越界')
  }
  for (const t of g.towers) check(inBounds(t) && inBounds(t.rally) && g.map.pads[t.pad]
    && t.level >= 1 && t.level <= 4 && t.attack >= 0 && t.sealed >= 0, '阵基或集结越界')
  for (const f of g.fires) check(inBounds(f) && f.life > 0 && f.damage >= 0, '火海越界')
  for (const m of g.impacts) check(inBounds(m) && m.power > 0 && m.at >= g.tick, '陨星越界')
  for (let i = g.effects.length - 1; i >= 0; i--) {
    const f = g.effects[i]
    if (f.id <= observed.effect) break
    check(inBounds(f.from) && inBounds(f.to) && Number.isFinite(f.value), '演出越界')
  }
  observed.effect = g.serial
  observed.peak = Math.max(observed.peak, g.enemies.length)
}

// Controls have identical seed, unlock budget and starting purse. No issue()
// for idle; blind buys affordable random towers once; noTower still moves the
// hero and uses *both* active spells. A defeat is a recorded result, not a skip.
function sweep(stage, style, early, challenge) {
  const control = controls.includes(style) || !!challenge
  let wins = 0, three = 0, full = 0, seconds = 0, peak = 0, hearts = 0, calls = 0, extra = 0
  let min = Infinity, max = 0, opening, firstThree
  for (let seed = 1; seed <= seeds; seed++) {
    const opts = challenge === 'veteran'
      ? { stage, seed, cores: 3, blueprints: 3, talents: { ...earned(5), camp: 3 } }
      : initial(stage, seed)
    const g = createDefense(opts)
    const tape = []
    const decide = commander(g, style, early, tape, challenge === 'noBranch')
    const seen = { effect: 0, guardContact: false, peak: 0 }
    try {
      while (g.status === 'playing') {
        decide()
        stepDefense(g)
        verify(g, seen)
      }
      check(Object.values(g.stats).every(Number.isFinite), '终局统计失常')
      if (style === 'blind') check(g.towers.length > 0 && g.towers.every(t => t.level === 1)
        && tape.every(e => e.command.type === 'build' && e.tick < 18 * TICKS), '盲摆对照失效')
      if (style === 'idle') check(!tape.length, '静观对照失效')
      if (style === 'noTower') check(!g.towers.length && g.stats.clones && g.stats.meteors && g.stats.heroMoves, '无塔救火对照失效')
      if (challenge === 'noBranch') check(!g.stats.branches && g.towers.some(t => t.level === 3), '三阶对照失效')
      if (control) check(g.status === 'lost', '对照组竟然通关')
      else check(early ? g.stats.early > 0 : !g.stats.early, '提前召波分组失效')
      if (g.status === 'won') {
        wins++
        min = Math.min(min, g.tick / TICKS)
        max = Math.max(max, g.tick / TICKS)
        seconds += g.tick / TICKS
        hearts += g.hearts
        calls += g.stats.early
        extra += g.stats.bonus
        if (g.hearts === 20) full++
        if (g.stars === 3) {
          three++
          const has = (kind, branch) => g.towers.some(t => t.kind === kind && t.branch === branch)
          const signature = style === 0 ? has('cannon', 0) && has('camp', 0)
            : style === 1 ? has('sword', 1) && has('rune', 0) : has('sword', 0) && has('cannon', 1)
          check(signature, '三星未建成对应终塔')
          if (!opening) {
            opening = tape.filter(e => e.command.type === 'build').slice(0, 4).map(e => [e.command.pad, e.command.kind])
            firstThree = seed
          }
          for (const t of g.towers) if (t.branch !== null) branches.add(specFor(t).name)
          for (const link of g.links) links.add(link.kind)
          for (const [key, count] of Object.entries(g.stats)) mechanics[key] = (mechanics[key] ?? 0) + count
          mechanics.guardContactGames = (mechanics.guardContactGames ?? 0) + Number(seen.guardContact)
        }
      }
      peak = Math.max(peak, seen.peak)
    } catch (err) {
      throw Error(JSON.stringify({ stage, style, seed, early, challenge, tick: g.tick, wave: g.wave, towers: g.towers }), { cause: err })
    }
  }
  const row = { stage, plan: styles[style] ?? style, early, challenge, games: seeds, wins, three, full, peak }
  if (!control && !early) {
    assert.ok(three > 0, JSON.stringify(row))
    assert.ok(min >= 180 && max <= 240, '守关节奏失常：' + JSON.stringify(row))
  }
  return wins ? { ...row, opening, firstThree, avgHearts: rate(hearts / wins), avgCalls: rate(calls / wins),
    avgBonus: rate(extra / wins), seconds: [min, rate(seconds / wins), max] } : row
}

// Freeze inputs once using the ordinary decision maker. Play the *same* input
// tape, not newly selected decisions, under every device mode and clock speed.
function recordCampaign() {
  return VALLEYS.map(v => {
    const options = initial(v.id, 1919)
    const g = createDefense(options)
    const tape = []
    const decide = commander(g, 2, true, tape)
    while (g.status === 'playing') {
      check(g.tick < TICKS * 360, '录制超时')
      decide()
      stepDefense(g)
    }
    assert.equal(g.stars, 3)
    assert.equal(authenticatedDefense(g), true)
    return { options, tape, expected: JSON.stringify(g) }
  })
}

function fingerprint(mode, speed, campaign) {
  setPowerMode(mode)
  const hash = createHash('sha256')
  const stages = []
  let paints = 0, ticks = 0, commands = 0
  for (const { options, tape, expected } of campaign) {
    const clock = { us: 0 }
    const cadence = new PaintCadence()
    const g = createDefense(options)
    let frame = 0, last = 0, input = 0
    const observed = { effect: 0, guardContact: false, peak: 0 }
    const beforeStep = () => {
      verify(g, observed)
      if (!(g.tick % TICKS)) hash.update(JSON.stringify(g) + '\n')
      while (tape[input]?.tick === g.tick) {
        assert.ok(issue(g, tape[input++].command))
        commands++
      }
    }
    // The host receives a 60 Hz signal with periodic long frames. PaintCadence
    // samples it with the real preference, not six labels over one step loop.
    while (g.status === 'playing') {
      frame++
      check(frame < 60 * 360, '时钟未到终局')
      const now = Math.round((frame + Math.floor(frame / 61) * 2) * 1_000_000 / 60)
      if (!cadence.due(now / 1000)) continue
      advanceDefense(g, clock, now - last, speed, beforeStep)
      last = now
      paints++
    }
    verify(g, observed)
    assert.equal(input, tape.length)
    const terminal = JSON.stringify(g)
    assert.ok(terminal === expected, '终局与逐步对照不一致：' + [mode, speed, g.stage].join('/'))
    hash.update(terminal + '\n')
    stages.push([g.cleared, g.stars, g.hearts])
    ticks += g.tick
  }
  return { mode, speed, fps: powerProfile().fps, paints, ticks, commands, stages, sha256: hash.digest('hex') }
}

const results = []
for (const { id } of VALLEYS) {
  for (const s of controls) results.push(sweep(id, s, false))
  for (const s of ['blind', 'noTower']) results.push(sweep(id, s, false, 'veteran'))
  for (const style of styles.keys()) {
    if (id === 4) results.push(sweep(id, style, false, 'noBranch'))
    const normal = sweep(id, style, false)
    const early = sweep(id, style, true)
    if (early.wins) assert.ok(early.seconds[1] < normal.seconds[1])
    results.push(normal, early)
  }
}
for (const k of ['guardContactGames', 'airKills', 'armorHits', 'warps', 'heroMoves', 'slashes', 'clones',
  'cloneBlocks', 'meteors', 'early', 'bonus', 'rallies', 'links', 'seals', 'summons', 'chains', 'hexes', 'burns']) {
  assert.ok(mechanics[k] > 0, k + ' 未见真实触发')
}
assert.equal(branches.size, 8)
assert.equal(links.size, 4)
const campaign = recordCampaign()
const matrix = ['rich', 'eco', 'still'].flatMap(mode => [1, 2].map(speed => fingerprint(mode, speed, campaign)))
assert.equal(new Set(matrix.map(r => r.sha256)).size, 1)
assert.ok(matrix[0].paints > matrix[2].paints && matrix[0].paints > matrix[1].paints)
console.log(JSON.stringify({
  seeds: [1, seeds], games: results.length * seeds,
  controlGames: results.filter(r => controls.includes(r.plan) || r.challenge).length * seeds,
  activeGames: results.filter(r => !controls.includes(r.plan) && !r.challenge).length * seeds,
  branches: [...branches], links: [...links], mechanics, matrix, results,
}, null, 2))
