import { distinct, name, natural } from './check'

const weights = {
  vow: 4, emergency: 5, promise: 3, order: 3, advice: 1,
  habit: 1, proficient: 1, harm: -6, breach: -3,
} as const

/** Every contribution needs an event known to the actor, not a global situation flag. */
export interface Motive {
  kind: keyof typeof weights
  at: number
  learned: number
  source: string
  firsthand?: boolean
}

export interface Candidate {
  id: string
  description: string
  risk: number
  basis: readonly Motive[]
  tried?: boolean
  blocked?: 'injured' | 'absent' | 'forbidden' | 'untrained'
}

export interface DecisionScene {
  actor: string
  seed: string
  at: number
  accepts: number
  options: readonly Candidate[]
}

// Last tiebreak is attached to the event and person, not to a list index.
// Equal hashes still get a total order independent of engine locale.
function orderKey(scene: DecisionScene, id: string) {
  let h = 2166136261
  for (const c of JSON.stringify([scene.actor, scene.seed, id])) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  return h >>> 0
}

function score(scene: DecisionScene, option: Candidate, removeOrder: boolean) {
  const known = new Map<Motive['kind'], Motive>()
  for (const m of option.basis) {
    if (natural(m.at, '事时') > scene.at || natural(m.learned, '知时') > scene.at) continue
    if (m.learned < m.at || !Object.hasOwn(weights, m.kind)) throw new Error('事实或知时无效')
    if (m.kind === 'emergency' && !m.firsthand) continue
    if (m.kind === 'order' && removeOrder || m.kind === 'advice' && option.tried) continue
    name(m.source)
    const old = known.get(m.kind)
    if (!old || m.at < old.at || (m.at === old.at && m.source < old.source)) known.set(m.kind, m)
  }
  if (known.has('order')) known.delete('advice')
  if (known.has('breach') && known.has('promise')) throw new Error('同一选择不可又守又毁同一约')
  const score = [...known.keys()].reduce((sum, kind) => sum + weights[kind], 0)
  return {
    id: option.id, score, harm: Number(known.has('harm')), promise: known.get('promise')?.at ?? Infinity,
    key: orderKey(scene, option.id), known, description: name(option.description),
  }
}

function rank(scene: DecisionScene, removeOrder: boolean) {
  return scene.options.filter(o => !o.blocked && natural(o.risk, '愿担损失') <= scene.accepts)
    .map(o => score(scene, o, removeOrder))
    .sort((a, b) => b.score - a.score || a.harm - b.harm || a.promise - b.promise ||
      a.key - b.key || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** The two score maps are diagnostics, not player-facing relationship points. */
export function chooseAction(scene: DecisionScene) {
  name(scene.actor)
  name(scene.seed)
  natural(scene.at, '决断时')
  natural(scene.accepts, '可承受代价')
  distinct(scene.options.map(o => o.id))
  const actual = rank(scene, false)
  const alternate = rank(scene, true)
  const best = actual[0]
  const why = best && (best.known.get('emergency') ?? best.known.get('promise') ??
    best.known.get('vow') ?? best.known.get('order') ?? best.known.get('habit'))
  return {
    choice: best?.id ?? 'help',
    withoutOrder: alternate[0]?.id ?? 'help',
    scores: Object.fromEntries(actual.map(x => [x.id, x.score])),
    scoresWithoutOrder: Object.fromEntries(alternate.map(x => [x.id, x.score])),
    reason: best ? (why ? why.source + '。' : '') + best.description + '。' : '眼下没有能走的路，先求援。',
    breaches: !!best?.known.has('breach'),
    disobeys: !!best && !best.known.has('order') && actual.some(x => x.known.has('order')),
  }
}

export type QingxuanScene = 'guard' | 'rescue' | 'handover'

/** The seal must really have changed hands. A promise of relief isn't relief. */
export function canRelieve(input: {
  arrived: boolean; trained: boolean; authorized: boolean; accepts: boolean; transferred: boolean; seconds: number
}) {
  const seconds = natural(input.seconds, '代守秒数')
  return input.arrived && input.trained && input.authorized && input.accepts && input.transferred &&
    seconds > 0 && seconds <= 360
}

export function qingxuanChoice(scene: QingxuanScene) {
  const danger = scene !== 'guard'
  const handover = canRelieve({ arrived: scene === 'handover', authorized: true, trained: true,
    accepts: true, transferred: scene === 'handover', seconds: 360 })
  const why = (kind: Motive['kind'], source: string, at = 1): Motive =>
    ({ kind, at, learned: at, source, firsthand: true })
  const options: Candidate[] = []
  if (!handover) options.push({
    id: 'guard', description: '他收住脚步，仍守南阵', risk: 0, basis: [
      why('promise', '清玄早已答应替人值这一夜'),
      why('order', '师父又嘱他不要离阵'), why('proficient', '这座阵他守得熟'),
      ...(danger ? [why('harm', '留守将误了所护之人的性命', 2)] : []),
    ],
  })
  if (danger) options.push({
    id: handover ? 'handover' : 'rescue', risk: 1,
    description: handover ? '替手已经到场，他先交印，再下水救人，南阵未空' : '顾不上师命，他离开南阵去救人，守阵之约未能守住',
    basis: [why('vow', '清玄立愿护住渡头的人'), why('emergency', '他回头听见落水的人还在呼救', 2),
      ...(handover ? [] : [why('breach', '原约无人接替', 2)])],
  })
  return chooseAction({ actor: '清玄', at: 2, seed: '芦津南阵', accepts: 1, options })
}

export interface Pursuit { caseId: string; path: string; willing: boolean; costKnown: boolean }
export function nextCalling(history: readonly Pursuit[]) {
  const [a, b] = history.slice(-2)
  return a && b && a.caseId !== b.caseId && a.willing && b.willing && a.costKnown && b.costKnown &&
    a.path === b.path ? name(a.path) : null
}
