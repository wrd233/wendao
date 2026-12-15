import type { EventId } from '../contracts'

// E4. Pending facts come from accepted authored challenges, not item names/free-form text.
// The small R3/R4 catalogue can grow with content without changing the accounting rule.
export const PROBLEMS = ['合流', '分念', '入世', '立界', '初境', '入法', '明证', '回锋', '守渡'] as const
export const LANDMARKS = ['塔域:芦津', '作品:辨寒法', '生计:荒泉', '师承:回锋'] as const
type Problem = typeof PROBLEMS[number]
type Landmark = typeof LANDMARKS[number]
type Depth = 0 | 2 | 4 | 7 | 10
type Proof = Readonly<{ problem: Problem; event: EventId; kind: '新证' | '反证' }>
export type FruitFacts = Readonly<{
  proofs?: readonly Proof[]
  firsts?: readonly Landmark[]
  depth?: Depth
  challenge?: number
}>
export type FruitLedger = Readonly<{
  rank: number
  proofs: readonly Proof[]
  firsts: readonly Landmark[]
  depth: Depth
  challenge: number
}>

const scores = [0, 0, 0, 0, 0, 28, 39, 48, 56, 63, 70, 78]
export function emptyFruitLedger(): FruitLedger {
  return { rank: 0, proofs: [], firsts: [], depth: 0, challenge: 0 }
}

/** Quote only; the caller installs `next` and the matching reward together at signature. */
export function fruitReward(r: number, prior: FruitLedger, facts: FruitFacts = {}) {
  if (!Number.isInteger(r) || r < 0 || r > 11) throw Error('无此境阶')
  if (r < 5) return { gain: 0, rank: 0, proof: 0, first: 0, depth: 0, challenge: 0, next: prior }
  const proofs = [...prior.proofs]
  let proof = 0
  for (const p of facts.proofs ?? []) {
    if (!PROBLEMS.includes(p.problem) || !/^event:\S+$/u.test(p.event) || !['新证', '反证'].includes(p.kind)) {
      throw Error('未收录的实证')
    }
    const existing = proofs.find(x => x.event === p.event)
    if (existing && (existing.kind !== p.kind || existing.problem !== p.problem)) throw Error('同一关键判断不能拆领')
    if (existing || proofs.some(x => x.problem === p.problem && x.kind === p.kind)) continue
    if (p.kind === '反证' && !proofs.some(x => x.problem === p.problem)) throw Error('反证缺少原有边界')
    proof += p.kind === '新证' ? 4 : 2
    proofs.push({ ...p })
  }
  const firsts = [...new Set([...prior.firsts, ...facts.firsts ?? []])]
  if (firsts.some(k => !LANDMARKS.includes(k))) throw Error('未收录的去处')
  const best = facts.depth ?? 0, trial = facts.challenge ?? 0
  if (![0, 2, 4, 7, 10].includes(best) || !Number.isInteger(trial) || trial < 0 ||
      trial > Math.min(9, prior.challenge + 1)) throw Error('未证深度或越级劫数')
  const next: FruitLedger = {
    rank: Math.max(prior.rank, scores[r]), proofs, firsts,
    depth: best > prior.depth ? best : prior.depth, challenge: Math.max(prior.challenge, trial),
  }
  const rank = next.rank - prior.rank, first = 3 * (firsts.length - prior.firsts.length)
  const depth = next.depth - prior.depth, challenge = 3 * (next.challenge - prior.challenge)
  return { gain: rank + proof + first + depth + challenge, rank, proof, first, depth, challenge, next }
}
