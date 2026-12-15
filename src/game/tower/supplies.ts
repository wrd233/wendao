// Shared by battle provisioning and renewals. No imports from either domain barrel.
import type { BatchId } from '../contracts'
import type { BattlePill } from './battle-model'
import { requireGear } from './lots'

// Catalog entries are leaves. Do not let a consumer mutate the reference returned by original()
// and thereby alter all future scenarios or the values used to validate past custody events.
export function catalog<T extends object>(rows: T[]): readonly Readonly<T>[] {
  return Object.freeze(rows.map(r => Object.freeze(r)))
}

export type PillName = BattlePill
export type PillGrade = '普' | '上' | '仙'
export type PillBatch = Readonly<{
  id: string; name: PillName; subject: BatchId; grade: PillGrade; count: number; expires: number; price: number
}>

function batch(id: string, name: PillName, count: number, grade: PillGrade = '普', expires = 30, price = 1): PillBatch {
  return { id, name, subject: `batch:G12-${id}`, grade, count, expires, price }
}

export const PILL_BATCHES = catalog<PillBatch>([
  batch('blood', '燃血', 2), batch('dew', '玉露', 1), batch('wind', '御风', 2),
  batch('quake', '震岳', 2), batch('sky', '天元', 2), batch('rich', '燃血', 1, '上', 40, 2),
])

export function pillPower(grade: PillGrade, bonus = 0) {
  const base = { 普: 100, 上: 125, 仙: 160 }[grade]
  requireGear(base && Number.isSafeInteger(bonus) && bonus >= 0, '药效参数无效')
  return Math.min(25000, base * (100 + Math.min(100, bonus))) / 10000
}
