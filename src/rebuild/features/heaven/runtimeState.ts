import { newGrowth, REALMS, SMALL_CIRCUIT } from '../../../game/cultivation'
import type { ItemId, WorldId } from '../../../game/contracts'
import {
  ascend, buyTalent, clearAbyss, defeatGuardian, newAscension, pauseThunder, readArrival,
  resumeThunder, returnMortal, startThunder, strikeThunder, thunderFromGrowth, validateThunder, withdrawThunder,
  type Ascension, type GuardianResponse, type Inheritance, type Talent,
  type ThunderAction, type ThunderSetup, type ThunderState,
} from '../../../game/heaven'
import { ensure, equal } from '../../storage'
import { aidedWorld, lockVessel, preparation, settleVessel, supplyVessel } from './runtimeVessel'

export type HeavenAction =
  | { type: 'start' | 'pause' | 'resume' | 'withdraw' | 'rest' | 'read' }
  | { type: 'strike'; action: ThunderAction }
  | { type: 'ascend'; inheritance: Inheritance }
  | { type: 'clear'; to: number }
  | { type: 'guard'; response: GuardianResponse }
  | { type: 'buy'; id: Talent }
  | { type: 'return'; carryStones?: number; carryItem?: ItemId | null }

export type HeavenRecord = Readonly<{
  format: 'G15/1'
  trial: ThunderState | null
  setup: ThunderSetup
  ascension: Ascension
  restMs: number
}>

// D3 药船合变：独立试玩档已有的合证。只存本人做过的事，不从点击参数取资格。
export const proof = 'event:g15-药船合变'
const gate = REALMS[10]

function setupFor(s: Ascension): ThunderSetup {
  if (s.realm !== 'r10.2') return { realm: s.realm, full: false, spirit: s.spirit, proof: '', quenches: 0, solved: [] }
  const world = s.book.world.world
  // Project G11's actual r10.2 admission check over this playthrough's own book.
  // No starter lots or gifts from the temporary growth template are published.
  const growth = {
    ...newGrowth({ actor: s.actor, world, stones: 0 }), book: s.book, r: 10, s: 2,
    qi: s.qi, mind: s.spirit, opened: SMALL_CIRCUIT, voluntary: world === aidedWorld ? 96 : 0,
  }
  return thunderFromGrowth(growth, {
    actor: s.actor, event: proof, mode: '实事', method: '药船移交',
    changes: [
      { axis: '身', scene: '实地', mastered: false }, { axis: '地', scene: '实地', mastered: false },
      { axis: '时', scene: '实地', mastered: false },
    ],
    proof: { kind: '合证', simultaneous: ['身', '地', '时'] },
  }, '药船移交', preparation(s))
}

export function newRecord(world: WorldId): HeavenRecord {
  const ascension = supplyVessel(newAscension(world))
  return { format: 'G15/1', ascension, trial: null, setup: setupFor(ascension), restMs: 0 }
}

// No authority, cost, stage, assets, encounter outcome or earned proof is caller-settable.
function choose<T extends string>(input: unknown, ...values: T[]): T {
  const value = values.find(v => v === input)
  ensure(value, '没有这样的应法')
  return value
}

function count(n: unknown): number {
  ensure(typeof n === 'number' && Number.isSafeInteger(n) && !Object.is(n, -0) && n >= 0, '数量须是整件')
  return n
}

