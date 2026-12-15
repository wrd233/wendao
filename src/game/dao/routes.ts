import { REALMS, isOrdinaryTarget, ordinaryThunder } from '../cultivation'
import { THUNDER_HITS, thunderImpact } from '../heaven/thunder-rules'
import { PATHS, bodyLimits, type Path } from './capacity'
import { possibleProofs } from './trials'

// F3/D3 queries the R1 rules with a per-hit knowledge mask and no aid or mastery.
// Only the budget search and tie-breaker belong here; the trial grants no ascent.
const ALL_KNOWN = (1 << THUNDER_HITS.length) - 1
const RESPONSES = ['承', '引', '消'] as const
type Sequence = { least: number; remaining: number; total: number; sequence: string; resistance: readonly number[] }

function better(a: Sequence, b: Sequence | null) {
  if (!b) return true
  if (a.least !== b.least) return a.least > b.least
  if (a.remaining !== b.remaining) return a.remaining > b.remaining
  if (a.total !== b.total) return a.total > b.total
  return a.sequence > b.sequence
}

export function findNine(knownMask = ALL_KNOWN) {
  if (!Number.isInteger(knownMask) || knownMask < 0 || knownMask > ALL_KNOWN) throw Error('九劫知变范围无效')
  const result: { legal: number; passed: number; best: Sequence | null } = { legal: 0, passed: 0, best: null }
  // Quote each choice once, not once per path through the search tree.
  const strikes = THUNDER_HITS.map((_, i) => RESPONSES.map(action => ({
    action, ...thunderImpact(i, action, {
      solved: (knownMask & (1 << i)) !== 0, mastered: false, assisted: false,
    }),
  })))
  function visit(i: number, left: number, health: readonly number[], sequence: string) {
    if (i === strikes.length) {
      ++result.legal
      const least = Math.min(...health)
      if (least <= 0) return
      ++result.passed
      const next = { least, remaining: left, total: health.reduce((a, b) => a + b), resistance: health, sequence }
      if (better(next, result.best)) result.best = next
      return
    }
    for (const { action, cost, damage } of strikes[i]) {
      if (cost > left) continue
      const h = health.map((value, axis) => value - damage[axis])
      visit(i + 1, left - cost, h, sequence + action)
    }
  }
  visit(0, 9, [44, 44, 44], '')
  return result
}

// Introductory venue / real outside change / boundary / law / extreme case / alternative / source.
const MATERIALS: Record<Path, readonly [string, string, string, string, string, string, string]> = {
  剑: ['竹枝与悬结', '两船得渡', '试剑石', '归一', '回转护结', '枯藤自束', '藤与山径'],
  丹: ['公灶与泉草', '护渡口人', '冷热两味', '逆转', '先护后补', '一草两味', '野草与手温'],
  阵: ['自家泉田石', '双口回水', '一尺泉眼', '咫尺', '二泽供水', '两掌自布', '原身'],
  宗: ['渡口愿学者', '两人互接', '内景讲堂', '相续', '三人合力', '两样留意', '前人合谱与分歧'],
  商: ['岸边草与药篓', '调给异处', '一间茶室', '咫尺', '各有所用', '苦叶两用', '山径茶叶'],
  星: ['山顶水纹风铃', '预警守桥', '一幅星图', '虚实', '微兆知浪', '潭与掌影', '山潭'],
  脉: ['呼吸与旧衣', '外接枯根', '一丝内景', '生生', '一脉守神', '一吸一呼', '原身'],
  通: ['官渡试符泉石', '荒泉复流', '一尺空界', '归一', '药符相接', '本身两息', '原身'],
}
export const OPTIONAL_SYSTEMS = Object.freeze([
  '前世原物', '掌门', '高级阵图', '经商', '自身塔胜', '指定人物', '购买旧法', '外援', '本命',
] as const)

const SOURCES = ['原身', '山中与官渡', '自动冲六穴', '择先后', '对照有效', '分流实成', '变故实解',
  '藤与山径', '野草与手温', '前人合谱与分歧', '山径茶叶', '山潭', '亲选本生', '荒泉或新辟门', '外界需用',
  '另择原凭', '一把土', '空辟', '换物重现', '真施及撤法']
type Rule = readonly [name: string, realm: number, ...inputs: string[]]

function dependencies(path: Path): Rule[] {
  const [first, outside, place, law, final, alternative, source] = MATERIALS[path]
  return [
    [first, 0, '山中与官渡'], [alternative, 0, source], ['可试', 0, first], ['可试', 0, alternative],
    ['本命可试', 0, '本命'], ['可试', 0, '本命可试'], ['取旧法', 0, '前世原物'],
    ['周天', 1, '原身', '自动冲六穴'], ['两异可辨', 1, '可试', '周天'],
    ['合流', 3, '两异可辨', '择先后'], ['根基与对照', 3, '合流', '对照有效'],
    ['分念', 4, '根基与对照', '分流实成'], ['压力失效改法', 4, '根基与对照', '变故实解'],
    ['立道或综合', 5, '根基与对照', '亲选本生'], ['离人可达', 5, '荒泉或新辟门', '外界需用'],
    [outside, 5, '离人可达', '压力失效改法', '立道或综合', first], ['入世', 5, outside],
    ['入世', 5, '离人可达', '压力失效改法', '立道或综合', alternative],
    ['入世', 5, '外界需用', '压力失效改法', '掌门', '经商', '指定人物'],
    ['脱离原凭', 6, '入世', '另择原凭'], ['立界', 7, '脱离原凭', '分念', '一把土'],
    ['立界', 7, '高级阵图', '脱离原凭', '分念'],
    [place, 8, '立界', '周天', '空辟'], [law, 8, place, '换物重现'], ['初境', 8, place, law],
    ['入法', 9, '初境', '真施及撤法', law], ['入法', 9, '初境', '购买旧法', '真施及撤法'],
    [final, 10, '入法', '已验极题', '脱离原凭'], ['明证', 10, final], ['九劫', 10, '明证', '本人九次已过'],
  ]
}

