import type { EventId, PersonId } from '../contracts'
import { growthView, type Growth } from '../cultivation'
import { THUNDER_AXES, type ThunderAxis } from './thunder-rules'
import type { ThunderSetup } from './thunder'

type Change = Readonly<{
  axis: ThunderAxis; scene: '实地' | '自身' | '法境'; mastered: boolean
}>

/** Certified D3 evidence supplied by the originating domain, not player input.
 * The same fact may attest to several changes, including a simultaneous pair. */
export type ThunderWitness = Readonly<{
  actor: PersonId; event: EventId; mode: '实事' | '试影' | '预演'; method: string
  changes: readonly Change[]
  proof: { kind: '极致'; tested: boolean }
    | { kind: '修正'; beforeFailed: boolean; solvedLimit: boolean }
    | { kind: '合证'; simultaneous: readonly ThunderAxis[] }
}>

/** Trusted bridge for a future G11 caller. An existing proof still admits a
 * different final method; the old method's discounts do not travel with it. */
export function thunderFromGrowth(growth: Growth, witness: ThunderWitness, method: string,
  preparation: Pick<ThunderSetup, 'aids' | 'collector' | 'route'> = {}): ThunderSetup {
  const view = growthView(growth)
  if (growth.r !== 10 || growth.s !== 2 || !view.atGate || view.availableMind < 32_400) throw Error('大乘未修满或可调识不足')
  if (witness.mode !== '实事' || witness.actor !== growth.actor || !/^event:\S+$/u.test(witness.event)
    || !witness.method.trim() || !method.trim()) throw Error('须有本人的实际明证')
  const { changes, proof } = witness
  const axes = new Set(changes.map(c => c.axis))
  if (changes.some(c => !THUNDER_AXES.includes(c.axis) || !['实地', '自身', '法境'].includes(c.scene)
    || typeof c.mastered !== 'boolean')) throw Error('明证的变化无效')
  const valid = proof.kind === '极致' ? proof.tested === true
    : proof.kind === '修正' ? proof.beforeFailed === true && proof.solvedLimit === true
      : proof.kind === '合证' && axes.size === 3 && changes.some(c => c.scene !== '法境')
        && new Set(proof.simultaneous).size >= 2 && proof.simultaneous.every(axis => axes.has(axis))
  if (!valid) throw Error('尚缺极致一证、实改旧法或三变合证')
  const same = method === witness.method
  return {
    ...preparation, realm: 'r10.2', full: true, proof: witness.event,
    spirit: view.availableMind, quenches: view.bodyCount, thunderBody: growth.fate === '雷劫道体',
    solved: same ? [...axes] : [],
    mastered: same ? [...new Set(changes.filter(c => c.mastered).map(c => c.axis))] : [],
  }
}
