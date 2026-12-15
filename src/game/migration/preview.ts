import { hash } from '../../rebuild/storage'
import { readBoundary, demand, inspectNumbers } from './reader'
import { accountFor } from './accounts'
import { indexFields } from './fields'
import { readEstate } from './estate'

const encoder = new TextEncoder()
export const boundaryKey = (digest:string, time:number) =>
  hash(encoder.encode(['V21→G16/1',digest,String(time)].join(':')))

function convert(edge: ReturnType<typeof readBoundary>, sha256:string) {
  const { raw, state, version, boundary } = edge
  const indexed = indexFields(raw,state)
  const balances = accountFor(state,sha256,raw)
  const estate = readEstate(edge,balances.towerRights.banked.herbs)
  for (const item of balances.unresolved) estate.conflicts.push(item.tree + '.' + item.id + ' 旧购无对应，不重发不生效')
  const real = estate.relics.filter(r=>r.mode === '真物' || r.mode === '借用').length
  const summary = [
    'V' + version + ' · 原存 ' + indexed.preserved + ' 键，归口 ' + indexed.fields.length + ' 键',
    '旧器 ' + real + ' 件，封存或待核 ' + estate.conflicts.length + ' 项',
    '道果 ' + balances.fruitBefore + ' → ' + balances.fruitAfter + '；仙源 ' + balances.sourceBefore + ' → ' + balances.sourceAfter,
    '凡塔 ' + (balances.tower ?? '不作凡绩') + '，旧渊 ' + balances.abyssBestWave + ' → 渊 ' + balances.abyss,
    '已核实购 ' + balances.refunds.length + ' 项，退出新售 4 项',
    '旧应得 ' + balances.life.entitlement + ' 果，首次整世结算取高不相加',
    '不重领品奖、登临礼，不折第二次核产率',
  ]
  const pending = balances.towerRights.pendingEvidence
  if (pending.length) summary.push(pending.join('、') + ' 未详，不推定旧奖未领')
  if (indexed.unknownKeys.length) summary.push('额外字段仅随原件封存：' + indexed.unknownKeys.join('、'))
  return { version, boundary, ...indexed, ...balances, ...estate, summary }
}

export type MigrationReport = ReturnType<typeof convert>
export interface MigrationPreview {
  ok:boolean
  boundaryMs:number
  sha256:string
  fingerprint:string
  originalBytes:Uint8Array
  diagnostics:string[]
  report:MigrationReport|null
}

// The caller never owns the confirmation copy; modifying report, time or
// bytes after seeing the quote must not change an admitted migration.
const offers = new WeakMap<MigrationPreview,MigrationPreview>()
export async function previewMigration(source:Uint8Array|string, boundaryMs:number): Promise<MigrationPreview> {
  const originalBytes = typeof source === 'string' ? encoder.encode(source) : new Uint8Array(source)
  const sha256 = await hash(originalBytes)
  const fingerprint = await boundaryKey(sha256,boundaryMs)
  const base = { originalBytes, sha256, fingerprint, boundaryMs }
  try {
    const edge = readBoundary(originalBytes,boundaryMs)
    const report = convert(edge,sha256)
    inspectNumbers(report,'迁后')
    const result = { ...base, ok:edge.diagnostics.length === 0, diagnostics:edge.diagnostics, report }
    if (result.ok) offers.set(result,structuredClone(result))
    return result
  } catch (error) {
    return { ...base, ok:false, report:null, diagnostics:[error instanceof Error ? error.message : '旧卷读入失败，保留原件'] }
  }
}

export function cancelMigration(preview: MigrationPreview) { offers.delete(preview) }

export function reviewed(input:MigrationPreview) {
  const accepted = offers.get(input)
  demand(accepted?.ok && accepted.report && input.ok && accepted.sha256 === input.sha256 &&
    accepted.boundaryMs === input.boundaryMs && accepted.fingerprint === input.fingerprint &&
    JSON.stringify(input.report) === JSON.stringify(accepted.report) &&
    input.originalBytes.byteLength === accepted.originalBytes.byteLength &&
    accepted.originalBytes.every((byte,index)=>byte === input.originalBytes[index]), '无有效试迁预览，或原件与预览不符')
  return { ...accepted, report:accepted.report }
}
