import { FORCE, LATE_FORCE, STRATEGIES } from './strategies.ts'
import {
  GATES, TRIALS, VERBS, advanceTrial, createTrial, flowTrial, readTurn, replayTrial,
  type TrialId, type TrialMove, type TrialRoute, type TrialState,
} from './trial.ts'

function check(ok: boolean, failure: string, s: TrialState) {
  if (!ok) throw new Error(failure + '：' + JSON.stringify({ id: s.id, moves: s.history }))
}

function between(n: number, limit: number) {
  return Number.isSafeInteger(n) && n >= 0 && n <= limit
}

function verifyEdge(s: TrialState, move: TrialMove, n: TrialState) {
  const days = TRIALS[s.id - 1].days
  const f = flowTrial(s, move)
  const p = readTurn(s)
  const open = n.status === 'playing'
  check(n.history.length === s.day && n.day === s.day + Number(open) && n.day <= days, '未推进或越过终点', n)
  check(between(n.mind, 10) && between(n.body, 10) && between(n.rerouteDay, s.day)
    && between(n.quiet, s.day) && between(n.warmth, 2) && between(n.opening, s.id === 3 ? 6 : 3)
    && between(n.taught, 2) && between(n.independent, 2) && between(n.pupil, 5)
    && between(n.poolStore, 1) && between(n.damage, 2) && between(n.healed, 2) && between(n.rebuilt, 2), '状态越界', n)
  check(n.damage + n.healed <= 2 && f.strain <= s.body && f.warmth <= s.warmth, '无中生有', n)
  const sent = f.mindSupply + f.bodySupply + f.studentSupply + (move.gate === 'break' ? f.amount : 0)
  check(f.inhale <= p.qi + f.warmth + f.borrowed + f.blood && f.spent <= f.inhale && f.spent >= 1
    && between(sent, f.spent - 1) && (!f.blocked || (!f.amount && f.path.at(-1) === f.blocked)), '配流不守恒', n)
  check((n.status === 'won') === !!n.proof && (!n.proof || (n.mind > 0 && n.rerouteDay > 0
    && n.proof.days === n.history.length && TRIALS[s.id - 1].routes.includes(n.proof.route))), '证词与实走不符', n)
}

interface Frontier { state: TrialState; ways: number; fixed: boolean }

/**
 * 同一层合并等价状态，保留到达条数。引擎从不回查文字或过往动作；
 * 其余每一项（包括初次改道日）及“始终不换闸”标记都参与等价判定。
 */
export function sweepTrial(id: TrialId) {
  const { title, days } = TRIALS[id - 1]
  const gates = GATES.filter(g => g.id !== 'student' || id === 4)
  const moves = gates.flatMap(g => VERBS.map(v => ({ gate: g.id, verb: v.id })))
  const start = createTrial(id)
  let layer: Frontier[] = [{ state: start, ways: 1, fixed: true }]
  const widths: number[] = []
  const completed: Record<string, number> = {}
  let edges = 0
  let won = 0
  let lost = 0
  let staticPaths = 0
  let staticWins = 0
  while (layer.length) {
    widths.push(layer.length)
    const next = new Map<string, Frontier>()
    for (const { state, ways, fixed } of layer) {
      for (const move of moves) {
        const n = advanceTrial(state, move)
        edges++
        verifyEdge(state, move, n)
        const same = fixed && (state.day === 1 || move.gate === state.gate)
        if (n.status === 'playing') {
          const key = JSON.stringify({ ...n, history: undefined, last: undefined, same })
          const existing = next.get(key)
          if (existing) existing.ways += ways
          else next.set(key, { state: n, ways, fixed: same })
          continue
        }
        // 提前终局只有一份亲证；未走后缀仅用于校核所有等长输入是否已覆盖。
        const left = days - n.day
        const padded = ways * moves.length ** left
        if (same) {
          staticPaths += ways * VERBS.length ** left
          if (n.proof) staticWins += ways * VERBS.length ** left
        }
        if (n.proof) {
          const suffix = n.proof.route + ':' + n.day
          completed[suffix] = (completed[suffix] ?? 0) + ways
          won += padded
        } else lost += padded
      }
    }
    layer = [...next.values()]
  }
  check(won > 0 && won + lost === moves.length ** days, '未能穷尽全部合法输入', start)
  check(staticWins === 0 && staticPaths === gates.length * VERBS.length ** days, '固定气闸反例', start)
  let blind = start
  for (let i = 0; i < days && blind.status === 'playing'; ++i) blind = advanceTrial(blind, { gate: 'main', verb: 'rest' })
  check(blind.status === 'lost', '惯路空过未败', blind)
  return { id, title, widths, edges, completed, paddedInputs: won + lost, paddedWins: won, staticPaths, staticWins, blindLostAt: blind.day }
}

function trace(id: TrialId, moves: TrialMove[], route: TrialRoute) {
  let s = createTrial(id)
  const steps = moves.map(move => {
    const line = flowTrial(s, move)
    const turn = readTurn(s)
    s = advanceTrial(s, move)
    return { ...move, pressure: turn.title, path: line.path, amount: line.amount, mind: s.mind, body: s.body }
  })
  check(s.status === 'won' && s.proof?.route === route && s.history.length === moves.length, '谱例未证', s)
  check(JSON.stringify(replayTrial(id, JSON.parse(JSON.stringify(moves)))) === JSON.stringify(s), '复走不同', s)
  return { proof: s.proof, steps }
}

export function runTrialAudit() {
  const strategies = TRIALS.map(t => trace(t.id, STRATEGIES[t.id], t.routes[0]))
  strategies.push(trace(3, FORCE, 'force'), trace(3, LATE_FORCE, 'force'))
  return { strategies, sweeps: TRIALS.map(t => sweepTrial(t.id)) }
}
