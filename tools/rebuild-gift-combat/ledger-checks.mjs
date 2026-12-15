// Node-only reference reader. The page does not import this module, the CSV,
// or a fixture. Check the raw G05 publication, not a second UI projection.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export const giftDb = 'wendao.rebuild.g05:world:g08-houchao-v2'
export const combatDb = 'wendao.rebuild.g05:world:g09-frost-archive-v2'
const csv = new URL('../../docs/specs/current-design/model/results/frost-events.csv', import.meta.url)
const rows = (await readFile(csv, 'utf8')).trim().split(/\r?\n/).slice(1).map(line => line.split(','))
function expected(name) {
  return rows.filter(row => row[0] === name).map(row => {
    assert.equal(row.length, 10)
    return row.map((value, column) => [0, 2, 3].includes(column) ? value : value === '' ? null : Number(value))
  })
}
const golden = { 照水: expected('原局'), 迟归: expected('单改迟归') }
assert.equal(golden.照水.length, 24)
assert.equal(golden.迟归.length, 18)

export function verifyHit(style, step, hit) {
  const row = golden[style][step - 1]
  assert.deepEqual(hit, [row[1], row[4], row[5], row[6]], style + ' 第 ' + step + ' 击')
}

function verifyReport(report, style) {
  assert.equal(report.style, style)
  assert.equal(report.outcome, style === '照水' ? '败' : '胜')
  assert.equal(report.options.style, style)
  assert.equal(report.options.attack, 480)
  assert.equal(report.options.body, 480)
  const reference = golden[style]
  assert.equal(report.events.length, reference.length)
  for (const [index, hit] of report.events.entries()) {
    const recorded = [
      report.style === '照水' ? '原局' : '单改迟归', hit.tick / 120, hit.move, hit.contact,
      ...[hit.amount, hit.foeHp, hit.selfHp, hit.ward, hit.poise].map(Number),
      hit.weakUntil === null ? null : Number(hit.weakUntil),
    ]
    assert.deepEqual(recorded, reference[index], style + ' 交手录第 ' + (index + 1) + ' 行')
  }
  const last = reference.at(-1)
  assert.deepEqual([report.tick / 120, Number(report.foeHp), Number(report.selfHp)], [last[1], last[5], last[6]])
}

export function verifyArchive(saved, style, step, trialWon) {
  const { reports } = saved.domain
  assert.deepEqual([saved.domain.style, saved.domain.step], [style, step])
  verifyReport(reports.original, '照水')
  assert.equal(reports.original.source, null)
  if (trialWon) {
    verifyReport(reports.late, '迟归')
    assert.deepEqual(reports.late.options, { ...reports.original.options, style: '迟归' })
    assert.ok(saved.firstWin)
    assert.equal(reports.late.source, saved.firstWin)
  } else {
    assert.equal(reports.late, null)
    assert.equal(saved.firstWin, null)
  }
  assert.deepEqual(saved.assets, [])
  assert.deepEqual(saved.claims, {})
  assert.deepEqual(saved.kinds, saved.receipts === 0 ? [] : ['checkpoint'])
  assert.equal(saved.changes, 0)
  assert.deepEqual(saved.failures, [])
  assert.equal(saved.irreversible, null)
  assert.equal(saved.sources['item:g09-frost-bookmark'], saved.version)
}

export function verifyAssets(ui, stored) {
  const { assets, claims, domain } = stored
  const swords = assets.filter(a => a.subject.startsWith('item:'))
  assert.equal(swords.length, 1)
  const [sword] = swords
  assert.equal(sword.subject, 'item:houchao-001')
  assert.equal(sword.title.owner, 'person:' + ui.owner)
  assert.equal(sword.holder, 'person:' + ui.holder)
  assert.deepEqual(sword.quantity, { unit: 'piece', value: '1' })
  const loan = ui.holder !== ui.owner
  assert.equal(sword.state, loan ? 'loan' : 'stock')
  assert.deepEqual(sword.users, ['person:' + ui.holder])
  assert.deepEqual(sword.disposers, loan ? [] : ['person:' + ui.owner])
  assert.equal(domain.settlement?.choice ?? 'none', ui.choice)
  assert.equal(domain.settlement?.stones ?? 900, Number(ui.stones))
  assert.equal(Object.keys(claims).length, ui.choice === 'none' ? 0 : 1)

  // Exact units: the same 900 is split or transferred wholesale. Only the
  // one-time allowance creates stones; it is not payment for the sword.
  const expected = {
    'batch:g08-purse': ui.choice === 'carry' ? ['person:药庐', 900] : ['person:沈砚', ui.choice === 'gift' ? 300 : 900],
  }
  if (ui.choice === 'gift') expected['batch:g08-house'] = ['person:药庐', 600]
  if (ui.choice !== 'none') expected['batch:g08-allowance'] = ['person:沈砚', 75]
  const batches = assets.filter(a => a.subject.startsWith('batch:'))
  assert.equal(assets.length, 1 + Object.keys(expected).length)
  const balances = {}
  let mine = 0n, total = 0n
  for (const batch of batches) {
    const { subject, title, holder, quantity } = batch
    assert.ok(Object.hasOwn(expected, subject), '未申明的批次：' + subject)
    const [owner, amount] = expected[subject]
    assert.equal(title.owner, owner)
    assert.equal(holder, owner)
    assert.deepEqual(quantity, { unit: 'micro', value: String(amount * 1_000_000) })
    total += BigInt(quantity.value)
    if (owner === 'person:沈砚') mine += BigInt(quantity.value)
    balances[subject] = [title.owner, quantity.value]
  }
  assert.equal(mine, BigInt(ui.stones) * 1_000_000n)
  assert.equal(total, ui.choice === 'none' ? 900_000_000n : 975_000_000n)
  return { origin: sword.origin, users: sword.users, disposers: sword.disposers, balances }
}

// The verifier owns no G05 session. The unnamed data being observed here
// belongs to an empty, ephemeral Chromium context created by verify.mjs.
export async function publication(page, dbName) {
  return page.evaluate(async name => {
    const request = r => new Promise((ok, fail) => {
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
    if (!(await indexedDB.databases()).some(db => db.name === name)) throw Error('G05 尚未建档：' + name)
    const db = await request(indexedDB.open(name))
    try {
      const tx = db.transaction(['meta', 'records', 'debits', 'indexes'], 'readonly')
      const head = await request(tx.objectStore('meta').get('head'))
      const [records, debits, indexes] = await Promise.all(['records', 'debits', 'indexes']
        .map(store => request(tx.objectStore(store).get(head.pointer))))
      const firstWin = records.receipts.find(({ command, result }) => result.status === 'accepted' &&
        command.input.action === '迟归' && command.input.quantity?.value === '18')
      return {
        pointer: head.pointer, branch: head.branch, version: records.version.value,
        receipts: records.receipts.length, changes: indexes.changes.length, checksum: head.checksum,
        previous: indexes.previous, irreversible: indexes.irreversible, operations: indexes.operations,
        assets: debits.assets, claims: debits.claims, domain: debits.domain, sources: debits.sources,
        failures: records.receipts.filter(entry => entry.result.status === 'rejected').map(r => r.result.reason),
        kinds: [...new Set(records.receipts.flatMap(entry => entry.result.facts.map(fact => fact.kind)))],
        firstWin: firstWin?.command.operation ?? null,
      }
    } finally { db.close() }
  }, dbName)
}
