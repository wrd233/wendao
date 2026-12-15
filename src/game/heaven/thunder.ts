import {
  checkThunderRoute, THUNDER_AXES, THUNDER_HITS, THUNDER_ROUTES, thunderImpact,
  type ThunderAction, type ThunderAxis, type ThunderEvidence, type ThunderImpact, type ThunderRoute, type ThunderTriple,
} from './thunder-rules'

export * from './thunder-rules'
export { thunderFromGrowth, type ThunderWitness } from './thunder-growth'

export type ThunderAid = Readonly<{
  id: string; kind: '符' | '丹' | '同门' | '阵器' | '旧意'; hit: number; axis: ThunderAxis
}>

/** Trusted snapshot of one method and its actual, reserved supports, not command data.
 * proof is a reference to a certified D3 fact. The producer checks ownership,
 * method and applicability; neither a visit count nor prior ascent is a substitute. */
export type ThunderSetup = Readonly<{
  realm: string; full: boolean; proof: string; spirit: number; quenches: number
  solved: readonly ThunderAxis[]; mastered?: readonly ThunderAxis[]
  thunderBody?: boolean; route?: ThunderRoute; aids?: readonly ThunderAid[]; collector?: string
}>

export type ThunderConditions = Readonly<{
  present?: boolean; automatic?: boolean; evidence?: ThunderEvidence; forceMistake?: boolean
  aidAvailable?: boolean; declineAid?: boolean; collectorAvailable?: boolean
}>

export type ThunderStep = ThunderImpact & Readonly<{
  hit: number; action: ThunderAction; conditions: ThunderConditions; paid: number
  hp: ThunderTriple; remaining: number; aid: string | null; personal: boolean; stored: number
}>

export type ThunderState = Readonly<{
  setup: ThunderSetup
  status: 'active' | 'paused' | 'failed' | 'withdrawn' | 'ready' | 'preview'
  hp: ThunderTriple; remaining: number; unit: number; spent: number; locked: number
  steps: readonly ThunderStep[]; mistakes: readonly ThunderStep[]
  captured: number; hint: string
  blocked: { action: ThunderAction; conditions: ThunderConditions } | null
}>

const validId = (s: string) => typeof s === 'string' && s.length > 0 && s.trim() === s
const validAxes = (axes: readonly ThunderAxis[]) =>
  Array.isArray(axes) && new Set(axes).size === axes.length && [...axes].every(a => THUNDER_AXES.includes(a))

function checkSetup(s: ThunderSetup) {
  if (s.realm !== 'r10.2' || s.full !== true) throw Error('须修满大乘圆满最后一重')
  if (!Number.isSafeInteger(s.spirit) || s.spirit < 32_400) throw Error('可调神识未满 32,400')
  if (typeof s.proof !== 'string' || !/^event:\S+$/u.test(s.proof)) throw Error('须有本人的有效明证')
  if (!Number.isSafeInteger(s.quenches) || s.quenches < 0) throw Error('须取本世实得淬数')
  if (s.thunderBody !== undefined && typeof s.thunderBody !== 'boolean') throw Error('雷劫道体无效')
  if (s.route !== undefined && !THUNDER_ROUTES.includes(s.route)) throw Error('未知最终法')
  if (!validAxes(s.solved) || (s.mastered !== undefined &&
    (!validAxes(s.mastered) || s.mastered.some(a => !s.solved.includes(a))))) throw Error('入微须有对应的已解变化')
  if (s.collector !== undefined && !validId(s.collector)) throw Error('须指定一件真实摄雷作品')
  const aids = s.aids === undefined ? [] : s.aids
  if (!Array.isArray(aids) || aids.length > 9) throw Error('最多九次实助')
  const places = new Set<number>()
  const ids = new Set<string>()
  for (const aid of aids) {
    const hit = THUNDER_HITS[aid.hit - 1]
    if (!Number.isInteger(aid.hit) || !hit || (aid.axis !== hit.from && aid.axis !== hit.to)) throw Error('实助落处不可达')
    if (!validId(aid.id) || aid.id === s.collector || ids.has(aid.id)) throw Error('同物或同人不可重用')
    if (places.has(aid.hit)) throw Error('每一击至多一处实助')
    if (!['符', '丹', '同门', '阵器', '旧意'].includes(aid.kind)) throw Error('未知实助来源')
    if (aids.filter(a => a.kind === aid.kind).length > 3) throw Error('同类实助最多三击')
    ids.add(aid.id)
    places.add(aid.hit)
  }
}