function actionOf(raw: unknown): HeavenAction {
  ensure(raw !== null && typeof raw === 'object' && !Array.isArray(raw), '缺少本人令')
  const input = Object.fromEntries(Object.entries(raw))
  const { type } = input
  let cmd: HeavenAction
  switch (type) {
    case 'start': case 'pause': case 'resume': case 'withdraw': case 'rest': case 'read':
      cmd = { type }; break
    case 'strike': cmd = { type, action: choose(input.action, '承', '引', '消') }; break
    case 'ascend': cmd = { type, inheritance: choose(input.inheritance, '空行', '空核', '铭器') }; break
    case 'clear': cmd = { type, to: count(input.to) }; break
    case 'guard': cmd = { type, response: choose(input.response, '留步', '守中', '辨身', '移身', '换招') }; break
    case 'buy': cmd = { type, id: choose(input.id, '返照', '四象', '种庭', '仙藏', '推演', '道体') }; break
    case 'return': {
      const carry = input.carryItem
      ensure(!Object.hasOwn(input, 'carryItem') || carry === null ||
        (typeof carry === 'string' && /^item:\S+$/u.test(carry)), '传承须有实物编号')
      cmd = {
        type, ...(Object.hasOwn(input, 'carryStones') ? { carryStones: count(input.carryStones) } : {}),
        ...(Object.hasOwn(input, 'carryItem') ? { carryItem: carry } : {}),
      }
      break
    }
    default: throw Error('未知天门指令')
  }
  ensure(equal(raw, cmd), '不得自报凭证或收益')
  return cmd
}

export const actionText = (input: HeavenAction) => JSON.stringify(actionOf(input))

export function parseAction(text: string) {
  const cmd = actionOf(JSON.parse(text))
  ensure(JSON.stringify(cmd) === text, '指令编码不规范')
  return cmd
}

export function applyAction(record: HeavenRecord, cmd: HeavenAction): HeavenRecord {
  const { trial, ascension: s } = record
  switch (cmd.type) {
    case 'start': {
      ensure(s.plane === '凡间' && (!trial || ['withdrawn', 'failed'].includes(trial.status)), '不可重复引劫')
      const setup = setupFor(s)
      const started = startThunder(setup)
      return { ...record, setup, trial: started, ascension: { ...s, book: lockVessel(s, started) } }
    }
    case 'pause': case 'resume': case 'withdraw': case 'strike': {
      ensure(s.plane === '凡间' && trial, '不在本次渡劫中')
      const next = cmd.type === 'strike' ? strikeThunder(trial, cmd.action)
        : cmd.type === 'pause' ? pauseThunder(trial)
          : cmd.type === 'resume' ? resumeThunder(trial) : withdrawThunder(trial)
      // Locked mind is a ceiling, not a prepayment. Pause and exit do not restore spent mind.
      const debit = next.spent - trial.spent
      ensure(debit >= 0 && debit <= s.spirit, '已耗神识不符')
      return { ...record, trial: next, ascension: { ...s, spirit: s.spirit - debit, book: settleVessel(s, trial, next) } }
    }
    case 'rest': {
      ensure(s.plane === '凡间' && s.realm === 'r10.2' && trial &&
        (trial.status === 'failed' || trial.status === 'withdrawn'), '劫中不得补识')
      // Standalone D1 recovery segment at the G11 unmodified rate, up to the original pre-trial amount.
      const missing = trial.setup.spirit - s.spirit
      ensure(missing > 0, '神识已足')
      const restMs = record.restMs + Math.ceil(missing * 100_000 / gate.mind100)
      ensure(Number.isSafeInteger(restMs), '静养时长越界')
      const ascension = { ...s, spirit: trial.setup.spirit }
      return { ...record, ascension, restMs, setup: setupFor(ascension), trial: null }
    }
    case 'ascend':
      ensure(s.plane === '凡间' && trial?.status === 'ready', '须本人渡过九劫')
      validateThunder(trial)
      ensure(trial.setup.proof === proof && trial.setup.spirit - trial.spent === s.spirit, '明证或实耗失配')
      return { ...record, ascension: ascend(s, cmd.inheritance, trial) }
    case 'read': return { ...record, ascension: readArrival(s) }
    case 'clear': return { ...record, ascension: clearAbyss(s, cmd.to) }
    case 'guard': return { ...record, ascension: defeatGuardian(s, cmd.response) }
    case 'buy': return { ...record, ascension: buyTalent(s, cmd.id) }
    case 'return': {
      const ascension = returnMortal(s, cmd.carryStones ?? 0, cmd.carryItem ?? null)
      return { ...record, ascension, trial: null, setup: setupFor(ascension) }
    }
  }
}
