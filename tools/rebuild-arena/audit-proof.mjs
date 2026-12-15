import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readCsv } from './csv.mjs'

// Independently read U3 and audit.py's published century table. Neither is a
// dependency of the game. The "极限" row is a bound, not a one-life sequence.
function checkFruit(c) {
  const spec = readFileSync(new URL('../../docs/specs/current-design/20-content.md', import.meta.url), 'utf8')
  const expected = spec.split('**可署名的实证目录。**')[1].split('[人生试验]')[0]
    .split(/\r?\n/).filter(row => /^\|(?:[剑丹阵宗商星脉]|共通)\|/.test(row))
    .flatMap(row => {
      const [, path, uses] = row.split('|')
      assert.equal(uses.split('、').length, 5, path)
      return uses.split('、').map(use => [path, use])
    })
  assert.equal(expected.length, 40)
  assert.deepEqual(c.PROOF_CATALOGUE.map(p => [p.path, p.use]), expected)
  const names = expected.map(([, use]) => use)
  const domains = [...new Set(readCsv('tower.csv').map(row => row.域))]
  const places = [
    ...domains.map(d => '塔域:' + d), ...names.map(p => '作品:' + p),
    ...[...'雍冀幽梁中青荆扬越'].map(p => '生计:' + p), ...names.map(p => '师承:' + p),
  ]
  assert.deepEqual(c.FRUIT_FIRSTS, places)
  const ceiling = c.proofCeiling()
  assert.deepEqual(ceiling, { rank: 78, proof: 240, first: 309, depth: 10, challenge: 27, total: 664 })
  const proofs = ['新证', '反证'].flatMap(kind =>
    names.map(use => ({ event: 'event:' + kind + ':' + use, kind, use })))
  const cases = readCsv('century.csv')
  assert.equal(cases.length, 300)
  const totals = {}
  for (const name of ['照旧', '逐项', '极限']) {
    const rows = cases.filter(row => row.案 === name)
    assert.equal(rows.length, 100, name)
    let previous = 0
    for (const [i, row] of rows.entries()) {
      const n = i + 1
      const span = name === '极限' ? 100 : n
      const history = name === '照旧'
        ? { highestRank: 5, proofs: proofs.slice(0, 2), firsts: places.slice(0, 1), depth: 4, challenge: 0 }
        : {
            highestRank: Math.min(11, 4 + span), proofs: proofs.slice(0, span), firsts: places.slice(0, 2 * span),
            depth: [2, 4, 7][span - 1] ?? 10, challenge: Math.min(9, span),
          }
      const { total } = c.contentFruitTally(history)
      assert.deepEqual([n, total - previous, total], [+row.世, +row.新增, +row.累计], name + ':' + n)
      previous = total
    }
    totals[name] = previous
  }
  return { uses: names.length, firsts: places.length, ceiling, centuryRows: cases.length, totals }
}

// Digests taken from the signed base's RTS_MAPS, followed by the four loadout
// tables below. Normalize only fractional numbers for cross-platform atan2;
// the public-entry tests also compare unrounded structures in the same VM.
function digest(value) {
  const json = JSON.stringify(value, (_, v) =>
    typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(8) : v)
  return createHash('sha256').update(json).digest('hex')
}

function checkMaps(c) {
  const sheets = readCsv('../../checks/current.csv')
  const rowsFor = sheet => sheets.filter(row => row.导出表 === sheet)
  const byId = row => row.标识或表内序号
  const { doctrines, commanders, signatures, souls } = c.SECT_RULES
  for (const [sheet, table, count] of [
    ['RTS_DOCTRINES', doctrines, 5], ['RTS_COMMANDERS', commanders, 5],
    ['RTS_SIGNATURE_RELICS', signatures, 29], ['RTS_LEGENDARY_SOULS', souls, 16],
  ]) {
    const rows = rowsFor(sheet)
    assert.equal(rows.length, count, sheet)
    assert.deepEqual(Object.keys(table), rows.map(byId), sheet)
    for (const row of rows) {
      const item = table[byId(row)]
      if (table === commanders) assert.deepEqual([item.minor, item.major], [row.名称, row.分组或说明], byId(row))
      else assert.equal(item.name, row.名称, byId(row))
    }
  }
  assert.equal(digest([doctrines, commanders, signatures, souls]),
    '9f3efefd30e3fa920ff1cf2ee92b7f6e787c728b7d52f51764529fa489892206', '军法、将令、器魂')

  const groups = { 常图: 'REGULAR_RTS_MAPS', 敌门: 'RIVAL_RTS_MAPS', 演武: 'DRILL_RTS_MAPS' }
  const lengths = Object.values(groups).map(key => rowsFor(key).length)
  assert.deepEqual(lengths, [16, 21, 5])
  const expected = Object.values(groups).flatMap(rowsFor)
  assert.deepEqual(c.SECT_MAPS.map(m => m.mapId), expected.map(byId))
  const stats = { nodes: 0, edges: 0, bridges: 0, portals: 0, tides: 0, surges: 0, nests: 0, zones: 0 }
  for (const row of expected) {
    const id = byId(row)
    const { name, station, config } = c.sectMap(id)
    const { nodes, edges, duration, terrain, portals, mutators, waypoints } = config
    assert.deepEqual([groups[station.group], name, config.defaultAi, nodes.length, edges.length, duration],
      [row.导出表, row.名称, row.分组或说明, ...row.旧版配置或结构提示.match(/\d+/g).map(Number)], id)
    const keys = new Set([...nodes.map(node => node.id), ...Object.keys(waypoints)])
    assert.equal(keys.size, nodes.length + Object.keys(waypoints).length, id)
    const linked = new Set(['home'])
    for (const point of linked) {
      for (const [a, b] of edges) {
        if (a === point) linked.add(b)
        if (b === point) linked.add(a)
      }
    }
    assert.deepEqual(linked, keys, id + ': 连通与端点')
    for (const [from, to] of portals ?? []) assert(keys.has(from) && keys.has(to), id + ': 传送')
    for (const { waypointId } of mutators.tideBridges ?? []) assert(Object.hasOwn(waypoints, waypointId), id)
    stats.nodes += nodes.length
    stats.edges += edges.length
    stats.bridges += terrain.bridges.length
    stats.portals += portals?.length ?? 0
    stats.tides += mutators.tideBridges?.length ?? 0
    stats.surges += mutators.spiritSurges?.length ?? 0
    stats.nests += mutators.demonNests?.length ?? 0
    stats.zones += mutators.zones?.length ?? 0
  }
  const sha256 = digest(Object.fromEntries(c.SECT_MAPS.map(m => [m.mapId, m.config])))
  assert.equal(sha256, '818989773d7054b0709dde9268e233dee0e2f904688ae7bb65f44d213e2d0561', '宗战全图与天象')
  return { regular: lengths[0], rival: lengths[1], drill: lengths[2], ...stats, sha256 }
}

export function auditProof(content) {
  return { fruit: checkFruit(content), maps: checkMaps(content) }
}
