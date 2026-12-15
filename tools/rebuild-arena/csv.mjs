import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Only the Node audit reads the frozen sheets. Preserve blanks and the original
// precision: the individual checks decide which columns are numeric.
export function readCsv(filename) {
  assert(/^(?:\.\.\/\.\.\/checks\/)?[a-z\d-]+\.csv$/.test(filename), filename)
  const base = new URL('../../docs/specs/current-design/model/results/', import.meta.url)
  const text = readFileSync(new URL(filename, base), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const records = []
  let columns
  let row = []
  const cell = /(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/y
  while (cell.lastIndex < text.length) {
    const match = cell.exec(text)
    assert(match, filename + ': 非法引号，记录 ' + (records.length + 1))
    row.push(match[1] === undefined ? match[2] : match[1].replaceAll('""', '"'))
    if (match[3] === ',' && cell.lastIndex < text.length) continue
    if (match[3] === ',') row.push('')
    if (!columns) {
      columns = row
      assert(columns.every(Boolean) && new Set(columns).size === columns.length, filename + ': 表头')
    } else {
      assert.equal(row.length, columns.length, filename + ': 列数，记录 ' + (records.length + 1))
      records.push(Object.fromEntries(columns.map((name, i) => [name, row[i]])))
    }
    row = []
  }
  assert(columns && records.length, filename + ': 空表')
  return records
}
