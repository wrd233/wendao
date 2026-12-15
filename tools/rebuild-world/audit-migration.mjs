import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const text = bytes => new TextDecoder('utf-8', { fatal: true }).decode(bytes)
const encode = obj => new TextEncoder().encode(JSON.stringify(obj))

// Both signed tables have one record per line. Support quoted descriptions,
// doubled quotes and empty fields; reject stray delimiters and broken rows.
function csv(bytes, header) {
  const lines = text(bytes).trimEnd().split(/\r?\n/)
  function row(line) {
    const cells = []
    let quoted = false, value = ''
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (c === '"' && quoted && line[i + 1] === '"') { value += c; i++; continue }
      if (c === '"') quoted = !quoted
      else if (c === ',' && !quoted) { cells.push(value); value = '' }
      else value += c
    }
    assert(!quoted, 'CSV 引号未闭合')
    cells.push(value)
    assert.equal(cells.length, header.length, line)
    return cells
  }
  assert.deepEqual(row(lines.shift()), header)
  return lines.map(row)
}

const levels = ['dao_auto_meridian', 'dao_cave_blueprint', 'primordial_memory', 'everlasting_chart']
const choices = ['destiny_sword_fetus', 'destiny_toxic_body', 'destiny_thunder_body']
const worlds = [[5, 73, 0, 0], [11, 100, 0, 1], [11, 145, 145, 1], [3, 22, 145, 1], [6, 120, 120, 0]]

