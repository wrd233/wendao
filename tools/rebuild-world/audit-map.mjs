import assert from 'node:assert/strict'

// Independent expectations from P1–P2, C1, U3 and M3. No hidden state or UI hooks.
export function auditMap(w) {
  const { WORLD_PLACES: sites, WORLD_ROADS: roads, PROVINCES: grid, planJourney: plan } = w
  assert.equal(grid.map(p => p.id).join(''), '雍冀幽梁中青荆扬越')
  assert.deepEqual(grid.map(p => p.row * 3 + p.col), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(sites.length, 55)
  assert.equal(new Set(sites.map(p => p.id)).size, 55)
  assert.deepEqual(grid.map(p => sites.filter(s => s.province === p.id).length), [6, 6, 6, 6, 7, 6, 6, 6, 6])
  assert.deepEqual(['vein', 'school', 'enemy'].map(key => new Set(sites.flatMap(s => s[key] ?? [])).size), [16, 8, 7])
  assert.equal(roads.length, 69)
  const time = (from, to, startMs = 0, speed = 1) => plan({ from, to, startMs, speed }).durationMs
  let pairs = 0
  for (const a of sites) for (const b of sites) {
    const trip = plan({ from: a.id, to: b.id, startMs: 0 })
    let current = a.id, cursor = 0
    for (const leg of trip.legs) {
      assert.equal(leg.from, current)
      assert.equal(leg.startMs, cursor)
      assert.ok(roads.some(r => (r.from === leg.from && r.to === leg.to) || (r.from === leg.to && r.to === leg.from)))
      assert.ok(leg.arrivalMs > cursor)
      current = leg.to
      cursor = leg.arrivalMs
    }
    assert.equal(current, b.id)
    assert.equal(cursor, trip.durationMs)
    pairs++
  }
  assert.equal(time('仙山', '荒泉'), 45_000)
  assert.equal(time('仙山', '芦津'), 90_000)
  assert.equal(time('芦津', '北岸'), 90_000)
  const speedMs = [0, 2, 5, 8, 10].map(r => time('芦津', '梁关', 0, w.worldSpeed(r)))
  assert.deepEqual(speedMs, [600_000, 300_000, 150_000, 75_000, 50_000])
  const seasonalMs = [0, 10_800_000, 21_600_000, 32_400_000]
    .map(t => [time('芦津', '雍关', t), time('芦津', '越关', t)])
  assert.deepEqual(seasonalMs, [[300000, 1200000], [1200000, 1200000], [1200000, 300000], [1200000, 1200000]])
  const ferry = plan({ from: '芦津', to: '断潮渡', startMs: 100_000 }).legs[0]
  assert.deepEqual([ferry.kind, ferry.waitMs, ferry.edgeMs, ferry.arrivalMs], ['water', 800000, 600000, 1500000])
  assert.equal(time('幽冥渡', '寒烟渡', 900_000), 1_500_000)
  const trip = w.startJourney({ at: '芦津', nowMs: 100_000 }, { to: '断潮渡' })
  assert.throws(() => w.startJourney(trip, { to: '仙山' }))
  assert.throws(() => w.interruptJourney(trip, ['断潮渡']))
  assert.equal(w.advanceJourney(trip, 900_000).at, null)
  assert.equal(w.advanceJourney(trip, 1_500_000).at, '断潮渡')
  const gate = { ends: ['芦津', '幽冥渡'], known: true, connected: true, open: true,
    sameRealm: true, allowed: [true, true], payAt: '芦津' }
  const going = w.startJourney({ at: '仙山', nowMs: 0, stores: { 芦津: 1 } }, { to: '幽冥渡', gates: [gate] })
  assert.equal(going.trip.arrivalMs, 100_000)
  const part = w.advanceJourney(going, 90_000)
  assert.equal(part.stores.芦津, 0)
  assert.deepEqual(w.advanceJourney(part, 100_000), w.advanceJourney(going, 100_000))
  assert.equal(w.interruptJourney(part, gate.ends).at, '芦津')
  const input = { sender: '甲', recipient: '乙', eventId: '退潮', sentMs: 0, text: '水退',
    from: '仙山', to: '梁关', channel: 'public', witness: true }
  const once = w.sendMessage([], input)
  assert.equal(once[0].arrivalMs, 720_000)
  assert.equal(w.receivedMessages(once, '乙', 719_999).length, 0)
  assert.equal(w.receivedMessages(once, '乙', 720_000)[0].mark, '闻')
  assert.equal(w.sendMessage(once, input).length, 1)
  const revised = w.sendMessage(once, { ...input, sentMs: 730_000, eventId: '复测', refutes: '退潮', text: '水未退' })
  assert.deepEqual(w.receivedMessages(revised, '乙', 1_450_000).map(l => l.text), ['水退', '水未退'])
  const before = w.initialPopulation([
    { place: '北岸', households: 30, housing: 101, ages: [{ age: 40, count: 100 }, { age: 74, count: 1 }] },
    { place: '梁州镇', households: 8, housing: 40, ages: [{ age: 30, count: 20 }] },
  ])
  const month = { local: { 北岸: { supply: 'short' }, 梁州镇: { supply: 'surplus' } } }
  const after = w.advancePopulation(before, 24, month)
  assert.deepEqual(after.towns.map(w.populationCount), [90, 30])
  assert.equal(after.towns[0].deaths, 1)
  assert.deepEqual(w.advancePopulation(w.advancePopulation(before, 23, month), 24, month), after)
  return { provinces: grid.length, places: sites.length, roads: roads.length, reachableOrderedPairsIncludingSelf: pairs,
    speedMs, seasonalMs, ferry: { waitMs: ferry.waitMs, arrivalMs: ferry.arrivalMs },
    gateDebit: 1, postMs: once[0].arrivalMs, originalAndRebuttal: revised.length,
    month24: { deaths: after.towns[0].deaths, moved: after.towns[0].departed, residents: after.towns.map(w.populationCount) } }
}
