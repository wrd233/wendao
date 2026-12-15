import type { Path } from './capacity'
import type { EventId, PersonId } from '../contracts'

export type Stance = readonly [number, number, number, number]
export type Axis = '身' | '地' | '时'
const AXES: readonly Axis[] = ['身', '地', '时']
const CATEGORIES: Partial<Record<Path, readonly number[]>> = { 宗: [0, 1, 3], 星: [0, 1], 商: [2], 脉: [3] }
const options: readonly Stance[] = Array.from({ length: 4 * 4 * 3 * 3 }, (_, i) =>
  [Math.floor(i / 36), Math.floor(i / 9) % 4, Math.floor(i / 3) % 3, i % 3] as const)
const between = (v: number, low: number, high: number) => low <= v && v <= high

/** F3 / model/proof.py. The four tests are local to one encounter: 身、地、时、合. */
export function resolveTrial(path: Path, situation: number, action: Stance): readonly boolean[] {
  if (!Number.isInteger(situation) || situation < 0 || situation > 7 || action.length !== 4
    || action.some((v, i) => !Number.isInteger(v) || v < 0 || v > (i < 2 ? 3 : 2))) throw RangeError('处境或行动越界')
  const [a, b, c, d] = action
  const x = situation >> 2, y = (situation >> 1) & 1, z = situation & 1
  switch (path) {
    case '剑': {
      const power = 3 + b - c, reach = 4 + b + d
      return [between(power, 4 + x, 5 + x), between(reach, 6 + y, 7 + y),
        between(a + c + 1, 3 - 2 * z, 4 - 2 * z),
        reach - d + c <= 6 + y && d >= 1 && c + d <= 3 && power + d >= 6]
    }
    case '丹': {
      const guard = 2 + a + c - y, restore = 1 + b + Number(c === 1)
      return [between(guard, 4 + x, 5 + x), between(c + d, 2 + y, 3 + y), between(3 + y + z - c - d, 0, 1),
        restore >= 3 + x && guard + restore <= 9 + 2 * x && a + b + c <= 6 + x && d >= 1]
    }
    case '阵': {
      const field = a + 1, bank = b + 1
      return [between(field, 3 + x, 4 + x), field + bank + c <= 9 - y && bank >= 3 - y,
        between(d, 1 + z, c), bank + d >= 4 - y + z && field + c >= 4 + x && field + bank <= 7 - y + x]
    }
    case '宗': {
      const signal = [0, 2, 1, 2], ready = x ? [1, 2, 3] : [0, 1, 3]
      const first = [2, 3, 2, 3][a], second = [3, 2, 3, 2][b], guest = a === 3 && b === 2
      return [a !== b && ready.includes(a) && ready.includes(b) && (d !== 2 || guest),
        signal[a] + signal[b] + Number(d === 1) >= 2 + y, first >= c + 1 && second >= 3 + z - c,
        d === (guest ? 2 : Number(signal[b] <= 1 && y === 1)) && first + second >= 5 + z]
    }
    case '商': {
      const converted = (a + 1) * (1 + d), aboard = b + 1
      return [between(d, 1, 2 - x) && converted <= 8 - x, converted - b >= 2 + y && aboard <= [2, 4, 3][c],
        [1, 3, 2][c] + y <= 4 - z && aboard >= 2, aboard * (1 + d) >= 7 - 2 * x && converted + aboard <= 10 && b <= 2 + y]
    }
    case '星': {
      const delay = [0, 1, 2, 0], trueHeight = 1 + x
      return [[0, 1 + x, 2 - y, 2][a] >= trueHeight && b !== 3, a !== y && c + 1 >= 2 + y,
        d === 1 + z && delay[a] + d <= 3 + z, [1, 1 + x, 2 - y, 0][b] === trueHeight && a !== b && c + d <= 4 && c >= delay[b]]
    }
    case '脉': {
      const front = 4 + a - c + Number(d === 0), tail = 2 + b + c + Number(d === 1)
      return [front >= 4 + x && tail === 5 + x, a + b <= 5 - y && b <= 3 - y, c >= z && d >= z,
        front + tail >= 10 + x && a + b + c + d <= 7 && d < 2 && Math.abs(front - tail) <= 1]
    }
    case '通': {
      const start = 1 + a + c, end = 1 + b + d
      return [between(start, 3 + x, 4 + x) && between(end, 3, 4 - x), a + b + c + d <= 6 - y && d >= y,
        b + c >= 2 + z && a + d >= 2, a >= 1 && b >= 1 && start + end >= 7 && c <= 1 + z]
    }
    default: throw Error('未知门径')
  }
}

export function adjustments(path: Path, a: Stance, b: Stance) {
  return a.reduce((sum, n, i) =>
    sum + (CATEGORIES[path]?.includes(i) ? Number(n !== b[i]) : Math.abs(n - b[i])), 0)
}

/** Search the 144 possible openings. No lookup of the signed CSV or player rewards here. */
export function possibleProofs(path: Path) {
  const solutions = Array.from({ length: 8 }, (_, i) => options.filter(m => resolveTrial(path, i, m).every(Boolean)))
  const fixed = options.filter(m => solutions.every(w => w.includes(m))).length
  const roots = options.filter(m => solutions.every(w => w.some(a => adjustments(path, m, a) <= 1)))
  const branches = roots.map(root => solutions.map(w => w.filter(a => adjustments(path, root, a) <= 1)
    .sort((a, b) => adjustments(path, root, a) - adjustments(path, root, b))))
  const examples = [1, 2, 3].flatMap(count => {
    const now = count === 1 ? 4 : path === '剑' ? 5 : count === 2 ? 6 : 7
    return AXES.slice(0, count).map((axis, i) => {
      const then = now ^ (4 >> i)
      const before = solutions[then].find(a => !solutions[now].includes(a))
      if (!before || !solutions[now].length) throw Error('未找到可复算的局部反例')
      return { count, axis, then, now, before, after: solutions[now][0] }
    })
  })
  // Do not expose mutable references to the shared enumeration across callers.
  return structuredClone({ candidates: options.length, solutions, fixed, roots, branches, examples })
}

export type PersonalEvidence = Readonly<{
  actor: PersonId; event: EventId; mode: '实事' | '法境' | '试影'; life: number
  path: Path; principle: string; kind: '变证' | '一理极致' | '终身修正'
  changed: readonly Axis[]; joint: boolean; effect: string; originalFails: boolean
}>

/** D3. Originating domains certify the observations, not the player. Eligibility is not a new ascension. */
export function evaluateEvidence(actor: PersonId, path: Path, principle: string, records: readonly PersonalEvidence[]) {
  const axes = new Set<Axis>(), events = new Set<EventId>()
  let joint = false, actual = false
  for (const p of records) {
    if (p.actor !== actor || p.path !== path || p.principle !== principle || !principle.trim() || !p.effect.trim()
      || !/^event:\S+$/u.test(p.event) || !p.originalFails || events.has(p.event)
      || !Number.isSafeInteger(p.life) || p.life < 1 || !['法境', '实事'].includes(p.mode)) continue
    events.add(p.event)
    if (p.mode === '实事' && (p.kind === '一理极致' || p.kind === '终身修正')) return true
    if (p.kind !== '变证' || !p.changed.length || p.changed.some(a => !AXES.includes(a))) continue
    for (const a of p.changed) axes.add(a)
    actual ||= p.mode === '实事'
    joint ||= p.joint && new Set(p.changed).size >= 2
  }
  return actual && joint && axes.size === 3
}