export async function auditMigration(api, root) {
  const { MIGRATION_FIELDS, MIGRATION_TIME: t, migrationFixture, previewMigration,
    createMemoryMigrationStore } = api
  const design = join(root, 'docs/specs/current-design')
  const fieldsBytes = await readFile(join(design, 'checks/fields.csv'))
  const fields = csv(fieldsBytes, ['V21持久键', '现版兵解或回凡', '现版登仙', '新案主责', '现有档迁入时执行'])
  assert.equal(fields.length, 217)
  const owners = Object.fromEntries(fields.map(([key, , , owner]) => [key, owner]))
  assert.equal(Object.keys(owners).length, 217)
  assert.deepEqual(MIGRATION_FIELDS, owners, '217 键的去向也必须一一吻合')
  const v21 = JSON.parse(text(migrationFixture('v21')))
  assert.equal(v21.schemaVersion, 21)
  assert.deepEqual(Object.keys(v21).sort(), Object.keys(owners).sort())
  const samples = await readFile(join(design, 'model/results/migration.csv'))
  const rows = csv(samples, ['购', '旧阶', '旧峰', '旧渊', '纪元', '果', '源', '凡', '渊'])
  assert.equal(rows.length, 80)
  const vectors = []
  let isolated = 0
  for (const [index, row] of rows.entries()) {
    // Construct inputs from the Cartesian product, independently of CSV output.
    const mask = Math.floor(index / 5).toString(2).padStart(4, '0')
    const flags = [...mask].map(Number)
    const [realmIndex, bestTowerWave, abyssBestWave, ascensionCount] = worlds[index % 5]
    // Do not inherit the returned immortal's peak or paid ladders in a mortal case.
    const peak = Math.max(bestTowerWave, abyssBestWave)
    const data = { ...v21, realmIndex, bestTowerWave, abyssBestWave, ascensionCount,
      towerPeakWave: peak, towerRewardWave: peak, towerTokenWave: peak,
      daoFruits: 7, immortalSource: 5, pendingDestinyChoices: choices,
      daoUpgrades: { [levels[0]]: flags[0], [levels[1]]: flags[1] },
      immortalTalents: { [levels[2]]: flags[2], [levels[3]]: flags[3] } }
    const bytes = encode(data)
    const proof = digest(bytes)
    const p = await previewMigration(bytes, t)
    const error = 'migration.csv 第 ' + (index + 2) + ' 行：' + row.join(',')
    assert.equal(p.sha256, proof, error)
    assert.deepEqual(p.originalBytes, bytes, error)
    const repeat = await previewMigration(bytes, t)
    assert.deepEqual(repeat, p, error)
    assert.equal(digest(bytes), proof, error)
    const result = p.report
    assert(result, error + ' ' + p.diagnostics.join('/'))
    const actual = ['购' + mask, realmIndex, bestTowerWave, abyssBestWave, ascensionCount,
      result.fruitAfter, result.sourceAfter, result.tower ?? '', result.abyss].map(String)
    assert.deepEqual(actual, row, error)
    assert.deepEqual(result.pendingDestinyChoices, choices, error)
    assert.equal(result.refunds.length, flags.reduce((a, b) => a + b, 0), error)
    assert.equal(result.heaven.firstGrant, 0, error)
    if (index % 5 === 4) {
      assert(!p.ok && p.diagnostics.some(d => d.includes('120')), error)
      isolated++
    } else assert(p.ok, error + ' ' + p.diagnostics.join('/'))
    vectors.push(actual)
  }
  assert.equal(isolated, 16)
  const store = createMemoryMigrationStore()
  const fixtures = {}
  try {
    for (const name of ['v20', 'v21', 'anomaly', 'broken', 'unknown', 'invalidUtf8']) {
      const bytes = name === 'unknown' ? encode({ ...v21, schemaVersion: 99 })
        : name === 'invalidUtf8' ? new Uint8Array([255, 0, 127]) : migrationFixture(name)
      const p = await previewMigration(bytes, t)
      assert.deepEqual(p.originalBytes, bytes)
      assert.equal(p.sha256, digest(bytes))
      assert.equal(p.ok, name === 'v20' || name === 'v21')
      if (!p.ok) {
        assert(p.diagnostics.length)
        await assert.rejects(() => store.restore(p))
        assert.equal(await store.read(), null)
      }
      fixtures[name] = { ok: p.ok, sha256: p.sha256, diagnostics: p.diagnostics,
        version: p.report?.version ?? null, preserved: p.report?.preserved ?? 0 }
    }
    const first = await previewMigration(migrationFixture('v21'), t)
    const legacy = await previewMigration(migrationFixture('v20'), t)
    assert.equal(legacy.report.version, 20)
    assert.equal(legacy.report.dao.privileges.natalSlot, true)
    assert.equal(first.report.preserved, 217)
    const r = first.report
    assert.deepEqual([r.fruitBefore, r.sourceBefore, r.fruitAfter, r.sourceAfter, r.tower, r.abyss],
      [7, 5, 91, 35, 22, 45])
    assert.equal(await store.read(), null, '纯预览不得创建迁移快照')
    const one = await store.restore(first)
    const retry = await store.restore(await previewMigration(first.originalBytes, t))
    assert.equal(one.pointer, retry.pointer)
    assert.deepEqual(await store.original(one.pointer), first.originalBytes)
    const two = await store.restore(legacy)
    assert.notEqual(two.branch, one.branch)
    const rollback = await store.previewRollback()
    assert.equal(rollback.target.sha256, one.sha256)
    assert.equal((await store.read()).pointer, two.pointer)
    const back = await store.rollback()
    assert.notEqual(back.branch, one.branch)
    assert.notEqual(back.branch, two.branch)
    assert.deepEqual(back.report, one.report)
    assert.deepEqual(await store.original(back.pointer), first.originalBytes)
    assert.deepEqual(await store.original(two.pointer), legacy.originalBytes)
    return {
      rows: rows.length, mismatches: 0, combinations: 16, casesPerCombination: 5, isolated,
      valid: rows.length - isolated, verifiedFields: fields.length, mappingMismatches: 0,
      tables: { samples: digest(samples), fields: digest(fieldsBytes) }, vectors,
      originals: fixtures, verifiedReplays: rows.length, unchangedCandidates: rows.length,
      refund: { fruit: [r.fruitBefore, r.fruitAfter], source: [r.sourceBefore, r.sourceAfter],
        amounts: r.refunds.map(x => x.amount) },
      returned: { tower: r.tower, abyss: r.abyss, firstGrant: r.heaven.firstGrant },
      store: { kind: 'G05 memory repository', retrySamePointer: true, distinctRollbackBranch: true,
        originalBytesVerified: 3 },
    }
  } finally { store.close() }
}
