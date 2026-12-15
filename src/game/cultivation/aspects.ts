import type { EventId, PersonId, Subject } from '../contracts'
import type { GateBook } from './gates'
import { checkWitness, distinct, natural, positive, present, type Witness } from './gates-evidence'
import type { Growth } from './growth'

// D2: these are techniques, not a hidden cultivation multiplier. The description
// also states each limit so that a UI needn't reconstruct it from the name.
export const ASPECTS = {
  混元: { trigger: '通小周天，人人可选', effect: '真循环后下次本法省识一成，至多20；或换下战5%基础气血护层，二取一。' },
  剑心: { trigger: '亲改回锋时机，第二段命中', effect: '每四次有效收剑可追加55%回锋，追加不计数；换器可代为收势护体。' },
  天雷: { trigger: '真传导且前后目标有据', effect: '跨第二目标后余雷可按初击35%回返一次，间隔4秒；孤敌只存一次。' },
  五行: { trigger: '亲调两物相生并验断流或改向', effect: '同源预分最多120秒的余量，断流时接续一个最小工序，或留一次阵轨重连。' },
  长青: { trigger: '留株后另收一批，或用自备连续护持', effect: '最多两滴凝露随同一株或一道护持缓释，窗口延长20%，不增产。' },
  和鸣: { trigger: '受教、传艺或合力时改交接并获回应', effect: '每次完整施展一处交接可延长0.3秒，多人取长，不增出手。' },
  识用: { trigger: '实物异用生效或挽回将损的一批', effect: '试封一批实有余量延寿20%，占一成运量且至少一格；同批一次。' },
  清明: { trigger: '从两迹事前判断并亲见结果', effect: '观测时可多留一个互斥解释，条件变化时指出失效处，不能预知。' },
  守一: { trigger: '朴素外物或自守化解一次实际中断', effect: '每场首次护持余量可留给紧接的下一击，至多实投两成，向下取整。' },
} as const

export type Aspect = keyof typeof ASPECTS

/** A successful decision is evidenced by what changed; no client "unlocked" flag. */
export type AspectEvidence = Witness & (
  | { readonly kind: '回锋'; readonly beforeMs: number; readonly afterMs: number; readonly secondHits: number }
  | { readonly kind: '传导'; readonly from: string; readonly to: string; readonly power: number }
  | { readonly kind: '相生'; readonly from: string; readonly to: string; readonly flow: number; readonly checked: '断开' | '改向' }
  | { readonly kind: '留株'; readonly kept: Subject; readonly harvested: Subject; readonly yield: number }
  | { readonly kind: '连护'; readonly prepared: Subject; readonly phases: number }
  | { readonly kind: '交接'; readonly peer: PersonId; readonly beforeMs: number; readonly afterMs: number; readonly reply: EventId }
  | { readonly kind: '异用'; readonly subject: Subject; readonly normal: string; readonly applied: string; readonly output: number }
  | { readonly kind: '挽回'; readonly batch: Subject; readonly atRisk: number; readonly saved: number }
  | { readonly kind: '辨迹'; readonly signs: readonly [string, string]; readonly guess: string; readonly result: string; readonly atMs: number; readonly observedMs: number }
  | { readonly kind: '护断'; readonly by: '自守' | '朴素外物'; readonly threat: number; readonly endured: number }
)

const subjectId = (value: Subject) => /^(?:item|batch):\S+$/u.test(value)
const changed = (a: number, b: number) => natural(a) && natural(b) && a !== b

function inferAspect(f: AspectEvidence): Aspect {
  switch (f.kind) {
    case '回锋':
      if (changed(f.beforeMs, f.afterMs) && positive(f.secondHits)) return '剑心'
      break
    case '传导':
      if (distinct(f.from, f.to) && positive(f.power)) return '天雷'
      break
    case '相生':
      if (distinct(f.from, f.to) && positive(f.flow) && (f.checked === '断开' || f.checked === '改向')) return '五行'
      break
    case '留株':
      if (subjectId(f.kept) && subjectId(f.harvested) && f.kept !== f.harvested && positive(f.yield)) return '长青'
      break
    case '连护':
      if (subjectId(f.prepared) && positive(f.phases) && f.phases >= 2) return '长青'
      break
    case '交接':
      if (changed(f.beforeMs, f.afterMs) && /^person:\S+$/u.test(f.peer) && f.peer !== f.actor
        && /^event:\S+$/u.test(f.reply) && f.reply !== f.event) return '和鸣'
      break
    case '异用':
      if (subjectId(f.subject) && distinct(f.normal, f.applied) && positive(f.output)) return '识用'
      break
    case '挽回':
      if (subjectId(f.batch) && positive(f.atRisk) && positive(f.saved) && f.saved <= f.atRisk) return '识用'
      break
    case '辨迹':
      if (f.signs.length === 2 && distinct(...f.signs) && present(f.guess) && present(f.result)
        && natural(f.atMs) && natural(f.observedMs) && f.atMs < f.observedMs) return '清明'
      break
    case '护断':
      if ((f.by === '自守' || f.by === '朴素外物') && positive(f.threat)
        && positive(f.endured) && f.endured >= f.threat) return '守一'
  }
  throw new Error('未见该丹相的有效触发依据')
}

export function recordAspect(g: Growth, book: GateBook, evidence: AspectEvidence): GateBook {
  checkWitness(g, book, evidence, 'evidence')
  inferAspect(evidence)
  return { ...book, actor: g.actor, evidence: [...book.evidence, structuredClone(evidence)] }
}

/** Most recent supporting event first, then other known and past-life choices. */
export function aspectOptions(book: GateBook) {
  const sources = new Map<Aspect, EventId | null>([['混元', null]])
  for (const e of [...book.evidence].reverse()) {
    if (e.mode !== '实事' || e.actor !== book.actor || !/^event:\S+$/u.test(e.event)) throw new Error('丹相实证已失效')
    const name = inferAspect(e)
    if (!sources.has(name)) sources.set(name, e.event)
  }
  for (const old of book.learned) if (!sources.has(old)) sources.set(old, null)
  return Array.from(sources, ([name, event]) => ({
    name, event, ...ASPECTS[name], learned: book.learned.includes(name), chosen: book.aspect === name,
  }))
}

export function aspectCandidates(book: GateBook): readonly Aspect[] {
  return aspectOptions(book).map(choice => choice.name)
}

export { proposeAspectEffect, type AspectUse } from './aspects-effects'