function begin(setup: ThunderSetup): ThunderState {
  checkSetup(setup)
  const hp = 44 + Math.min(8, Math.floor(setup.quenches / 24))
  const unit = setup.thunderBody ? 2_520 : 3_600
  const remaining = Math.min(11, Math.floor(setup.spirit / unit))
  return {
    setup: structuredClone(setup), status: 'active', hp: [hp, hp, hp], remaining, unit,
    spent: 0, locked: remaining * unit, steps: [], mistakes: [], captured: 0, hint: '', blocked: null,
  }
}

/** A plan may be examined without committing to a single blow. A manual entry
 * is always allowed; an already impossible automatic opening is not. */
export function startThunder(setup: ThunderSetup, automatic?: readonly ThunderAction[],
  conditions: readonly ThunderConditions[] = []): ThunderState {
  if (automatic) {
    const first = rehearseThunder(setup, automatic.slice(0, 3), conditions)
    if (first.steps.length < 3 || Math.min(...first.hp) <= 0) throw Error('自动应法未能接住第一阵：' + first.hint)
  }
  return begin(setup)
}

function impactAt(setup: ThunderSetup, index: number, action: ThunderAction, aid?: ThunderAid, failed = false) {
  const h = THUNDER_HITS[index]
  if (!h) throw Error('九劫已尽')
  return thunderImpact(index, action, {
    solved: setup.solved.includes(h.change), mastered: setup.mastered?.includes(h.change) === true,
    assisted: aid !== undefined, failed,
  })
}

function signedAid(state: ThunderState, action: ThunderAction, failed = false) {
  const i = state.steps.length
  const hit = THUNDER_HITS[i]
  if (!hit) throw Error('九劫已尽')
  const axis = failed || action === '承' ? hit.from : action === '引' ? hit.to : null
  return state.setup.aids?.find(a => a.hit === i + 1 && a.axis === axis
    && !state.mistakes.some(m => m.aid === a.id))
}

/** Read-only quote. The UI may show the price of a currently unaffordable answer. */
export function nextThunder(state: ThunderState, action: ThunderAction): ThunderImpact {
  return impactAt(state.setup, state.steps.length, action, signedAid(state, action))
}

function subtract(hp: ThunderTriple, damage: ThunderTriple): ThunderTriple {
  return [Math.max(0, hp[0] - damage[0]), Math.max(0, hp[1] - damage[1]), Math.max(0, hp[2] - damage[2])]
}

function setback(state: ThunderState, action: ThunderAction, c: ThunderConditions, hint: string): ThunderState {
  return { ...state, status: 'paused', hint, blocked: { action, conditions: structuredClone(c) } }
}

function assess(state: ThunderState, action: ThunderAction, c: ThunderConditions): string {
  if (c.evidence) {
    if (state.setup.route && state.setup.route !== c.evidence.route) return '已换方法，原有应法不再适用'
    return checkThunderRoute(state.steps.length, action, c.evidence)
  }
  if (c.automatic || (state.setup.route && state.setup.route !== '通才')) return '先核对本人应法的实际依据'
  return '' // Deliberate, direct manual choice of where to receive this strike.
}

function failureHint(state: ThunderState, impact: ThunderImpact) {
  const i = state.steps.length
  const lead = '第 ' + (i + 1) + ' 击' + impact.axis + '处力尽。'
  const actions: ThunderAction[] = ['承', '引', '消']
  for (const action of actions) {
    const alternative = nextThunder(state, action)
    if (alternative.cost <= state.remaining && Math.min(...subtract(state.hp, alternative.damage)) > 0) {
      return lead + '重试可用「' + action + '」' + (alternative.axis ? '落在' + alternative.axis + '处' : '消尽本击') + '。'
    }
  }
  const change = THUNDER_HITS[i].change
  return lead + (state.setup.solved.includes(change) ? '前几击少用识，留一手消。' : '先实证易' + change + '，再试引雷。')
}

