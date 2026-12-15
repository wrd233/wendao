import { distinct, name, natural } from './check'

export interface Lineage {
  branch: string
  founder: string
  master: string
  council: readonly string[]
  released: boolean
  ancient: boolean
  year: number
  failedPeriods: number
  status: 'standing' | 'pending' | 'remnant' | 'ruins'
  branches: readonly { id: string; cared: boolean; lost: boolean }[]
  history: readonly string[]
}
export interface DecadeInputs {
  year: number
  heir: boolean
  land: boolean
  provisions: boolean
  teaching: boolean
  lineagesLost?: readonly string[]
}

export function beginLineage(): Lineage {
  return {
    branch: '东峰', founder: '沈砚', master: '沈砚', council: ['王', '李', '陈'],
    released: false, ancient: false, year: 0, failedPeriods: 0, status: 'standing',
    branches: [{ id: '药圃', cared: true, lost: false }, { id: '古渡', cared: false, lost: false },
      { id: '西山', cared: false, lost: false }], history: [],
  }
}

export function decade(state: Lineage, data: DecadeInputs): Lineage {
  if (state.status !== 'standing' || natural(data.year, '天地年') !== state.year + 10) {
    throw new Error('须先处理未决，且每十天地年只结一次')
  }
  const inputs = [data.heir, data.land, data.provisions, data.teaching]
  if (!inputs.every(x => typeof x === 'boolean')) throw new Error('缺少兴衰实证')
  const score = inputs.filter(Boolean).length
  const scoreText = ['有传人', '有地', '有粮路', '近期授业'].filter((_, i) => inputs[i]).join('、') || '传地粮学俱缺'
  const changing = state.branches.find(x => score >= 3 ? x.lost : score <= 1 && !x.cared && !x.lost)
  const branches = state.branches.map(x => x === changing ? { ...x, lost: score <= 1 } : x)
  const failure = !data.heir && (state.ancient ? new Set((data.lineagesLost ?? []).map(name)).size >= 3 : !data.land)
  const failedPeriods = failure ? state.failedPeriods + 1 : 0
  const atRisk = failedPeriods >= (state.ancient ? 6 : 2)
  const status = !atRisk ? 'standing' : !state.released ? 'pending' : state.ancient ? 'ruins' : 'remnant'
  const change = changing ? (score >= 3 ? '恢复' : '撤下无人维护的') + changing.id : '原有支系未变'
  const end = { standing: '', pending: '；已投书待断，未准散门', ruins: '；旧址留碑', remnant: '；转为散修余脉' }[status]
  return { ...state, branches, status, year: data.year, failedPeriods,
    history: [...state.history, '第' + data.year + '年，' + scoreText + '。' + change + end + '。'] }
}

export function transferSeal(state: Lineage, actor: string, successor: string): Lineage {
  if (state.master !== actor || name(successor) === actor || state.status !== 'standing') throw new Error('不是在任掌印或继任失效')
  return { ...state, master: successor, history: [...state.history, actor + '将印交给' + successor + '，旧掌门不再代决。'] }
}

export interface ReturnEvidence {
  founder: string
  branch: string
  wants: boolean
  alreadyLeads: string | null
  publicSupport: readonly string[]
  privateSupport: readonly string[]
  sealHolder: string
  council: readonly string[]
}

export function canReturn(state: Lineage, evidence: ReturnEvidence) {
  distinct(state.council)
  distinct(evidence.council)
  if (state.status !== 'standing' || state.master === state.founder || !evidence.wants ||
    evidence.branch !== state.branch || evidence.founder !== state.founder || evidence.alreadyLeads !== null ||
    evidence.sealHolder !== state.master || evidence.council.length !== state.council.length ||
    evidence.council.some(x => !state.council.includes(x))) return false
  // Never count private letters; the vote universe is the actual local council.
  return evidence.publicSupport.includes(state.master) ||
    state.council.filter(id => evidence.publicSupport.includes(id)).length * 2 > state.council.length
}

export function changeMaster(state: Lineage, evidence: ReturnEvidence): Lineage {
  if (!canReturn(state, evidence)) throw new Error('尚无当地公开承认或已有实掌之地')
  return { ...state, master: state.founder, released: false,
    history: [...state.history, state.master + '公开交印，' + state.founder + '复掌' + state.branch + '，旧赠不追。'] }
}

export function lifecycleExample() {
  const founding = transferSeal(beginLineage(), '沈砚', '李')
  const first = decade(founding, { year: 10, heir: false, land: false, provisions: true, teaching: false })
  const second = decade(first, { year: 20, heir: true, land: false, provisions: true, teaching: true })
  const privateCase = { founder: second.founder, branch: second.branch, wants: true, alreadyLeads: null,
    publicSupport: [], privateSupport: ['李', '陈'], sealHolder: second.master, council: second.council }
  const publicCase = { ...privateCase, publicSupport: ['王', '陈'] }
  const restored = changeMaster(second, publicCase)
  return { history: restored.history, privateReturn: canReturn(second, privateCase), publicReturn: canReturn(second, publicCase) }
}
