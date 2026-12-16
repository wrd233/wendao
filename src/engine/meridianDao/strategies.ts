// 独立验算用谱，不进入玩家的提示或判胜逻辑。
import type { TrialId, TrialMove } from '../../data/meridianDao/titles.ts'

const rest: TrialMove = { gate: 'mind', verb: 'rest' }
const closeLeft: TrialMove = { gate: 'body', verb: 'seal' }
const closeRight: TrialMove = { gate: 'mind', verb: 'seal' }
const rush: TrialMove = { gate: 'break', verb: 'rush' }
const lend: TrialMove = { gate: 'student', verb: 'seal' }
const thunder: TrialMove = { gate: 'break', verb: 'borrow' }

export const STRATEGIES: Record<TrialId, TrialMove[]> = {
  1: [rest, closeLeft, rest, rest],
  2: [rest, rush, rest, rest],
  3: [rest, closeRight, rest, closeLeft, rest, rest, rest],
  4: [lend, closeRight, lend, rest, rest],
  5: [{ gate: 'mind', verb: 'borrow' }, { gate: 'body', verb: 'borrow' }, rest, rest, rest, rest],
  6: [closeLeft, rest, thunder, closeRight, thunder, rest],
}

export const FORCE: TrialMove[] = [rush, closeRight, rush]

// 未赶上第三日：先借寒稳识，待左脉止漏后，以血补足末两股。
export const LATE_FORCE: TrialMove[] = [rush, closeRight, { gate: 'mind', verb: 'borrow' }, closeLeft, rush]