function settle(state: ThunderState, action: ThunderAction, c: ThunderConditions): ThunderState {
  if (state.status !== 'active') throw Error('须在渡劫中本人应雷')
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw Error('缺少应雷条件')
  for (const [key, value] of Object.entries(c)) {
    if (key === 'evidence') {
      if (!value || typeof value !== 'object' || !THUNDER_ROUTES.includes(value.route)) throw Error('应法依据无效')
    } else if (!['present', 'automatic', 'forceMistake', 'aidAvailable', 'declineAid', 'collectorAvailable'].includes(key)
      || typeof value !== 'boolean') throw Error('未知条件或格式错误：' + key)
  }
  const index = state.steps.length
  const hit = index + 1
  const stop = (reason: string) => setback(state, action, c, '第 ' + hit + ' 击：' + reason)
  if (action !== '承' && action !== '引' && action !== '消') throw Error('请选择承、引或消')
  if (c.present === false) return stop('等本人回到原势')
  const mismatch = assess(state, action, c)
  if (mismatch && (!c.forceMistake || c.automatic)) return stop(mismatch)
  const failed = mismatch !== ''
  const aid = c.declineAid ? undefined : signedAid(state, action, failed)
  if (aid && c.aidAvailable === false) return stop('所约实助未到，可放弃护持或改换应法')
  const impact = impactAt(state.setup, index, action, aid, failed)
  if (impact.cost > state.remaining) {
    if (c.automatic) return stop('已锁份数不足，改用承或换一个落处')
    throw Error('已锁神识份数不足，不能超扣')
  }
  const hp = subtract(state.hp, impact.damage)
  const remaining = state.remaining - impact.cost
  const paid = impact.cost * state.unit
  const broken = Math.min(...hp) <= 0
  const ready = !broken && !failed && hit === THUNDER_HITS.length
  const collector = state.setup.collector && c.collectorAvailable !== false
  const step: ThunderStep = {
    hit, action, conditions: structuredClone(c), ...impact, paid, hp, remaining, aid: aid?.id ?? null,
    personal: !failed, stored: collector && !broken ? impact.spare : 0,
  }
  const steps = failed ? state.steps : [...state.steps, step]
  // Wrong forced actions land at the original location. They cannot answer the
  // question, undo a debit, reuse a spent support or be skipped on restoration.
  const mistakes = failed ? [...state.mistakes, step] : state.mistakes
  const hint = broken ? failureHint(state, impact)
    : failed ? '未解此击：' + mismatch : ''
  return {
    ...state, hp, remaining, steps, mistakes, hint, blocked: null,
    spent: state.spent + paid, locked: broken || ready ? 0 : remaining * state.unit,
    status: broken ? 'failed' : ready ? 'ready' : failed ? 'paused' : 'active',
    captured: ready && collector ? steps.reduce((n, s) => n + s.stored, 0) : 0,
  }
}

export function strikeThunder(state: ThunderState, action: ThunderAction, conditions: ThunderConditions = {}): ThunderState {
  return settle(state, action, conditions)
}

export function pauseThunder(state: ThunderState): ThunderState {
  if (state.status !== 'active') throw Error('当前不可挂起')
  return { ...state, status: 'paused', hint: '劫势已封，回来仍从此击开始' }
}

function unpause(state: ThunderState): ThunderState {
  return { ...state, status: 'active', hint: '', blocked: null }
}

export function resumeThunder(state: ThunderState): ThunderState {
  if (state.status !== 'paused') throw Error('没有待续劫势')
  validateThunder(state)
  return unpause(state)
}

export function withdrawThunder(state: ThunderState): ThunderState {
  if (state.status !== 'active' && state.status !== 'paused') throw Error('当前不可退劫')
  return { ...state, status: 'withdrawn', locked: 0, blocked: null, hint: '实耗照扣，余识已解封，本次余雷散去' }
}

