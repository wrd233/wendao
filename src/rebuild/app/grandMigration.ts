import { propose, type Book, type Material } from '../../game/assets'
import { ms, type WorldId } from '../../game/contracts'
import {
  MIGRATION_TIME, migrationFixture, previewMigration, cancelMigration, recoverOwnership,
  type MigrationPreview, type MigrationReport,
} from '../../game/migration'
import { reviewed } from '../../game/migration/preview'
import { shen } from '../../game/relationships'
import { decodeSave, ensure, equal, hash, type Snapshot } from '../storage'
import type { Session, View } from '../runtime'
import { register, soul } from './grandBalances'

export const migrationTime = MIGRATION_TIME
export function legacySample(kind: 'v20' | 'v21' | 'summit') {
  // Current V21's full last segment, not a fabricated W2 preview outcome.
  return kind === 'summit' ? migrationFixture('v21', {
    realmIndex: 10, realmSubStage: 2, qi: 4_283_941_270, spirit: 41_000, ascensionMirrorCleared: true,
  }) : migrationFixture(kind)
}

function pack(bytes: Uint8Array) {
  const blocks: string[] = []
  for (let i = 0; i < bytes.length; i += 8192) {
    blocks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
  }
  return btoa(blocks.join(''))
}

export type Seal = {
  sha256: string
  fingerprint: string
  migration: string
  original: string
}

export function confirmed(input: MigrationPreview): Seal {
  // G16 owns and checks the exact private confirmation copy, including bytes,
  // report and time. Merely setting input.ok or copying a ticket never suffices.
  const privateCopy = reviewed(input)
  const { sha256, fingerprint, report, originalBytes } = privateCopy
  return { sha256, fingerprint, migration: JSON.stringify(report), original: pack(originalBytes) }
}

export function sealed(s: Snapshot): Seal | null {
  const d = s.domain
  ensure(d && typeof d === 'object' && !Array.isArray(d), '无效卷首')
  if (d.start !== 'legacy') return null
  const { sha256, fingerprint, migration, original } = d
  ensure(typeof sha256 === 'string' && /^[0-9a-f]{64}$/.test(sha256) &&
    typeof fingerprint === 'string' && /^[0-9a-f]{64}$/.test(fingerprint) &&
    typeof migration === 'string' && typeof original === 'string', '试迁原件缺失')
  return { sha256, fingerprint, migration, original }
}

export function summitProfile(seal: Seal) {
  return seal.original === pack(legacySample('summit'))
}

export function reportOf(seal: Seal): MigrationReport {
  const r: MigrationReport = JSON.parse(seal.migration)
  ensure(r && (r.version === 20 || r.version === 21) && r.fields.length === 217 &&
    r.refunds.every(item => item.claim.startsWith(seal.sha256 + ':')), '分界报告不符')
  return r
}

// The W2 report and source-native movement proofs remain immutable. Bind the
// migrated player's *identity* to this life and translate the old points to the
// start of the R10 clock. No current-time income, outstanding credits or new
// titles are manufactured. Unknown item types remain in their original sites.
export function inheritBook(seal: Seal, id: WorldId, empty: Book) {
  const original = recoverOwnership(reportOf(seal), seal.sha256, id)
  let book = empty
  for (const { request, verdict } of original.history) {
    const { world } = book
    let { action } = request
    let proof = verdict
    if (action.kind === 'receive') {
      const bindings: Record<string, [string, string, string]> = {
        'batch:旧灵石': ['灵石', '通货', '随身'],
        'batch:草:green_spirit_grass': ['青灵草', '普通', '山居药库'],
        'batch:丹:qi_gathering_pill': ['聚气丹', '普品', '山居药库'],
      }
      const mapped = bindings[request.subject]
      const credit = request.subject === 'batch:旧道果' || request.subject === 'batch:旧仙源' ||
        request.subject.startsWith('batch:退:')
      const material: Material = credit ? { ...action.material, nature: '历世' }
        : mapped ? { name: mapped[0], nature: mapped[1], unit: 'piece' } : action.material
      const site = credit ? register : mapped?.[2] ?? action.site
      const title = { kind: 'sole', owner: credit ? soul : shen } as const
      ensure(verdict.source, '缺迁移来源')
      action = { ...action, site, material, title }
      proof = { ...verdict, source: { ...verdict.source, title, material, site } }
    }
    const step = propose(book, {
      ...request, actor: action.kind === 'receive' && action.site === register ? soul : shen,
      position: { ...request.position, at: ms(0n) }, seen: world.version,
      rules: world.cursor.rules, action,
    }, proof)
    ensure(step.kind === 'proposed', '迁入物权分录未能落地：' + request.subject)
    book = step.preview
  }
  return { book, claims: original.claims }
}

// Verify BOTH the G05 import envelope and its embedded, unmodified V20/V21
// source. Descendants reference the import frame, never the current head bytes.
export async function checkedOriginal(session: Session, view: View) {
  const source = sealed(view.snapshot)
  ensure(source && view.originalPointer, '此卷没有旧档原件')
  const origin = await session.readAt(view.originalPointer)
  const decoded = await decodeSave(await session.original(view.pointer))
  ensure(equal(origin.snapshot, decoded) && equal(source, sealed(decoded)), '分界指针或原件已改变')
  const bytes = Uint8Array.from(atob(source.original), c => c.charCodeAt(0))
  ensure(await hash(bytes) === source.sha256, '原件字节校验不符')
  const preview = await previewMigration(bytes, reportOf(source).boundary.at)
  try {
    ensure(preview.ok && equal(confirmed(preview), source), '迁移报告与原件复算不符')
    return bytes
  } finally { cancelMigration(preview) }
}
