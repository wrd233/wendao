import { FrostBattle, simulateFrost, type FrostReport, type SwordStyle } from '../../../game/combat'

/** A reader position, deliberately not a serialised HP total or a transferable battle result. */
export interface CombatBookmark {
  readonly style: SwordStyle
  readonly step: number
}

export const starting = new FrostBattle().view()
export const original = simulateFrost()
export const rematch = simulateFrost({ style: '迟归' })
const limits = { 照水: original.events.length, 迟归: rematch.events.length }

export function validBookmark(value: unknown): value is CombatBookmark {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  if (Object.keys(value).length !== 2 || !Object.hasOwn(value, 'style') || !Object.hasOwn(value, 'step')) return false
  const { style, step } = value as Partial<CombatBookmark>
  return (style === '照水' || style === '迟归')
    && typeof step === 'number' && Number.isSafeInteger(step) && !Object.is(step, -0) && step >= 0 && step <= limits[style]
}

export const iceTraces = original.events.flatMap((event, index) =>
  event.move === '回' && event.contact === '冰' ? [{ seconds: event.seconds, step: index + 1 }] : [],
)

export function recover(mark?: CombatBookmark | null): FrostReport {
  if (mark == null) return original
  if (!validBookmark(mark)) throw new Error('无效的寒潭书签')
  return new FrostBattle({ style: mark.style }).stepHit(mark.step)
}

export function advance(report: FrostReport, mode: 'next' | 'fast'): FrostReport {
  // Reconstruct the precise pending suffix from inputs, including a pause on a shared tick.
  const battle = new FrostBattle(report.options)
  battle.stepHit(report.events.length)
  return mode === 'next' ? battle.stepHit() : battle.finish()
}