export function rehearseThunder(setup: ThunderSetup, actions: readonly ThunderAction[],
  conditions: readonly ThunderConditions[] = []): ThunderState {
  if (actions.length > THUNDER_HITS.length) throw Error('预演最多九击')
  let run = begin(setup)
  for (const [i, action] of actions.entries()) {
    if (run.status !== 'active') break
    const c = conditions[i] ?? {}
    const mistake = c.forceMistake && !c.automatic && !!assess(run, action, c)
    if (impactAt(run.setup, i, action, undefined, mistake).cost > run.remaining) {
      run = { ...run, hint: '第 ' + (i + 1) + ' 击识不足，改用承或提前少用一份识' }
      break
    }
    run = settle(run, action, c)
  }
  return { ...run, status: 'preview', locked: 0, captured: 0, spent: 0 }
}

/** Optional study aid, never an input to automatic play. Enumerate only the
 * remaining choices for the supplied prefix. Rank by weakest place, free shares,
 * then total margin; no future gifts or replenishment are assumed. */
export function suggestThunder(setup: ThunderSetup, prefix: readonly ThunderAction[] = []): ThunderAction[] | null {
  const run = begin(setup)
  if (prefix.length > THUNDER_HITS.length) return null
  const actions: ThunderAction[] = ['承', '引', '消']
  const options = THUNDER_HITS.map((hit, i) => actions.map(action => {
    const axis = action === '承' ? hit.from : action === '引' ? hit.to : null
    const aid = setup.aids?.find(a => a.hit === i + 1 && a.axis === axis)
    return { action, impact: impactAt(setup, i, action, aid) }
  }))
  let best: ThunderAction[] | null = null
  let margin = -1
  let left = -1
  let total = -1
  const path: ThunderAction[] = []
  function visit(hp: ThunderTriple, shares: number) {
    const index = path.length
    const weakest = Math.min(...hp)
    if (weakest <= 0 || weakest < margin) return
    if (index === THUNDER_HITS.length) {
      const sum = hp[0] + hp[1] + hp[2]
      if (weakest > margin || shares > left || (shares === left &&
        (sum > total || (sum === total && best && path.join('') > best.join(''))))) {
        margin = weakest
        left = shares
        total = sum
        best = [...path]
      }
      return
    }
    for (const { action, impact } of options[index]) {
      if (impact.cost > shares || (index < prefix.length && prefix[index] !== action)) continue
      path.push(action)
      visit(subtract(hp, impact.damage), shares - impact.cost)
      path.pop()
    }
  }
  visit(run.hp, run.remaining)
  return best
}

function sameRecord(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key =>
    Object.hasOwn(b, key) && sameRecord(Reflect.get(a, key), Reflect.get(b, key)))
}

/** Replay the committed choices from the original locked basis. Never trust a
 * status flag, a reported receipt total or a successful rehearsal on reload.
 * The host separately verifies the provenance of the setup and any evidence. */
export function validateThunder(saved: ThunderState): void {
  if (!Array.isArray(saved.steps) || saved.steps.length > THUNDER_HITS.length || !Array.isArray(saved.mistakes)
    || saved.status === 'preview') throw Error('不是可恢复的正式渡劫记录')
  let run = begin(saved.setup)
  let m = 0
  for (let i = 0; i <= saved.steps.length; i++) {
    while (m < saved.mistakes.length && saved.mistakes[m].hit === i + 1) {
      const prior = saved.mistakes[m++]
      run = settle(run, prior.action, prior.conditions)
      if (run.status === 'paused' && (m < saved.mistakes.length || i < saved.steps.length ||
        saved.status !== 'paused' || saved.blocked || saved.hint !== run.hint)) run = unpause(run)
    }
    if (i < saved.steps.length) {
      const step = saved.steps[i]
      run = settle(run, step.action, step.conditions)
    }
  }
  if (saved.status === 'paused' && run.status === 'active') {
    run = saved.blocked ? settle(run, saved.blocked.action, saved.blocked.conditions) : pauseThunder(run)
  }
  if (saved.status === 'withdrawn') run = withdrawThunder(run)
  if (!sameRecord(run, saved)) throw Error('渡劫记录不符：请复核击次、实耗、余量与本人应法')
}
