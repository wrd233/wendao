import type { BatchId, OperationId } from '../contracts'
import type { GateBook } from './gates'
import { distinct, natural, positive, present, type Witness } from './gates-evidence'
import type { Growth } from './growth'

/**
 * Source domains provide the actual opportunity, not a requested bonus. event is
 * the cycle / return / chain / break / prepared dose / cast / observation / encounter,
 * not a fresh button click. All times are integer milliseconds.
 */
export type AspectUse = Witness & Readonly<
  | { aspect: '混元'; method: string; nextMethod: string; sameProcess: boolean; use: '减识' | '护身'; cost: number }
  | { aspect: '剑心'; effectiveReturns: number; additional: boolean; sword: boolean }
  | { aspect: '天雷'; targets: number; returned: boolean; stored: boolean; atMs: number; lastMs: number | null }
  | { aspect: '五行'; source: string; storedSource: string; storedMs: number; stepMs: number; interrupted: boolean }
  | { aspect: '长青'; target: string; reservedDrops: number; oldTarget: string | null }
  | { aspect: '和鸣'; partnerExtensionMs: number }
  | { aspect: '识用'; batch: BatchId; firstExpiry: boolean; free: number; activeSeal: boolean; slots: number | null }
  | { aspect: '清明'; primary: string; alternative: string; exclusive: boolean; condition: string }
  | { aspect: '守一'; firstGuard: boolean; hit: number; input: number; needed: number }
>

function consequence(use: AspectUse) {
  switch (use.aspect) {
    case '混元': {
      if (use.sameProcess || !present(use.method) || !natural(use.cost)) break
      if (use.use === '护身') return { kind: '下战护层', baseHpPercent: 5 } as const
      if (use.use === '减识' && use.method === use.nextMethod && use.cost > 0) {
        // 10% capped at 20, in tenths; do not round a fractional discount up.
        return { kind: '省识', tenths: Math.min(200, use.cost) } as const
      }
      break
    }
    case '剑心':
      if (!use.additional && positive(use.effectiveReturns) && use.effectiveReturns % 4 === 0) {
        return use.sword
          ? { kind: '原路追加', returnPercent: 55, countsAsReturn: false } as const
          : { kind: '收势护体', times: 1 } as const
      }
      break
    case '天雷':
      if (!positive(use.targets) || use.returned || !natural(use.atMs)) break
      if (use.targets === 1) return use.stored ? null : { kind: '存余雷', capacity: 1 } as const
      if (use.lastMs !== null && (!natural(use.lastMs) || use.atMs - use.lastMs < 4000)) break
      return { kind: '回原点', initialPercent: 35, clearStored: true, lastMs: use.atMs } as const
    case '五行':
      if (use.interrupted && present(use.source) && use.source === use.storedSource
        && positive(use.stepMs) && natural(use.storedMs) && use.stepMs <= use.storedMs && use.storedMs <= 120_000) {
        return { kind: '接续', steps: 1, debitMs: use.stepMs, restMs: use.storedMs - use.stepMs } as const
      }
      break
    case '长青':
      if (present(use.target) && (use.oldTarget === null || use.oldTarget === use.target)
        && positive(use.reservedDrops) && use.reservedDrops <= 2) {
        return { kind: '缓释', reservedDrops: use.reservedDrops, durationPercent: 120 } as const
      }
      break
    case '和鸣':
      if (natural(use.partnerExtensionMs)) {
        return { kind: '交接一次', extensionMs: Math.max(300, use.partnerExtensionMs), extraCasts: 0 } as const
      }
      break
    case '识用':
      if (/^batch:\S+$/u.test(use.batch) && use.firstExpiry && positive(use.free) && !use.activeSeal
        && (use.slots === null || positive(use.slots))) {
        return { kind: '试封', durationPercent: 120, slots: use.slots === null ? 1 : Math.ceil(use.slots / 10) } as const
      }
      break
    case '清明':
      if (use.exclusive && distinct(use.primary, use.alternative) && present(use.condition)) {
        return { kind: '互斥旁解', alternative: use.alternative, condition: use.condition } as const
      }
      break
    case '守一':
      if (use.firstGuard && positive(use.hit) && natural(use.hit + 1) && positive(use.input) && positive(use.needed)) {
        const amount = Math.min(use.input - use.needed, Math.floor(use.input / 5))
        if (amount > 0) return { kind: '留护', forHit: use.hit + 1, amount, encounter: use.event, actor: use.actor } as const
      }
  }
  return null
}

/**
 * Pure offer. The caller verifies the upstream records (including actual G04
 * allocations), commits the debit and effect with this G05 claim, then updates
 * the source's counter, cooldown or occupied slot. No new asset or attack here.
 */
export function proposeAspectEffect(g: Growth, book: GateBook, use: AspectUse,
  claims: Readonly<Record<string, OperationId>> = {}) {
  if (g.r < 4 || book.aspect !== use.aspect || use.actor !== g.actor || (book.actor !== null && book.actor !== g.actor)
    || use.mode !== '实事' || !/^event:\S+$/u.test(use.event)) return null
  // The material batch, unlike the holder or trip, is the lifetime identity.
  const scope = use.aspect === '识用' ? [use.batch] : [use.actor, use.event]
  const claim = JSON.stringify(['G11', use.aspect, ...scope])
  if (Object.hasOwn(claims, claim)) return null
  const effect = consequence(use)
  return effect === null ? null : { claim, effect }
}