const GATES: Record<number, string> = { 1: '周天', 3: '合流', 4: '分念', 5: '入世', 7: '立界', 8: '初境', 9: '入法', 10: '明证' }
const GUARDS: Record<number, number> = { 1: 0, 3: 0, 4: 2, 5: 3, 7: 5, 8: 6, 9: 7 }

export type PathStep = Readonly<{
  from: number; to: number; gate: string; qi: number; mind: number; paid: number; ordinary: number | null
  sequence: string; proved: number; used: number; budget: number
  added: readonly Readonly<{ name: string; inputs: readonly string[] }>[]
}>
type Conditions = { readonly without?: readonly string[]; readonly optional?: boolean }
type RouteCheck = { reached: number; missing: string; steps: readonly PathStep[] }
function prepare(path: Path) {
  const proof = possibleProofs(path)
  const alternative = proof.roots.length > 0 && proof.examples.length === 6 && !proof.fixed
  const nine = findNine().best
  return { alternative, nine }
}

function simulate(path: Path, { without = [], optional = false }: Conditions, evidence: ReturnType<typeof prepare>): RouteCheck {
  const blocked = new Set(without)
  const found = new Set([...SOURCES, ...(optional ? OPTIONAL_SYSTEMS : [])])
  if (evidence.alternative) found.add('已验极题')
  if (evidence.nine?.sequence.length === 9 && evidence.nine.least > 0) found.add('本人九次已过')
  for (const name of blocked) found.delete(name)
  const steps: PathStep[] = [], requirements = dependencies(path)
  if (blocked.has(path)) return { reached: 0, missing: '本路', steps }
  for (let r = 0; r <= 10; r++) {
    const added: { name: string; inputs: string[] }[] = []
    // Monotonic fixed point. Cycles with no reachable source can add nothing.
    let before: number
    do {
      before = found.size
      for (const [name, min, ...inputs] of requirements) {
        if (r < min || blocked.has(name) || found.has(name) || !inputs.every(q => found.has(q))) continue
        found.add(name)
        added.push({ name, inputs })
      }
    } while (before < found.size)
    const gate = GATES[r]
    if (gate && !found.has(gate)) return { reached: r, missing: gate, steps }
    if (r === 10 && !found.has('九劫')) return { reached: r, missing: '九劫', steps }
    const { q, mindGate, mindCap, rate100, mind100 } = REALMS[r]
    const { height, budget } = bodyLimits(r)
    const ordinary = isOrdinaryTarget(r + 1) ? ordinaryThunder(r + 1, {
      mind: Array.from({ length: GUARDS[r] }, (_, i) => 9 - i),
    }) : null
    const paid = ordinary?.mindSpent ?? (r === 10 && evidence.nine ? (9 - evidence.nine.remaining) * 3600 : 0)
    // These milestones describe attainable *depth* of this example, not an added rank
    // requirement. In particular 通 never purchases an eighth specialization.
    const proved = ['两异可辨', '根基与对照', '压力失效改法', '脱离原凭', '初境', '入法', '明证']
      .reduce((rank, fact, i) => found.has(fact) ? i + 1 : rank, 0)
    const used = [5, 7, 8, 9, 10].includes(r) ? 2 : 0
    if (ordinary && !ordinary.success) return { reached: r, missing: '普通雷', steps }
    if (!q || !rate100 || !mind100 || Math.max(paid, mindGate) > mindCap) return { reached: r, missing: '气识', steps }
    if (proved > height || used > budget) return { reached: r, missing: '承载', steps }
    steps.push({
      from: r, to: r + 1, gate: gate ?? '随气', qi: q + (r === 1 ? 6 * 15 : 0),
      mind: mindGate, paid, ordinary: ordinary?.remaining ?? null, sequence: r === 10 ? evidence.nine?.sequence ?? '' : '',
      proved, used, budget, added,
    })
  }
  return { reached: 11, missing: '已达', steps }
}

/** Available conditions are explicit hypotheses, not claims that the world spawned a scene. */
export function checkRoute(path: Path, conditions: Conditions = {}) {
  if (!PATHS.includes(path)) throw Error('未知门径')
  return simulate(path, conditions, prepare(path))
}

export function alternativeScenarios(path: Path) {
  if (!PATHS.includes(path)) throw Error('未知门径')
  const [first, , , , , spare] = MATERIALS[path]
  const prepared = prepare(path)
  const cases: readonly (readonly [string, ...string[]])[] = [
    ['有可选物'], ['去九项'], ['再去顺手之物', first], ['无此门两种试法', first, spare],
    ['无外界实变', '外界需用'], ['无法成立一界', '一把土'], ['无空辟无旧界', '空辟'],
    ['只知不能施', '真施及撤法'], ['只照抄常题', '已验极题'], ['九劫全托管', '本人九次已过'],
  ]
  return cases.map(([name, ...extra], i) => {
    const without = i === 0 ? [] : [...OPTIONAL_SYSTEMS, ...extra]
    return { name, without, result: simulate(path, { without, optional: true }, prepared) }
  })
}
